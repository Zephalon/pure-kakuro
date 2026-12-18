"use client";

import { useI18n } from "@/i18n/I18nProvider";
import styles from "./AboutDialog.module.css";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import { Seal } from "./Seal";
import { Wordmark } from "./Wordmark";

const AUTHOR = "Fabian Prinz-Arnold";
const REPOSITORY = "https://github.com/Zephalon/pure-kakuro";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** What the app is, who made it and where its source lies, under the lockup of seal and name. */
export function AboutDialog({ open, onClose }: Props) {
  const { t } = useI18n();

  return (
    <Modal
      open={open}
      hero
      title={
        <>
          <Seal />
          <Wordmark />
        </>
      }
      onDismiss={onClose}
    >
      <div className={modal.form}>
        <p className={styles.lead}>{t.aboutText}</p>
        <dl className={styles.facts}>
          <dt>{t.aboutAuthor}</dt>
          <dd>{AUTHOR}</dd>
          <dt>{t.aboutSource}</dt>
          <dd>
            <a className={controls.link} href={REPOSITORY} target="_blank" rel="noreferrer">
              {REPOSITORY.replace("https://", "")}
            </a>
          </dd>
        </dl>
        <div className={modal.actions}>
          <button type="button" className={controls.primary} onClick={onClose} data-autofocus>
            {t.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
