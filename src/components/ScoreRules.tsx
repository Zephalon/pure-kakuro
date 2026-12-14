"use client";

import { DIFFICULTIES, SIZE_PRESETS } from "@/engine/presets";
import { AID_PRICES, DIFFICULTY_FACTORS, PETALS_PER_PUZZLE, worth } from "@/engine/score";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import { Petals } from "./Petal";
import styles from "./ScoreRules.module.css";

/** The kinds of help a player can ask for, as the price list names them. */
const REQUESTS = ["combinations", "check", "hint"] as const;

interface Props {
  open: boolean;
  onClose: () => void;
}

/** How points come about: shown once scoring is switched on, and on request from the score card. */
export function ScoreRules({ open, onClose }: Props) {
  const { t } = useI18n();
  const aidNames = { combinations: t.combinations, check: t.check, hint: t.hint };

  return (
    <Modal open={open} title={t.scoreRules} onDismiss={onClose}>
      <div className={modal.form}>
        <section className={styles.rules}>
          <p className={styles.lead}>{t.scoringNote}</p>
          <p>{t.ruleWorth}</p>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.size}</th>
                {DIFFICULTIES.map((level) => (
                  <th key={level} scope="col">
                    {t.difficultyNames[level]} ×{DIFFICULTY_FACTORS[level]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SIZE_PRESETS.map((size) => (
                <tr key={`${size.width}x${size.height}`}>
                  <th scope="row">
                    {size.width} × {size.height}
                  </th>
                  {DIFFICULTIES.map((level) => (
                    <td key={level}>{worth(size, level)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t.rulePetals(PETALS_PER_PUZZLE, 100 / PETALS_PER_PUZZLE)}</p>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.aid}</th>
                <th scope="col">{t.price}</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {REQUESTS.map((kind) => (
                <tr key={kind}>
                  <th scope="row">{aidNames[kind]}</th>
                  <td aria-label={t.petalPrice(AID_PRICES[kind])}>
                    <Petals count={AID_PRICES[kind]} />
                  </td>
                  <td>{t.aidReasons[kind]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t.ruleOnce}</p>
        </section>

        <div className={modal.actions}>
          <button type="button" className={controls.primary} onClick={onClose} data-autofocus>
            {t.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
