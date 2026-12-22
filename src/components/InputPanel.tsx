"use client";

import { useRef, type CSSProperties, type Dispatch } from "react";
import { DIGITS, digitBit } from "@/engine/combinations";
import { sharedNotes, type GameAction, type GameState } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { buzz, LONG_PRESS_MS } from "./gestures";
import styles from "./InputPanel.module.css";
import { ToolPanel } from "./ToolPanel";

interface DigitKeyProps {
  digit: number;
  disabled: boolean;
  /** In note mode: whether the selected cells carry this note. Left out, the key is no toggle. */
  marked?: boolean;
  /** `switchMode` is true for a long press, which switches between digits and notes first. */
  onEnter: (switchMode?: boolean) => void;
}

function DigitKey({ digit, disabled, marked, onEnter }: DigitKeyProps) {
  const timer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const cancel = () => window.clearTimeout(timer.current);

  return (
    <button
      type="button"
      className={`${controls.button} ${styles.digit}`}
      disabled={disabled}
      aria-pressed={marked}
      onPointerDown={() => {
        longPressed.current = false;
        timer.current = window.setTimeout(() => {
          longPressed.current = true;
          buzz();
          onEnter(true);
        }, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        // The click that ends a long press has already been handled.
        if (!longPressed.current) onEnter();
        longPressed.current = false;
      }}
    >
      {/* In note mode the digit moves to the place it takes in a cell's 3 × 3 note grid. */}
      <span style={{ "--cx": (digit - 1) % 3, "--cy": Math.floor((digit - 1) / 3) } as CSSProperties}>{digit}</span>
    </button>
  );
}

interface Props {
  game: GameState;
  dispatch: Dispatch<GameAction>;
}

/** Tools and digit keys. Every digit is always available; the app does not rule any out. */
export function InputPanel({ game, dispatch }: Props) {
  const { t } = useI18n();
  const marked = game.noteMode ? sharedNotes(game) : null;
  const act = (action: GameAction) => () => dispatch(action);
  return (
    <ToolPanel
      tools={[
        { label: t.undo, icon: "undo", iconOnly: true, disabled: game.solved || game.undo.length === 0, onClick: act({ type: "undo" }) },
        { label: t.redo, icon: "redo", iconOnly: true, disabled: game.solved || game.redo.length === 0, onClick: act({ type: "redo" }) },
        { label: t.erase, disabled: game.solved, onClick: act({ type: "erase" }) },
      ]}
      // What the digit keys write is a state, not an action: both halves show, and one of them is chosen.
      mode={{
        label: t.inputMode,
        options: [
          { value: false, content: t.digits },
          { value: true, content: t.notes },
        ],
        value: game.noteMode,
        disabled: game.solved,
        onChange: act({ type: "toggleNoteMode" }),
      }}
    >
      <div className={styles.digits} role="group" aria-label={t.digits} data-notes={game.noteMode || undefined}>
        {DIGITS.map((digit) => (
          <DigitKey
            key={digit}
            digit={digit}
            disabled={game.solved}
            marked={marked === null ? undefined : (marked & digitBit(digit)) !== 0}
            onEnter={(switchMode) => {
              // A long press changes the mode for good, and the digit goes in the new way.
              if (switchMode) dispatch({ type: "toggleNoteMode" });
              dispatch({ type: "digit", digit });
            }}
          />
        ))}
      </div>
    </ToolPanel>
  );
}
