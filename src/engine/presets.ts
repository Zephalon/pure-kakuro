import type { Difficulty, GridSize } from "./types";

/** Allowed range for each side of a custom grid, clue row and column included. */
export const SIZE_LIMITS = { min: 4, max: 20 } as const;

export const SIZE_PRESETS: readonly GridSize[] = [
  { width: 6, height: 6 },
  { width: 8, height: 8 },
  { width: 10, height: 10 },
  { width: 9, height: 13 },
  { width: 14, height: 14 },
];

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];
