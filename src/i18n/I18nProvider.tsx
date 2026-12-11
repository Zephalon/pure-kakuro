"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Dictionary } from "./dictionaries/en";
import { dictionaries, type Locale } from "./locale";
import { getServerLocale, localeStore } from "./locale-store";

interface I18n {
  locale: Locale;
  t: Dictionary;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18n | null>(null);

interface Props {
  children: ReactNode;
  /** Language-neutral content shown until the browser language is known. */
  fallback: ReactNode;
}

export function I18nProvider({ children, fallback }: Props) {
  const locale = useSyncExternalStore(localeStore.subscribe, localeStore.get, getServerLocale);

  useEffect(() => {
    if (locale) document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => locale && { locale, t: dictionaries[locale], setLocale: localeStore.set }, [locale]);

  if (!value) return fallback;
  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
