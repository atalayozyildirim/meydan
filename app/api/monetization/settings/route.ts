import { NextResponse } from "next/server";
import { requireOwnerOnlyAdmin } from "../../../../lib/admin/adminAuth";
import { writeAuditLog } from "../../../../lib/admin/auditLog";
import type { BadgeDefinition } from "../../../../lib/badge/badges";
import { cacheJson, deleteCacheByPrefix } from "../../../../lib/cache/redis";
import { getMongoDb, hasMongoConfig } from "../../../../lib/db/mongodb";
import {
  checkRateLimit,
  getClientIp,
  rejectSuspiciousRequest,
} from "../../../../lib/security";
import { cleanPlainText } from "../../../../lib/security/xss";
import { defaultSupportPresets } from "../../../../lib/util/monetizationRouteUtils";

type StorePackage = {
  id: string;
  title?: string;
  tokens: number;
  priceLabel: string;
  currency: string;
  amountMinor: number;
  paymentAccountId?: string;
  gatewayPriceId?: string;
  active: boolean;
};

type StoreSettings = {
  tokenPackages: StorePackage[];
  badgeProducts: StoreBadgeProduct[];
  boost: {
    cost: number;
    durationMinutes: number;
  };
  supportPresets: number[];
  maintenance: {
    enabled: boolean;
    message?: string;
  };
};

type StoreBadgeProduct = {
  id: string;
  name: string;
  price: string;
  currency: string;
  amountMinor: number;
  tone: BadgeDefinition["tone"];
  active: boolean;
};

const defaultBoost = {
  cost: 12,
  durationMinutes: 30,
};

function cleanText(value: unknown, maxLength = 120) {
  return cleanPlainText(value, maxLength);
}

function cleanId(value: unknown) {
  return cleanText(value, 40)
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cleanPositiveInt(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.floor(number));
}

function sanitizeSupportPresets(value: unknown) {
  const presets = Array.isArray(value)
    ? value
        .map(cleanPositiveInt)
        .filter((amount) => amount > 0 && amount <= 500)
        .slice(0, 6)
    : [];
  const unique = Array.from(new Set(presets)).sort((a, b) => a - b);
  return unique.length ? unique : defaultSupportPresets;
}

function serializeDate(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

function sanitizePackage(value: unknown): StorePackage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = cleanId(raw.id);
  const tokens = cleanPositiveInt(raw.tokens);
  const amountMinor = cleanPositiveInt(raw.amountMinor) || tokens * 100;
  const priceLabel = cleanText(raw.priceLabel, 40) || `${tokens} TL`;
  if (!id || tokens <= 0 || amountMinor <= 0 || !priceLabel) return null;

  return {
    id,
    title: cleanText(raw.title, 80) || undefined,
    tokens,
    priceLabel,
    currency: cleanText(raw.currency, 8).toLocaleUpperCase("tr-TR") || "TRY",
    amountMinor,
    paymentAccountId: cleanText(raw.paymentAccountId, 120) || undefined,
    gatewayPriceId: cleanText(raw.gatewayPriceId, 120) || undefined,
    active: raw.active !== false,
  };
}

function sanitizeBadgeProduct(value: unknown): StoreBadgeProduct | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 80);
  const amountMinor = cleanPositiveInt(raw.amountMinor);
  const price = cleanText(raw.price, 40) || `${Math.round(amountMinor / 100)} TL`;
  const tone = cleanText(raw.tone, 24);
  const allowedTones: BadgeDefinition["tone"][] = [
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
  ];
  if (!id || !name || amountMinor <= 0 || !price) return null;
  return {
    id,
    name,
    price,
    currency: cleanText(raw.currency, 8).toLocaleUpperCase("tr-TR") || "TRY",
    amountMinor,
    tone: allowedTones.includes(tone as BadgeDefinition["tone"])
      ? (tone as BadgeDefinition["tone"])
      : "blue",
    active: raw.active !== false,
  };
}

function sanitizeSettings(value: unknown): StoreSettings {
  const raw =
    value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const packages = Array.isArray(raw.tokenPackages)
    ? raw.tokenPackages
        .map(sanitizePackage)
        .filter((item): item is StorePackage => Boolean(item))
        .slice(0, 20)
    : [];
  const badgeProducts = Array.isArray(raw.badgeProducts)
    ? raw.badgeProducts
        .map(sanitizeBadgeProduct)
        .filter((item): item is StoreBadgeProduct => Boolean(item))
        .slice(0, 40)
    : [];
  const boostRaw =
    raw.boost && typeof raw.boost === "object"
      ? (raw.boost as Record<string, unknown>)
      : {};
  const boostCost = cleanPositiveInt(boostRaw.cost);
  const boostDuration = cleanPositiveInt(boostRaw.durationMinutes);
  const maintenanceRaw =
    raw.maintenance && typeof raw.maintenance === "object"
      ? (raw.maintenance as Record<string, unknown>)
      : {};

  return {
    tokenPackages: packages,
    badgeProducts,
    boost: {
      cost: boostCost > 0 ? boostCost : defaultBoost.cost,
      durationMinutes: boostDuration > 0 ? boostDuration : defaultBoost.durationMinutes,
    },
    supportPresets: sanitizeSupportPresets(raw.supportPresets),
    maintenance: {
      enabled: maintenanceRaw.enabled === true,
      message:
        cleanText(maintenanceRaw.message, 180) ||
        "Odeme sistemi gecici olarak bakimda.",
    },
  };
}

export async function GET(request: Request) {
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Magaza ayarlari icin MongoDB gerekli." },
      { status: 503 },
    );
  }
  const admin = await requireOwnerOnlyAdmin(request);
  if (!admin.ok) return admin.response;

  const payload = await cacheJson("monetization:settings:default", 120, async () => {
    const db = await getMongoDb();
    const stored = await db
      .collection("monetization_settings")
      .findOne({ key: "default" });
    return {
      configured: true,
      settings: sanitizeSettings(stored ?? {}),
      updatedAt: serializeDate(stored?.updatedAt),
      updatedBy: stored?.updatedBy,
    };
  });
  return NextResponse.json(payload);
}

export async function PATCH(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const blocked = rejectSuspiciousRequest(request, body);
  if (blocked) return blocked;
  if (!hasMongoConfig()) {
    return NextResponse.json(
      { error: "Magaza ayarlari icin MongoDB gerekli." },
      { status: 503 },
    );
  }

  const admin = await requireOwnerOnlyAdmin(request);
  if (!admin.ok) return admin.response;
  const actorId = admin.uid;

  const rateLimited = checkRateLimit({
    key: `store-settings:${getClientIp(request)}:${actorId}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (rateLimited) return rateLimited;

  const settings = sanitizeSettings(body?.settings);
  const packageIds = new Set(settings.tokenPackages.map((item) => item.id));
  const badgeIds = new Set(settings.badgeProducts.map((item) => item.id));
  if (settings.tokenPackages.length === 0) {
    return NextResponse.json({ error: "En az bir paket gerekli." }, { status: 400 });
  }
  if (packageIds.size !== settings.tokenPackages.length) {
    return NextResponse.json(
      { error: "Paket id degerleri benzersiz olmali." },
      { status: 400 },
    );
  }
  if (badgeIds.size !== settings.badgeProducts.length) {
    return NextResponse.json(
      { error: "Rozet ürün id değerleri benzersiz olmalı." },
      { status: 400 },
    );
  }

  // Fiyat ve gateway alanlari sadece admin endpointinden yazilir. Public store
  // endpointi bunlari client'a dondurmez, satin alimda DB'deki degeri kullanir.
  const db = await getMongoDb();
  const now = new Date();
  await db.collection("monetization_settings").updateOne(
    { key: "default" },
    {
      $set: {
        key: "default",
        tokenPackages: settings.tokenPackages,
        badgeProducts: settings.badgeProducts,
        boost: settings.boost,
        supportPresets: settings.supportPresets,
        maintenance: settings.maintenance,
        updatedAt: now,
        updatedBy: actorId,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  await writeAuditLog({
    action: "store.settings_update",
    status: "success",
    actorId,
    request,
    metadata: {
      packages: settings.tokenPackages.map((item) => ({
        id: item.id,
        tokens: item.tokens,
        amountMinor: item.amountMinor,
        currency: item.currency,
        active: item.active,
        gatewayPriceId: item.gatewayPriceId,
      })),
      badgeProducts: settings.badgeProducts.map((item) => ({
        id: item.id,
        amountMinor: item.amountMinor,
        currency: item.currency,
        active: item.active,
      })),
      boost: settings.boost,
      supportPresets: settings.supportPresets,
      maintenance: settings.maintenance,
    },
  });

  await deleteCacheByPrefix("monetization:settings:");
  await deleteCacheByPrefix("fire:options:");
  return NextResponse.json({
    ok: true,
    settings,
    updatedAt: now.toISOString(),
    updatedBy: actorId,
  });
}
