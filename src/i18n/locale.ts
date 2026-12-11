import { de } from "./dictionaries/de";
import { en, type Dictionary } from "./dictionaries/en";

export const APP_NAME = "Pure Kakuro";

export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

export const dictionaries: Record<Locale, Dictionary> = { de, en };

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

/** Picks the first supported language from a browser language list such as `["de-AT", "en"]`. */
export function detectLocale(languages: readonly string[]): Locale {
  const match = languages.map((tag) => tag.toLowerCase().split("-")[0]).find(isLocale);
  return match ?? DEFAULT_LOCALE;
}
