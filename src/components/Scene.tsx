"use client";

import { useEffect, useRef, type CSSProperties, type Ref } from "react";
import styles from "./Scene.module.css";

/** One extra lap of the koi while a puzzle is being made. It ends where it began, so nothing jumps afterwards. */
const LAP_MS = 1900;

export interface Ripple {
  id: number;
  /** Position on the stage in pixels. */
  x: number;
  y: number;
}

const RINGS = [0, 1, 2];

/** A koi seen from above, head up. The white one is a Tanchō: its only marking is one red spot on the head. */
function Koi({ kind }: { kind: "tancho" | "kuro" }) {
  return (
    <div className={`${styles.orbit} ${styles[kind]}`}>
      <svg className={styles.koi} viewBox="0 0 72 140">
        <g className={styles.tail}>
          <path className={styles.fin} d="M36 93C42 108 51 121 58 136C49 131 41 128 36 121C31 128 23 131 14 136C21 121 30 108 36 93Z" />
        </g>
        <path className={styles.fin} d="M21 30C10 32 2 44 6 58C15 54 22 46 23 38ZM51 30C62 32 70 44 66 58C57 54 50 46 49 38Z" />
        <path d="M36 5C46 5 52 19 52 35C52 60 44 84 38 100L34 100C28 84 20 60 20 35C20 19 26 5 36 5Z" />
        <path className={styles.spine} d="M36 46C37.5 58 37.5 72 36 88" />
        {kind === "tancho" && <ellipse className={styles.spot} cx="36" cy="21" rx="7.5" ry="7" />}
        <circle className={styles.eye} cx="25.5" cy="15" r="1.5" />
        <circle className={styles.eye} cx="46.5" cy="15" r="1.5" />
      </svg>
    </div>
  );
}

interface Props {
  /** How full the sheet is, from 0 to 1. The disc rises with it; it says nothing about what is right. */
  progress: number;
  /** Koi swim only while nobody is working on a cell; with "none" there are neither koi nor ripples. */
  koi: "swim" | "rest" | "none";
  /** Counts the puzzles being made; every new one sends the koi on an extra lap. */
  lap: number;
  ripples: readonly Ripple[];
  onRippleEnd: (id: number) => void;
  /** The layer that follows the board when it is moved (see useBoardView). */
  depthRef: Ref<HTMLDivElement>;
}

/**
 * What lies under the sheet: a vermilion disc with water rings and two koi.
 * It is decoration only, takes no input and is hidden from assistive tech.
 */
export function Scene({ progress, koi, lap, ripples, onRippleEnd, depthRef }: Props) {
  const koisRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (lap === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    koisRef.current?.animate({ rotate: ["0deg", "360deg"] }, { duration: LAP_MS, easing: "ease-in-out" });
  }, [lap]);

  return (
    <div className={styles.scene} style={{ "--p": progress } as CSSProperties} data-koi={koi} aria-hidden="true">
      <div ref={depthRef} className={styles.depth}>
        <div className={styles.pool}>
          <i className={styles.rings} />
          <i className={styles.sun} />
          {koi !== "none" && (
            <div ref={koisRef} className={styles.kois}>
              <Koi kind="tancho" />
              <Koi kind="kuro" />
            </div>
          )}
        </div>
      </div>
      {koi !== "none" &&
        ripples.map(({ id, x, y }) => (
          <span key={id} className={styles.ripple} style={{ left: x, top: y }}>
            {RINGS.map((ring) => (
              <i
                key={ring}
                style={{ "--k": ring } as CSSProperties}
                onAnimationEnd={ring === RINGS.length - 1 ? () => onRippleEnd(id) : undefined}
              />
            ))}
          </span>
        ))}
      <i className={styles.mist} />
    </div>
  );
}
