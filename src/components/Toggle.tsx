import type { ReactNode } from "react";
import controls from "./controls.module.css";
import styles from "./Toggle.module.css";

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Without a chip of its own, for a toggle that heads a card. Only the dot shows its state. */
  flat?: boolean;
  children: ReactNode;
}

/** Something that is on or off, said in a sentence. The dot at its end shows which. */
export function Toggle({ checked, onChange, flat, children }: Props) {
  const className = [controls.option, styles.toggle, flat && styles.flat].filter(Boolean).join(" ");
  return (
    <button type="button" role="switch" className={className} aria-checked={checked} onClick={() => onChange(!checked)}>
      {children}
    </button>
  );
}
