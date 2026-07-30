"use client";

import { LockKeyhole } from "lucide-react";
import ProtectedRoute from "../../components/ProtectedRoute";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";

export default function BannedPage() {
  const { logout } = useAuth();
  const { t } = useI18n();

  return (
    <ProtectedRoute requireVerified={false} requireBanned>
      <main className="social-shell auth-shell">
        <section className="auth-card">
          <LockKeyhole aria-hidden="true" />
          <p className="eyebrow danger">{t("banned.eyebrow")}</p>
          <h1>{t("banned.title")}</h1>
          <p className="copy">{t("banned.body")}</p>
          <button className="primary" type="button" onClick={logout}>
            {t("nav.logout")}
          </button>
        </section>
      </main>
    </ProtectedRoute>
  );
}
