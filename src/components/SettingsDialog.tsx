"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { THEMES, type Settings } from "@/settings/settings";
import controls from "./controls.module.css";
import { LanguageSwitch } from "./LanguageSwitch";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import styles from "./SettingsDialog.module.css";
import { Switch } from "./Switch";
import { Toggle } from "./Toggle";

type ToggleKey = { [Key in keyof Settings]: Settings[Key] extends boolean ? Key : never }[keyof Settings];

interface Props {
  open: boolean;
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
  onClose: () => void;
}

/** Changes apply at once, so the dialog only needs a way out. */
export function SettingsDialog({ open, settings, onChange, onClose }: Props) {
  const { t } = useI18n();

  const toggles = (keys: ToggleKey[]) => (
    <div className={styles.toggles}>
      {keys.map((key) => (
        <Toggle key={key} checked={settings[key]} onChange={(checked) => onChange({ [key]: checked })}>
          {t[key]}
        </Toggle>
      ))}
    </div>
  );

  return (
    <Modal open={open} title={t.settings} wide onDismiss={onClose}>
      <div className={modal.form}>
        {/* How the game plays on one side, how it looks on the other. On narrow screens they follow each other. */}
        <div className={styles.columns}>
          <div className={modal.form}>
            <fieldset className={modal.group}>
              <legend className={modal.legend}>{t.comfort}</legend>
              {toggles(["markWrongSums", "strikeTakenNotes", "autoCleanNotes", "autoAdvance", "markCompletedSums"])}
              <p className={modal.message}>{t.comfortNote}</p>
            </fieldset>
          </div>

          <div className={modal.form}>
            <fieldset className={modal.group}>
              <legend className={modal.legend}>{t.score}</legend>
              {/* Asking before an aid only means something while aids cost. */}
              {toggles(settings.scoring ? ["scoring", "confirmFirstAid"] : ["scoring"])}
              <p className={modal.message}>{t.scoringNote}</p>
            </fieldset>

            <fieldset className={modal.group}>
              <legend className={modal.legend}>{t.display}</legend>
              {toggles(["showTimer", "calmStage"])}
              {/* Appearance and language are choices of one out of few: each is a line with its switch. */}
              <div className={styles.line}>
                <span>{t.theme}</span>
                <Switch
                  label={t.theme}
                  options={THEMES.map((theme) => ({ value: theme, content: t.themeNames[theme] }))}
                  value={settings.theme}
                  onChange={(theme) => onChange({ theme })}
                />
              </div>
              <div className={styles.line}>
                <span>{t.languageSwitch}</span>
                <LanguageSwitch />
              </div>
            </fieldset>
          </div>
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
