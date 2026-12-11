import { MAX_RUN_LENGTH } from "./puzzle";
import type { Random } from "./random";
import type { GridSize } from "./types";

export interface LayoutOptions {
  /** Share of the inner grid (without clue row and column) that becomes blocks. */
  blockRatio: number;
  /** Longest allowed run, at most 9. */
  maxRunLength: number;
}

/** `true` marks a block. Row-major, clue row and column included. */
export type Layout = boolean[];

const MAX_PLACEMENT_TRIES = 400;

/**
 * Creates a point-symmetric block layout in which every white cell belongs to
 * an across and a down run of valid length and all white cells are connected.
 * Returns null if the random choices led to a dead end.
 */
export function generateLayout(size: GridSize, options: LayoutOptions, random: Random): Layout | null {
  const { width, height } = size;
  const maxRun = Math.min(options.maxRunLength, MAX_RUN_LENGTH);
  const layout: Layout = Array.from({ length: width * height }, (_, i) => i < width || i % width === 0);
  const isWhite = (row: number, col: number) =>
    row > 0 && col > 0 && row < height && col < width && !layout[row * width + col];

  /** A white cell is valid if it has a white neighbour in each direction, so no run has length 1. */
  const isValidWhite = (row: number, col: number) =>
    (isWhite(row, col - 1) || isWhite(row, col + 1)) && (isWhite(row - 1, col) || isWhite(row + 1, col));

  const isConnected = () => {
    const start = layout.indexOf(false);
    if (start === -1) return false;
    const seen = new Uint8Array(layout.length);
    const stack = [start];
    seen[start] = 1;
    let reached = 0;
    while (stack.length > 0) {
      const index = stack.pop()!;
      reached++;
      const row = Math.floor(index / width);
      const col = index % width;
      for (const [r, c] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]] as const) {
        const next = r * width + c;
        if (isWhite(r, c) && !seen[next]) {
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    return reached === layout.filter((block) => !block).length;
  };

  /** Turns a cell and its mirror cell into blocks if the layout stays valid. */
  const tryPlace = (index: number): boolean => {
    const row = Math.floor(index / width);
    const col = index % width;
    const pair = [...new Set([index, (height - row) * width + (width - col)])];
    if (pair.some((cell) => layout[cell])) return false;
    pair.forEach((cell) => (layout[cell] = true));

    const valid =
      pair.every((cell) => {
        const r = Math.floor(cell / width);
        const c = cell % width;
        return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].every(
          ([nr, nc]) => !isWhite(nr!, nc!) || isValidWhite(nr!, nc!),
        );
      }) && isConnected();

    if (!valid) pair.forEach((cell) => (layout[cell] = false));
    return valid;
  };

  /** All runs longer than allowed, as lists of cell indices. */
  const longRuns = (): number[][] => {
    const found: number[][] = [];
    for (const step of [1, width]) {
      layout.forEach((block, index) => {
        if (block || !layout[index - step]) return;
        const cells: number[] = [];
        const lineEnd = step === 1 ? index - (index % width) + width : layout.length;
        for (let i = index; i < lineEnd && !layout[i]; i += step) cells.push(i);
        if (cells.length > maxRun) found.push(cells);
      });
    }
    return found;
  };

  // 1. Break up runs that are too long.
  for (let tries = 0; ; tries++) {
    const runs = longRuns();
    if (runs.length === 0) break;
    if (tries >= MAX_PLACEMENT_TRIES) return null;
    const run = runs[random.int(runs.length)]!;
    // Never cut at the second or second-to-last cell: that would leave a run of length 1.
    const cuts = run.filter((_, position) => position !== 1 && position !== run.length - 2);
    tryPlace(cuts[random.int(cuts.length)]!);
  }

  // 2. Add blocks until the wanted density is reached.
  const inner = (width - 1) * (height - 1);
  const target = Math.round(inner * options.blockRatio);
  const blockCount = () => layout.filter(Boolean).length - (width + height - 1);
  const candidates = random.shuffle(layout.flatMap((block, index) => (block ? [] : [index])));
  for (const index of candidates) {
    if (blockCount() >= target) break;
    tryPlace(index);
  }

  return layout;
}
