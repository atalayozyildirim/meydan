import {
  getStoredAuthToken,
  type LocalAuthUser,
} from "../lib/auth/localAuthClient";
import { isOwnerAdminEmail } from "../lib/admin/adminPolicy";
import { normalizeBadgeIds, type BadgeId } from "../lib/badge/badges";

export const PROFILE_CACHE_PREFIX = "meydan:user-profile:";
export const LEGACY_PROFILE_CACHE_PREFIX = "ehlidate:user-profile:";
export const PROFILE_LOAD_TIMEOUT_MS = 10000;
export const pendingProfileLoads = new Map<string, Promise<UserProfile>>();

export type UserRole = "user" | "influencer" | "moderator" | "admin";

export type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  username?: string;
  birthDate?: string;
  photoURL?: string;
  isVerifiedAlevi: boolean;
  verificationStatus: "not_started" | "pending" | "approved" | "rejected";
  isBanned: boolean;
  isAdmin: boolean;
  role: UserRole;
  tokenBalance?: number;
  supportBalance?: number;
  fireBalance?: number;
  phoneNumber?: string;
  phoneVerifiedAt?: string;
  influencerApprovedAt?: string;
  identityStatus?: {
    phoneVerified?: boolean;
    influencerApproved?: boolean;
  };
  stripeConnectAccountId?: string;
  stripeConnect?: {
    accountId?: string;
    chargesEnabled?: boolean;
    payoutsEnabled?: boolean;
    detailsSubmitted?: boolean;
    disabledReason?: string;
  };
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
    addedAt?: string;
  }>;
  studioModeratorFor?: Array<{
    creatorId: string;
    creatorName?: string;
    addedAt?: string;
  }>;
  socialLinks?: {
    instagram?: string;
    x?: string;
  };
  boostExpiresAt?: string;
  about?: string;
  badge?: BadgeId;
  badges?: BadgeId[];
  requestedBadge?: BadgeId;
  requestedBadgeName?: string;
  createdAt?: unknown;
};

export function getAuthPhotoURL(user: LocalAuthUser) {
  if (user.photoURL) return user.photoURL;
  const providerPhoto = user.providerData.find((item) => item?.photoURL)?.photoURL;
  if (providerPhoto) return providerPhoto;

  const reloadInfo = user.toJSON() as {
    reloadUserInfo?: {
      photoUrl?: string;
      photoURL?: string;
      providerUserInfo?: Array<{ photoUrl?: string; photoURL?: string }>;
    };
  };
  const tokenProviderPhoto = reloadInfo.reloadUserInfo?.providerUserInfo?.find(
    (item) => item.photoUrl || item.photoURL,
  );
  // Google/Apple bazen photoURL'i ana User alanina gec yaziyor; provider token
  // bilgisini de okuyarak DB sync'in bos foto ile profili ezmesini engelliyoruz.
  return (
    reloadInfo.reloadUserInfo?.photoUrl ??
    reloadInfo.reloadUserInfo?.photoURL ??
    tokenProviderPhoto?.photoUrl ??
    tokenProviderPhoto?.photoURL ??
    undefined
  );
}

export async function verifyAuthCaptcha(token?: string) {
  const response = await fetch("/api/auth/captcha", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  const data = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  if (!response.ok) throw new Error(data?.error ?? "Security verification failed.");
}

export function hasAdminGrant(value: Partial<UserProfile> | null | undefined) {
  const role = String(value?.role ?? "");
  return value?.isAdmin === true || role === "admin" || role === "owner";
}

export function normalizeRole(
  value: unknown,
  isOwner: boolean,
  hasStoredAdminGrant: boolean,
): UserRole {
  if (isOwner) return "admin";
  if (hasStoredAdminGrant) return "admin";
  if (value === "influencer") return "influencer";
  if (value === "moderator") return "moderator";
  return "user";
}

export function normalizeVerification(data: Partial<UserProfile>) {
  const verificationStatus =
    data.verificationStatus ?? (data.isVerifiedAlevi ? "approved" : "not_started");
  return {
    verificationStatus,
    isVerifiedAlevi: verificationStatus === "approved" || data.isVerifiedAlevi === true,
  };
}

export function createFallbackProfile(user: LocalAuthUser, displayName = ""): UserProfile {
  const isOwner = isOwnerAdminEmail(user.email);

  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName:
      displayName || user.displayName || user.email?.split("@")[0] || "Yeni uye",
    photoURL: getAuthPhotoURL(user),
    isVerifiedAlevi: false,
    verificationStatus: "not_started",
    isBanned: false,
    isAdmin: isOwner,
    role: isOwner ? "admin" : "user",
    tokenBalance: 0,
    fireBalance: 0,
  };
}

export function shouldSyncStoredProfile(
  stored: Partial<UserProfile>,
  normalized: UserProfile,
) {
  const storedBadges = Array.isArray(stored.badges)
    ? stored.badges.join("|")
    : (stored.badge ?? "");
  const nextBadges = Array.isArray(normalized.badges)
    ? normalized.badges.join("|")
    : (normalized.badge ?? "");
  return (
    stored.email !== normalized.email ||
    stored.displayName !== normalized.displayName ||
    stored.photoURL !== normalized.photoURL ||
    stored.isAdmin !== normalized.isAdmin ||
    stored.role !== normalized.role ||
    stored.isVerifiedAlevi !== normalized.isVerifiedAlevi ||
    stored.verificationStatus !== normalized.verificationStatus ||
    stored.isBanned !== normalized.isBanned ||
    stored.badge !== normalized.badge ||
    storedBadges !== nextBadges ||
    stored.requestedBadge !== normalized.requestedBadge ||
    stored.requestedBadgeName !== normalized.requestedBadgeName
  );
}

export async function loadUserDocument(user: LocalAuthUser, displayName = "") {
  const fallbackProfile = createFallbackProfile(user, displayName);
  const response = await fetch(
    `/api/profiles?uid=${encodeURIComponent(user.uid)}&fresh=1`,
    { cache: "no-store" },
  );
  const payload = (await response.json().catch(() => null)) as {
    profile?: Partial<UserProfile> | null;
  } | null;
  const data = payload?.profile;

  if (!response.ok || !data) {
    await syncMongoProfile(fallbackProfile);
    return fallbackProfile;
  }

  const isOwner = isOwnerAdminEmail(user.email);
  const storedAdminGrant = hasAdminGrant(data);
  const verification = normalizeVerification(data);
  const authPhotoURL = getAuthPhotoURL(user);
  const normalizedProfile: UserProfile = {
    uid: user.uid,
    email: user.email ?? "",
    displayName:
      data.displayName ??
      (displayName || user.displayName || user.email?.split("@")[0] || "Yeni uye"),
    username: data.username,
    birthDate: typeof data.birthDate === "string" ? data.birthDate : undefined,
    photoURL: authPhotoURL || data.photoURL,
    isVerifiedAlevi: verification.isVerifiedAlevi,
    verificationStatus: verification.verificationStatus,
    isBanned: data.isBanned ?? false,
    isAdmin: isOwner || storedAdminGrant,
    role: normalizeRole(data.role, isOwner, storedAdminGrant),
    about: data.about,
    badge: data.badge,
    badges: normalizeBadgeIds(data.badge, data.badges),
    requestedBadge:
      typeof data.requestedBadge === "string" ? data.requestedBadge : undefined,
    requestedBadgeName:
      typeof data.requestedBadgeName === "string"
        ? data.requestedBadgeName
        : undefined,
    tokenBalance: typeof data.tokenBalance === "number" ? data.tokenBalance : 0,
    supportBalance: typeof data.supportBalance === "number" ? data.supportBalance : 0,
    fireBalance: typeof data.fireBalance === "number" ? data.fireBalance : 0,
    phoneNumber: data.phoneNumber,
    phoneVerifiedAt:
      typeof data.phoneVerifiedAt === "string"
        ? data.phoneVerifiedAt
        : data.identityStatus?.phoneVerified
          ? "verified"
          : undefined,
    influencerApprovedAt:
      typeof data.influencerApprovedAt === "string"
        ? data.influencerApprovedAt
        : data.identityStatus?.influencerApproved
          ? "approved"
          : undefined,
    identityStatus: data.identityStatus,
    stripeConnectAccountId:
      typeof data.stripeConnectAccountId === "string"
        ? data.stripeConnectAccountId
        : undefined,
    stripeConnect: data.stripeConnect,
    bankAccount: data.bankAccount,
    creatorLinks: data.creatorLinks,
    creatorLanding: data.creatorLanding,
    creatorModerators: Array.isArray(data.creatorModerators)
      ? data.creatorModerators
      : undefined,
    studioModeratorFor: Array.isArray(data.studioModeratorFor)
      ? data.studioModeratorFor
      : undefined,
    socialLinks: data.socialLinks,
    boostExpiresAt:
      typeof data.boostExpiresAt === "string" ? data.boostExpiresAt : undefined,
    createdAt: data.createdAt,
  };

  if (shouldSyncStoredProfile(data, normalizedProfile)) {
    void syncMongoProfile(normalizedProfile);
  }
  return normalizedProfile;
}

export async function ensureUserDocument(user: LocalAuthUser, displayName = "") {
  const cacheKey = `${user.uid}:${displayName}`;
  const pending = pendingProfileLoads.get(cacheKey);
  if (pending) return pending;

  const promise = loadUserDocument(user, displayName).finally(() => {
    pendingProfileLoads.delete(cacheKey);
  });
  pendingProfileLoads.set(cacheKey, promise);
  return promise;
}

export async function syncMongoProfile(profile: UserProfile) {
  const photoURL = profile.photoURL?.trim();
  const hasAdminAccess = hasAdminGrant(profile) || isOwnerAdminEmail(profile.email);
  const badges = normalizeBadgeIds(profile.badge, profile.badges);
  const safeBadges = hasAdminAccess ? badges : badges.filter((item) => item !== "admin");
  const safeBadge =
    hasAdminAccess || profile.badge !== "admin" ? profile.badge : safeBadges[0];
  const token = getStoredAuthToken();
  return fetch("/api/profiles", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName || profile.email || "Meydan",
      username: profile.username ?? "",
      birthDate: profile.birthDate ?? "",
      // Bos photoURL gondermiyoruz; aksi halde sosyal giristen gelen mevcut
      // avatar DB'de yanlislikla kaybolmus gibi davranabiliyor.
      ...(photoURL ? { photoURL } : {}),
      badge: safeBadge,
      badges: safeBadges,
      role: hasAdminAccess ? "admin" : profile.role,
      about: profile.about ?? "",
      isVerifiedAlevi: profile.isVerifiedAlevi,
      verificationStatus: profile.verificationStatus,
      isBanned: profile.isBanned,
      isAdmin: hasAdminAccess,
      tokenBalance: profile.tokenBalance ?? 0,
      bankAccountHolder: profile.bankAccount?.accountHolder ?? "",
      bankIban: profile.bankAccount?.iban ?? "",
      creatorLinks: profile.creatorLinks,
      creatorLanding: profile.creatorLanding,
      socialLinks: profile.socialLinks,
      stripeConnectAccountId: profile.stripeConnectAccountId,
      stripeConnect: profile.stripeConnect,
      boostExpiresAt: profile.boostExpiresAt ?? "",
    }),
  });
}

export function getProfileCacheKey(uid: string) {
  return `${PROFILE_CACHE_PREFIX}${uid}`;
}

export function getLegacyProfileCacheKey(uid: string) {
  return `${LEGACY_PROFILE_CACHE_PREFIX}${uid}`;
}

export function migrateLegacyProfileCaches() {
  if (typeof window === "undefined") return;
  try {
    const keys = Array.from({ length: window.localStorage.length }, (_item, index) =>
      window.localStorage.key(index),
    ).filter((key): key is string =>
      Boolean(key?.startsWith(LEGACY_PROFILE_CACHE_PREFIX)),
    );

    keys.forEach((legacyKey) => {
      const uid = legacyKey.slice(LEGACY_PROFILE_CACHE_PREFIX.length);
      const nextKey = getProfileCacheKey(uid);
      const value = window.localStorage.getItem(legacyKey);
      if (value && !window.localStorage.getItem(nextKey)) {
        window.localStorage.setItem(nextKey, value);
      }
      window.localStorage.removeItem(legacyKey);
    });
  } catch {
    // Best effort migration for old localStorage namespaces.
  }
}

export function sanitizeCachedProfile(
  profile: Partial<UserProfile>,
): Partial<UserProfile> {
  const {
    birthDate: _birthDate,
    phoneNumber: _phoneNumber,
    phoneVerifiedAt: _phoneVerifiedAt,
    influencerApprovedAt: _influencerApprovedAt,
    bankAccount: _bankAccount,
    stripeConnect: _stripeConnect,
    stripeConnectAccountId: _stripeConnectAccountId,
    ...safeProfile
  } = profile;
  return safeProfile as Partial<UserProfile>;
}

export function readCachedProfile(uid: string) {
  if (typeof window === "undefined") return null;

  try {
    const cacheKey = getProfileCacheKey(uid);
    const legacyCacheKey = getLegacyProfileCacheKey(uid);
    const rawProfile =
      window.localStorage.getItem(cacheKey) ??
      window.localStorage.getItem(legacyCacheKey);
    if (!rawProfile) return null;
    if (!window.localStorage.getItem(cacheKey)) {
      window.localStorage.setItem(cacheKey, rawProfile);
    }
    window.localStorage.removeItem(legacyCacheKey);
    return sanitizeCachedProfile(JSON.parse(rawProfile) as Partial<UserProfile>);
  } catch {
    return null;
  }
}

export function writeCachedProfile(profile: UserProfile) {
  if (typeof window === "undefined") return;

  const { createdAt: _createdAt, ...cacheableProfile } = sanitizeCachedProfile(profile);
  try {
    window.localStorage.setItem(
      getProfileCacheKey(profile.uid),
      JSON.stringify(cacheableProfile),
    );
  } catch {
    // Cache is a speed-up only; auth must keep working without it.
  }
}

export function clearCachedProfile(uid?: string) {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.localStorage.removeItem(getProfileCacheKey(uid));
    window.localStorage.removeItem(getLegacyProfileCacheKey(uid));
  } catch {
    // Best effort cleanup.
  }
}

export function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      globalThis.setTimeout(() => reject(new Error("profile-load-timeout")), timeoutMs);
    }),
  ]);
}
