import type { Cell, Direction, Puzzle, Run } from "./types";

const BLOCK = "#";
const MIN_RUN_LENGTH = 2;
export const MAX_RUN_LENGTH = 9;
const DIRECTIONS: readonly Direction[] = ["across", "down"];

function parseCell(char: string): number {
  if (char === BLOCK) return 0;
  const digit = Number(char);
  if (!Number.isInteger(digit) || digit < 1 || digit > 9) {
    throw new Error(`Invalid layout character "${char}"`);
  }
  return digit;
}

/**
 * Builds a puzzle from a solved grid in row-major order, where 0 is a block
 * and 1–9 is the solution of a white cell.
 * Throws if the grid breaks a structural Kakuro rule. Uniqueness of the
 * solution is not checked here.
 */
export function puzzleFromGrid(width: number, solution: readonly number[]): Puzzle {
  const height = solution.length / width;
  if (width < 1 || !Number.isInteger(height) || height < 1) {
    throw new Error("Grid must be a non-empty rectangle");
  }

  const digitAt = (index: number) => solution[index] ?? 0;
  const runs: Run[] = [];
  const runOfCell = { across: new Map<number, number>(), down: new Map<number, number>() };
  const runOfClue = { across: new Map<number, number>(), down: new Map<number, number>() };

  for (const direction of DIRECTIONS) {
    const step = direction === "across" ? 1 : width;
    solution.forEach((digit, index) => {
      if (digit === 0) return;
      const startsLine = direction === "across" ? index % width === 0 : index < width;
      if (startsLine) throw new Error(`White cell ${index} has no clue cell (${direction})`);
      const clueCell = index - step;
      if (digitAt(clueCell) !== 0) return; // not the first cell of a run

      const lineEnd = direction === "across" ? index - (index % width) + width : solution.length;
      const cells: number[] = [];
      for (let i = index; i < lineEnd && digitAt(i) !== 0; i += step) cells.push(i);

      const digits = cells.map(digitAt);
      if (cells.length < MIN_RUN_LENGTH || cells.length > MAX_RUN_LENGTH) {
        throw new Error(`Run at cell ${index} (${direction}) has invalid length ${cells.length}`);
      }
      if (new Set(digits).size !== digits.length) {
        throw new Error(`Run at cell ${index} (${direction}) repeats a digit`);
      }

      const id = runs.push({ direction, cells, sum: digits.reduce((a, b) => a + b, 0), clueCell }) - 1;
      cells.forEach((cell) => runOfCell[direction].set(cell, id));
      runOfClue[direction].set(clueCell, id);
    });
  }

  const cells = solution.map((digit, index): Cell =>
    digit === 0
      ? { kind: "block", across: runOfClue.across.get(index), down: runOfClue.down.get(index) }
      : // Every white cell was assigned to one run per direction above.
        { kind: "white", across: runOfCell.across.get(index)!, down: runOfCell.down.get(index)! },
  );

  return { width, height, cells, runs, solution: [...solution] };
}

/** Builds a puzzle from rows of text where `#` is a block and a digit is a solved white cell. */
export function puzzleFromSolution(rows: readonly string[]): Puzzle {
  const width = rows[0]?.length ?? 0;
  if (width === 0 || rows.some((row) => row.length !== width)) {
    throw new Error("Layout rows must be non-empty and of equal length");
  }
  return puzzleFromGrid(width, [...rows.join("")].map(parseCell));
}
