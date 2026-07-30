"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "../../context/I18nContext";

const COOKIE_CONSENT_KEY = "meydan:cookie-consent:v1";

export default function CookieConsent() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(COOKIE_CONSENT_KEY) !== "accepted");
    } catch {
      setVisible(false);
    }
  }, []);

  function acceptCookies() {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
    } catch {
      // LocalStorage kapaliysa sadece mevcut oturumda banner'i kapatiriz.
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <aside className="cookie-consent" role="dialog" aria-label={t("cookie.aria")}>
      <div>
        <strong>{t("cookie.title")}</strong>
        <p>{t("cookie.body")}</p>
      </div>
      <div className="cookie-consent-actions">
        <Link href="/privacy">{t("common.privacy")}</Link>
        <button type="button" onClick={acceptCookies}>
          {t("cookie.accept")}
        </button>
      </div>
    </aside>
  );
}
