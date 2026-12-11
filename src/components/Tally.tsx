"use client";

import { AID_KINDS, AID_PRICES, PETALS_PER_PUZZLE, worth, type AidKind, type Score } from "@/engine/score";
import type { GameState } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Petals } from "./Petal";
import styles from "./Tally.module.css";

interface Props {
  game: GameState;
  /** What the sheet is worth right now. */
  result: Score;
  /** The code was rated before, so this sheet earns nothing. */
  isRepeat: boolean;
}

/** The account of a sheet on a slip: what was asked for, what it cost, and what is left. */
export function Tally({ game, result, isRepeat }: Props) {
  const { t } = useI18n();
  const names: Record<AidKind, string> = { combinations: t.combinations, check: t.check, hint: t.hint, earlier: t.earlierAids };
  const value = worth(game.puzzle, game.difficulty);
  const rows = AID_KINDS.map((kind) => ({ kind, count: game.aids[kind], petals: game.aids[kind] * AID_PRICES[kind] })).filter(
    ({ count }) => count > 0,
  );
  const petals = (count: number) => (
    <span>
      <Petals count={1} /> {count}
    </span>
  );
  // Help stays free once every petal has fallen, so the rows can add up to more than was taken.
  const isCapped = rows.reduce((sum, row) => sum + row.petals, 0) > PETALS_PER_PUZZLE;

  return (
    <div className={`${controls.slip} ${styles.tally}`}>
      {rows.map((row) => (
        <div key={row.kind}>
          <span>
            {row.count} × {names[row.kind]}
          </span>
          {petals(row.petals)}
        </div>
      ))}
      {isCapped && (
        <div>
          <span>{t.atMost}</span>
          {petals(PETALS_PER_PUZZLE)}
        </div>
      )}
      {game.solutionPrinted && <div>{t.solutionPrinted}</div>}
      <div className={styles.sum}>
        <span>{t.worthMinus(value, value - result.points)}</span>
        <span>{isRepeat ? t.alreadyRated : game.solved ? t.points(result.points) : t.pointsNow(result.points)}</span>
      </div>
    </div>
  );
}
