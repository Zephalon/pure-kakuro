import { DIFFICULTIES } from "../engine/presets";
import type { Score } from "../engine/score";
import type { Difficulty } from "../engine/types";
import { createLocalStore } from "../lib/local-store";
import type { GameState } from "./state";

/** One solved and rated puzzle. */
export interface Credit {
  /** Every code is rated once; this is how a repeat is recognised. */
  code: string;
  width: number;
  height: number;
  difficulty: Difficulty;
  petals: number;
  points: number;
  solutionPrinted: boolean;
  /** Milliseconds since the epoch. */
  solvedAt: number;
}

/**
 * Everything the player has earned, oldest first. It lives on this device only
 * and in a slot of its own, so it outlasts every new game.
 */
export type Ledger = readonly Credit[];

const LEDGER_KEY = "pure-kakuro:ledger";
const EMPTY: Ledger = [];

const isCredit = (entry: Partial<Credit> | null): entry is Credit =>
  typeof entry?.code === "string" &&
  [entry.width, entry.height, entry.petals, entry.points, entry.solvedAt].every(Number.isFinite) &&
  DIFFICULTIES.includes(entry.difficulty as Difficulty);

/** Reads a stored ledger. Entries that are damaged are dropped, the rest counts. */
export function parseLedger(raw: string | null): Ledger {
  try {
    const stored: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(stored) ? stored.filter(isCredit) : EMPTY;
  } catch {
    return EMPTY;
  }
}

export const ledgerStore = createLocalStore<Ledger>(LEDGER_KEY, parseLedger, JSON.stringify);

export const isRated = (ledger: Ledger, code: string): boolean => ledger.some((credit) => credit.code === code);

export const totalOf = (ledger: Ledger): number => ledger.reduce((sum, credit) => sum + credit.points, 0);

/** The most points a single puzzle earned, or 0 for an empty ledger. */
export const bestIn = (ledger: Ledger): number => ledger.reduce((best, credit) => Math.max(best, credit.points), 0);

const isUnaided = (credit: Credit): boolean => credit.petals === 0 && !credit.solutionPrinted;

/** Rated puzzles that were solved without any help. */
export const unaidedIn = (ledger: Ledger): number => ledger.filter(isUnaided).length;

/** How many of the latest rated puzzles in a row were solved without any help. One request ends the run. */
export const unaidedRun = (ledger: Ledger): number => {
  const lastAided = ledger.findLastIndex((credit) => !isUnaided(credit));
  return ledger.length - 1 - lastAided;
};

export const creditFor = (game: GameState, { petals, points }: Score, solvedAt: number): Credit => ({
  code: game.code,
  width: game.puzzle.width,
  height: game.puzzle.height,
  difficulty: game.difficulty,
  petals,
  points,
  solutionPrinted: game.solutionPrinted,
  solvedAt,
});

/** Adds a credit unless its code is rated already: the first result is the one that counts. */
export const withCredit = (ledger: Ledger, credit: Credit): Ledger =>
  isRated(ledger, credit.code) ? ledger : [...ledger, credit];
