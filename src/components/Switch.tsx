import type { CSSProperties, ReactNode } from "react";
import controls from "./controls.module.css";

interface Option<Value> {
  value: Value;
  /** What the half shows. */
  content: ReactNode;
  /** Read out instead of the content, e.g. for an abbreviation. */
  label?: string;
  lang?: string;
}

export interface SwitchProps<Value> {
  /** Names the group for screen readers. */
  label: string;
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  disabled?: boolean;
  className?: string;
}

/** One control for states that exclude each other. A tile of ink slides to the chosen one. */
export function Switch<Value extends string | boolean>({ label, options, value, onChange, disabled, className }: SwitchProps<Value>) {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  return (
    <div
      className={`${controls.switch} ${className ?? ""}`}
      role="group"
      aria-label={label}
      style={{ "--count": options.length, "--index": index } as CSSProperties}
    >
      <span className={controls.thumb} />
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={controls.segment}
          lang={option.lang}
          aria-label={option.label}
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => {
            if (option.value !== value) onChange(option.value);
          }}
        >
          {option.content}
        </button>
      ))}
    </div>
  );
}
