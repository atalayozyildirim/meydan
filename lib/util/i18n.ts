export const supportedLocales = ["tr", "en"] as const;
export type Locale = (typeof supportedLocales)[number];

export const defaultLocale: Locale = "en";

import { translations } from "../i18n/translations";

export { translations };

export type TranslationKey = keyof typeof translations.en;

export function isLocale(value: string | null | undefined): value is Locale {
  return supportedLocales.includes(value as Locale);
}

export function formatTranslation(
  template: string,
  params?: Record<string, string | number>,
) {
  if (!params) return template;
  return Object.entries(params).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
