"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { dictionaries, LOCALES } from "@/i18n/locale";
import styles from "./LanguageSwitch.module.css";
import { Switch } from "./Switch";

export function LanguageSwitch() {
  const { locale, t, setLocale } = useI18n();

  return (
    <Switch
      className={styles.switch}
      label={t.languageSwitch}
      options={LOCALES.map((code) => ({ value: code, content: code.toUpperCase(), label: dictionaries[code].languageName, lang: code }))}
      value={locale}
      onChange={setLocale}
    />
  );
}
