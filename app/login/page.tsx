"use client";

import { AlertCircle, LockKeyhole, Mail, Twitch, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import AuthCaptcha from "../../components/auth/AuthCaptcha";
import { AppleIcon, GoogleIcon, KickIcon } from "../../components/icon/LoginIcon";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { getAuthErrorMessage } from "../../lib/auth/authErrors";
import { isValidUsername, normalizeUsername } from "../../lib/profile/username";
import { isProfileApproved } from "../../lib/security/verification";

const PLATFORM_LOGIN_INTENT_KEY = "meydan:platform-login-intent";

function safeLocalPath(value: string | null, fallback: string) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function safeEmail(value: string | null) {
  const email = (value || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

export default function LoginPage() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const {
    login,
    socialLogin,
    user,
    profile,
    profileError,
    loading,
    authReady,
    refreshProfile,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [platformLoadingText, setPlatformLoadingText] = useState("");
  const [platformAuthCompleting, setPlatformAuthCompleting] = useState(false);
  const pendingPlatformAuthRef = useRef("");
  const needsUsername = Boolean(user && profile && !profile.username);

  async function startPlatformConnection(provider: "kick" | "twitch") {
    if (!user) return;
    const token = await user.getIdToken().catch(() => "");
    if (!token) {
      setError(t("auth.login.systemError"));
      return;
    }
    const returnTo = `/broadcaster?platform=${provider}`;
    window.location.assign(
      `/api/platform-connections/${provider}/start?uid=${encodeURIComponent(
        user.uid,
      )}&token=${encodeURIComponent(token)}&returnTo=${encodeURIComponent(returnTo)}`,
    );
  }

  useEffect(() => {
    if (loading || !authReady || !user || !profile) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("platformAuth") === "true") {
      return;
    }
    const pendingProvider =
      params.get("oauthProvider") ||
      window.localStorage.getItem(PLATFORM_LOGIN_INTENT_KEY);
    if (pendingProvider === "kick" || pendingProvider === "twitch") {
      window.localStorage.removeItem(PLATFORM_LOGIN_INTENT_KEY);
      void startPlatformConnection(pendingProvider);
      return;
    }
    if (!profile.username) {
      setUsername(normalizeUsername(profile.displayName || user.email || ""));
      return;
    }
    router.replace(
      profile?.isBanned
        ? "/banned"
        : isProfileApproved(profile)
          ? safeLocalPath(params.get("next"), "/feed")
          : "/test",
    );
  }, [authReady, loading, profile, router, user]);

  useEffect(() => {
    if (loading || !authReady || !user || !profile || platformAuthCompleting) return;
    const params = new URLSearchParams(window.location.search);
    const provider = params.get("provider") || "";
    const tempKey = params.get("tempKey") || "";
    const pendingRef = pendingPlatformAuthRef.current;
    if (params.get("platformAuth") !== "true" || !tempKey) return;
    if (provider !== "kick" && provider !== "twitch") return;
    if (pendingRef === tempKey) return;
    const currentUser = user;
    const currentProfile = profile;

    async function confirmExistingSessionPlatformAuth() {
      pendingPlatformAuthRef.current = tempKey;
      window.localStorage.removeItem(PLATFORM_LOGIN_INTENT_KEY);
      setPlatformAuthCompleting(true);
      setSubmitting(true);
      setError("");
      setPlatformLoadingText(`${provider.toUpperCase()} connection is completing...`);
      try {
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/platform-connections/confirm-pending", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ tempKey }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(
            errData?.error || "Platform connection could not be verified.",
          );
        }
        router.replace(
          safeLocalPath(
            params.get("next"),
            currentProfile.isBanned
              ? "/banned"
              : isProfileApproved(currentProfile)
                ? "/feed"
                : "/test",
          ),
        );
      } catch (err: any) {
        pendingPlatformAuthRef.current = "";
        setError(err.message || "Platform connection could not be completed.");
      } finally {
        setSubmitting(false);
        setPlatformLoadingText("");
        setPlatformAuthCompleting(false);
      }
    }

    void confirmExistingSessionPlatformAuth();
  }, [authReady, loading, platformAuthCompleting, profile, router, user]);

  useEffect(() => {
    if (loading || !authReady || user) return;
    const params = new URLSearchParams(window.location.search);
    const platformAuth = params.get("platformAuth");
    if (platformAuth !== "true") return;

    const provider = params.get("provider") || "";
    const providerUserId = params.get("providerUserId") || "";
    const tempKey = params.get("tempKey") || "";
    const providerEmail = safeEmail(params.get("email"));
    if (!provider || !providerUserId || !tempKey) return;
    if (pendingPlatformAuthRef.current === tempKey) return;

    const platformEmail = providerEmail || `${provider}_${providerUserId}@meydan.world`;

    async function runPlatformAuth() {
      pendingPlatformAuthRef.current = tempKey;
      setPlatformAuthCompleting(true);
      window.localStorage.removeItem(PLATFORM_LOGIN_INTENT_KEY);
      setSubmitting(true);
      setError("");
      setPlatformLoadingText(`Signing in with ${provider.toUpperCase()}...`);
      try {
        throw new Error(
          `${provider.toUpperCase()} giriş akışı yerel auth geçişinde devre dışı.`,
        );
      } catch (err: any) {
        console.error("Platform auth error:", err);
        pendingPlatformAuthRef.current = "";
        setEmail(providerEmail || platformEmail);
        setError(err.message || "Platform girişi şu an devre dışı.");
      } finally {
        setSubmitting(false);
        setPlatformLoadingText("");
        setPlatformAuthCompleting(false);
      }
    }

    void runPlatformAuth();
  }, [authReady, loading, router, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password, captchaToken);
    } catch (caught) {
      setError(getAuthErrorMessage(caught, locale));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUsernameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !profile) return;
    const cleanUsername = normalizeUsername(username);
    setError("");
    if (!isValidUsername(cleanUsername)) {
      setError("Kullanici adi en az 3 karakter olmali ve harf/rakam/_ icermeli.");
      return;
    }
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/profiles", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          uid: user.uid,
          email: profile.email || user.email || "",
          displayName:
            profile.displayName || user.displayName || user.email || "Meydan",
          username: cleanUsername,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error || "Kullanici adi kaydedilemedi.");
      }
      await refreshProfile();
      const params = new URLSearchParams(window.location.search);
      router.replace(
        profile.isBanned
          ? "/banned"
          : isProfileApproved(profile)
            ? safeLocalPath(params.get("next"), "/feed")
            : "/test",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : getAuthErrorMessage(caught, locale),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSocialLogin(provider: "google" | "apple") {
    setError("");
    setSubmitting(true);
    try {
      await socialLogin(provider, captchaToken, { intent: "login" });
    } catch (caught) {
      setError(getAuthErrorMessage(caught, locale));
    } finally {
      setSubmitting(false);
    }
  }

  function handlePlatformLogin(provider: "kick" | "twitch") {
    setError("");
    if (user) {
      void startPlatformConnection(provider);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") || "";
    const startParams = new URLSearchParams({ action: "login" });
    if (next.startsWith("/") && !next.startsWith("//")) {
      startParams.set("returnTo", next);
    }
    window.location.assign(
      `/api/platform-connections/${provider}/start?${startParams.toString()}`,
    );
  }

  return (
    <main className="social-shell auth-shell">
      <div className="auth-container">
        <form
          className="auth-card auth-card-login"
          onSubmit={needsUsername ? handleUsernameSubmit : handleSubmit}
          style={{ position: "relative" }}
        >
          {platformLoadingText && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(21, 24, 28, 0.96)",
                backdropFilter: "blur(12px)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
                zIndex: 50,
                borderRadius: 16,
              }}
            >
              <style>{`
                @keyframes platformSpin {
                  to { transform: rotate(360deg); }
                }
              `}</style>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  border: "3px solid rgba(255, 179, 71, 0.1)",
                  borderTopColor: "#ffb347",
                  animation: "platformSpin 1s linear infinite",
                }}
              />
              <p
                style={{
                  color: "#ffb347",
                  fontWeight: "600",
                  fontSize: "1.1rem",
                }}
              >
                {platformLoadingText}
              </p>
            </div>
          )}
          <p className="eyebrow">{t("auth.login.eyebrow")}</p>
          <h1>{needsUsername ? "Kullanıcı adını seç" : t("auth.login.title")}</h1>
          <p className="copy">
            {needsUsername
              ? "Profil linkin /@username olacak. Devam etmek için kullanıcı adı zorunlu."
              : t("auth.login.copy")}
          </p>
          {!authReady && <p className="error">{t("auth.login.systemError")}</p>}
          {profileError && <p className="error">{profileError}</p>}
          {needsUsername ? (
            <>
              <label className="field-label" htmlFor="username">
                Kullanıcı adı
              </label>
              <div className="input-wrap">
                <UserRound aria-hidden="true" />
                <input
                  id="username"
                  value={username}
                  onChange={(event) =>
                    setUsername(normalizeUsername(event.target.value))
                  }
                  placeholder="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={24}
                  pattern="[a-z0-9_]{3,24}"
                  required
                />
              </div>
              {error && <p className="error">{error}</p>}
              <button
                className="primary"
                type="submit"
                disabled={submitting || !authReady || !isValidUsername(username)}
              >
                {submitting ? "Kaydediliyor..." : "Devam et"}
              </button>
            </>
          ) : (
            <>
              <div className="auth-actions">
                <button
                  className="auth-button auth-btn-google"
                  type="button"
                  disabled={true}
                  onClick={() => handleSocialLogin("google")}
                >
                  <GoogleIcon className="w-16 h-16" />
                  <span>{t("auth.login.google")}</span>
                </button>
                <button
                  className="auth-button auth-btn-apple"
                  type="button"
                  disabled={true}
                  onClick={() => alert("Apple sign-in is coming soon.")}
                >
                  <AppleIcon className="w-16 h-16 text-white" />
                  <span>{t("auth.login.apple")}</span>
                </button>
                <button
                  className="auth-button auth-btn-kick"
                  type="button"
                  disabled={true}
                  onClick={() => handlePlatformLogin("kick")}
                >
                  <KickIcon className="w-16 h-16" />
                  <span>{t("auth.login.kick")}</span>
                </button>
                <button
                  className="auth-button auth-btn-twitch"
                  type="button"
                  disabled={true}
                  onClick={() => handlePlatformLogin("twitch")}
                >
                  <Twitch className="w-16 h-16" aria-hidden="true" />
                  <span>{t("auth.login.twitch")}</span>
                </button>
              </div>
              <div className="auth-divider">
                <span>{t("auth.login.emailDivider")}</span>
              </div>
              <div className="auth-field-grid auth-login-fields">
                <div className="auth-field">
                  <label className="field-label" htmlFor="email">
                    {t("common.email")}
                  </label>
                  <div className="input-wrap">
                    <Mail aria-hidden="true" />
                    <input
                      id="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      type="email"
                      placeholder="Email"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>
                <div className="auth-field">
                  <label className="field-label" htmlFor="password">
                    {t("common.password")}
                  </label>
                  <div className="input-wrap">
                    <LockKeyhole aria-hidden="true" />
                    <input
                      id="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      type="password"
                      placeholder="Password"
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </div>
              </div>
              <AuthCaptcha onToken={setCaptchaToken} />
              <p className="legal-consent-note">
                By signing in, you agree that the{" "}
                <Link href="/terms" target="_blank">
                  Terms of Service
                </Link>
                ,{" "}
                <Link href="/privacy" target="_blank">
                  Privacy Policy
                </Link>{" "}
                ve{" "}
                <Link href="/license" target="_blank">
                  License
                </Link>{" "}
                apply.
              </p>
              {error && <p className="error">{error}</p>}
              <button
                className="primary"
                type="submit"
                disabled={submitting || !authReady || !captchaToken}
              >
                {submitting ? t("auth.login.submitting") : t("auth.login.submit")}
              </button>
              <p className="auth-switch">
                {t("auth.login.noAccount")}{" "}
                <Link href="/register">{t("auth.login.register")}</Link>
              </p>
              <p className="auth-switch">
                <Link href="/terms">{t("common.terms")}</Link>
                {" · "}
                <Link href="/privacy">{t("common.privacy")}</Link>
                {" · "}
                <Link href="/license">License</Link>
              </p>
            </>
          )}
        </form>
        <div className="auth-warning-banner">
          <AlertCircle size={16} />
          <p>{t("landing.footer.text")}</p>
        </div>
      </div>
    </main>
  );
}
