import styles from "./Seal.module.css";

/**
 * The one red seal of the app: 和, "sum" and "harmony" in one character. The
 * fonts ship Latin glyphs only, so it is drawn: 禾 on the left, 口 on the right.
 * The app icon (public/icon.svg) carries the same strokes.
 */
export function Seal({ className }: { className?: string }) {
  return (
    <svg className={`${styles.seal} ${className ?? ""}`} viewBox="0 0 24 24" aria-hidden="true">
      <rect className={styles.ground} width="24" height="24" rx="3.6" />
      <path d="M11 4.1 5.4 5.8M3.6 9.5H12.6M8.1 5V20.3M7.7 10.2C6.9 12.6 5.6 14.4 3.6 16M8.7 11.3C9.8 12.5 10.9 13.4 12.4 14.2M15 9.2V18.2H20.2V9.2Z" />
    </svg>
  );
}
