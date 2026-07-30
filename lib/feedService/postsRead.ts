import { type Db, ObjectId } from "mongodb";
import { cacheJson } from "../cache/redis";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { resolveEarnedBadgeIdsForProfiles } from "../profile/profileBadges";
import { normalizeCommunityId } from "../../util/communities/communitySecurity";
import { requireApprovedUser } from "./auth";
import { getFollowingIds, isTransientMongoError } from "./following";
import {
  getProfileBadges,
  serializeFeedPost,
  serializeFeedPostForDisplay,
  serializeMongoFeedPost,
} from "./serialize";
import {
  ApiError,
  AUTHOR_PROFILE_PROJECTION,
  cleanText,
  FEED_LIST_PROJECTION,
  localFollows,
  localPosts,
} from "./shared";
import type { FeedPost, ProfileDisplay } from "./types";

type FeedSource = "explore" | "following" | "trending";

const TRENDING_LIMITS = {
  likes: 2,
  replies: 1,
  supportTotal: 1,
};

function resolveFeedSource(source?: string | null): FeedSource {
  if (source === "following") return "following";
  if (source === "trending") return "trending";
  return "explore";
}

function likesCount(post: FeedPost) {
  return post.likes?.length ?? 0;
}

function isTrendingPost(post: FeedPost, boostedAuthorIds: Set<string> = new Set()) {
  return (
    boostedAuthorIds.has(post.authorId) ||
    likesCount(post) >= TRENDING_LIMITS.likes ||
    (post.replies ?? 0) >= TRENDING_LIMITS.replies ||
    (post.supportTotal ?? 0) >= TRENDING_LIMITS.supportTotal
  );
}

function scoreTrendingPost(post: FeedPost, boostedAuthorIds: Set<string> = new Set()) {
  const createdAt =
    post.createdAt instanceof Date
      ? post.createdAt.getTime()
      : new Date(post.createdAt).getTime();
  const ageHours = Number.isFinite(createdAt)
    ? Math.max(0, (Date.now() - createdAt) / 3_600_000)
    : 999;
  const recencyScore = Math.max(0, 48 - ageHours);
  const boostScore = boostedAuthorIds.has(post.authorId) ? 80 : 0;
  const supportScore = (post.supportTotal ?? 0) * 10 + (post.supportCount ?? 0) * 6;
  const engagementScore = likesCount(post) * 4 + (post.replies ?? 0) * 8;

  return boostScore + supportScore + engagementScore + recencyScore;
}

export async function listFeedPosts({
  viewerId = "",
  authorId,
  cursor,
  limit = 20,
  source,
  request,
  communityId,
}: {
  viewerId?: string;
  authorId?: string | null;
  cursor?: string | null;
  limit?: number | null;
  source?: string | null;
  request?: Request;
  communityId?: string | null;
}) {
  const safeLimit = Math.min(Math.max(Number(limit ?? 20) || 20, 1), 40);
  const feedSource = resolveFeedSource(source);
  const safeViewerId = cleanText(viewerId, 160);
  const auth = safeViewerId ? await requireApprovedUser(request, safeViewerId) : null;
  const effectiveViewerId = auth?.uid ?? "";
  const safeCommunityId = communityId ? normalizeCommunityId(communityId) : "";
  if (communityId && !safeCommunityId) {
    throw new ApiError("Gecersiz topluluk parametresi.", 400);
  }

  if (!hasMongoConfig()) {
    const followingIds = Array.from(localFollows)
      .filter((key) => key.startsWith(`${effectiveViewerId}:`))
      .map((key) => key.split(":")[1])
      .filter(Boolean);
    const boostedAuthorIds = new Set<string>();
    const filteredPosts = safeCommunityId
      ? localPosts.filter((post) => post.communityId === safeCommunityId)
      : authorId
        ? localPosts.filter((post) => post.authorId === authorId)
        : feedSource === "following"
          ? localPosts.filter((post) => followingIds.includes(post.authorId))
          : localPosts.filter((post) => !post.communityId);
    const visiblePool =
      feedSource === "trending" && !authorId && !safeCommunityId
        ? filteredPosts.filter((post) => isTrendingPost(post, boostedAuthorIds))
        : filteredPosts;
    const sortedPosts = visiblePool.sort((first, second) => {
      if (feedSource === "trending") {
        const scoreDiff =
          scoreTrendingPost(second, boostedAuthorIds) -
          scoreTrendingPost(first, boostedAuthorIds);
        if (scoreDiff !== 0) return scoreDiff;
      }
      return second.createdAt.getTime() - first.createdAt.getTime();
    });
    const cursorDate = cursor ? new Date(cursor) : null;
    const visiblePosts =
      cursorDate && !Number.isNaN(cursorDate.getTime())
        ? sortedPosts.filter((post) => post.createdAt < cursorDate)
        : sortedPosts;
    const pagePosts = visiblePosts.slice(0, safeLimit);

    return {
      configured: false,
      posts: pagePosts.map((post) =>
        serializeFeedPost(post, effectiveViewerId, false, new Set(followingIds)),
      ),
      nextCursor:
        visiblePosts.length > safeLimit
          ? pagePosts[pagePosts.length - 1]?.createdAt.toISOString()
          : null,
    };
  }

  const cacheKey = `feed:list:${JSON.stringify({
    viewerId: effectiveViewerId,
    authorId: authorId ?? "",
    cursor: cursor ?? "",
    limit: safeLimit,
    source: feedSource,
    communityId: safeCommunityId,
  })}`;

  return cacheJson(cacheKey, 15, async () => {
    let db: Db;
    try {
      db = await getMongoDb();
    } catch (error) {
      if (!isTransientMongoError(error)) throw error;
      // Mongo/Atlas gecici olarak cevap vermediginde feed endpoint'ini 30 sn
      // bekletmek yerine hizli, bos ve retry edilebilir bir cevap donduruyoruz.
      return {
        configured: false,
        transient: true,
        posts: [],
        nextCursor: null,
      };
    }
    const followingIds = effectiveViewerId
      ? await getFollowingIds(db, effectiveViewerId)
      : [];
    const filter: Record<string, unknown> = {};
    let boostedAuthorIds = new Set<string>();
    if (safeCommunityId) {
      filter.communityId = safeCommunityId;
    } else if (!authorId) {
      filter.$or = [
        { communityId: { $exists: false } },
        { communityId: null },
        { communityId: "" },
      ];
    }
    if (authorId) {
      filter.authorId = authorId;
    }
    if (!authorId && !safeCommunityId && feedSource === "following") {
      if (!effectiveViewerId || followingIds.length === 0) {
        return {
          configured: true,
          posts: [],
          nextCursor: null,
        };
      }
      filter.authorId = { $in: followingIds };
    }
    if (!authorId && !safeCommunityId && feedSource === "trending") {
      const boostedProfiles = await db
        .collection<ProfileDisplay>("profiles")
        .find(
          {
            $or: [
              { feedBoostExpiresAt: { $gt: new Date().toISOString() } },
              { profileBoostExpiresAt: { $gt: new Date().toISOString() } },
              { boostExpiresAt: { $gt: new Date().toISOString() } },
            ],
            isBanned: { $ne: true },
          },
          { projection: { uid: 1 } },
        )
        .maxTimeMS(1200)
        .toArray();
      boostedAuthorIds = new Set(boostedProfiles.map((profile) => profile.uid));
      filter.$or = [
        { supportTotal: { $gte: TRENDING_LIMITS.supportTotal } },
        { supportCount: { $gte: 1 } },
        { replies: { $gte: TRENDING_LIMITS.replies } },
        { [`likes.${TRENDING_LIMITS.likes - 1}`]: { $exists: true } },
        ...(boostedAuthorIds.size
          ? [{ authorId: { $in: Array.from(boostedAuthorIds) } }]
          : []),
      ];
    }
    if (cursor) {
      const cursorDate = new Date(cursor);
      if (!Number.isNaN(cursorDate.getTime())) {
        filter.createdAt = { $lt: cursorDate };
      }
    }

    const candidateLimit =
      feedSource === "trending" && !authorId && !safeCommunityId
        ? Math.min(safeLimit * 4, 80)
        : safeLimit + 1;
    const posts = await db
      .collection<FeedPost>("feed_posts")
      .find(filter, { projection: FEED_LIST_PROJECTION })
      .sort(
        feedSource === "trending" && !authorId && !safeCommunityId
          ? { supportTotal: -1, supportCount: -1, replies: -1, createdAt: -1 }
          : { createdAt: -1 },
      )
      .limit(candidateLimit)
      .maxTimeMS(3000)
      .toArray();
    const rankedPosts =
      feedSource === "trending" && !authorId && !safeCommunityId
        ? posts
            .filter((post) => isTrendingPost(post, boostedAuthorIds))
            .sort((first, second) => {
              const scoreDiff =
                scoreTrendingPost(second, boostedAuthorIds) -
                scoreTrendingPost(first, boostedAuthorIds);
              if (scoreDiff !== 0) return scoreDiff;
              return second.createdAt.getTime() - first.createdAt.getTime();
            })
        : posts;
    const pagePosts = rankedPosts.slice(0, safeLimit);
    const authorIds = Array.from(new Set(pagePosts.map((post) => post.authorId)));
    const authorProfiles = authorIds.length
      ? await db
          .collection<ProfileDisplay>("profiles")
          .find({ uid: { $in: authorIds } }, { projection: AUTHOR_PROFILE_PROJECTION })
          .maxTimeMS(1800)
          .toArray()
      : [];
    const badgesByUid = await resolveEarnedBadgeIdsForProfiles(db, authorProfiles);
    const profilesById = new Map(
      authorProfiles.map((profile) => {
        const badges = badgesByUid.get(profile.uid) ?? getProfileBadges(profile);
        return [profile.uid, { ...profile, badge: badges[0] ?? profile.badge, badges }];
      }),
    );
    const followingSet = new Set(followingIds);
    return {
      configured: true,
      posts: pagePosts.map((post) =>
        serializeFeedPostForDisplay(
          post,
          effectiveViewerId,
          false,
          profilesById.get(post.authorId),
          followingSet,
        ),
      ),
      nextCursor:
        rankedPosts.length > safeLimit
          ? (pagePosts.at(-1)?.createdAt.toISOString() ?? null)
          : null,
    };
  });
}

export async function getFeedPost({
  id,
  viewerId = "",
  request,
}: {
  id: string;
  viewerId?: string;
  request?: Request;
}) {
  const safeViewerId = cleanText(viewerId, 160);
  const auth = safeViewerId ? await requireApprovedUser(request, safeViewerId) : null;
  const effectiveViewerId = auth?.uid ?? "";
  if (!hasMongoConfig()) {
    const followingIds = Array.from(localFollows)
      .filter((key) => key.startsWith(`${effectiveViewerId}:`))
      .map((key) => key.split(":")[1])
      .filter(Boolean);
    const post = localPosts.find(
      (item) => (item.id ?? `${item.authorId}:${item.createdAt.getTime()}`) === id,
    );
    return {
      configured: false,
      post: post
        ? serializeFeedPost(post, effectiveViewerId, true, new Set(followingIds))
        : null,
    };
  }

  if (!ObjectId.isValid(id)) throw new ApiError("Gecersiz post id.");
  return cacheJson(`feed:post:${id}:${effectiveViewerId}`, 20, async () => {
    const db = await getMongoDb();
    const followingSet = new Set(await getFollowingIds(db, effectiveViewerId));
    const post = await db
      .collection<FeedPost>("feed_posts")
      .findOne({ _id: new ObjectId(id) });

    return {
      configured: true,
      post: post
        ? await serializeMongoFeedPost(db, post, effectiveViewerId, true, followingSet)
        : null,
    };
  });
}
