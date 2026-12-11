import { createLocalStore } from "@/lib/local-store";
import { detectLocale, isLocale, type Locale } from "./locale";

/** The chosen language, or the device language if none was chosen. */
export const localeStore = createLocalStore<Locale>(
  "pure-kakuro:locale",
  (raw) => (isLocale(raw) ? raw : detectLocale(navigator.languages)),
  (locale) => locale,
);

/** The language is unknown while rendering on the server. */
export const getServerLocale = (): null => null;
