import { NextResponse } from "next/server";
import { requireOwnerOnlyAdmin } from "../../../lib/admin/adminAuth";
import {
  getBadgeName,
  getBadgeToneClass,
  paidBadges,
  systemBadges,
} from "../../../lib/badge/badges";
import { deleteCacheByPrefix } from "../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import { cleanPlainText } from "../../../lib/security/xss";

const CONFIG_ID = "public-feed";
const DEFAULT_FEED_LOVE_NOTE = "Bakması ne zormuş ah o güzel yüzüne";
const DEFAULT_APPLICATION_BADGE_IDS = ["alevi"];

type AppConfigDocument = {
  _id: string;
  feedLoveNote?: string;
  applicationBadgeIds?: string[];
  createdAt?: Date;
  updatedAt?: Date;
  updatedBy?: string;
};

type StoredBadge = {
  id: string;
  name: string;
  tone:
    | "gold"
    | "mint"
    | "rose"
    | "blue"
    | "violet"
    | "cyan"
    | "lime"
    | "amber"
    | "slate"
    | "admin";
};

function cleanText(value: unknown, maxLength = 220) {
  return cleanPlainText(value, maxLength);
}

function cleanBadgeIds(value: unknown) {
  const source = Array.isArray(value) ? value : [];
  return Array.from(
    new Set(
      source
        .map((item) => cleanText(item, 80))
        .filter((item) => item && item !== "admin")
        .slice(0, 24),
    ),
  );
}

async function readConfig() {
  const fallbackBadges = DEFAULT_APPLICATION_BADGE_IDS.map((id) => ({
    id,
    name: getBadgeName(id),
    tone: getBadgeToneClass(id),
  }));
  if (!hasMongoConfig()) {
    return {
      configured: false,
      feedLoveNote: DEFAULT_FEED_LOVE_NOTE,
      applicationBadgeIds: DEFAULT_APPLICATION_BADGE_IDS,
      applicationBadges: fallbackBadges,
    };
  }

  const db = await getMongoDb();
  const doc = await db
    .collection<AppConfigDocument>("app_config")
    .findOne(
      { _id: CONFIG_ID },
      { projection: { feedLoveNote: 1, applicationBadgeIds: 1 } },
    );
  const applicationBadgeIds =
    cleanBadgeIds(doc?.applicationBadgeIds).length > 0
      ? cleanBadgeIds(doc?.applicationBadgeIds)
      : DEFAULT_APPLICATION_BADGE_IDS;
  const staticBadges: StoredBadge[] = [...systemBadges, ...paidBadges]
    .filter((badge) => applicationBadgeIds.includes(badge.id))
    .map((badge) => ({ id: badge.id, name: badge.name, tone: badge.tone }));
  const staticIds = new Set(staticBadges.map((badge) => badge.id));
  const customIds = applicationBadgeIds.filter((id) => !staticIds.has(id));
  const customBadges = customIds.length
    ? await db
        .collection<StoredBadge>("badges")
        .find({ id: { $in: customIds } }, { projection: { id: 1, name: 1, tone: 1 } })
        .toArray()
        .then((badges) =>
          badges.map((badge) => ({
            id: badge.id,
            name: badge.name,
            tone: badge.tone,
          })),
        )
    : [];
  const byId = new Map(
    [...staticBadges, ...customBadges].map((badge) => [badge.id, badge]),
  );
  return {
    configured: true,
    feedLoveNote: cleanText(doc?.feedLoveNote, 180) || DEFAULT_FEED_LOVE_NOTE,
    applicationBadgeIds,
    applicationBadges: applicationBadgeIds
      .map((id) => byId.get(id))
      .filter((badge): badge is StoredBadge => Boolean(badge))
      .map((badge) => ({ id: badge.id, name: badge.name, tone: badge.tone })),
  };
}

export async function GET() {
  return NextResponse.json(await readConfig());
}

export async function PATCH(request: Request) {
  const admin = await requireOwnerOnlyAdmin(request);
  if (!admin.ok) return admin.response;

  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Ayar kaydetmek için MongoDB gerekli." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const feedLoveNote = cleanText(body?.feedLoveNote, 180) || DEFAULT_FEED_LOVE_NOTE;
  const applicationBadgeIds = cleanBadgeIds(body?.applicationBadgeIds);
  const db = await getMongoDb();
  await db.collection<AppConfigDocument>("app_config").updateOne(
    { _id: CONFIG_ID },
    {
      $set: {
        feedLoveNote,
        applicationBadgeIds:
          applicationBadgeIds.length > 0
            ? applicationBadgeIds
            : DEFAULT_APPLICATION_BADGE_IDS,
        updatedAt: new Date(),
        updatedBy: admin.uid,
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  );
  await deleteCacheByPrefix("app-config:");
  return NextResponse.json({
    configured: true,
    feedLoveNote,
    applicationBadgeIds:
      applicationBadgeIds.length > 0
        ? applicationBadgeIds
        : DEFAULT_APPLICATION_BADGE_IDS,
  });
}
