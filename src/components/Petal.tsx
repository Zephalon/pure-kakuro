import styles from "./Petal.module.css";

/** One cherry petal, tip down; five of them around a point make a blossom. */
export const PETAL_PATH = "M0 0C-8-8-11-16-8-22C-6-26-2-27 0-23C2-27 6-26 8-22C11-16 8-8 0 0Z";

export function Petal({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-12 -29 24 30" aria-hidden="true">
      <path d={PETAL_PATH} />
    </svg>
  );
}

/** A row of small petals: the unit in which help is paid for. */
export function Petals({ count }: { count: number }) {
  return (
    <span className={styles.row} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Petal key={index} className={styles.small} />
      ))}
    </span>
  );
}
