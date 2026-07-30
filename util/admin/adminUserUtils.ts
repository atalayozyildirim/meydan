import type { UserProfile } from "../../context/AuthContext";
import {
  type BadgeDefinition,
  getBadgeToneClass as getSharedBadgeToneClass,
  normalizeBadgeIds,
} from "../../lib/badge/badges";
import type { AdminStoreBadgeProduct, AdminStorePackage } from "./types";

export function getUserBadges(user: Partial<UserProfile>) {
  return normalizeBadgeIds(user.badge, user.badges);
}

export function getBadgeToneClass(id: string, extraBadges: BadgeDefinition[]) {
  return getSharedBadgeToneClass(id, extraBadges);
}

export function findManagedUser(
  users: UserProfile[],
  uid: string,
  fallback?: Partial<UserProfile>,
) {
  return (
    users.find((item) => item.uid === uid) ?? normalizeAdminUser({ uid, ...fallback })
  );
}

export function getUserSortTime(user: UserProfile) {
  const createdAt = user.createdAt as
    | { toMillis?: () => number; seconds?: number }
    | string
    | undefined;

  if (typeof createdAt === "string") return new Date(createdAt).getTime() || 0;
  if (typeof createdAt?.toMillis === "function") return createdAt.toMillis();
  if (typeof createdAt?.seconds === "number") return createdAt.seconds * 1000;
  return 0;
}

export function normalizeAdminUser(
  user: Partial<UserProfile> & { uid: string },
): UserProfile {
  const badgeRequest = user as Partial<UserProfile> & {
    requestedBadge?: string;
    requestedBadgeName?: string;
  };
  const role = user.role ?? (user.isAdmin ? "admin" : "user");
  const verificationStatus =
    user.verificationStatus ?? (user.isVerifiedAlevi ? "approved" : "not_started");
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName || user.email || "Meydan uyesi",
    photoURL: user.photoURL,
    isVerifiedAlevi: verificationStatus === "approved" || user.isVerifiedAlevi === true,
    verificationStatus,
    isBanned: user.isBanned ?? false,
    isAdmin: user.isAdmin ?? role === "admin",
    role,
    about: user.about,
    badge: user.badge,
    badges: normalizeBadgeIds(user.badge, user.badges),
    requestedBadge: badgeRequest.requestedBadge,
    requestedBadgeName: badgeRequest.requestedBadgeName,
    createdAt: user.createdAt,
  } as UserProfile;
}

export function withoutUndefined<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as Partial<T>;
}

export function sortUsers(users: UserProfile[]) {
  return [...users].sort(
    (first, second) => getUserSortTime(second) - getUserSortTime(first),
  );
}

export function isWaitingForApproval(user: UserProfile) {
  return (
    user.verificationStatus === "pending" && !user.isVerifiedAlevi && !user.isBanned
  );
}

export function mergeUsers(
  current: UserProfile[],
  incoming: UserProfile[],
  preferIncoming = true,
) {
  const usersById = new Map<string, UserProfile>();
  for (const item of current) usersById.set(item.uid, item);
  for (const item of incoming) {
    const currentUser = usersById.get(item.uid);
    const nextUser = preferIncoming
      ? { ...(currentUser ?? item), ...item, uid: item.uid }
      : { ...item, ...(currentUser ?? {}), uid: item.uid };
    usersById.set(item.uid, normalizeAdminUser(nextUser));
  }
  return sortUsers(Array.from(usersById.values()));
}

export function createEmptyStorePackage(index: number): AdminStorePackage {
  const tokens = 25;
  return {
    id: `package-${index}`,
    title: `${tokens} Fire`,
    tokens,
    priceLabel: `${tokens} TL`,
    currency: "TRY",
    amountMinor: tokens * 100,
    paymentAccountId: "",
    gatewayPriceId: "",
    active: true,
  };
}

export function createEmptyStoreBadgeProduct(index: number): AdminStoreBadgeProduct {
  return {
    id: `custom-badge-${index}`,
    name: "Özel Rozet",
    price: "99 TL",
    currency: "TRY",
    amountMinor: 9900,
    tone: "blue",
    active: true,
  };
}
