import type { Db } from "mongodb";
import { normalizeBadgeIds } from "../badge/badges";

function cleanText(value: unknown, maxLength = 80) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export async function resolveEarnedBadgeIds(
  db: Db,
  uid: string,
  legacyBadge?: string,
  storedBadges?: string[],
) {
  const [paidOrders, communityMemberships] = await Promise.all([
    db
      .collection<{ badgeId?: string }>("badge_orders")
      .find(
        {
          uid,
          status: "paid",
        },
        { projection: { _id: 0, badgeId: 1 } },
      )
      .limit(50)
      .maxTimeMS(1200)
      .toArray()
      .catch(() => []),
    db
      .collection<{ communityId?: string }>("community_members")
      .find({ uid }, { projection: { _id: 0, communityId: 1 } })
      .limit(100)
      .maxTimeMS(1200)
      .toArray()
      .catch(() => []),
  ]);
  const communityIds = Array.from(
    new Set(
      communityMemberships
        .map((membership) => cleanText(membership.communityId, 120))
        .filter(Boolean),
    ),
  );
  const communityBadges = communityIds.length
    ? await db
        .collection<{ id?: string; badgeId?: string }>("communities")
        .find(
          { id: { $in: communityIds } },
          { projection: { _id: 0, badgeId: 1 } },
        )
        .limit(100)
        .maxTimeMS(1200)
        .toArray()
        .catch(() => [])
    : [];

  return normalizeBadgeIds(
    legacyBadge,
    storedBadges,
    paidOrders.map((order) => cleanText(order.badgeId, 80)).filter(Boolean),
    communityBadges
      .map((community) => cleanText(community.badgeId, 80))
      .filter(Boolean),
  );
}

export async function resolveEarnedBadgeIdsForProfiles(
  db: Db,
  profiles: Array<{ uid?: string; badge?: string; badges?: string[] }>,
) {
  const uids = Array.from(
    new Set(profiles.map((profile) => cleanText(profile.uid, 160)).filter(Boolean)),
  );
  const [paidOrders, communityMemberships] = uids.length
    ? await Promise.all([
        db
          .collection<{ uid?: string; badgeId?: string }>("badge_orders")
          .find(
            { uid: { $in: uids }, status: "paid" },
            { projection: { _id: 0, uid: 1, badgeId: 1 } },
          )
          .limit(500)
          .maxTimeMS(1500)
          .toArray()
          .catch(() => []),
        db
          .collection<{ uid?: string; communityId?: string }>("community_members")
          .find(
            { uid: { $in: uids } },
            { projection: { _id: 0, uid: 1, communityId: 1 } },
          )
          .limit(1000)
          .maxTimeMS(1500)
          .toArray()
          .catch(() => []),
      ])
    : [[], []];
  const paidByUid = new Map<string, string[]>();
  for (const order of paidOrders) {
    const uid = cleanText(order.uid, 160);
    const badgeId = cleanText(order.badgeId, 80);
    if (!uid || !badgeId) continue;
    paidByUid.set(uid, [...(paidByUid.get(uid) ?? []), badgeId]);
  }
  const communityIds = Array.from(
    new Set(
      communityMemberships
        .map((membership) => cleanText(membership.communityId, 120))
        .filter(Boolean),
    ),
  );
  const communityBadges = communityIds.length
    ? await db
        .collection<{ id?: string; badgeId?: string }>("communities")
        .find(
          { id: { $in: communityIds } },
          { projection: { _id: 0, id: 1, badgeId: 1 } },
        )
        .limit(1000)
        .maxTimeMS(1500)
        .toArray()
        .catch(() => [])
    : [];
  const badgeByCommunityId = new Map(
    communityBadges
      .map((community) => [
        cleanText(community.id, 120),
        cleanText(community.badgeId, 80),
      ] as const)
      .filter(([id, badgeId]) => id && badgeId),
  );
  const communityBadgesByUid = new Map<string, string[]>();
  for (const membership of communityMemberships) {
    const uid = cleanText(membership.uid, 160);
    const communityId = cleanText(membership.communityId, 120);
    const badgeId = badgeByCommunityId.get(communityId);
    if (!uid || !badgeId) continue;
    communityBadgesByUid.set(uid, [
      ...(communityBadgesByUid.get(uid) ?? []),
      badgeId,
    ]);
  }

  return new Map(
    profiles.map((profile) => {
      const uid = cleanText(profile.uid, 160);
      return [
        uid,
        normalizeBadgeIds(
          profile.badge,
          profile.badges,
          paidByUid.get(uid),
          communityBadgesByUid.get(uid),
        ),
      ] as const;
    }),
  );
}

export function withPublicAdminBadge(input: {
  isAdmin?: boolean;
  role?: string;
  badges: string[];
}) {
  return input.isAdmin || input.role === "admin"
    ? normalizeBadgeIds("admin", input.badges)
    : input.badges;
}
