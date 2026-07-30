import { type Db } from "mongodb";
import { cacheJson } from "../cache/redis";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { resolveEarnedBadgeIdsForProfiles } from "../profile/profileBadges";
import { getProfileBadges } from "./serialize";
import {
  ApiError,
  AUTHOR_PROFILE_PROJECTION,
  cleanText,
  localFollows,
  localPosts,
} from "./shared";
import type { ProfileDisplay } from "./types";

export function getFollowKey(followerId: string, followingId: string) {
  return `${followerId}:${followingId}`;
}

export function isTransientMongoError(error: unknown) {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLocaleLowerCase("en-US");
  return (
    message.includes("server selection") ||
    message.includes("tlsv1 alert") ||
    message.includes("replicasetnoprimary") ||
    message.includes("network") ||
    message.includes("timed out")
  );
}

export async function getFollowingIds(db: Db, viewerId: string) {
  if (!viewerId) return [];
  const follows = await db
    .collection<{ followingId: string }>("user_follows")
    .find({ followerId: viewerId }, { projection: { _id: 0, followingId: 1 } })
    .limit(5000)
    .maxTimeMS(2000)
    .toArray();
  return follows.map((item) => item.followingId).filter(Boolean);
}

export async function listFollowingProfiles({
  viewerId,
  limit = 100,
}: {
  viewerId?: string | null;
  limit?: number | null;
}) {
  const safeViewerId = cleanText(viewerId, 160);
  const safeLimit = Math.min(Math.max(Number(limit ?? 100) || 100, 1), 200);
  if (!safeViewerId) throw new ApiError("Kullanici id gerekli.");

  if (!hasMongoConfig()) {
    const followingIds = Array.from(localFollows)
      .filter((key) => key.startsWith(`${safeViewerId}:`))
      .map((key) => key.split(":")[1])
      .filter(Boolean)
      .slice(0, safeLimit);
    const profiles = followingIds.map((uid) => {
      const post = localPosts.find((item) => item.authorId === uid);
      return {
        uid,
        displayName: post?.authorName || uid,
        photoURL: post?.authorPhoto,
        badge: post?.authorBadge,
        badges: post?.authorBadges ?? (post?.authorBadge ? [post.authorBadge] : []),
        role: post?.authorRole,
        isAdmin: post?.authorIsAdmin,
      };
    });
    return { configured: false, profiles };
  }

  const db = await getMongoDb();
  return cacheJson(`follows:following:${safeViewerId}:${safeLimit}`, 45, async () => {
    const follows = await db
      .collection<{ followingId: string; createdAt?: Date }>("user_follows")
      .find(
        { followerId: safeViewerId },
        { projection: { _id: 0, followingId: 1, createdAt: 1 } },
      )
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .maxTimeMS(1600)
      .toArray();

    const followedAtById = new Map(
      follows.map((follow) => [
        follow.followingId,
        follow.createdAt instanceof Date ? follow.createdAt.toISOString() : undefined,
      ]),
    );
    const userIds = follows.map((follow) => follow.followingId).filter(Boolean);
    const profiles = userIds.length
      ? await db
          .collection<ProfileDisplay & { username?: string }>("profiles")
          .find(
            { uid: { $in: userIds } },
            {
              projection: {
                ...AUTHOR_PROFILE_PROJECTION,
                username: 1,
              },
            },
          )
          .maxTimeMS(1600)
          .toArray()
      : [];
    const badgesByUid = await resolveEarnedBadgeIdsForProfiles(db, profiles);
    const profilesById = new Map(
      profiles.map((profile) => {
        const badges = badgesByUid.get(profile.uid) ?? getProfileBadges(profile);
        return [profile.uid, { ...profile, badge: badges[0] ?? profile.badge, badges }];
      }),
    );

    return {
      configured: true,
      profiles: userIds.map((uid) => {
        const profile = profilesById.get(uid);
        const badges = getProfileBadges(profile);
        return {
          uid,
          displayName: cleanText(profile?.displayName, 80) || uid,
          username: cleanText(profile?.username, 40) || undefined,
          photoURL: cleanText(profile?.photoURL, 600) || undefined,
          badge: badges[0],
          badges,
          role: cleanText(profile?.role, 40) || undefined,
          isAdmin:
            profile?.isAdmin === true ||
            profile?.role === "admin",
          followedAt: followedAtById.get(uid),
        };
      }),
    };
  });
}
