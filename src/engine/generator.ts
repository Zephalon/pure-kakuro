import { generateLayout, type Layout, type LayoutOptions } from "./layout";
import { DIFFICULTIES } from "./presets";
import { MAX_RUN_LENGTH, puzzleFromGrid } from "./puzzle";
import { createRandom, type Random } from "./random";
import { rate, reduce, type Technique } from "./solver";
import type { Difficulty, GridSize, Puzzle } from "./types";

const ALL_DIGITS = 511;
const DIGIT_LIST = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const FILL_NODE_BUDGET = 20_000;

/** Start cell of the run a white cell belongs to, per direction. Serves as a run id. */
function runStarts(layout: Layout, step: number): Int32Array {
  const starts = new Int32Array(layout.length).fill(-1);
  layout.forEach((block, index) => {
    if (block) return;
    const previous = index - step;
    starts[index] = layout[previous] ? index : starts[previous]!;
  });
  return starts;
}

/** Fills the white cells with digits so that no run repeats a digit. */
export function fillLayout(layout: Layout, width: number, random: Random): number[] | null {
  const across = runStarts(layout, 1);
  const down = runStarts(layout, width);
  const used = { across: new Uint16Array(layout.length), down: new Uint16Array(layout.length) };
  const whites = layout.flatMap((block, index) => (block ? [] : [index]));
  const grid = new Array<number>(layout.length).fill(0);
  let budget = FILL_NODE_BUDGET;

  const place = (position: number): boolean => {
    const cell = whites[position];
    if (cell === undefined) return true;
    if (budget-- <= 0) return false;
    const a = across[cell]!;
    const d = down[cell]!;
    const free = ALL_DIGITS & ~used.across[a]! & ~used.down[d]!;
    for (const digit of random.shuffle([...DIGIT_LIST])) {
      const bit = 1 << (digit - 1);
      if (!(free & bit)) continue;
      used.across[a]! |= bit;
      used.down[d]! |= bit;
      grid[cell] = digit;
      if (place(position + 1)) return true;
      used.across[a]! &= ~bit;
      used.down[d]! &= ~bit;
    }
    grid[cell] = 0;
    return false;
  };

  return place(0) ? grid : null;
}

export interface RefineOptions {
  /** The reasoning the finished puzzle should be solvable with. */
  technique: Technique;
  maxSteps: number;
  /** Stops early and keeps the puzzle once this many cells or fewer are open. */
  stopAtOpen?: number;
  /** Vetoes a change, e.g. to keep the puzzle from getting too easy. */
  allow?: (puzzle: Puzzle) => boolean;
}

/**
 * Changes single digits of a solved grid until the sums pin down every cell.
 * A change is kept if the technique then leaves no more candidates open than
 * before. No search is involved, so each step has a bounded cost.
 * Returns null if the step limit is reached first.
 */
export function refine(puzzle: Puzzle, random: Random, options: RefineOptions): Puzzle | null {
  const { runs, cells, solution } = puzzle;
  const stopAtOpen = options.stopAtOpen ?? 0;
  let current = reduce(puzzle, options.technique);

  for (let step = 0; step < options.maxSteps; step++) {
    if (current.open.length <= stopAtOpen) return puzzle;

    const index = current.open[random.int(current.open.length)]!;
    const cell = cells[index]!;
    if (cell.kind !== "white") continue;
    const across = runs[cell.across]!;
    const down = runs[cell.down]!;
    const old = solution[index]!;

    let taken = 0;
    for (const other of [...across.cells, ...down.cells]) {
      if (other !== index) taken |= 1 << (solution[other]! - 1);
    }
    const choices = DIGIT_LIST.filter((digit) => !(taken & (1 << (digit - 1))) && digit !== old);
    if (choices.length === 0) continue;

    const setDigit = (digit: number) => {
      const delta = digit - solution[index]!;
      solution[index] = digit;
      across.sum += delta;
      down.sum += delta;
    };
    setDigit(choices[random.int(choices.length)]!);
    const next = reduce(puzzle, options.technique);
    if (next.excess <= current.excess && (options.allow?.(puzzle) ?? true)) current = next;
    else setDigit(old);
  }
  return current.open.length <= stopAtOpen ? puzzle : null;
}

export interface AttemptOptions extends LayoutOptions {
  difficulty: Difficulty;
  maxSteps: number;
}

/** Share of white cells left open for the hardest kind of reasoning. */
const HARD_OPEN_SHARE = 0.3;

/** One attempt: layout, fill, refine. Returns null if a stage fails or misses the difficulty. */
export function attemptPuzzle(size: GridSize, options: AttemptOptions, random: Random): Puzzle | null {
  const layout = generateLayout(size, options, random);
  if (!layout) return null;
  const grid = fillLayout(layout, size.width, random);
  if (!grid) return null;

  const puzzle = puzzleFromGrid(size.width, grid);
  const { difficulty, maxSteps } = options;
  if (difficulty === "easy") return refine(puzzle, random, { technique: "combinations", maxSteps });

  if (difficulty === "medium") {
    const refined = refine(puzzle, random, { technique: "exact", maxSteps });
    return refined && rate(refined) === "medium" ? refined : null;
  }

  // Hard: get close with exact reasoning, then let probing close the rest
  // while exact reasoning alone must keep failing.
  const whiteCount = puzzle.cells.filter((cell) => cell.kind === "white").length;
  const stopAtOpen = Math.max(2, Math.round(whiteCount * HARD_OPEN_SHARE));
  const isOpenFor = (technique: Technique) => (candidate: Puzzle) => reduce(candidate, technique).excess > 0;
  const close = refine(puzzle, random, { technique: "exact", maxSteps, stopAtOpen });
  if (!close || !isOpenFor("exact")(close)) return null;
  return refine(close, random, { technique: "probing", maxSteps: Math.ceil(maxSteps / 4), allow: isOpenFor("exact") });
}

// ---------- Public entry ----------

export interface GenerateRequest {
  size: GridSize;
  difficulty: Difficulty;
  /** 32-bit seed; the same request always yields the same puzzle. */
  seed: number;
}

export interface GeneratedPuzzle {
  puzzle: Puzzle;
  /** The difficulty actually reached. It differs from the request if the grid cannot carry it. */
  difficulty: Difficulty;
}

/** Bump when a change makes existing seeds produce different puzzles. */
export const GENERATOR_VERSION = 1;

// Measured values: short refinements with many restarts converge fastest,
// and grids beyond 14×14 need denser layouts to converge at all.
const STEPS_PER_ATTEMPT = 400;
const ATTEMPTS_PER_DIFFICULTY = 40;
const BLOCK_RATIO_SPREAD = 0.08;
const BLOCK_RATIO_SMALL = 0.28;
const BLOCK_RATIO_LARGE = 0.34;
const SMALL_INNER_CELLS = 13 * 13;
const LARGE_INNER_CELLS = 19 * 19;

function minBlockRatio({ width, height }: GridSize): number {
  const inner = (width - 1) * (height - 1);
  const share = Math.min(1, Math.max(0, (inner - SMALL_INNER_CELLS) / (LARGE_INNER_CELLS - SMALL_INNER_CELLS)));
  return BLOCK_RATIO_SMALL + share * (BLOCK_RATIO_LARGE - BLOCK_RATIO_SMALL);
}

/** The requested difficulty first, then easier ones, then harder ones as a last resort. */
function fallbackOrder(requested: Difficulty): Difficulty[] {
  const level = DIFFICULTIES.indexOf(requested);
  return [...DIFFICULTIES.slice(0, level + 1).reverse(), ...DIFFICULTIES.slice(level + 1)];
}

/**
 * Generates a puzzle with exactly one solution that can be solved without guessing.
 * Limits are counted in attempts, never in time, so results do not depend on the device.
 */
export function generatePuzzle(request: GenerateRequest): GeneratedPuzzle {
  const random = createRandom(request.seed);
  const baseRatio = minBlockRatio(request.size);
  for (const difficulty of fallbackOrder(request.difficulty)) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_DIFFICULTY; attempt++) {
      const puzzle = attemptPuzzle(
        request.size,
        {
          difficulty,
          blockRatio: baseRatio + random.next() * BLOCK_RATIO_SPREAD,
          maxRunLength: MAX_RUN_LENGTH,
          maxSteps: STEPS_PER_ATTEMPT,
        },
        random,
      );
      if (puzzle) return { puzzle, difficulty };
    }
  }
  throw new Error(`No puzzle found for ${request.size.width}×${request.size.height}`);
}
