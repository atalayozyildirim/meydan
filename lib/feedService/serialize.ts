import type { Db } from "mongodb";
import { resolveEarnedBadgeIds } from "../profile/profileBadges";
import { proxiedImageUrl } from "../util/imageProxy";
import { AUTHOR_PROFILE_PROJECTION, cleanText } from "./shared";
import { getPostSupportLeaderboard } from "./supportLeaderboard";
import type {
  FeedCommentQuote,
  FeedPost,
  ProfileDisplay,
  SerializedFeedPost,
} from "./types";

export function serializeFeedPost(
  post: FeedPost,
  viewerId = "",
  includeComments = true,
  viewerFollowingIds: Set<string> = new Set(),
): SerializedFeedPost {
  const likes = post.likes ?? [];
  const pollOptions = post.poll?.options ?? [];
  const totalVotes = pollOptions.reduce(
    (total, option) => total + (option.votes?.length ?? 0),
    0,
  );
  const viewerOption = viewerId
    ? pollOptions.find((option) => option.votes?.includes(viewerId))
    : undefined;
  const authorBadges = normalizeFeedBadges(post.authorBadge, post.authorBadges);
  const authorIsAdmin = post.authorIsAdmin === true || post.authorRole === "admin";

  return {
    id:
      post._id?.toString() ?? post.id ?? `${post.authorId}:${post.createdAt.getTime()}`,
    authorId: post.authorId,
    authorName: post.authorName,
    authorUsername: post.authorUsername,
    authorPhoto: proxiedImageUrl(post.authorPhoto) || post.authorPhoto,
    authorBadge: authorBadges[0] ?? post.authorBadge,
    authorBadges,
    authorRole: post.authorRole,
    authorIsAdmin,
    text: post.text,
    imageUrl: proxiedImageUrl(post.imageUrl) || post.imageUrl,
    spotifyPlaylist: post.spotifyPlaylist,
    quote: post.quote
      ? {
          ...post.quote,
          imageUrl: proxiedImageUrl(post.quote.imageUrl) || post.quote.imageUrl,
          createdAt: post.quote.createdAt?.toISOString(),
        }
      : undefined,
    poll: post.poll
      ? {
          question: post.poll.question,
          totalVotes,
          viewerOptionId: viewerOption?.id,
          options: pollOptions.map((option) => ({
            id: option.id,
            text: option.text,
            votes: option.votes?.length ?? 0,
          })),
        }
      : undefined,
    createdAt: post.createdAt.toISOString(),
    likes: likes.length,
    supportTotal: post.supportTotal ?? 0,
    supportCount: post.supportCount ?? 0,
    supportLeaderboard: serializeSupportLeaderboard(post),
    viewerFollowsAuthor: viewerFollowingIds.has(post.authorId),
    viewerReaction: likes.includes(viewerId) ? "like" : null,
    replies: post.replies,
    comments: includeComments
      ? (post.comments ?? []).map((comment) => ({
          ...comment,
          quote: serializeCommentQuote(comment.quote),
          likes: comment.likes?.length ?? 0,
          viewerReaction: viewerId && comment.likes?.includes(viewerId) ? "like" : null,
          createdAt: comment.createdAt.toISOString(),
          replies: (comment.replies ?? []).map((reply) => ({
            ...reply,
            quote: serializeCommentQuote(reply.quote),
            likes: reply.likes?.length ?? 0,
            viewerReaction: viewerId && reply.likes?.includes(viewerId) ? "like" : null,
            createdAt: reply.createdAt.toISOString(),
          })),
        }))
      : undefined,
    communityId: post.communityId || undefined,
  };
}

function serializeCommentQuote(quote?: FeedCommentQuote) {
  if (!quote) return undefined;
  return {
    ...quote,
    createdAt:
      quote.createdAt instanceof Date ? quote.createdAt.toISOString() : quote.createdAt,
  };
}

function serializeSupportLeaderboard(post: FeedPost) {
  if (!post.supportLeaderboard?.length) return undefined;
  return post.supportLeaderboard.map((leader) => ({
    ...leader,
    lastSupportedAt:
      leader.lastSupportedAt instanceof Date
        ? leader.lastSupportedAt.toISOString()
        : leader.lastSupportedAt,
  }));
}

export function isBoostActive(boostExpiresAt?: string) {
  if (!boostExpiresAt) return false;
  const date = new Date(boostExpiresAt);
  return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
}

export function normalizeFeedBadges(
  ...sources: Array<string | string[] | null | undefined>
) {
  const seen = new Set<string>();
  const badges: string[] = [];
  for (const source of sources) {
    const values = Array.isArray(source) ? source : source ? [source] : [];
    for (const value of values) {
      const badge = cleanText(value, 40);
      if (!badge || seen.has(badge)) continue;
      seen.add(badge);
      badges.push(badge);
    }
  }
  return badges;
}

export function getProfileBadges(profile?: ProfileDisplay) {
  if (!profile) return [];
  return normalizeFeedBadges(profile.badge, profile.badges);
}

export function applyAuthorProfile(post: FeedPost, profile?: ProfileDisplay): FeedPost {
  if (!profile) return post;

  // Post eski author bilgisini denormalize olarak tutar; ekranda ise güncel profil
  // bilgisi kullanılır. Böylece admin badge/fotoğraf değişiklikleri eski postlara da yansır.
  return {
    ...post,
    authorName: cleanText(profile.displayName, 80) || post.authorName,
    authorUsername: cleanText(profile.username, 24) || post.authorUsername,
    authorPhoto: cleanText(profile.photoURL, 600) || undefined,
    authorBadge: getProfileBadges(profile)[0] || post.authorBadge,
    authorBadges: getProfileBadges(profile).length
      ? getProfileBadges(profile)
      : normalizeFeedBadges(post.authorBadge, post.authorBadges),
    authorRole: cleanText(profile.role, 40) || post.authorRole,
    authorIsAdmin: profile.isAdmin === true || profile.role === "admin",
  };
}

export function serializeFeedPostForDisplay(
  post: FeedPost,
  viewerId = "",
  includeComments = true,
  profile?: ProfileDisplay,
  viewerFollowingIds: Set<string> = new Set(),
) {
  return {
    ...serializeFeedPost(
      applyAuthorProfile(post, profile),
      viewerId,
      includeComments,
      viewerFollowingIds,
    ),
    authorBoosted:
      isBoostActive(profile?.feedBoostExpiresAt) ||
      isBoostActive(profile?.profileBoostExpiresAt) ||
      isBoostActive(profile?.boostExpiresAt),
  };
}

async function getAuthorProfile(db: Db, authorId: string) {
  return db
    .collection<ProfileDisplay>("profiles")
    .findOne({ uid: authorId }, { projection: AUTHOR_PROFILE_PROJECTION });
}

export async function serializeMongoFeedPost(
  db: Db,
  post: FeedPost,
  viewerId = "",
  includeComments = true,
  viewerFollowingIds: Set<string> = new Set(),
) {
  const profile = await getAuthorProfile(db, post.authorId);
  const badges = profile
    ? await resolveEarnedBadgeIds(db, profile.uid, profile.badge, profile.badges)
    : [];
  const postWithLeaderboard = includeComments
    ? {
        ...post,
        supportLeaderboard: await getPostSupportLeaderboard(
          db,
          post._id?.toString() ?? post.id ?? "",
        ),
      }
    : post;
  return serializeFeedPostForDisplay(
    postWithLeaderboard,
    viewerId,
    includeComments,
    profile ? { ...profile, badge: badges[0] ?? profile.badge, badges } : undefined,
    viewerFollowingIds,
  );
}
