"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isOwnerAdminEmail } from "../lib/admin/adminPolicy";
import {
  clearStoredAuthToken,
  createLocalAuthUser,
  readStoredAuthUserData,
  setStoredAuthToken,
  writeStoredAuthUserData,
  type LocalAuthUser,
  type LocalAuthUserData,
} from "../lib/auth/localAuthClient";
import { normalizeBadgeIds } from "../lib/badge/badges";
import {
  trackGoogleAdsConversion,
  trackMarketingEvent,
} from "../lib/ga/marketingEvents";
import {
  PROFILE_LOAD_TIMEOUT_MS,
  clearCachedProfile,
  createFallbackProfile,
  ensureUserDocument,
  getAuthPhotoURL,
  hasAdminGrant,
  migrateLegacyProfileCaches,
  normalizeRole,
  normalizeVerification,
  readCachedProfile,
  syncMongoProfile,
  verifyAuthCaptcha,
  withTimeout,
  writeCachedProfile,
  type UserProfile,
} from "./authProfile";

export type { UserProfile, UserRole } from "./authProfile";

type AuthContextValue = {
  user: LocalAuthUser | null;
  profile: UserProfile | null;
  profileError: string;
  loading: boolean;
  authReady: boolean;
  register: (
    email: string,
    password: string,
    displayName: string,
    username: string,
    captchaToken?: string,
  ) => Promise<void>;
  login: (email: string, password: string, captchaToken?: string) => Promise<void>;
  socialLogin: (
    provider: "google" | "apple",
    captchaToken?: string,
    options?: { username?: string; intent?: "login" | "register" },
  ) => Promise<void>;
  logout: () => Promise<void>;
  submitVerificationForReview: () => Promise<void>;
  submitVerificationForReviewWithBadge: (input: {
    badgeId: string;
    badgeName: string;
  }) => Promise<void>;
  purchaseBadge: (badge: NonNullable<UserProfile["badge"]>) => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
type LocalAuthResponse = {
  token?: string;
  user?: LocalAuthUserData;
  error?: string;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LocalAuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    migrateLegacyProfileCaches();
  }, []);

  function applyFastAuthState(
    currentUser: LocalAuthUser,
    displayName = "",
    username = "",
  ) {
    const fallback = createFallbackProfile(currentUser, displayName);
    const cachedProfile = readCachedProfile(currentUser.uid);
    const isOwner = isOwnerAdminEmail(currentUser.email);
    const storedAdminGrant = hasAdminGrant(cachedProfile);
    const verification = normalizeVerification({
      ...fallback,
      ...cachedProfile,
    });
    const fastProfile: UserProfile = {
      ...fallback,
      ...cachedProfile,
      uid: currentUser.uid,
      email: cachedProfile?.email ?? currentUser.email ?? "",
      displayName: cachedProfile?.displayName || fallback.displayName,
      username: cachedProfile?.username || username || fallback.username,
      birthDate: cachedProfile?.birthDate,
      photoURL: getAuthPhotoURL(currentUser) ?? cachedProfile?.photoURL ?? undefined,
      isVerifiedAlevi: verification.isVerifiedAlevi,
      verificationStatus: verification.verificationStatus,
      isAdmin: isOwner || storedAdminGrant,
      role: normalizeRole(cachedProfile?.role, isOwner, storedAdminGrant),
      badge: cachedProfile?.badge,
      badges: normalizeBadgeIds(cachedProfile?.badge, cachedProfile?.badges),
      requestedBadge: cachedProfile?.requestedBadge,
      requestedBadgeName: cachedProfile?.requestedBadgeName,
      tokenBalance:
        typeof cachedProfile?.tokenBalance === "number"
          ? cachedProfile.tokenBalance
          : 0,
      supportBalance:
        typeof cachedProfile?.supportBalance === "number"
          ? cachedProfile.supportBalance
          : 0,
      fireBalance:
        typeof cachedProfile?.fireBalance === "number" ? cachedProfile.fireBalance : 0,
      bankAccount: cachedProfile?.bankAccount,
      creatorLinks: cachedProfile?.creatorLinks,
      creatorLanding: cachedProfile?.creatorLanding,
      creatorModerators: cachedProfile?.creatorModerators,
      studioModeratorFor: cachedProfile?.studioModeratorFor,
      boostExpiresAt:
        typeof cachedProfile?.boostExpiresAt === "string"
          ? cachedProfile.boostExpiresAt
          : undefined,
      phoneNumber: cachedProfile?.phoneNumber,
      phoneVerifiedAt: cachedProfile?.phoneVerifiedAt,
      influencerApprovedAt: cachedProfile?.influencerApprovedAt,
      stripeConnectAccountId: cachedProfile?.stripeConnectAccountId,
      stripeConnect: cachedProfile?.stripeConnect,
    };
    setUser(currentUser);
    setProfile(fastProfile);
    setProfileError("");
    return fastProfile;
  }

  async function loadProfile(currentUser: LocalAuthUser | null) {
    if (!currentUser) {
      setProfile(null);
      setProfileError("");
      return null;
    }

    try {
      const data = await withTimeout(
        ensureUserDocument(currentUser),
        PROFILE_LOAD_TIMEOUT_MS,
      );
      setProfile(data);
      setProfileError("");
      if (data) writeCachedProfile(data);
      return data;
    } catch (error) {
      const fallbackProfile = {
        ...createFallbackProfile(currentUser),
        ...readCachedProfile(currentUser.uid),
      };
      const isOwner = isOwnerAdminEmail(currentUser.email);
      const storedAdminGrant = hasAdminGrant(fallbackProfile);
      const verification = normalizeVerification(fallbackProfile);
      const fallback = {
        ...fallbackProfile,
        isVerifiedAlevi: verification.isVerifiedAlevi,
        verificationStatus: verification.verificationStatus,
        isAdmin: isOwner || storedAdminGrant,
        role: normalizeRole(fallbackProfile.role, isOwner, storedAdminGrant),
      };
      setProfile(fallback);
      setProfileError(
        error instanceof Error && error.message === "profile-load-timeout"
          ? ""
          : error instanceof Error
            ? error.message
            : "Profil yuklenemedi.",
      );
      return fallback;
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadLocalSession() {
      const cachedUser = readStoredAuthUserData();
      const token = cachedUser ? await createLocalAuthUser(cachedUser).getIdToken() : "";
      if (!token || !cachedUser) {
        setUser(null);
        setProfile(null);
        setProfileError("");
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const response = await fetch("/api/auth/local/me", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await response.json().catch(() => null)) as LocalAuthResponse | null;
        if (!response.ok || !data?.user) {
          clearStoredAuthToken();
          if (!cancelled) {
            setUser(null);
            setProfile(null);
            setProfileError("");
          }
          return;
        }
        const localUser = createLocalAuthUser(data.user);
        if (cancelled) return;
        applyFastAuthState(localUser);
        await loadProfile(localUser);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadLocalSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      profileError,
      loading,
      authReady: true,
      async register(email, password, displayName, username, captchaToken) {
        setLoading(true);
        try {
          await verifyAuthCaptcha(captchaToken);
          const response = await fetch("/api/auth/local/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password, displayName }),
          });
          const data = (await response.json().catch(() => null)) as
            | LocalAuthResponse
            | null;
          if (!response.ok || !data?.token || !data.user) {
            throw new Error(data?.error || "Hesap acilamadi.");
          }
          setStoredAuthToken(data.token);
          writeStoredAuthUserData(data.user);
          const localUser = createLocalAuthUser(data.user);
          const fastProfile = applyFastAuthState(
            localUser,
            displayName,
            username,
          );
          const syncResponse = await syncMongoProfile({
            ...fastProfile,
            username,
          });
          if (!syncResponse.ok) {
            const errorPayload = (await syncResponse.json().catch(() => null)) as {
              error?: string;
            } | null;
            throw new Error(errorPayload?.error || "Kullanici adi kaydedilemedi.");
          }
          await loadProfile(localUser);
          trackMarketingEvent("sign_up", { method: "email" });
          trackGoogleAdsConversion({ event_category: "auth", method: "email" });
        } finally {
          setLoading(false);
        }
      },
      async login(email, password, captchaToken) {
        setLoading(true);
        try {
          await verifyAuthCaptcha(captchaToken);
          const response = await fetch("/api/auth/local/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
          });
          const data = (await response.json().catch(() => null)) as
            | LocalAuthResponse
            | null;
          if (!response.ok || !data?.token || !data.user) {
            throw new Error(data?.error || "Giris basarisiz.");
          }
          setStoredAuthToken(data.token);
          writeStoredAuthUserData(data.user);
          const localUser = createLocalAuthUser(data.user);
          applyFastAuthState(localUser);
          await loadProfile(localUser);
          trackMarketingEvent("login", { method: "email" });
        } finally {
          setLoading(false);
        }
      },
      async socialLogin() {
        throw new Error("Sosyal giriş yerel auth geçişinde devre dışı.");
      },
      async logout() {
        const uid = user?.uid;
        clearStoredAuthToken();
        setUser(null);
        setProfile(null);
        clearCachedProfile(uid);
      },
      async submitVerificationForReview() {
        if (!user) throw new Error("Oturum bulunamadi.");
        const baseProfile = profile ?? createFallbackProfile(user);
        await syncMongoProfile({
          ...baseProfile,
          isVerifiedAlevi: false,
          verificationStatus: "pending",
          requestedBadge: "alevi",
          requestedBadgeName: "Alevi Onayli",
        });
        const pendingProfile = {
          ...baseProfile,
          isVerifiedAlevi: false,
          verificationStatus: "pending" as const,
          requestedBadge: "alevi",
          requestedBadgeName: "Alevi Onayli",
        };
        setProfile((current) => ({
          ...(current ?? baseProfile),
          isVerifiedAlevi: false,
          verificationStatus: "pending",
          requestedBadge: "alevi",
          requestedBadgeName: "Alevi Onayli",
        }));
        writeCachedProfile(pendingProfile);
        void syncMongoProfile(pendingProfile);
      },
      async submitVerificationForReviewWithBadge(input) {
        if (!user) throw new Error("Oturum bulunamadi.");
        const baseProfile = profile ?? createFallbackProfile(user);
        await syncMongoProfile({
          ...baseProfile,
          isVerifiedAlevi: false,
          verificationStatus: "pending",
          requestedBadge: input.badgeId,
          requestedBadgeName: input.badgeName,
        });
        const pendingProfile = {
          ...baseProfile,
          isVerifiedAlevi: false,
          verificationStatus: "pending" as const,
          requestedBadge: input.badgeId,
          requestedBadgeName: input.badgeName,
        };
        setProfile((current) => ({
          ...(current ?? baseProfile),
          isVerifiedAlevi: false,
          verificationStatus: "pending",
          requestedBadge: input.badgeId,
          requestedBadgeName: input.badgeName,
        }));
        writeCachedProfile(pendingProfile);
        void syncMongoProfile(pendingProfile);
      },
      async purchaseBadge(badge) {
        if (!user) throw new Error("Oturum bulunamadi.");
        const token = await user.getIdToken();
        const response = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "purchase_badge",
            uid: user.uid,
            email: user.email ?? profile?.email ?? "",
            displayName: profile?.displayName || user.email || "Meydan",
            badgeId: badge,
          }),
        });
        const data = (await response.json().catch(() => null)) as {
          checkoutUrl?: string;
          error?: string;
          code?: string;
        } | null;
        if (!response.ok || !data?.checkoutUrl) {
          const error = new Error(
            data?.error ?? "Stripe odemesi baslatilamadi.",
          ) as Error & { code?: string };
          error.code = data?.code;
          throw error;
        }
        trackMarketingEvent("begin_checkout", {
          item_id: badge,
          item_category: "badge",
        });
        window.location.assign(data.checkoutUrl);
      },
      async refreshProfile() {
        await loadProfile(user);
      },
    }),
    [loading, profile, profileError, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth AuthProvider icinde kullanilmali.");
  return value;
}
