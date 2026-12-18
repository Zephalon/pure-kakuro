"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { useInstall } from "@/pwa/useInstall";
import controls from "./controls.module.css";
import { IconButton } from "./Icon";
import styles from "./Menu.module.css";
import { Modal } from "./Modal";
import { Seal } from "./Seal";
import { Wordmark } from "./Wordmark";

interface Props {
  open: boolean;
  /** Code of the current puzzle, if there is one. */
  code?: string;
  onNewGame: () => void;
  onPrint?: () => void;
  /** Total of all rated puzzles; present while scoring is on. */
  total?: number;
  onScore: () => void;
  onSettings: () => void;
  onAbout: () => void;
  /** Present when a new version is waiting. */
  onUpdate?: () => void;
  onClose: () => void;
}

/** Everything that is not part of playing, kept off the board until asked for. */
export function Menu({ open, code, onNewGame, onPrint, total, onScore, onSettings, onAbout, onUpdate, onClose }: Props) {
  const { t } = useI18n();
  const { method, install } = useInstall();
  const [showsInstallHint, setShowsInstallHint] = useState(false);
  const items = [
    { label: t.newGame, onClick: onNewGame },
    { label: t.print, onClick: onPrint },
    { label: t.score, detail: total === undefined ? undefined : t.formatNumber(total), onClick: total === undefined ? undefined : onScore },
    { label: t.settings, onClick: onSettings },
    { label: t.about, onClick: onAbout },
  ];

  return (
    <Modal variant="drawer" open={open} title={
        <>
          <Seal />
          <Wordmark />
        </>
      } onDismiss={onClose}>
      <IconButton icon="close" label={t.close} className={styles.close} onClick={onClose} />
      <nav className={styles.items}>
        {items.map(
          ({ label, detail, onClick }) =>
            onClick && (
              <button key={label} type="button" onClick={onClick}>
                {label}
                {detail && <span>{detail}</span>}
              </button>
            ),
        )}
        {method !== "none" && (
          <button
            type="button"
            aria-expanded={method === "ios-manual" ? showsInstallHint : undefined}
            onClick={method === "prompt" ? install : () => setShowsInstallHint(!showsInstallHint)}
          >
            {t.install}
          </button>
        )}
      </nav>
      {method === "ios-manual" && showsInstallHint && <p className={styles.notice}>{t.installHintIos}</p>}
      {onUpdate && (
        <p className={styles.notice} role="status">
          {t.updateReady}
          <button type="button" className={controls.link} onClick={onUpdate}>
            {t.updateNow}
          </button>
        </p>
      )}
      {code && (
        <p className={styles.code}>
          {t.puzzleCode}
          <span>{code}</span>
        </p>
      )}
    </Modal>
  );
}
