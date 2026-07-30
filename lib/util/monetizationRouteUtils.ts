import { type Db, type Filter } from "mongodb";
import { paidBadges, type BadgeDefinition } from "../badge/badges";
import { cacheJson } from "../cache/redis";
import { getMongoDb, hasMongoConfig } from "../db/mongodb";
import { createStripeCheckoutSession } from "../payment/stripe";
import { publicOriginFromRequest } from "../security/requestOrigin";
import { cleanPlainText } from "../security/xss";
import { createWalletId, isWalletId } from "../wallet/walletIds";

export type MonetizationProfile = {
  uid: string;
  displayName: string;
  role?: string;
  influencerApprovedAt?: string;
  tokenBalance?: number;
  supportBalance?: number;
  fireBalance?: number;
  walletId?: string;
  bankAccount?: {
    accountHolder?: string;
    iban?: string;
  };
  stripeConnectAccountId?: string;
  stripeConnect?: {
    payoutsEnabled?: boolean;
  };
  boostExpiresAt?: string;
  communityBoostExpiresAt?: string;
  profileBoostExpiresAt?: string;
  feedBoostExpiresAt?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PurchasePackageId = string;
export type TokenPackage = {
  id: string;
  title?: string;
  tokens: number;
  priceLabel: string;
  currency?: string;
  amountMinor?: number;
  paymentAccountId?: string;
  gatewayPriceId?: string;
  active?: boolean;
};
export type BadgeProduct = {
  id: string;
  name: string;
  price: string;
  currency?: string;
  amountMinor?: number;
  tone: BadgeDefinition["tone"];
  active?: boolean;
};
export type BoostConfig = {
  cost: number;
  durationMinutes: number;
};
export type MonetizationMaintenance = {
  enabled: boolean;
  message?: string;
};
export type MonetizationSettings = {
  tokenPackages: TokenPackage[];
  badgeProducts: BadgeProduct[];
  boost: BoostConfig;
  supportPresets: number[];
  maintenance: MonetizationMaintenance;
};

export const defaultBoostConfig: BoostConfig = {
  cost: 12,
  durationMinutes: 30,
};

export const defaultSupportPresets = [5, 10, 25, 50];

export const disabledMonetizationSettings: MonetizationSettings = {
  tokenPackages: [],
  badgeProducts: [],
  boost: {
    ...defaultBoostConfig,
  },
  supportPresets: defaultSupportPresets,
  maintenance: {
    enabled: true,
    message: "Odeme sistemi gecici olarak bakimda.",
  },
};

export function cleanText(value: unknown, maxLength = 120) {
  return cleanPlainText(value, maxLength);
}

export function sanitizeBalance(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

export function getBoostActive(boostExpiresAt?: string) {
  if (!boostExpiresAt) return false;
  const date = new Date(boostExpiresAt);
  return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
}

export function sanitizePackage(value: unknown): TokenPackage | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = cleanText(raw.id, 40);
  const title = cleanText(raw.title, 80);
  const tokens = sanitizeBalance(raw.tokens);
  const priceLabel = cleanText(raw.priceLabel, 40);
  const currency = cleanText(raw.currency, 8).toLocaleUpperCase("tr-TR") || "TRY";
  const amountMinor = sanitizeBalance(raw.amountMinor);
  const paymentAccountId = cleanText(raw.paymentAccountId, 120);
  const gatewayPriceId = cleanText(raw.gatewayPriceId, 120);
  const active = raw.active !== false;

  if (!id || tokens <= 0 || !priceLabel || !active) {
    return null;
  }

  return {
    id,
    title: title || undefined,
    tokens,
    priceLabel,
    currency,
    amountMinor,
    paymentAccountId: paymentAccountId || undefined,
    gatewayPriceId: gatewayPriceId || undefined,
    active,
  };
}

export function sanitizeBadgeProduct(value: unknown): BadgeProduct | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const id = cleanText(raw.id, 80)
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  const name = cleanText(raw.name, 80);
  const price = cleanText(raw.price, 40);
  const amountMinor = sanitizeBalance(raw.amountMinor);
  const currency = cleanText(raw.currency, 8).toLocaleUpperCase("tr-TR") || "TRY";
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
  if (!id || !name || !price || amountMinor <= 0 || raw.active === false) {
    return null;
  }
  return {
    id,
    name,
    price,
    amountMinor,
    currency,
    tone: allowedTones.includes(tone as BadgeDefinition["tone"])
      ? (tone as BadgeDefinition["tone"])
      : "blue",
    active: true,
  };
}

export function sanitizeBoostConfig(value: unknown): BoostConfig {
  if (!value || typeof value !== "object") return defaultBoostConfig;
  const raw = value as Record<string, unknown>;
  const cost = sanitizeBalance(raw.cost);
  const durationMinutes = sanitizeBalance(raw.durationMinutes);
  return {
    cost: cost > 0 ? cost : defaultBoostConfig.cost,
    durationMinutes:
      durationMinutes > 0 ? durationMinutes : defaultBoostConfig.durationMinutes,
  };
}

export function sanitizeMaintenanceConfig(value: unknown): MonetizationMaintenance {
  if (!value || typeof value !== "object") {
    return { enabled: false, message: "" };
  }
  const raw = value as Record<string, unknown>;
  return {
    enabled: raw.enabled === true,
    message: cleanText(raw.message, 180) || "Odeme sistemi gecici olarak bakimda.",
  };
}

export function sanitizeSupportPresets(value: unknown) {
  const presets = Array.isArray(value)
    ? value
        .map(sanitizeBalance)
        .filter((amount) => amount > 0 && amount <= 500)
        .slice(0, 6)
    : [];
  const unique = Array.from(new Set(presets)).sort((a, b) => a - b);
  return unique.length ? unique : defaultSupportPresets;
}

export function publicPackage(pack: TokenPackage) {
  return {
    id: pack.id,
    title: pack.title,
    tokens: pack.tokens,
    priceLabel: pack.priceLabel,
    currency: pack.currency,
  };
}

export function publicBadgeProduct(badge: BadgeProduct) {
  return {
    id: badge.id,
    name: badge.name,
    price: badge.price,
    currency: badge.currency,
    tone: badge.tone,
  };
}

export function getDefaultBadgeProducts(): BadgeProduct[] {
  return paidBadges.map((badge) => ({
    ...badge,
    active: true,
  }));
}

export async function ensureWalletId(db: Db, uid: string, displayName = "Meydan") {
  const profiles = db.collection<MonetizationProfile>("profiles");
  const current = await profiles.findOne({ uid }, { projection: { walletId: 1 } });
  if (isWalletId(current?.walletId)) return current.walletId;

  const walletId = createWalletId();
  const now = new Date();
  if (!current) {
    await profiles.updateOne(
      { uid },
      {
        $setOnInsert: {
          uid,
          displayName,
          walletId,
          tokenBalance: 0,
          supportBalance: 0,
          fireBalance: 0,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
    return walletId;
  }

  const walletIdFilter = current.walletId
    ? ({ uid, walletId: current.walletId } as Filter<MonetizationProfile>)
    : ({
        uid,
        $or: [{ walletId: { $exists: false } }, { walletId: "" }, { walletId: null }],
      } as Filter<MonetizationProfile>);
  const updated = await profiles.findOneAndUpdate(
    walletIdFilter,
    { $set: { walletId, updatedAt: now } },
    { returnDocument: "after", projection: { walletId: 1 } },
  );
  if (isWalletId(updated?.walletId)) return updated.walletId;

  const refreshed = await profiles.findOne({ uid }, { projection: { walletId: 1 } });
  return isWalletId(refreshed?.walletId) ? refreshed.walletId : walletId;
}

export async function getMonetizationSettings(): Promise<MonetizationSettings> {
  if (!hasMongoConfig()) return disabledMonetizationSettings;

  return cacheJson("monetization:settings:public", 120, async () => {
    const db = await getMongoDb();
    const stored = await db
      .collection("monetization_settings")
      .findOne({ key: "default" });
    const tokenPackages = Array.isArray(stored?.tokenPackages)
      ? stored.tokenPackages
          .map(sanitizePackage)
          .filter((item): item is TokenPackage => Boolean(item))
      : [];
    const badgeProducts = Array.isArray(stored?.badgeProducts)
      ? stored.badgeProducts
          .map(sanitizeBadgeProduct)
          .filter((item): item is BadgeProduct => Boolean(item))
      : getDefaultBadgeProducts();

    return {
      tokenPackages,
      badgeProducts,
      boost: sanitizeBoostConfig(stored?.boost),
      supportPresets: sanitizeSupportPresets(stored?.supportPresets),
      maintenance: sanitizeMaintenanceConfig(stored?.maintenance),
    };
  });
}

export async function createPaymentSession(input: {
  uid: string;
  displayName: string;
  selectedPackage: TokenPackage;
  request: Request;
}) {
  const { selectedPackage } = input;
  const amountMinor = sanitizeBalance(selectedPackage.amountMinor);
  if (amountMinor <= 0) {
    throw new Error("Paket Stripe tutari eksik.");
  }
  const origin = publicOriginFromRequest(input.request);
  const orderId = crypto.randomUUID();
  const session = await createStripeCheckoutSession({
    successUrl: `${origin}/store?payment=success&type=tokens&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/store?payment=cancelled&type=tokens`,
    clientReferenceId: input.uid,
    lineItem: {
      name: selectedPackage.title || `${selectedPackage.tokens} Fire`,
      description: "Meydan Fire paketi",
      amountMinor,
      currency: selectedPackage.currency ?? "TRY",
    },
    metadata: {
      purpose: "token_purchase",
      uid: input.uid,
      packageId: selectedPackage.id,
      tokens: selectedPackage.tokens,
      orderId,
    },
    idempotencyKey: `store:${input.uid}:${selectedPackage.id}:${orderId}`,
  });

  return {
    id: session.id,
    checkoutUrl: cleanText(session.url, 600),
    paid: false,
  };
}
