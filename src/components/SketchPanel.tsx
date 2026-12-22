"use client";

import type { CSSProperties, Dispatch } from "react";
import { INK_COLORS, inkToken, type InkColor, type InkTool } from "@/game/ink";
import type { GameAction, GameState } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Icon, type IconName } from "./Icon";
import styles from "./SketchPanel.module.css";
import { ToolPanel } from "./ToolPanel";

const TOOLS = ["pen", "eraser"] as const satisfies readonly (InkTool & IconName)[];
/** A trial stroke as one makes it to see how a pen writes; every colour is shown with it. */
const SCRIBBLE = "M5 11C8 4 12 3 15 8S21 15 25 9 31 3 35 8 40 13 43 7";

interface Props {
  game: GameState;
  dispatch: Dispatch<GameAction>;
  tool: InkTool;
  color: InkColor;
  onTool: (tool: InkTool) => void;
  /** Picking a colour takes up the pen as well. */
  onColor: (color: InkColor) => void;
  /** Puts the pen down. */
  onDone: () => void;
}

/** Tools for handwritten notes. They replace the digit keys while the pen is out, and are laid out the same way. */
export function SketchPanel({ game, dispatch, tool, color, onTool, onColor, onDone }: Props) {
  const { t } = useI18n();
  const { undo, redo } = game.inkHistory;

  return (
    <ToolPanel
      label={t.sketch}
      tools={[
        { label: t.undo, icon: "undo", iconOnly: true, disabled: undo.length === 0, onClick: () => dispatch({ type: "undoInk" }) },
        { label: t.redo, icon: "redo", iconOnly: true, disabled: redo.length === 0, onClick: () => dispatch({ type: "redoInk" }) },
        // Clearing is rare and can be taken back like every other step: a sign is enough, and it needs no second tap.
        { label: t.clearSketch, icon: "trash", iconOnly: true, disabled: game.ink.length === 0, onClick: () => dispatch({ type: "clearInk" }) },
      ]}
      // Pen and eraser exclude each other, so they are the two halves of one switch.
      mode={{
        label: t.sketchTool,
        options: TOOLS.map((name) => ({
          value: name,
          label: t[name],
          content: (
            <>
              <Icon name={name} />
              {t[name]}
            </>
          ),
        })),
        value: tool,
        onChange: onTool,
      }}
    >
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
    </ToolPanel>
  );
}
