"use client";

import { useI18n } from "../../context/I18nContext";

export default function VpnBlockedPage() {
  const { t } = useI18n();

  return (
    <main className="auth-shell">
      <section className="auth-card vpn-block-card">
        <p className="eyebrow danger">{t("vpn.eyebrow")}</p>
        <h1>{t("vpn.title")}</h1>
        <p className="copy">{t("vpn.body")}</p>
      </section>
    </main>
  );
}
