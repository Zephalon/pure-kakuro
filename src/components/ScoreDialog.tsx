"use client";

import { useEffect, useState } from "react";
import { DIFFICULTIES, SIZE_PRESETS } from "@/engine/presets";
import { AID_PRICES, DIFFICULTY_FACTORS, PETALS_PER_PUZZLE, worth } from "@/engine/score";
import { totalOf, unaidedIn, type Ledger } from "@/game/ledger";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import { Petals } from "./Petal";
import styles from "./ScoreDialog.module.css";

/** How many of the latest results the dialog lists. */
const RECENT = 5;
/** How long "reset" waits for its second tap. */
const CONFIRM_MS = 3000;
/** The kinds of help a player can ask for, as the price list names them. */
const REQUESTS = ["combinations", "check", "hint"] as const;

interface Props {
  open: boolean;
  ledger: Ledger;
  onReset: () => void;
  onClose: () => void;
}

/** The ledger: what has been earned on this device, the latest results, and the rules behind them. */
export function ScoreDialog({ open, ledger, onReset, onClose }: Props) {
  const { t } = useI18n();
  const [showsRules, setShowsRules] = useState(false);
  // Resetting cannot be undone, so it takes a second tap.
  const [armed, setArmed] = useState(false);
  const total = totalOf(ledger);
  const aidNames = { combinations: t.combinations, check: t.check, hint: t.hint };

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);

  // The rules are for looking up; the next visit starts with the result again.
  const close = () => {
    setShowsRules(false);
    onClose();
  };

  return (
    <Modal open={open} title={t.score} onDismiss={close}>
      <div className={modal.form}>
        <p className={styles.total}>
          {t.formatNumber(total)} <small>{t.pointsUnit(total)}</small>
        </p>

        <dl className={styles.facts}>
          <div className={styles.line}>
            <dt>{t.solvedPuzzles}</dt>
            <dd>{t.formatNumber(ledger.length)}</dd>
          </div>
          <div className={styles.line}>
            <dt>{t.solvedUnaided}</dt>
            <dd>{t.formatNumber(unaidedIn(ledger))}</dd>
          </div>
        </dl>

        <section className={modal.group}>
          <h3 className={modal.legend}>{t.recentCredits}</h3>
          {ledger.length === 0 ? (
            <p className={modal.message}>{t.noCredits}</p>
          ) : (
            <ol className={styles.log}>
              {ledger
                .slice(-RECENT)
                .reverse()
                .map((credit) => (
                  <li key={credit.code} className={styles.line}>
                    <span>
                      {credit.width} × {credit.height} · {t.difficultyNames[credit.difficulty]}
                    </span>
                    <span className={styles.cost}>
                      {credit.solutionPrinted ? (
                        t.solutionPrinted
                      ) : credit.petals === 0 ? (
                        t.solvedDetail(0)
                      ) : (
                        <>
                          <Petals count={1} /> {credit.petals}
                        </>
                      )}
                    </span>
                    <b>{t.formatNumber(credit.points)}</b>
                  </li>
                ))}
            </ol>
          )}
        </section>

        <div className={styles.line}>
          <button type="button" className={controls.link} aria-expanded={showsRules} onClick={() => setShowsRules(!showsRules)}>
            {t.scoreRules}
          </button>
          <button
            type="button"
            className={controls.link}
            disabled={ledger.length === 0}
            onClick={() => {
              if (armed) onReset();
              setArmed(!armed);
            }}
          >
            {armed ? t.resetScoreConfirm : t.resetScore}
          </button>
        </div>

        {showsRules && (
          <section className={styles.rules}>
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
        )}

        <div className={modal.actions}>
          <button type="button" className={controls.primary} onClick={close} data-autofocus>
            {t.close}
          </button>
        </div>
      </div>
    </Modal>
  );
}
