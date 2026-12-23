import type { ButtonHTMLAttributes } from "react";
import controls from "./controls.module.css";

/** The outline of a cell on the sheet. */
const CELL = "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z";

/** Line icons on a 24 × 24 grid, drawn with the text colour. */
const PATHS = {
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  pen: "M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8.5 19 4 20zM14.5 6l3 3",
  eraser: "M9 19.5h11M4.7 15.3l9.6-9.6a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8l-8.8 8.8H7.3l-2.6-2.6a1.2 1.2 0 0 1 0-1.6zM9.5 10.5l4.5 4.5",
  trash: "M4.5 7h15M10 7V4.5h4V7M6.5 7l1 12.5h9l1-12.5",
  /** A cell with one digit, and a cell with its 3 × 3 note grid. */
  digits: `${CELL}M9.8 9.6l2.4-1.6v8M9.8 16h4.8`,
  notes: `${CELL}M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01`,
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  fit: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  undo: "M4.8 9.6h9.6a5.4 5.4 0 0 1 0 10.8H9.6M4.8 9.6l4.2-4.2M4.8 9.6l4.2 4.2",
  redo: "M19.2 9.6H9.6a5.4 5.4 0 0 0 0 10.8h4.8M19.2 9.6L15 5.4M19.2 9.6L15 13.8",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1.25em"
      height="1.25em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Read out and shown as tooltip, since the button has no text. */
  label: string;
}

export function IconButton({ icon, label, className, ...rest }: IconButtonProps) {
  return (
    <button type="button" className={`${controls.icon} ${className ?? ""}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
