"use client";

import { PETALS_PER_PUZZLE } from "@/engine/score";
import { bestIn, totalOf, unaidedIn, unaidedRun, type Credit, type Ledger } from "@/game/ledger";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import styles from "./ScoreDialog.module.css";
import { Seal } from "./Seal";
import { useConfirm } from "./useConfirm";

/** How many of the latest results the card lists. */
const RECENT = 5;

interface Props {
  open: boolean;
  ledger: Ledger;
  /** Opens the rules, which have a dialog of their own. */
  onRules: () => void;
  onReset: () => void;
  onClose: () => void;
}

/** Petals a sheet kept: a printed solution leaves none, whatever was asked for. */
const keptOf = (credit: Credit) => (credit.solutionPrinted ? 0 : PETALS_PER_PUZZLE - credit.petals);

/** A sheet's twenty petals as a strip: those still on the twig in blossom, the fallen ones as hairlines. */
function PetalStrip({ kept, label }: { kept: number; label: string }) {
  return (
    <span className={styles.strip} role="img" aria-label={label}>
      {Array.from({ length: PETALS_PER_PUZZLE }, (_, index) => (
        <i key={index} data-kept={index < kept || undefined} />
      ))}
    </span>
  );
}

/** The ledger as a card: what has been earned on this device, stamped with the seal, and the latest results. */
export function ScoreDialog({ open, ledger, onRules, onReset, onClose }: Props) {
  const { t } = useI18n();
  // Resetting cannot be undone, so it takes a second tap.
  const [armed, reset] = useConfirm(onReset);
  const total = totalOf(ledger);
  const figures = [
    { label: t.solvedPuzzles, value: t.formatNumber(ledger.length) },
    { label: t.solvedUnaided, value: t.formatNumber(unaidedIn(ledger)) },
    { label: t.unaidedRun, value: t.formatNumber(unaidedRun(ledger)) },
    { label: t.bestResult, value: ledger.length === 0 ? "–" : t.formatNumber(bestIn(ledger)) },
  ];

  return (
    <Modal open={open} title={t.score} onDismiss={onClose}>
      <div className={modal.form}>
        <section className={styles.card}>
          <p className={styles.total}>
            <b>{t.formatNumber(total)}</b>
            <small>{t.pointsUnit(total)}</small>
          </p>
          <Seal className={styles.seal} />
          <dl className={styles.figures}>
            {figures.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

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
                  <li key={credit.code} className={styles.entry}>
                    <span className={styles.what}>
                      <b>
                        {credit.width} × {credit.height}
                      </b>{" "}
                      {t.difficultyNames[credit.difficulty]}
                    </span>
                    <time className={styles.when} dateTime={new Date(credit.solvedAt).toISOString()}>
                      {t.formatDate(credit.solvedAt)}
                    </time>
                    <b className={styles.points}>{t.formatNumber(credit.points)}</b>
                    <PetalStrip
                      kept={keptOf(credit)}
                      label={credit.solutionPrinted ? t.solutionPrinted : t.petalsKept(keptOf(credit), PETALS_PER_PUZZLE)}
                    />
                  </li>
                ))}
            </ol>
          )}
        </section>

        <div className={styles.links}>
          <button type="button" className={controls.link} onClick={onRules}>
            {t.scoreRules}
          </button>
          <button type="button" className={controls.link} disabled={ledger.length === 0} onClick={reset}>
            {armed ? t.resetScoreConfirm : t.resetScore}
          </button>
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
