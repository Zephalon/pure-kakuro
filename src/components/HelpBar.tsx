"use client";

import type { Dispatch } from "react";
import { digitsOf } from "@/engine/combinations";
import { AID_PRICES, type AidKind } from "@/engine/score";
import type { Run } from "@/engine/types";
import { fittingCombinations, runsOfCell, type GameAction, type GameState } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import styles from "./HelpBar.module.css";
import { Petals } from "./Petal";

const MAX_SHOWN = 12;

/** "→ 30 in 6": reads the same in German and English. */
const runLabel = (run: Run) => `${run.direction === "across" ? "→" : "↓"} ${run.sum} in ${run.cells.length}`;

interface Props {
  game: GameState;
  dispatch: Dispatch<GameAction>;
  /** Shows under every request what it costs in petals; the price takes the place of the underline. */
  priced: boolean;
}

/** Names the two sums of the selected cell. Everything beyond that has to be asked for. */
export function HelpBar({ game, dispatch, priced }: Props) {
  const { t } = useI18n();
  const requests = [
    { kind: "combinations", label: t.combinations, action: { type: "toggleCombinations" }, pressed: game.showCombinations },
    { kind: "check", label: t.check, action: { type: "check" } },
    { kind: "hint", label: t.hint, action: { type: "hint" } },
  ] satisfies { kind: AidKind; label: string; action: GameAction; pressed?: boolean }[];

  return (
    <section className={styles.head} aria-label={t.help}>
      <span className={styles.sums}>{runsOfCell(game.puzzle, game.selected).map(runLabel).join(" · ")}</span>
      <span className={styles.requests}>
        {requests.map(({ kind, label, action, pressed }) => (
          <button
            key={kind}
            type="button"
            className={priced ? `${controls.link} ${styles.priced}` : controls.link}
            aria-label={priced ? `${label}, ${t.petalPrice(AID_PRICES[kind])}` : undefined}
            aria-pressed={pressed}
            disabled={game.solved}
            onClick={() => dispatch(action)}
          >
            {label}
            {priced && <Petals count={AID_PRICES[kind]} />}
          </button>
        ))}
      </span>
    </section>
  );
}

/**
 * The combinations that were asked for, one slip of paper per sum. They lie
 * above the dock, so the dock keeps its height and the board its place.
 */
export function CombinationSlips({ game }: Pick<Props, "game">) {
  const { t } = useI18n();
  if (!game.showCombinations) return null;

  return runsOfCell(game.puzzle, game.selected).map((run) => {
    const fitting = fittingCombinations(game, run);
    return (
      <div key={run.direction} className={`${controls.slip} ${styles.slip}`}>
        <b className={styles.slipLabel}>{runLabel(run)}</b>
        <span className={styles.chips}>
          {fitting.length === 0 && <span>{t.noCombinations}</span>}
          {fitting.slice(0, MAX_SHOWN).map((combination) => (
            <span key={combination}>{digitsOf(combination).join("")}</span>
          ))}
          {fitting.length > MAX_SHOWN && <span>+{fitting.length - MAX_SHOWN}</span>}
        </span>
      </div>
    );
  });
}
