"use client";

import type { ReactNode } from "react";
import controls from "./controls.module.css";
import { Icon, type IconName } from "./Icon";
import { Switch, type SwitchProps } from "./Switch";
import styles from "./ToolPanel.module.css";

export interface Tool {
  label: string;
  icon?: IconName;
  /** Shows the sign alone. A key with a sign always carries its word for screen readers and as tooltip. */
  iconOnly?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

interface Props<Value extends string | boolean> {
  /** Names the panel for screen readers. */
  label?: string;
  tools: readonly Tool[];
  /** What the keys below do. */
  mode: Omit<SwitchProps<Value>, "className">;
  /** The keys the tools work with: digits, or pen colours. */
  children: ReactNode;
}

/**
 * Every panel of the dock starts with the same row: back, forward, the one way
 * to remove, and a switch for what the keys below do. Only those keys differ.
 */
export function ToolPanel<Value extends string | boolean>({ label, tools, mode, children }: Props<Value>) {
  return (
    <div className={styles.panel} role={label ? "group" : undefined} aria-label={label}>
      <div className={styles.tools}>
        {tools.map(({ label, icon, iconOnly, disabled, onClick }) => (
          <button
            key={label}
            type="button"
            className={controls.button}
            {...(icon && { "aria-label": label, title: label })}
            disabled={disabled}
            onClick={onClick}
          >
            {icon && <Icon name={icon} />}
            {!iconOnly && <span className={styles.word}>{label}</span>}
          </button>
        ))}
        <Switch className={styles.mode} {...mode} />
      </div>
      {children}
    </div>
  );
}
