import type { CSSProperties } from "react";
import { Petal } from "./Petal";
import styles from "./PetalStorm.module.css";

const COUNT = 16;

/** A fixed scatter: rendering must not roll dice, and nobody can tell one fall from the next. */
const scatter = (index: number, salt: number, from: number, to: number): number => {
  const roll = Math.abs(Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453) % 1;
  return Math.round((from + roll * (to - from)) * 100) / 100;
};

const PETALS = Array.from(
  { length: COUNT },
  (_, index) =>
    ({
      "--x": `${scatter(index, 1, 8, 104)}%`,
      "--dx": `${scatter(index, 2, -130, -20)}px`,
      "--t": `${scatter(index, 3, 2.6, 4.4)}s`,
      "--dl": `${scatter(index, 4, 0.3, 1.5)}s`,
      "--s": scatter(index, 5, 0.6, 1.2),
      "--r": `${scatter(index, 6, 200, 620)}deg`,
    }) as CSSProperties,
);

/** Blossoms drift through the picture once, with the light, towards the lower left. Only for a solved puzzle. */
export function PetalStorm() {
  return (
    <div className={styles.storm} aria-hidden="true">
      {PETALS.map((style, index) => (
        <i key={index} style={style}>
          <Petal className={styles.petal} />
        </i>
      ))}
    </div>
  );
}
