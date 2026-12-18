"use client";

import { Fragment, useState, type CSSProperties, type FormEvent } from "react";
import { parseCode } from "@/engine/code";
import type { GenerateRequest } from "@/engine/generator";
import { DIFFICULTIES, SIZE_LIMITS, SIZE_PRESETS } from "@/engine/presets";
import { worth } from "@/engine/score";
import type { Difficulty, GridSize } from "@/engine/types";
import { randomSeed } from "@/game/generate";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import styles from "./NewGameDialog.module.css";
import { Petals } from "./Petal";
import { Switch } from "./Switch";
import { Toggle } from "./Toggle";

const DEFAULT_SIZE: GridSize = SIZE_PRESETS.find(({ width, height }) => width === 10 && height === 10) ?? { width: 10, height: 10 };
const SIDES = ["width", "height"] as const;

/** A side as typed, brought into the allowed range; whatever is no number falls back. */
function sideFrom(text: string, fallback: number): number {
  const side = Number.parseInt(text, 10);
  return Math.min(SIZE_LIMITS.max, Math.max(SIZE_LIMITS.min, Number.isNaN(side) ? fallback : side));
}

/** What a field is called, and under it what it takes or does. */
const fieldName = (name: string, hint: string) => (
  <span className={styles.name}>
    {name}
    <small className={styles.hint}>{hint}</small>
  </span>
);

interface Props {
  open: boolean;
  /** Whether starting would replace a game in progress. */
  replacesGame: boolean;
  /** Without a game there is nothing to go back to, so the dialog cannot be dismissed. */
  canCancel: boolean;
  /** The last attempt to make a puzzle failed. */
  failed: boolean;
  /** With scoring the dialog names what the chosen puzzle is worth. */
  scoring: boolean;
  /** `unrated` is set for a puzzle made with advanced options: it earns no points. */
  onStart: (request: GenerateRequest, unrated: boolean) => void;
  onCancel: () => void;
}

export function NewGameDialog({ open, replacesGame, canCancel, failed, scoring, onStart, onCancel }: Props) {
  const { t } = useI18n();
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  /** While this is set, the fields below it apply and the puzzle is not rated. */
  const [advanced, setAdvanced] = useState(false);
  /** The sides of a size of one's own, as typed. */
  const [custom, setCustom] = useState({ width: String(DEFAULT_SIZE.width), height: String(DEFAULT_SIZE.height) });
  const [code, setCode] = useState("");
  const [codeRejected, setCodeRejected] = useState(false);
  const usesCode = advanced && code.trim() !== "";
  const chosen: GridSize = advanced ? { width: sideFrom(custom.width, size.width), height: sideFrom(custom.height, size.height) } : size;
  const showSize = ({ width, height }: GridSize) => setCustom({ width: String(width), height: String(height) });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // A code carries size, difficulty and seed, so it overrides the choices above.
    const request = usesCode ? parseCode(code) : { size: chosen, difficulty, seed: randomSeed() };
    setCodeRejected(request === null);
    if (!request) return;
    setCode("");
    showSize(chosen);
    onStart(request, advanced);
  };

  return (
    <Modal open={open} title={t.newGame} onDismiss={canCancel ? onCancel : undefined}>
      <form className={modal.form} onSubmit={submit}>
        <fieldset className={modal.group} disabled={usesCode}>
          <legend className={modal.legend}>{t.size}</legend>
          <div className={styles.presets}>
            {SIZE_PRESETS.map((preset) => {
              const isChosen = preset.width === chosen.width && preset.height === chosen.height;
              return (
                <button
                  key={`${preset.width}x${preset.height}`}
                  type="button"
                  className={`${controls.option} ${styles.preset}`}
                  aria-pressed={isChosen}
                  // Focus starts on the chosen size, so the arrow and Enter keys pick up where the eye is.
                  data-autofocus={isChosen || undefined}
                  onClick={() => {
                    setSize(preset);
                    showSize(preset);
                  }}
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
          <Switch
            className={styles.levels}
            label={t.difficulty}
            options={DIFFICULTIES.map((level) => ({ value: level, content: t.difficultyNames[level] }))}
            value={difficulty}
            disabled={usesCode}
            onChange={setDifficulty}
          />
        </fieldset>

        {/* Whatever leaves the presets lies on one card behind one switch, and that switch is what takes the points away. */}
        <div className={styles.advanced} data-open={advanced || undefined}>
          <Toggle
            flat
            checked={advanced}
            onChange={(checked) => {
              setAdvanced(checked);
              setCodeRejected(false);
              // The fields start from the size that was chosen, not from whatever was typed last time.
              if (checked) showSize(size);
            }}
          >
            {fieldName(t.advanced, t.advancedHint)}
          </Toggle>
          <div className={styles.fold}>
            <div className={styles.fields} inert={!advanced}>
              {/* A code brings its own size, so the two exclude each other. */}
              <div className={styles.field} role="group" aria-label={t.customSize}>
                {fieldName(t.customSize, t.sizeRange(SIZE_LIMITS.min, SIZE_LIMITS.max))}
                {SIDES.map((side, index) => (
                  <Fragment key={side}>
                    {index > 0 && <span className={styles.hint}>×</span>}
                    <input
                      className={`${styles.input} ${styles.side}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={2}
                      autoComplete="off"
                      aria-label={t[side]}
                      disabled={usesCode}
                      value={custom[side]}
                      onChange={(event) => setCustom({ ...custom, [side]: event.target.value.replace(/\D/g, "") })}
                      // Two digits fill the field, so a tap marks them to be typed over.
                      onFocus={(event) => event.target.select()}
                      // What was typed is put right once the field is left, not under the fingers.
                      onBlur={() => showSize(chosen)}
                    />
                  </Fragment>
                ))}
              </div>
              <label className={styles.field}>
                {fieldName(t.puzzleCode, t.puzzleCodeHint)}
                <input
                  className={`${styles.input} ${styles.code}`}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
            </div>
          </div>
        </div>

        {scoring && (
          <p className={styles.worth}>
            <Petals count={1} /> {advanced ? t.advancedUnrated : t.worthNotice(worth(size, difficulty))}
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
