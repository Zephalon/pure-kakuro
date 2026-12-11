import { combinations, type DigitSet } from "./combinations";
import type { Difficulty, Puzzle, Run } from "./types";

const ALL_DIGITS: DigitSet = 511;
const SET_COUNT = 512;

const isSingle = (set: DigitSet) => set !== 0 && (set & (set - 1)) === 0;
const digitOf = (single: DigitSet) => 32 - Math.clz32(single);
const sizeOf = (set: DigitSet) => {
  let count = 0;
  for (let rest = set; rest; rest &= rest - 1) count++;
  return count;
};

/** Candidate digits per cell as bitmasks; block cells stay 0. */
type Domains = Uint16Array;

/** How a run removes candidates. Returns false if a cell is left without candidates. */
type Pruner = (run: Run, domains: Domains, changed: number[]) => boolean;

// ---------- Simple pruning: what a player sees by comparing the sum combinations ----------

const pruneByCombinations: Pruner = (run, domains, changed) => {
  let placed = 0;
  let reachable = 0;
  for (const cell of run.cells) {
    const domain = domains[cell] ?? 0;
    if (isSingle(domain)) placed |= domain;
    reachable |= domain;
  }
  // Keep combinations that contain all placed digits, use only digits that are
  // still a candidate somewhere, and leave every cell at least one candidate.
  let allowed = 0;
  for (const combination of combinations(run.sum, run.cells.length)) {
    if ((combination & placed) !== placed || (combination & reachable) !== combination) continue;
    if (run.cells.every((cell) => (domains[cell] ?? 0) & combination)) allowed |= combination;
  }
  for (const cell of run.cells) {
    const domain = domains[cell] ?? 0;
    const next = isSingle(domain) ? domain & allowed : domain & allowed & ~placed;
    if (next === 0) return false;
    if (next !== domain) {
      domains[cell] = next;
      changed.push(cell);
    }
  }
  return true;
};

// ---------- Exact pruning: keeps a candidate only if the whole run can still be completed ----------

const finalSets = new Map<string, Uint8Array>();
function finalSetsOf(run: Run): Uint8Array {
  const key = `${run.sum}/${run.cells.length}`;
  let flags = finalSets.get(key);
  if (!flags) {
    flags = new Uint8Array(SET_COUNT);
    for (const combination of combinations(run.sum, run.cells.length)) flags[combination] = 1;
    finalSets.set(key, flags);
  }
  return flags;
}

// Scratch tables indexed by [position in run][set of digits used so far].
const forward = Array.from({ length: 10 }, () => new Uint8Array(SET_COUNT));
const backward = Array.from({ length: 10 }, () => new Uint8Array(SET_COUNT));

// After i cells exactly i digits are used, so each position only needs the sets of that size.
const SETS_BY_SIZE: number[][] = Array.from({ length: 10 }, () => []);
for (let set = 0; set < SET_COUNT; set++) SETS_BY_SIZE[sizeOf(set)]!.push(set);

const pruneExactly: Pruner = (run, domains, changed) => {
  const { cells } = run;
  const length = cells.length;

  // forward[i][used] = 1 if the first i cells can take exactly the digits in `used`.
  forward[0]![0] = 1;
  for (let i = 0; i < length; i++) {
    const current = forward[i]!;
    const next = forward[i + 1]!.fill(0);
    const domain = domains[cells[i]!]!;
    for (const used of SETS_BY_SIZE[i]!) {
      if (!current[used]) continue;
      for (let free = domain & ~used; free; free &= free - 1) next[used | (free & -free)] = 1;
    }
  }

  // backward[i][used] = 1 if cells i… can be completed to a valid combination from `used`.
  let completable = finalSetsOf(run);
  for (let i = length - 1; i >= 0; i--) {
    const reachable = forward[i]!;
    const table = backward[i]!;
    const domain = domains[cells[i]!]!;
    let supported = 0;
    for (const used of SETS_BY_SIZE[i]!) {
      table[used] = 0;
      for (let free = domain & ~used; free; free &= free - 1) {
        const bit = free & -free;
        if (!completable[used | bit]) continue;
        table[used] = 1;
        if (reachable[used]) supported |= bit;
      }
    }
    if (supported === 0) return false;
    if (supported !== domain) {
      domains[cells[i]!] = supported;
      changed.push(cells[i]!);
    }
    completable = table;
  }
  return true;
};

// ---------- Propagation ----------

interface Grid {
  puzzle: Puzzle;
  whiteCells: number[];
  /** For each cell, the ids of its across and down run (-1 for blocks). */
  across: Int32Array;
  down: Int32Array;
}

function toGrid(puzzle: Puzzle): Grid {
  const across = new Int32Array(puzzle.cells.length).fill(-1);
  const down = new Int32Array(puzzle.cells.length).fill(-1);
  const whiteCells: number[] = [];
  puzzle.cells.forEach((cell, index) => {
    if (cell.kind !== "white") return;
    whiteCells.push(index);
    across[index] = cell.across;
    down[index] = cell.down;
  });
  return { puzzle, whiteCells, across, down };
}

function initialDomains(grid: Grid): Domains {
  const domains = new Uint16Array(grid.puzzle.cells.length);
  for (const cell of grid.whiteCells) domains[cell] = ALL_DIGITS;
  return domains;
}

/** Applies `prune` to the given runs and everything they affect until nothing changes. */
function propagate(grid: Grid, domains: Domains, prune: Pruner, startRuns: Iterable<number>): boolean {
  const { runs } = grid.puzzle;
  const pending = [...startRuns];
  const queued = new Uint8Array(runs.length);
  for (const id of pending) queued[id] = 1;
  const changed: number[] = [];

  while (pending.length > 0) {
    const id = pending.pop()!;
    queued[id] = 0;
    const run = runs[id]!;
    changed.length = 0;
    if (!prune(run, domains, changed)) return false;
    for (const cell of changed) {
      // A narrowed cell matters to both of its runs; simple pruning also needs its own run again.
      for (const affected of [grid.across[cell]!, grid.down[cell]!]) {
        if (affected === id && prune === pruneExactly) continue;
        if (!queued[affected]) {
          queued[affected] = 1;
          pending.push(affected);
        }
      }
    }
  }
  return true;
}

const allRuns = (grid: Grid) => grid.puzzle.runs.keys();
const isSolved = (grid: Grid, domains: Domains) => grid.whiteCells.every((cell) => isSingle(domains[cell]!));

// ---------- Solving ----------

export interface SolveResult {
  /** Up to `limit` solutions, each with a digit per cell (0 for blocks). */
  solutions: number[][];
  /** Number of times the solver had to try a digit because logic alone was stuck. */
  guesses: number;
}

/** Finds up to `limit` solutions. Use the default of 2 to test for uniqueness. */
export function solve(puzzle: Puzzle, limit = 2): SolveResult {
  const grid = toGrid(puzzle);
  const result: SolveResult = { solutions: [], guesses: 0 };

  const search = (domains: Domains) => {
    let branchCell = -1;
    let branchSize = 10;
    for (const cell of grid.whiteCells) {
      const size = sizeOf(domains[cell]!);
      if (size > 1 && size < branchSize) {
        branchCell = cell;
        branchSize = size;
      }
    }
    if (branchCell === -1) {
      result.solutions.push(Array.from(domains, (domain) => (domain ? digitOf(domain) : 0)));
      return;
    }
    for (let rest = domains[branchCell]!; rest && result.solutions.length < limit; rest &= rest - 1) {
      result.guesses++;
      const attempt = domains.slice();
      attempt[branchCell] = rest & -rest;
      if (propagate(grid, attempt, pruneExactly, [grid.across[branchCell]!, grid.down[branchCell]!])) {
        search(attempt);
      }
    }
  };

  const domains = initialDomains(grid);
  if (propagate(grid, domains, pruneExactly, allRuns(grid))) search(domains);
  return result;
}

// ---------- Probing ----------

/** Removes every candidate that leads to a contradiction when tried. Returns false on a dead end. */
function probe(grid: Grid, domains: Domains): boolean {
  let progressed = true;
  while (progressed && !isSolved(grid, domains)) {
    progressed = false;
    for (const cell of grid.whiteCells) {
      const domain = domains[cell]!;
      if (isSingle(domain)) continue;
      const runsOfCell = [grid.across[cell]!, grid.down[cell]!];
      for (let rest = domain; rest; rest &= rest - 1) {
        const attempt = domains.slice();
        attempt[cell] = rest & -rest;
        if (propagate(grid, attempt, pruneExactly, runsOfCell)) continue;
        domains[cell] = domains[cell]! & ~(rest & -rest);
        if (!propagate(grid, domains, pruneExactly, runsOfCell)) return false;
        progressed = true;
      }
    }
  }
  return true;
}

// ---------- Reduction without nested guessing ----------

/**
 * The three kinds of reasoning, each including the ones before it:
 * - combinations: compare the digit combinations of crossing sums
 * - exact: consider the candidates of a whole run together
 * - probing: rule out a candidate because trying it breaks a run
 */
export type Technique = "combinations" | "exact" | "probing";

export interface Reduction {
  /** Cells that the technique cannot determine. */
  open: number[];
  /** Number of surplus candidates over all cells; 0 means the technique solves the puzzle. */
  excess: number;
}

/** Applies one technique as far as it goes and reports what stays undetermined. */
export function reduce(puzzle: Puzzle, technique: Technique): Reduction {
  const grid = toGrid(puzzle);
  const domains = initialDomains(grid);
  propagate(grid, domains, technique === "combinations" ? pruneByCombinations : pruneExactly, allRuns(grid));
  if (technique === "probing") probe(grid, domains);

  const reduction: Reduction = { open: [], excess: 0 };
  for (const cell of grid.whiteCells) {
    const surplus = sizeOf(domains[cell]!) - 1;
    if (surplus > 0) {
      reduction.open.push(cell);
      reduction.excess += surplus;
    }
  }
  return reduction;
}

const TECHNIQUE_OF: readonly [Technique, Difficulty][] = [
  ["combinations", "easy"],
  ["exact", "medium"],
  ["probing", "hard"],
];

/**
 * Rates a puzzle by the simplest technique that solves it completely.
 * Returns null if none does, which means it needs nested guessing or has
 * several solutions.
 */
export function rate(puzzle: Puzzle): Difficulty | null {
  return TECHNIQUE_OF.find(([technique]) => reduce(puzzle, technique).excess === 0)?.[1] ?? null;
}
