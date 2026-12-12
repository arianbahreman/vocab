export const SUPPORTED_LOCALES = ["en", "fr", "zh-Hans"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export function isLocale(value: string): value is Locale {
  return SUPPORTED_LOCALES.includes(value as Locale);
}

export function normalizeSearchText(value: string, locale: Locale): string {
  const normalized = value.normalize("NFC").trim();
  return locale === "zh-Hans" ? normalized : normalized.toLocaleLowerCase(locale);
}
