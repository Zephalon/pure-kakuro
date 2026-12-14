"use client";

import { useState, type CSSProperties } from "react";
import { PETAL_PATH } from "./Petal";
import styles from "./Twig.module.css";

/** Where the blossoms sit on the twig, in its 132 × 56 drawing, from the tip inwards. */
const BLOSSOMS = [
  [18, 35],
  [50, 16],
  [82, 39],
  [113, 17],
] as const;
/** The five petals of a blossom, in the order they fall: those hanging down go first. */
const PETAL_TURNS = [144, 216, 72, 288, 0];
/** Every petal of the twig: one for each petal a sheet has. */
const PETALS = BLOSSOMS.flatMap(([x, y]) => PETAL_TURNS.map((turn) => ({ x, y, turn })));

interface Props {
  /** Petals that have fallen for the help the player asked for. */
  lost: number;
  /** The puzzle was solved just now, so what is left of the blossoms opens once more. */
  celebrate: boolean;
  /** Read out in place of the drawing. */
  label: string;
}

/**
 * The twig in the bar. It tells nothing about the entries: it starts in full
 * bloom, four blossoms of five petals, and every help the player asks for
 * takes petals off it, from the tip inwards. What hangs there at the end is
 * what the sheet has kept.
 */
export function Twig({ lost, celebrate, label }: Props) {
  const gone = Math.min(lost, PETALS.length);
  // Only petals lost with the last change are seen falling; those lost before are simply not there.
  const [fall, setFall] = useState({ gone, from: gone });
  if (fall.gone !== gone) setFall({ gone, from: Math.min(fall.gone, gone) });
  const from = fall.gone === gone ? fall.from : Math.min(fall.gone, gone);

  return (
    <span className={styles.branch} role="img" aria-label={label}>
      <svg className={styles.twig} viewBox="0 0 132 56" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
        <path className={styles.wood} d="M132 36C118 32 104 35 90 31C70 26 46 36 18 35" strokeWidth="2.6" />
        <path className={styles.wood} d="M118 33C117 27 116 22 113 17M64 30C60 26 55 21 50 16M92 31C89 34 86 37 82 39" strokeWidth="1.6" />
        {PETALS.map(({ x, y, turn }, index) =>
          index < from ? null : (
            <g key={index} transform={`translate(${x} ${y})`}>
              <g
                className={index < gone ? styles.fell : celebrate ? styles.open : undefined}
                style={{ "--i": index < gone ? index - from : Math.floor(index / PETAL_TURNS.length) } as CSSProperties}
              >
                <path className={styles.petal} d={PETAL_PATH} transform={`scale(.48) rotate(${turn})`} />
              </g>
            </g>
          ),
        )}
        {BLOSSOMS.map(([x, y], index) => (
          <circle key={index} className={styles.calyx} cx={x} cy={y} r="2.6" />
        ))}
      </svg>
    </span>
  );
}
