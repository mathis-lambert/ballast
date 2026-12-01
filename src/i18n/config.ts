/** Languages of the interface. Add one by listing it here and adding its messages/<locale>/ files. */
export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Where the chosen language is remembered (per browser). */
export const LOCALE_COOKIE = "locale";

/** The Intl locale for dates and numbers in each language. */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", fr: "fr-FR" };

/** Each language in its own words, for the language picker. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", fr: "Français" };

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}
