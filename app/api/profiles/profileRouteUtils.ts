import type { Db, Filter } from "mongodb";
import { requireOwnerOnlyAdmin } from "../../../lib/admin/adminAuth";
import { isOwnerAdminEmail } from "../../../lib/admin/adminPolicy";
import { normalizeBadgeIds } from "../../../lib/badge/badges";
import { cleanPlainText } from "../../../lib/security/xss";
import { proxiedImageUrl } from "../../../lib/util/imageProxy";

export type SocialProfile = {
  uid: string;
  email?: string;
  displayName: string;
  username?: string;
  birthDate?: string;
  photoURL?: string;
  badge?: string;
  badges?: string[];
  requestedBadge?: string;
  requestedBadgeName?: string;
  role?: string;
  about?: string;
  isVerifiedAlevi?: boolean;
  verificationStatus?: "not_started" | "pending" | "approved" | "rejected";
  isBanned?: boolean;
  isAdmin?: boolean;
  tokenBalance?: number;
  supportBalance?: number;
  fireBalance?: number;
  walletId?: string;
  phoneNumber?: string;
  phoneVerifiedAt?: string;
  influencerApprovedAt?: string;
  bankAccount?: {
    accountHolder?: string;
    iban?: string;
  };
  creatorLinks?: {
    channelName?: string;
    primaryPlatform?: string;
    kickUsername?: string;
    twitchUsername?: string;
    youtubeUrl?: string;
    liveUrl?: string;
    note?: string;
  };
  creatorLanding?: {
    enabled?: boolean;
    show_support_feed?: boolean;
    theme?: "spotlight" | "neon" | "minimal";
    headline?: string;
    subheadline?: string;
    metaTitle?: string;
    metaIconUrl?: string;
    heroImageUrl?: string;
    heroGalleryUrls?: string[];
    accentColor?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    secondaryLabel?: string;
    secondaryUrl?: string;
    sections?: Array<{
      id: string;
      type: "text" | "image" | "link";
      title?: string;
      body?: string;
      imageUrl?: string;
      url?: string;
      label?: string;
    }>;
  };
  creatorModerators?: Array<{
    uid: string;
    displayName?: string;
    username?: string;
    photoURL?: string;
    addedAt?: Date | string;
    addedBy?: string;
  }>;
  studioModeratorFor?: Array<{
    creatorId: string;
    creatorName?: string;
    addedAt?: Date | string;
    addedBy?: string;
  }>;
  socialLinks?: {
    instagram?: string;
    x?: string;
  };
  boostExpiresAt?: string;
  createdAt: Date;
  updatedAt: Date;
};

export const localProfiles = new Map<string, SocialProfile>();
export const profilePayloadCache = new Map<
  string,
  {
    expiresAt: number;
    payload: {
      configured: boolean;
      profile: ReturnType<typeof serializeProfile> | null;
    };
  }
>();
export const PROFILE_PAYLOAD_TTL_MS = 10_000;
export const SENSITIVE_PROFILE_FIELDS = [
  "email",
  "birthDate",
  "phoneNumber",
  "phoneVerifiedAt",
  "tcIdentityLast4",
  "tcIdentityVerifiedAt",
  "influencerApprovedAt",
  "bankAccount",
  "walletId",
  "stripeConnectAccountId",
  "stripeConnect",
  "tcIdentityEncrypted",
] as const;

export function cleanText(value: unknown, maxLength = 240) {
  return cleanPlainText(value, maxLength);
}

export function cleanUsername(value: unknown) {
  const username = cleanText(value, 24)
    .toLocaleLowerCase("tr-TR")
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "");
  return username.length >= 3 ? username : "";
}

export function cleanBirthDate(value: unknown) {
  const raw = cleanText(value, 10);
  const date = raw ? new Date(`${raw}T00:00:00.000Z`) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function cleanPhoneNumber(value: unknown) {
  const phone = cleanText(value, 24).replace(/[^\d+]/g, "");
  return phone.length >= 10 ? phone : "";
}

export function cleanBadges(value: unknown, legacyBadge = "") {
  const source = Array.isArray(value) ? value : [];
  const badges = [legacyBadge, ...source]
    .map((item) => cleanText(item, 80))
    .filter(Boolean);
  return Array.from(new Set(badges)).slice(0, 32);
}

export function cleanCreatorLinks(value: unknown) {
  const input =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const channelName = cleanText(input.channelName, 100);
  const primaryPlatform = cleanText(input.primaryPlatform, 40);
  const kickUsername = cleanText(input.kickUsername, 80).replace(/^@+/, "");
  const twitchUsername = cleanText(input.twitchUsername, 80).replace(/^@+/, "");
  const youtubeUrl = cleanText(input.youtubeUrl, 300);
  const liveUrl = cleanText(input.liveUrl, 300);
  const note = cleanText(input.note, 500);
  return Object.fromEntries(
    Object.entries({
      channelName: channelName || undefined,
      primaryPlatform: primaryPlatform || undefined,
      kickUsername: kickUsername || undefined,
      twitchUsername: twitchUsername || undefined,
      youtubeUrl: youtubeUrl || undefined,
      liveUrl: liveUrl || undefined,
      note: note || undefined,
    }).filter(([, item]) => item !== undefined),
  ) as SocialProfile["creatorLinks"];
}

export function cleanPublicUrl(value: unknown) {
  const url = cleanText(value, 600);
  if (!url) return "";
  if (url.startsWith("/api/uploads?url=")) return url;
  try {
    const parsed = new URL(url);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.toString() : "";
  } catch {
    return "";
  }
}

export function cleanAccentColor(value: unknown) {
  const color = cleanText(value, 16);
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color.toLowerCase() : "";
}

export function cleanCreatorLanding(value: unknown) {
  const input =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const theme = cleanText(input.theme, 24);
  const headline = cleanText(input.headline, 90);
  const subheadline = cleanText(input.subheadline, 220);
  const metaTitle = cleanText(input.metaTitle, 70);
  const metaIconUrl = cleanPublicUrl(input.metaIconUrl);
  const heroImageUrl = cleanPublicUrl(input.heroImageUrl);
  const heroGalleryUrls = Array.isArray(input.heroGalleryUrls)
    ? Array.from(
        new Set(
          input.heroGalleryUrls.map((item) => cleanPublicUrl(item)).filter(Boolean),
        ),
      ).slice(0, 8)
    : undefined;
  const accentColor = cleanAccentColor(input.accentColor);
  const ctaLabel = cleanText(input.ctaLabel, 36);
  const ctaUrl = cleanPublicUrl(input.ctaUrl);
  const secondaryLabel = cleanText(input.secondaryLabel, 36);
  const secondaryUrl = cleanPublicUrl(input.secondaryUrl);
  const sections = Array.isArray(input.sections)
    ? input.sections
        .map((section, index) => {
          const source =
            typeof section === "object" && section !== null
              ? (section as Record<string, unknown>)
              : {};
          const type = cleanText(source.type, 20);
          const safeType = ["text", "image", "link"].includes(type) ? type : "text";
          return {
            id: cleanText(source.id, 40) || `section-${index + 1}`,
            type: safeType,
            title: cleanText(source.title, 70) || undefined,
            body: cleanText(source.body, 260) || undefined,
            imageUrl: cleanPublicUrl(source.imageUrl) || undefined,
            url: cleanPublicUrl(source.url) || undefined,
            label: cleanText(source.label, 36) || undefined,
          };
        })
        .filter(
          (section) => section.title || section.body || section.imageUrl || section.url,
        )
        .slice(0, 8)
    : undefined;
  return {
    enabled: input.enabled === false ? false : true,
    show_support_feed: input.show_support_feed === false ? false : true,
    theme: ["spotlight", "neon", "minimal"].includes(theme) ? theme : "spotlight",
    headline: headline || undefined,
    subheadline: subheadline || undefined,
    metaTitle: metaTitle || undefined,
    metaIconUrl: metaIconUrl || undefined,
    heroImageUrl: heroImageUrl || undefined,
    heroGalleryUrls: heroGalleryUrls?.length ? heroGalleryUrls : undefined,
    accentColor: accentColor || undefined,
    ctaLabel: ctaLabel || undefined,
    ctaUrl: ctaUrl || undefined,
    secondaryLabel: secondaryLabel || undefined,
    secondaryUrl: secondaryUrl || undefined,
    sections,
  } as SocialProfile["creatorLanding"];
}

export function cleanSocialHandle(value: unknown) {
  return cleanText(value, 80)
    .replace(/^https?:\/\/(www\.)?(instagram\.com|x\.com|twitter\.com)\//i, "")
    .replace(/^@+/, "")
    .replace(/\/+$/, "")
    .replace(/[^a-zA-Z0-9_.]/g, "");
}

export function cleanSocialLinks(value: unknown) {
  const input =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const instagram = cleanSocialHandle(input.instagram);
  const x = cleanSocialHandle(input.x);
  return Object.fromEntries(
    Object.entries({
      instagram: instagram || undefined,
      x: x || undefined,
    }).filter(([, item]) => item !== undefined),
  ) as SocialProfile["socialLinks"];
}

export function serializeBaseProfile(profile: SocialProfile) {
  const storedBadges = normalizeBadgeIds(profile.badge, profile.badges);
  const hasAdminGrant =
    isOwnerAdminEmail(profile.email) ||
    profile.isAdmin === true ||
    profile.role === "admin" ||
    profile.role === "owner";
  const systemBadges = normalizeBadgeIds(
    profile.isVerifiedAlevi === true || profile.verificationStatus === "approved"
      ? "alevi"
      : undefined,
    hasAdminGrant ? "admin" : undefined,
  );
  const visibleBadges =
    storedBadges.length > 0
      ? normalizeBadgeIds(storedBadges, systemBadges)
      : normalizeBadgeIds(
          profile.verificationStatus === "approved"
            ? profile.requestedBadge
            : undefined,
          systemBadges,
        );
  return {
    ...profile,
    photoURL: proxiedImageUrl(profile.photoURL) || profile.photoURL,
    isAdmin: hasAdminGrant,
    role: hasAdminGrant ? "admin" : profile.role,
    badge: visibleBadges[0] ?? profile.badge,
    badges: visibleBadges.length ? visibleBadges : undefined,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export function serializeProfile(profile: SocialProfile) {
  const serialized = serializeBaseProfile(profile) as Record<string, unknown>;
  for (const field of SENSITIVE_PROFILE_FIELDS) delete serialized[field];
  return {
    ...serialized,
    identityStatus: {
      phoneVerified: Boolean(profile.phoneVerifiedAt),
      influencerApproved: Boolean(profile.influencerApprovedAt),
    },
  };
}

export function serializeAdminProfile(profile: SocialProfile) {
  const serialized = serializeBaseProfile(profile) as Record<string, unknown>;
  for (const field of SENSITIVE_PROFILE_FIELDS) delete serialized[field];
  return serialized;
}

export function getCachedProfilePayload(uid: string) {
  const cached = profilePayloadCache.get(uid);
  if (!cached || cached.expiresAt <= Date.now()) {
    if (cached) profilePayloadCache.delete(uid);
    return null;
  }
  return cached.payload;
}

export function setCachedProfilePayload(
  uid: string,
  payload: {
    configured: boolean;
    profile: ReturnType<typeof serializeProfile> | null;
  },
) {
  profilePayloadCache.set(uid, {
    expiresAt: Date.now() + PROFILE_PAYLOAD_TTL_MS,
    payload,
  });
  if (profilePayloadCache.size > 500) {
    const firstKey = profilePayloadCache.keys().next().value;
    if (firstKey) profilePayloadCache.delete(firstKey);
  }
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

export const USER_DATA_FIELDS = [
  "uid",
  "userId",
  "actorId",
  "targetId",
  "senderId",
  "receiverId",
  "postAuthorId",
  "reporterId",
  "reportedUserId",
  "followerId",
  "followingId",
  "creatorId",
  "authorId",
  "createdBy",
  "metadata.uid",
  "metadata.userId",
  "metadata.actorId",
  "metadata.targetId",
  "metadata.senderId",
  "metadata.receiverId",
  "metadata.postAuthorId",
  "metadata.reporterId",
  "metadata.reportedUserId",
] as const;

export function userDataFilter(uid: string) {
  return {
    $or: USER_DATA_FIELDS.map((field) => ({ [field]: uid })),
  } as Filter<Record<string, unknown>>;
}

export async function deleteUserOwnedDocuments(db: Db, uid: string) {
  const collections = await db
    .listCollections({}, { nameOnly: true })
    .toArray()
    .catch(() => []);
  await Promise.allSettled(
    collections.map((collection) =>
      db.collection(collection.name).deleteMany(userDataFilter(uid)),
    ),
  );
}

export async function scrubUserFromSharedDocuments(db: Db, uid: string, now: Date) {
  await Promise.allSettled([
    db.collection("feed_posts").updateMany({ likes: uid }, {
      $pull: { likes: uid },
      $set: { updatedAt: now },
    } as any),
    db.collection("feed_posts").updateMany({ "comments.likes": uid }, {
      $pull: { "comments.$[].likes": uid },
      $set: { updatedAt: now },
    } as any),
    db.collection("feed_posts").updateMany({ "poll.options.votes": uid }, {
      $pull: { "poll.options.$[].votes": uid },
      $set: { updatedAt: now },
    } as any),
    db.collection("feed_posts").updateMany({ "comments.authorId": uid }, [
      {
        $set: {
          comments: {
            $filter: {
              input: { $ifNull: ["$comments", []] },
              as: "comment",
              cond: { $ne: ["$$comment.authorId", uid] },
            },
          },
          updatedAt: now,
        },
      },
      {
        $set: {
          replies: { $size: { $ifNull: ["$comments", []] } },
        },
      },
    ]),
  ]);
}

export function cleanPatch(body: Record<string, unknown>) {
  const displayName = cleanText(body.displayName, 80);
  const username = cleanUsername(body.username);
  const birthDate = cleanBirthDate(body.birthDate);
  const photoURL = cleanText(body.photoURL, 600);
  const badge = cleanText(body.badge, 80);
  const badges = cleanBadges(body.badges, badge);
  const requestedBadge = cleanText(body.requestedBadge, 80);
  const requestedBadgeName = cleanText(body.requestedBadgeName, 80);
  const creatorLinks = cleanCreatorLinks(body.creatorLinks);
  const creatorLanding = Object.prototype.hasOwnProperty.call(body, "creatorLanding")
    ? cleanCreatorLanding(body.creatorLanding)
    : undefined;
  const socialLinks = cleanSocialLinks(body.socialLinks);
  const role = cleanText(body.role, 24);
  const about = cleanText(body.about, 180);
  const email = cleanText(body.email, 160);
  const verificationStatus = cleanText(body.verificationStatus, 24);
  const isVerifiedAlevi =
    typeof body.isVerifiedAlevi === "boolean" ? body.isVerifiedAlevi : undefined;
  const isBanned = typeof body.isBanned === "boolean" ? body.isBanned : undefined;
  const isAdmin = typeof body.isAdmin === "boolean" ? body.isAdmin : undefined;
  const phoneNumber = cleanPhoneNumber(body.phoneNumber);
  const boostExpiresAtRaw = cleanText(body.boostExpiresAt, 60);
  const boostDate = boostExpiresAtRaw ? new Date(boostExpiresAtRaw) : null;
  const boostExpiresAt =
    boostDate && !Number.isNaN(boostDate.getTime())
      ? boostDate.toISOString()
      : undefined;

  return Object.fromEntries(
    Object.entries({
      email: email || undefined,
      displayName: displayName || undefined,
      username: username || undefined,
      birthDate: birthDate || undefined,
      photoURL: photoURL || undefined,
      badge: badge || undefined,
      badges: badges.length ? badges : undefined,
      requestedBadge: requestedBadge || undefined,
      requestedBadgeName: requestedBadgeName || undefined,
      creatorLinks:
        creatorLinks && Object.keys(creatorLinks).length ? creatorLinks : undefined,
      creatorLanding,
      socialLinks:
        socialLinks && Object.keys(socialLinks).length ? socialLinks : undefined,
      role: role || undefined,
      about,
      isVerifiedAlevi,
      verificationStatus: ["not_started", "pending", "approved", "rejected"].includes(
        verificationStatus,
      )
        ? verificationStatus
        : undefined,
      isBanned,
      isAdmin,
      phoneNumber: phoneNumber || undefined,
      boostExpiresAt,
      updatedAt: new Date(),
    }).filter(([, value]) => value !== undefined),
  ) as Partial<SocialProfile>;
}

export function wantsAdminGrant(body: Record<string, unknown> | null) {
  if (!body) return false;
  const badge = cleanText(body.badge, 80);
  const badges = cleanBadges(body.badges, badge);
  return (
    body.isAdmin === true ||
    cleanText(body.role, 24) === "admin" ||
    badge === "admin" ||
    badges.includes("admin")
  );
}

export async function enforceOwnerAdminPatch(
  request: Request,
  _uid: string,
  body: Record<string, unknown> | null,
  patch: Partial<SocialProfile>,
) {
  if (!wantsAdminGrant(body)) {
    return null;
  }

  const admin = await requireOwnerOnlyAdmin(request);
  if (!admin.ok) return admin.response;

  patch.isAdmin = true;
  patch.role = "admin";
  patch.badge = patch.badge || "admin";
  patch.badges = Array.from(new Set([...(patch.badges ?? []), "admin"]));
  return null;
}
