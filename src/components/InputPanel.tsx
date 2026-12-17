"use client";

import { useRef, type CSSProperties, type Dispatch } from "react";
import { DIGITS, digitBit } from "@/engine/combinations";
import { sharedNotes, type GameAction, type GameState } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { buzz, LONG_PRESS_MS } from "./gestures";
import { Icon, type IconName } from "./Icon";
import styles from "./InputPanel.module.css";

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
  const tools = [
    { label: t.undo, icon: "undo", action: { type: "undo" }, disabled: game.undo.length === 0 },
    { label: t.redo, icon: "redo", action: { type: "redo" }, disabled: game.redo.length === 0 },
    { label: t.erase, action: { type: "erase" } },
  ] satisfies { label: string; icon?: IconName; action: GameAction; disabled?: boolean }[];
  const modes = [
    { label: t.digits, noteMode: false },
    { label: t.notes, noteMode: true },
  ];

  return (
    <div className={styles.panel}>
      <div className={styles.tools}>
        {tools.map(({ label, icon, action, disabled }) => (
          <button
            key={label}
            type="button"
            className={controls.button}
            // A key that shows a sign instead of its word still needs the word.
            {...(icon && { "aria-label": label, title: label })}
            disabled={game.solved || disabled}
            onClick={() => dispatch(action)}
          >
            {icon ? <Icon name={icon} /> : label}
          </button>
        ))}
        {/* What the digit keys write is a state, not an action: both halves show, and one of them is chosen. */}
        <div className={`${controls.switch} ${styles.mode}`} role="group" aria-label={t.inputMode}>
          {modes.map(({ label, noteMode }) => (
            <button
              key={label}
              type="button"
              className={controls.segment}
              aria-pressed={game.noteMode === noteMode}
              disabled={game.solved}
              onClick={() => {
                if (game.noteMode !== noteMode) dispatch({ type: "toggleNoteMode" });
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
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
    </div>
  );
}
