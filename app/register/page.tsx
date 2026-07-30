"use client";

import { LockKeyhole, Mail, Twitch, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import AuthCaptcha from "../../components/auth/AuthCaptcha";
import { AppleIcon, GoogleIcon, KickIcon } from "../../components/icon/LoginIcon";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { getAuthErrorMessage } from "../../lib/auth/authErrors";
import { isValidUsername, normalizeUsername } from "../../lib/profile/username";

export default function RegisterPage() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { register, profileError, authReady } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!acceptedLegal) {
      setError(
        "You must accept the Terms of Service, Privacy Policy, and License to register.",
      );
      return;
    }
    const cleanUsername = normalizeUsername(username);
    if (!isValidUsername(cleanUsername)) {
      setError("Kullanici adi en az 3 karakter olmali ve harf/rakam/_ icermeli.");
      return;
    }
    setSubmitting(true);
    try {
      await register(email, password, displayName, cleanUsername, captchaToken);
      router.replace("/test");
    } catch (caught) {
      setError(getAuthErrorMessage(caught, locale));
    } finally {
      setSubmitting(false);
    }
  }

  function handlePlatformRegister(provider: "kick" | "twitch") {
    setError("");
    setError(`${provider.toUpperCase()} kayıt akışı yerel auth geçişinde devre dışı.`);
  }

  return (
    <main className="social-shell auth-shell">
      <form className="auth-card auth-card-register" onSubmit={handleSubmit}>
        <p className="eyebrow">{t("auth.register.eyebrow")}</p>
        <h1>{t("auth.register.title")}</h1>
        <p className="copy">{t("auth.register.copy")}</p>
        {!authReady && <p className="error">{t("auth.login.systemError")}</p>}
        {profileError && <p className="error">{profileError}</p>}
        <div className="auth-actions">
          <button
            className="auth-button auth-btn-google"
            type="button"
            disabled={true}
            onClick={() => setError("Google kayıt akışı devre dışı.")}
          >
            <GoogleIcon />
            {t("auth.register.google")}
          </button>
          <button
            className="auth-button auth-btn-apple"
            type="button"
            disabled={true}
            onClick={() => setError("Apple kayıt akışı devre dışı.")}
          >
            <AppleIcon />
            {t("auth.register.apple")}
          </button>
          <button
            className="auth-button auth-btn-kick"
            type="button"
            disabled={true}
            onClick={() => handlePlatformRegister("kick")}
          >
            <KickIcon />
            {t("auth.register.kick")}
          </button>
          <button
            className="auth-button auth-btn-twitch"
            type="button"
            disabled={true}
            onClick={() => handlePlatformRegister("twitch")}
          >
            <Twitch aria-hidden="true" />
            {t("auth.register.twitch")}
          </button>
        </div>
        <div className="auth-divider">
          <span>{t("auth.register.emailDivider")}</span>
        </div>
        <div className="auth-field-grid">
          <div className="auth-field">
            <label className="field-label" htmlFor="displayName">
              {t("auth.register.name")}
            </label>
            <div className="input-wrap">
              <UserRound aria-hidden="true" />
              <input
                id="displayName"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder={t("auth.register.namePlaceholder")}
                required
              />
            </div>
          </div>
          <div className="auth-field">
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
          </div>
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
                autoComplete="email"
                placeholder="email"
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
                autoComplete="new-password"
                placeholder="password"
                minLength={6}
                required
              />
            </div>
          </div>
        </div>
        <AuthCaptcha onToken={setCaptchaToken} />
        <label className="legal-consent">
          <input
            type="checkbox"
            checked={acceptedLegal}
            onChange={(event) => setAcceptedLegal(event.target.checked)}
            required
          />
          <span>
            <Link href="/terms" target="_blank">
              Terms of Service
            </Link>
            ,{" "}
            <Link href="/privacy" target="_blank">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/license" target="_blank">
              License
            </Link>{" "}
            terms and accept them.
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button
          className="primary"
          type="submit"
          disabled={submitting || !authReady || !captchaToken || !acceptedLegal}
        >
          {submitting ? t("auth.register.submitting") : t("auth.register.submit")}
        </button>
        <p className="auth-switch">
          {t("auth.register.hasAccount")}{" "}
          <Link href="/login">{t("auth.login.submit")}</Link>
        </p>
        <p className="auth-switch">
          <Link href="/terms">{t("common.terms")}</Link>
          {" · "}
          <Link href="/privacy">{t("common.privacy")}</Link>
          {" · "}
          <Link href="/license">License</Link>
        </p>
      </form>
    </main>
  );
}
