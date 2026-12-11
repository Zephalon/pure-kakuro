import type { Difficulty, GridSize } from "./types";

/** Every sheet starts with this many petals. Each one stands for the same share of its worth. */
export const PETALS_PER_PUZZLE = 20;

/**
 * The kinds of help, in the order they are listed. "earlier" only comes from
 * saves made before aids were told apart; nobody can ask for it.
 */
export const AID_KINDS = ["combinations", "check", "hint", "earlier"] as const;
export type AidKind = (typeof AID_KINDS)[number];

/** How often each kind of help was asked for. */
export type AidCounts = Record<AidKind, number>;

export const NO_AIDS: AidCounts = { combinations: 0, check: 0, hint: 0, earlier: 0 };

/** What one request costs, in petals: the more it takes over, the more it costs. */
export const AID_PRICES: AidCounts = { combinations: 1, check: 2, hint: 3, earlier: 1 };

export const DIFFICULTY_FACTORS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/**
 * What a puzzle is worth before the first move: the cells without the clue row
 * and column, times the level. It is known before the puzzle is made.
 */
export const worth = ({ width, height }: GridSize, difficulty: Difficulty): number =>
  (width - 1) * (height - 1) * DIFFICULTY_FACTORS[difficulty];

export interface Score {
  /** Requests for help, whatever they cost. */
  aids: number;
  /** Fallen petals, never more than a sheet has. */
  petals: number;
  /** Share of the worth that is left, from 0 to 1. */
  share: number;
  points: number;
}

/** A printed solution leaves nothing: the app cannot know whether someone looks, so it assumes it. */
export function score(value: number, counts: AidCounts, solutionPrinted = false): Score {
  const total = (weigh: (kind: AidKind) => number) => AID_KINDS.reduce((sum, kind) => sum + counts[kind] * weigh(kind), 0);
  const petals = Math.min(PETALS_PER_PUZZLE, total((kind) => AID_PRICES[kind]));
  const share = solutionPrinted ? 0 : (PETALS_PER_PUZZLE - petals) / PETALS_PER_PUZZLE;
  return { aids: total(() => 1), petals, share, points: Math.round(value * share) };
}

/**
 * How many of a twig's buds open for a share of the worth: all of them only if
 * nothing was lost, none once nothing is left, and at least one in between.
 */
export function bloomCount(share: number, buds: number): number {
  if (share >= 1) return buds;
  if (share <= 0) return 0;
  return Math.min(buds - 1, Math.max(1, Math.round(share * buds)));
}
