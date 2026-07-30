import { getMongoDb } from "../../../lib/db/mongodb";
import { paidBadges, systemBadges } from "../../../lib/badge/badges";
import { cleanPlainText } from "../../../lib/security/xss";
import { getMonetizationSettings } from "../../../lib/util/monetizationRouteUtils";

export type CommunityDoc = {
  id: string;
  name: string;
  avatarUrl?: string;
  description?: string;
  creatorId: string;
  creatorName?: string;
  badgeId: string;
  memberCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CommunityMemberDoc = {
  communityId: string;
  uid: string;
  displayName?: string;
  joinedAt: Date;
};

export type ProfileDoc = {
  uid: string;
  displayName?: string;
  badge?: string;
  badges?: string[];
};

export const COMMUNITY_NAME_MAX_LENGTH = 30;
export const COMMUNITY_DESCRIPTION_MAX_LENGTH = 180;
export const COMMUNITY_AVATAR_URL_MAX_LENGTH = 700;
export const COMMUNITY_AVATAR_LOCAL_PREFIX = "/uploads/community/";

export function cleanText(value: unknown, maxLength = 160) {
  return cleanPlainText(value, maxLength);
}

export function isAllowedCommunityAvatarUrl(value: string) {
  if (!value) return false;
  if (value.startsWith(COMMUNITY_AVATAR_LOCAL_PREFIX)) return true;
  if (value.startsWith("/api/uploads?url=")) return true;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

export function isBoostActive(boostExpiresAt?: unknown) {
  if (typeof boostExpiresAt !== "string") return false;
  const date = new Date(boostExpiresAt);
  return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
}

export function sortCommunitiesForDiscovery(
  communities: CommunityDoc[],
  boostedCreatorIds: Set<string>,
) {
  return [...communities].sort((first, second) => {
    const boostDiff =
      Number(boostedCreatorIds.has(second.creatorId)) -
      Number(boostedCreatorIds.has(first.creatorId));
    if (boostDiff !== 0) return boostDiff;

    const memberDiff = (second.memberCount || 0) - (first.memberCount || 0);
    if (memberDiff !== 0) return memberDiff;

    return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
  });
}

export function slugify(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
}

function normalizeUniqueKey(value: string) {
  return value.trim().toLocaleLowerCase("tr-TR");
}

function badgeKeyCandidates(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return [];
  return Array.from(
    new Set(
      [normalizeUniqueKey(text), normalizeUniqueKey(slugify(text))].filter(Boolean),
    ),
  );
}

function addBadgeKeys(
  target: Map<string, string>,
  badge: { id?: unknown; name?: unknown },
) {
  const label =
    (typeof badge.name === "string" && badge.name.trim()) ||
    (typeof badge.id === "string" && badge.id.trim()) ||
    "rozet";
  [...badgeKeyCandidates(badge.id), ...badgeKeyCandidates(badge.name)].forEach(
    (key) => {
      if (!target.has(key)) target.set(key, label);
    },
  );
}

async function getReservedBadgeKeyMap() {
  const settings = await getMonetizationSettings();
  const reserved = new Map<string, string>();
  [...systemBadges, ...paidBadges, ...settings.badgeProducts].forEach((badge) =>
    addBadgeKeys(reserved, badge),
  );
  return reserved;
}

export async function findReservedCommunityBadgeConflict(name: string) {
  const attemptedKeys = badgeKeyCandidates(name);
  if (!attemptedKeys.length) return null;

  const db = await getMongoDb();
  const reserved = await getReservedBadgeKeyMap();
  const customBadges = await db
    .collection<{ id?: string; name?: string }>("badges")
    .find({}, { projection: { id: 1, name: 1 } })
    .toArray();
  customBadges.forEach((badge) => addBadgeKeys(reserved, badge));

  for (const key of attemptedKeys) {
    const conflict = reserved.get(key);
    if (conflict) return conflict;
  }
  return null;
}

export function serializeCommunity(
  community: CommunityDoc,
  joinedCommunityIds = new Set<string>(),
  boostedCreatorIds = new Set<string>(),
) {
  const avatarUrl =
    community.avatarUrl && isAllowedCommunityAvatarUrl(community.avatarUrl)
      ? community.avatarUrl
      : undefined;
  return {
    id: community.id,
    name: community.name,
    avatarUrl,
    description: community.description,
    creatorId: community.creatorId,
    creatorName: community.creatorName,
    badgeId: community.badgeId,
    memberCount: Math.max(0, Math.floor(Number(community.memberCount ?? 0))),
    joined: joinedCommunityIds.has(community.id),
    boosted: boostedCreatorIds.has(community.creatorId),
    createdAt: community.createdAt.toISOString(),
  };
}

export async function nextCommunityIdentity(name: string) {
  const db = await getMongoDb();
  const base = slugify(name) || "topluluk";
  const reservedBadgeKeys = await getReservedBadgeKeyMap();

  for (let suffix = 0; suffix < 25; suffix += 1) {
    const id = suffix === 0 ? base : `${base}-${suffix + 1}`;
    const badgeId = `community-${id}`;
    const badgeName =
      suffix === 0 ? `${name} topluluğu` : `${name} topluluğu ${suffix + 1}`;
    const exists = await db
      .collection<CommunityDoc>("communities")
      .findOne({ id }, { projection: { _id: 1 } });
    const badgeExists = await db
      .collection("badges")
      .findOne({ $or: [{ id: badgeId }, { name: badgeName }] }, { projection: { _id: 1 } });
    const badgeConflicts =
      badgeKeyCandidates(badgeId).some((key) => reservedBadgeKeys.has(key)) ||
      badgeKeyCandidates(badgeName).some((key) => reservedBadgeKeys.has(key));
    if (!exists && !badgeExists && !badgeConflicts) return { id, badgeId, badgeName };
  }
  const entropy = Math.random().toString(36).slice(2, 8);
  return {
    id: `${base}-${entropy}`,
    badgeId: `community-${base}-${entropy}`,
    badgeName: `${name} topluluğu ${entropy}`,
  };
}

export async function ensureCommunityBadge(input: {
  badgeId: string;
  name: string;
  createdBy: string;
  now: Date;
}) {
  const db = await getMongoDb();
  await db.collection("badges").updateOne(
    { id: input.badgeId },
    {
      $setOnInsert: {
        id: input.badgeId,
        name: input.name,
        tone: "cyan",
        createdAt: input.now,
        createdBy: input.createdBy,
      },
    },
    { upsert: true },
  );
}

export async function grantCommunityBadge(input: {
  uid: string;
  badgeId: string;
  displayName?: string;
}) {
  const db = await getMongoDb();
  const profile = await db
    .collection<ProfileDoc>("profiles")
    .findOne({ uid: input.uid }, { projection: { badge: 1, badges: 1 } });
  const update: Record<string, unknown> = {
    $addToSet: { badges: input.badgeId },
    $set: { updatedAt: new Date() },
  };
  if (!profile?.badge) {
    update.$set = {
      ...(update.$set as Record<string, unknown>),
      badge: input.badgeId,
    };
  }
  await db.collection("profiles").updateOne({ uid: input.uid }, update);
}

export async function joinCommunity(input: {
  community: CommunityDoc;
  uid: string;
  displayName?: string;
}) {
  const db = await getMongoDb();
  const now = new Date();
  const result = await db.collection<CommunityMemberDoc>("community_members").updateOne(
    { communityId: input.community.id, uid: input.uid },
    {
      $setOnInsert: {
        communityId: input.community.id,
        uid: input.uid,
        displayName: input.displayName,
        joinedAt: now,
      },
    },
    { upsert: true },
  );

  await grantCommunityBadge({
    uid: input.uid,
    badgeId: input.community.badgeId,
    displayName: input.displayName,
  });
  if (result.upsertedCount > 0) {
    await db
      .collection<CommunityDoc>("communities")
      .updateOne(
        { id: input.community.id },
        { $inc: { memberCount: 1 }, $set: { updatedAt: now } },
      );
  }
}
