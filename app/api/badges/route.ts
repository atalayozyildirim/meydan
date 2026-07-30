import { NextResponse } from "next/server";
import { requireOwnerAdmin } from "../../../lib/admin/adminAuth";
import type { BadgeDefinition } from "../../../lib/badge/badges";
import { cacheJson, deleteCacheByPrefix } from "../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../lib/db/mongodb";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../lib/security";
import { cleanPlainText } from "../../../lib/security/xss";

type StoredBadge = BadgeDefinition & {
  createdAt: Date;
  createdBy?: string;
};

const localBadges: StoredBadge[] = [];
const CUSTOM_BADGE_NAME_MAX_LENGTH = 32;

function cleanText(value: unknown, maxLength = 120) {
  return cleanPlainText(value, maxLength);
}

function slugify(value: string) {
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
    .slice(0, 48);
}

function serializeBadge(badge: StoredBadge) {
  return {
    ...badge,
    createdAt: badge.createdAt.toISOString(),
  };
}

export async function GET() {
  if (!hasMongoConfig()) {
    return NextResponse.json({
      configured: false,
      badges: localBadges.map(serializeBadge),
    });
  }

  const payload = await cacheJson("badges:list", 300, async () => {
    const db = await getMongoDb();
    const badges = await db
      .collection<StoredBadge>("badges")
      .find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    return {
      configured: true,
      badges: badges.map(serializeBadge),
    };
  });
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const rateLimited = checkRateLimit({
    key: `badge:create:${getClientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const name = cleanText(body?.name, CUSTOM_BADGE_NAME_MAX_LENGTH);
  const requestedId = cleanText(body?.id, 64);
  const tone = cleanText(body?.tone, 24);
  const createdBy = admin.uid;
  const allowedTones = [
    "gold",
    "mint",
    "rose",
    "blue",
    "violet",
    "cyan",
    "lime",
    "amber",
    "slate",
    "admin",
  ] as const;
  const safeTone = allowedTones.includes(tone as (typeof allowedTones)[number])
    ? (tone as BadgeDefinition["tone"])
    : "blue";
  const id = requestedId ? slugify(requestedId) : `custom-${slugify(name)}`;

  if (!name || id === "custom-" || id.length < 3) {
    return NextResponse.json({ error: "Rozet adi gerekli." }, { status: 400 });
  }

  const badge: StoredBadge = {
    id,
    name,
    tone: safeTone,
    createdAt: new Date(),
    createdBy: createdBy || undefined,
  };

  if (!hasMongoConfig()) {
    if (localBadges.some((item) => item.id === id)) {
      return NextResponse.json({ error: "Bu rozet zaten var." }, { status: 409 });
    }
    localBadges.unshift(badge);
    return NextResponse.json({
      configured: false,
      badge: serializeBadge(badge),
    });
  }

  const db = await getMongoDb();
  try {
    await db.collection<StoredBadge>("badges").insertOne(badge);
  } catch {
    return NextResponse.json({ error: "Bu rozet zaten var." }, { status: 409 });
  }

  await Promise.all([
    deleteCacheByPrefix("badges:"),
    deleteCacheByPrefix("profiles:"),
    deleteCacheByPrefix("feed:"),
  ]);
  return NextResponse.json({ configured: true, badge: serializeBadge(badge) });
}

export async function DELETE(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const securityResponse = rejectSuspiciousRequest(request, body);
  if (securityResponse) return securityResponse;

  const admin = await requireOwnerAdmin(request);
  if (!admin.ok) return admin.response;

  const id = slugify(cleanText(body?.id, 64));
  if (!id) {
    return NextResponse.json({ error: "Rozet id gerekli." }, { status: 400 });
  }

  const rateLimited = checkRateLimit({
    key: `badge:delete:${getClientIp(request)}:${admin.uid}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  if (!hasMongoConfig()) {
    const index = localBadges.findIndex((item) => item.id === id);
    if (index < 0) {
      return NextResponse.json({ error: "Rozet bulunamadi." }, { status: 404 });
    }
    localBadges.splice(index, 1);
    return NextResponse.json({ configured: false, ok: true });
  }

  const db = await getMongoDb();
  const result = await db.collection<StoredBadge>("badges").deleteOne({ id });
  if (result.deletedCount === 0) {
    return NextResponse.json({ error: "Rozet bulunamadi." }, { status: 404 });
  }
  const now = new Date();
  await Promise.all([
    db
      .collection("app_config")
      .updateMany(
        { applicationBadgeIds: id },
        { $pull: { applicationBadgeIds: id }, $set: { updatedAt: now } } as any,
      ),
    db
      .collection("monetization_settings")
      .updateMany(
        { "badgeProducts.id": id },
        { $pull: { badgeProducts: { id } }, $set: { updatedAt: now } } as any,
      ),
    db.collection("profiles").updateMany(
      { $or: [{ badge: id }, { badges: id }] },
      {
        $unset: { badge: "" },
        $pull: { badges: id },
        $set: { updatedAt: now },
      } as any,
    ),
    deleteCacheByPrefix("app-config:"),
    deleteCacheByPrefix("badges:"),
    deleteCacheByPrefix("profiles:"),
    deleteCacheByPrefix("feed:"),
    deleteCacheByPrefix("monetization:settings:"),
  ]);
  return NextResponse.json({ configured: true, ok: true });
}
