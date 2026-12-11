"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { dictionaries, LOCALES } from "@/i18n/locale";
import styles from "./LanguageSwitch.module.css";

export function LanguageSwitch() {
  const { locale, t, setLocale } = useI18n();

  return (
    <div className={styles.switch} role="group" aria-label={t.languageSwitch}>
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          className={styles.option}
          lang={code}
          aria-pressed={code === locale}
          aria-label={dictionaries[code].languageName}
          onClick={() => setLocale(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
