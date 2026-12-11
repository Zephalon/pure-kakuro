"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { formatCode, parseCode } from "@/engine/code";
import type { GenerateRequest } from "@/engine/generator";
import { DIFFICULTIES, SIZE_PRESETS } from "@/engine/presets";
import { worth } from "@/engine/score";
import type { Difficulty, GridSize } from "@/engine/types";
import { randomSeed } from "@/game/generate";
import { isRated, type Ledger } from "@/game/ledger";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import styles from "./NewGameDialog.module.css";
import { Petals } from "./Petal";

const DEFAULT_SIZE: GridSize = SIZE_PRESETS.find(({ width, height }) => width === 10 && height === 10) ?? { width: 10, height: 10 };

interface Props {
  open: boolean;
  /** Whether starting would replace a game in progress. */
  replacesGame: boolean;
  /** Without a game there is nothing to go back to, so the dialog cannot be dismissed. */
  canCancel: boolean;
  /** The last attempt to make a puzzle failed. */
  failed: boolean;
  /** With scoring the dialog names what the chosen puzzle is worth; it needs the ledger to know rated codes. */
  ledger?: Ledger;
  onStart: (request: GenerateRequest) => void;
  onCancel: () => void;
}

export function NewGameDialog({ open, replacesGame, canCancel, failed, ledger, onStart, onCancel }: Props) {
  const { t } = useI18n();
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [code, setCode] = useState("");
  const [codeRejected, setCodeRejected] = useState(false);
  const usesCode = code.trim() !== "";
  // The worth follows the choice. A code carries its own size and level, and counts only once.
  const planned = usesCode ? parseCode(code) : { size, difficulty };
  const worthNotice =
    ledger && planned
      ? "seed" in planned && isRated(ledger, formatCode(planned))
        ? t.ratedCodeNotice
        : t.worthNotice(worth(planned.size, planned.difficulty))
      : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A code carries size, difficulty and seed, so it overrides the choices above.
    const request = usesCode ? parseCode(code) : { size, difficulty, seed: randomSeed() };
    setCodeRejected(request === null);
    if (!request) return;
    setCode("");
    onStart(request);
  };

  return (
    <Modal open={open} title={t.newGame} onDismiss={canCancel ? onCancel : undefined}>
      <form className={modal.form} onSubmit={submit}>
        <fieldset className={modal.group} disabled={usesCode}>
          <legend className={modal.legend}>{t.size}</legend>
          <div className={styles.presets}>
            {SIZE_PRESETS.map((preset) => {
              const isChosen = preset.width === size.width && preset.height === size.height;
              return (
                <button
                  key={`${preset.width}x${preset.height}`}
                  type="button"
                  className={`${controls.option} ${styles.preset}`}
                  aria-pressed={isChosen}
                  // Focus starts on the chosen size, so the arrow and Enter keys pick up where the eye is.
                  data-autofocus={isChosen || undefined}
                  onClick={() => setSize(preset)}
                >
                  <span className={styles.shape} style={{ "--w": preset.width, "--h": preset.height } as CSSProperties} />
                  {/* Narrow no-break spaces: the label stays on one line even in the narrowest key. */}
                  {`${preset.width}\u202f×\u202f${preset.height}`}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className={modal.group} disabled={usesCode}>
          <legend className={modal.legend}>{t.difficulty}</legend>
          <div className={styles.levels}>
            {DIFFICULTIES.map((level) => (
              <button
                key={level}
                type="button"
                className={controls.option}
                aria-pressed={level === difficulty}
                onClick={() => setDifficulty(level)}
              >
                {t.difficultyNames[level]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className={styles.field}>
          <span>
            {t.puzzleCode} <small className={styles.hint}>({t.puzzleCodeHint})</small>
          </span>
          <input
            id="new-game-code"
            className={styles.code}
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </label>

        {worthNotice && (
          <p className={styles.worth}>
            <Petals count={1} /> {worthNotice}
          </p>
        )}

        <p className={modal.message} role="status">
          {codeRejected ? t.invalidCode : failed ? t.generationFailed : replacesGame ? t.replaceWarning : ""}
        </p>

        <div className={modal.actions}>
          {canCancel && (
            <button type="button" className={controls.button} onClick={onCancel}>
              {t.cancel}
            </button>
          )}
          <button type="submit" className={controls.primary}>
            {t.startGame}
          </button>
        </div>
      </form>
    </Modal>
  );
}
