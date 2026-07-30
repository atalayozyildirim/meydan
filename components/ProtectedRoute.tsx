"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../context/I18nContext";
import { isProfileApproved } from "../lib/security/verification";

export default function ProtectedRoute({
  children,
  requireAuth = true,
  requireVerified = true,
  requireBanned = false,
}: {
  children: ReactNode;
  requireAuth?: boolean;
  requireVerified?: boolean;
  requireBanned?: boolean;
}) {
  const { user, profile, loading, authReady } = useAuth();
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!requireAuth) return;

    if (!authReady || !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (profile?.isBanned && pathname !== "/banned") {
      router.replace("/banned");
      return;
    }

    if (requireBanned && profile && !profile.isBanned) {
      router.replace("/feed");
      return;
    }

    if (requireVerified && profile && !isProfileApproved(profile)) {
      router.replace("/test");
    }
  }, [
    authReady,
    loading,
    pathname,
    profile,
    requireAuth,
    requireBanned,
    requireVerified,
    router,
    user,
  ]);

  if (!requireAuth) {
    return children;
  }

  if (loading || !authReady || !user || !profile) {
    return (
      <main className="social-shell">
        <section className="session-loading-card" aria-live="polite">
          <div className="session-loader">
            <span className="session-fire-glow" />
            <span className="session-fire-flame session-fire-flame-back" />
            <span className="session-fire-flame session-fire-flame-front" />
            <span className="session-fire-core" />
          </div>
          <strong>{t("protected.session.title")}</strong>
          <p>{t("protected.session.body")}</p>
        </section>
      </main>
    );
  }

  if (requireVerified && profile && !isProfileApproved(profile)) {
    return (
      <main className="social-shell">
        <section className="session-loading-card" aria-live="polite">
          <div className="session-loader">
            <span className="session-fire-glow" />
            <span className="session-fire-flame session-fire-flame-back" />
            <span className="session-fire-flame session-fire-flame-front" />
            <span className="session-fire-core" />
          </div>
          <strong>{t("protected.redirect.title")}</strong>
          <p>{t("protected.redirect.body")}</p>
        </section>
      </main>
    );
  }

  if (requireBanned && !profile.isBanned) {
    return (
      <main className="social-shell">
        <section className="session-loading-card" aria-live="polite">
          <div className="session-loader">
            <span className="session-fire-glow" />
            <span className="session-fire-flame session-fire-flame-back" />
            <span className="session-fire-flame session-fire-flame-front" />
            <span className="session-fire-core" />
          </div>
          <strong>{t("protected.redirect.title")}</strong>
          <p>{t("protected.redirect.body")}</p>
        </section>
      </main>
    );
  }

  return children;
}
