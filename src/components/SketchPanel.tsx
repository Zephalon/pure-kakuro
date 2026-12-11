"use client";

import { useEffect, useState } from "react";
import type { InkTool } from "@/game/ink";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Icon, type IconName } from "./Icon";
import styles from "./SketchPanel.module.css";

/** How long "clear all" waits for its second tap. */
const CONFIRM_MS = 3000;

const TOOLS = ["pen", "eraser"] as const satisfies readonly (InkTool & IconName)[];

interface Props {
  tool: InkTool;
  /** Whether there is anything to erase. */
  hasInk: boolean;
  onTool: (tool: InkTool) => void;
  onClear: () => void;
}

/** Tools for handwritten notes. They replace the digit keys while the pen is out. */
export function SketchPanel({ tool, hasInk, onTool, onClear }: Props) {
  const { t } = useI18n();
  // Clearing cannot be undone, so it takes a second tap.
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <div className={styles.panel} role="group" aria-label={t.sketch}>
      {TOOLS.map((name) => (
        <button key={name} type="button" className={controls.button} aria-pressed={tool === name} onClick={() => onTool(name)}>
          <Icon name={name} />
          {t[name]}
        </button>
      ))}
      <button
        type="button"
        className={controls.button}
        disabled={!hasInk}
        onClick={() => {
          if (armed) onClear();
          setArmed(!armed);
        }}
      >
        <Icon name="trash" />
        {armed ? t.clearSketchConfirm : t.clearSketch}
      </button>
    </div>
  );
}
