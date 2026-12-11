"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { THEMES, type Settings } from "@/settings/settings";
import controls from "./controls.module.css";
import { LanguageSwitch } from "./LanguageSwitch";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import styles from "./SettingsDialog.module.css";

type Toggle = { [Key in keyof Settings]: Settings[Key] extends boolean ? Key : never }[keyof Settings];

interface Props {
  open: boolean;
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  onClose: () => void;
}

/** Changes apply at once, so the dialog only needs a way out. */
export function SettingsDialog({ open, settings, onChange, onClose }: Props) {
  const { t } = useI18n();

  const toggles = (keys: Toggle[]) => (
    <div className={styles.toggles}>
      {keys.map((key) => (
        <button
          key={key}
          type="button"
          role="switch"
          className={`${controls.option} ${styles.toggle}`}
          aria-checked={settings[key]}
          onClick={() => onChange({ [key]: !settings[key] })}
        >
          {t[key]}
        </button>
      ))}
    </div>
  );

  return (
    <Modal open={open} title={t.settings} onDismiss={onClose}>
      <div className={modal.form}>
        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.score}</legend>
          {toggles(["scoring"])}
          <p className={modal.message}>{t.scoringNote}</p>
        </fieldset>

        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.comfort}</legend>
          {toggles(["autoCleanNotes", "autoAdvance", "markCompletedSums"])}
          <p className={modal.message}>{t.comfortNote}</p>
        </fieldset>

        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.display}</legend>
          {toggles(["showTimer", "calmStage"])}
        </fieldset>

        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.theme}</legend>
          <div className={styles.themes}>
            {THEMES.map((theme) => (
              <button
                key={theme}
                type="button"
                className={controls.option}
                aria-pressed={settings.theme === theme}
                onClick={() => onChange({ theme })}
              >
                {t.themeNames[theme]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className={styles.language}>
          <span className={modal.legend}>{t.languageSwitch}</span>
          <LanguageSwitch />
        </div>

        <div className={modal.actions}>
          <button type="button" className={controls.primary} onClick={onClose} data-autofocus>
            {t.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
