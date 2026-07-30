import type { Db } from "mongodb";
import { resolveEarnedBadgeIdsForProfiles } from "../profile/profileBadges";
import { proxiedImageUrl } from "../util/imageProxy";
import { cleanText } from "./shared";
import type { FeedSupportLeader, ProfileDisplay } from "./types";

type SupportLeaderRow = {
  supporterId?: string | null;
  supporterName?: string | null;
  amount: number;
  supportCount: number;
  topAmount: number;
  lastSupportedAt?: Date;
};

const SUPPORT_LEADER_LIMIT = 5;

export async function getPostSupportLeaderboard(
  db: Db,
  postId: string,
  limit = SUPPORT_LEADER_LIMIT,
): Promise<FeedSupportLeader[]> {
  const safePostId = cleanText(postId, 80);
  if (!safePostId) return [];

  const rows = await aggregateSupportRows(db, safePostId, limit);
  const profilesById = await getSupporterProfiles(db, rows);

  return rows.map((row) => buildSupportLeader(row, profilesById.get(row.supporterId ?? "")));
}

async function aggregateSupportRows(db: Db, postId: string, limit: number) {
  return db
    .collection("support_events")
    .aggregate<SupportLeaderRow>([
      { $match: { postId } },
      {
        $group: {
          _id: { $ifNull: ["$senderId", "$supporter_user_id"] },
          supporterId: { $first: { $ifNull: ["$senderId", "$supporter_user_id"] } },
          supporterName: { $first: { $ifNull: ["$senderName", "$supporter_name"] } },
          amount: { $sum: { $ifNull: ["$amount", "$amount_fire"] } },
          supportCount: { $sum: 1 },
          topAmount: { $max: { $ifNull: ["$amount", "$amount_fire"] } },
          lastSupportedAt: { $max: { $ifNull: ["$createdAt", "$created_at"] } },
        },
      },
      { $sort: { amount: -1, topAmount: -1, lastSupportedAt: -1 } },
      { $limit: Math.min(Math.max(limit, 1), SUPPORT_LEADER_LIMIT) },
    ])
    .maxTimeMS(1500)
    .toArray();
}

async function getSupporterProfiles(db: Db, rows: SupportLeaderRow[]) {
  const supporterIds = Array.from(
    new Set(rows.map((row) => cleanText(row.supporterId, 160)).filter(Boolean)),
  );
  if (supporterIds.length === 0) return new Map<string, ProfileDisplay>();

  const profiles = await db
    .collection<ProfileDisplay>("profiles")
    .find(
      { uid: { $in: supporterIds }, isBanned: { $ne: true } },
      {
        projection: {
          uid: 1,
          displayName: 1,
          username: 1,
          photoURL: 1,
          badge: 1,
          badges: 1,
          role: 1,
          isAdmin: 1,
        },
      },
    )
    .maxTimeMS(1500)
    .toArray();
  const badgesByUid = await resolveEarnedBadgeIdsForProfiles(db, profiles);

  return new Map(
    profiles.map((profile) => [
      profile.uid,
      { ...profile, badges: badgesByUid.get(profile.uid) ?? profile.badges },
    ]),
  );
}

function buildSupportLeader(
  row: SupportLeaderRow,
  profile?: ProfileDisplay,
): FeedSupportLeader {
  const supporterId = cleanText(row.supporterId, 160);
  const displayName =
    cleanText(profile?.displayName, 80) ||
    cleanText(row.supporterName, 80) ||
    "Anonim";

  return {
    supporterId: supporterId || undefined,
    displayName,
    username: cleanText(profile?.username, 80) || undefined,
    photoURL: proxiedImageUrl(profile?.photoURL) || profile?.photoURL,
    badges: profile?.badges ?? [],
    amount: Math.max(0, Math.floor(row.amount ?? 0)),
    supportCount: Math.max(0, Math.floor(row.supportCount ?? 0)),
    topAmount: Math.max(0, Math.floor(row.topAmount ?? 0)),
    lastSupportedAt: row.lastSupportedAt,
  };
}
