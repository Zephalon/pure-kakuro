"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Icon, type IconName } from "./Icon";
import { Switch, type SwitchProps } from "./Switch";
import styles from "./ToolPanel.module.css";

interface Action {
  disabled: boolean;
  onClick: () => void;
}

interface Mode<Value> extends Omit<SwitchProps<Value>, "className" | "options"> {
  options: readonly { value: Value; icon: IconName; label: string }[];
}

interface Props<Value extends string | boolean> {
  /** Names the panel for screen readers. */
  label?: string;
  undo: Action;
  redo: Action;
  /** The one way to remove. Its label says what goes, since the sign is the same everywhere. */
  remove: Action & { label: string };
  /** What the keys below do. */
  mode: Mode<Value>;
  /** The keys the tools work with: digits, or pen colours. */
  children: ReactNode;
}

/**
 * Every panel of the dock starts with the same row: back, forward and remove as
 * signs, and a switch with sign and word for what the keys below do. Only those
 * keys differ.
 */
export function ToolPanel<Value extends string | boolean>({ label, undo, redo, remove, mode, children }: Props<Value>) {
  const { t } = useI18n();
  const actions: (Action & { icon: IconName; label: string })[] = [
    { icon: "undo", label: t.undo, ...undo },
    { icon: "redo", label: t.redo, ...redo },
    { icon: "trash", ...remove },
  ];

  return (
    <div className={styles.panel} role={label ? "group" : undefined} aria-label={label}>
      <div className={styles.tools}>
        {actions.map(({ icon, label, disabled, onClick }) => (
          <button
            key={icon}
            type="button"
            className={controls.button}
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
          >
            <Icon name={icon} />
          </button>
        ))}
        <Switch
          {...mode}
          className={styles.mode}
          options={mode.options.map(({ value, icon, label }) => ({
            value,
            content: (
              <>
                <Icon name={icon} />
                {label}
              </>
            ),
          }))}
        />
      </div>
      {children}
    </div>
  );
}
