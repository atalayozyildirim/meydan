"use client";

import { Languages } from "lucide-react";
import { useI18n } from "../context/I18nContext";
import { supportedLocales, type Locale } from "../lib/util/i18n";

export default function LanguageSwitcher() {
  const { locale, setLocale } = useI18n();

  return (
    <div className="language-switcher" aria-label="Language">
      <Languages aria-hidden="true" />
      {supportedLocales.map((item) => (
        <button
          className={locale === item ? "active" : ""}
          type="button"
          key={item}
          onClick={() => setLocale(item as Locale)}
          aria-pressed={locale === item}
        >
          {item.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
