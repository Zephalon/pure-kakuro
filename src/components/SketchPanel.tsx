"use client";

import type { CSSProperties } from "react";
import { INK_COLORS, inkToken, type InkColor, type InkTool } from "@/game/ink";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Icon, type IconName } from "./Icon";
import styles from "./SketchPanel.module.css";
import { Switch } from "./Switch";
import { useConfirm } from "./useConfirm";

const TOOLS = ["pen", "eraser"] as const satisfies readonly (InkTool & IconName)[];
/** A trial stroke as one makes it to see how a pen writes; every colour is shown with it. */
const SCRIBBLE = "M5 11C8 4 12 3 15 8S21 15 25 9 31 3 35 8 40 13 43 7";

interface Props {
  tool: InkTool;
  color: InkColor;
  /** Whether there is anything to erase. */
  hasInk: boolean;
  onTool: (tool: InkTool) => void;
  /** Picking a colour takes up the pen as well. */
  onColor: (color: InkColor) => void;
  onClear: () => void;
  /** Puts the pen down. */
  onDone: () => void;
}

/** Tools for handwritten notes. They replace the digit keys while the pen is out. */
export function SketchPanel({ tool, color, hasInk, onTool, onColor, onClear, onDone }: Props) {
  const { t } = useI18n();
  // Clearing cannot be undone, so it takes a second tap.
  const [armed, clear] = useConfirm(onClear);

  return (
    <div className={styles.panel} role="group" aria-label={t.sketch}>
      <div className={styles.tools}>
        {/* Pen and eraser exclude each other, so they are the two halves of one switch. */}
        <Switch
          className={styles.tool}
          label={t.sketchTool}
          options={TOOLS.map((name) => ({
            value: name,
            content: (
              <>
                <Icon name={name} />
                {t[name]}
              </>
            ),
          }))}
          value={tool}
          onChange={onTool}
        />
        <button type="button" className={`${controls.button} ${styles.clear}`} disabled={!hasInk} onClick={clear}>
          <Icon name="trash" />
          {armed ? t.clearSketchConfirm : t.clearSketch}
        </button>
      </div>
      {/* The way back to the digits lies with the tools, so nobody has to reach for the pen in the corner again. */}
      <div className={styles.foot}>
        <div className={styles.colors} role="radiogroup" aria-label={t.penColor}>
          {INK_COLORS.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              className={`${controls.button} ${styles.color}`}
              style={{ "--pen": inkToken(name) } as CSSProperties}
              aria-checked={color === name}
              aria-label={t.penColors[name]}
              title={t.penColors[name]}
              onClick={() => onColor(name)}
            >
              <svg viewBox="0 0 48 18" aria-hidden="true">
                <path d={SCRIBBLE} />
              </svg>
            </button>
          ))}
        </div>
        <button type="button" className={`${controls.button} ${styles.done}`} onClick={onDone}>
          {t.sketchDone}
        </button>
      </div>
    </div>
  );
}
