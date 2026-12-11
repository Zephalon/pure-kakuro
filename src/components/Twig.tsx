import { bloomCount } from "@/engine/score";
import { Petal, PETAL_PATH } from "./Petal";
import styles from "./Twig.module.css";

/** Where the buds sit on the twig, in its 140 × 34 drawing. */
const BUDS = [
  [118, 22],
  [80, 8],
  [66, 18],
  [34, 28],
  [26, 13],
  [4, 9],
] as const;
const PETAL_TURNS = [0, 72, 144, 216, 288];
/** More fallen petals than this are counted instead of drawn. */
const MAX_PETALS = 8;

interface Props {
  /** Petals that have fallen for the help the player asked for. */
  petals: number;
  /** Once the puzzle is solved: the share of the buds that open, from 0 to 1. */
  bloom?: number;
  /** The puzzle was solved just now, so the blossoms open one after the other. */
  celebrate: boolean;
  /** Read out in place of the drawing. */
  label: string;
}

/**
 * The twig in the bar. It carries buds from the start and tells nothing about
 * the entries; it blooms once the puzzle is solved, as fully as the help that
 * was asked for allows. What that help has cost lies under it as petals.
 */
export function Twig({ petals, bloom, celebrate, label }: Props) {
  const shown = Math.min(petals, MAX_PETALS);
  const open = bloom === undefined ? 0 : bloomCount(bloom, BUDS.length);
  return (
    <span className={styles.branch} role="img" aria-label={label}>
      <svg className={styles.twig} viewBox="0 0 140 34" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
        <path className={styles.wood} d="M140 24C112 20 92 27 66 18C48 12 30 16 4 9" strokeWidth="2.4" />
        <path className={styles.wood} d="M96 23C92 14 86 10 80 8M50 14C46 22 40 26 34 28M40 14C36 12 31 12 26 13" strokeWidth="1.5" />
        {BUDS.map(([x, y], index) =>
          index < open ? (
            <g key={index} transform={`translate(${x} ${y}) scale(.27)`}>
              <g className={`${styles.bloom} ${celebrate ? styles.open : ""}`} style={{ animationDelay: `${index * 130 + 500}ms` }}>
                {PETAL_TURNS.map((turn) => (
                  <path key={turn} d={PETAL_PATH} transform={`rotate(${turn})`} />
                ))}
              </g>
            </g>
          ) : (
            <circle key={index} className={styles.bud} cx={x} cy={y} r="2.6" />
          ),
        )}
      </svg>
      <span className={styles.fallen} aria-hidden="true">
        {Array.from({ length: shown }, (_, index) => (
          <Petal key={index} className={styles.petal} />
        ))}
        {petals > MAX_PETALS && <span>+{petals - MAX_PETALS}</span>}
      </span>
    </span>
  );
}
