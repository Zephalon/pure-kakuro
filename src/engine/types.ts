export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type Direction = "across" | "down";

export type Difficulty = "easy" | "medium" | "hard";

/** A sequence of white cells that must add up to `sum` without repeating a digit. */
export interface Run {
  direction: Direction;
  /** Cell indices in reading order (row-major index into `Puzzle.cells`). */
  cells: number[];
  sum: number;
  /** Index of the block cell that displays this run's sum. */
  clueCell: number;
}

/** A block cell; `across`/`down` hold the id of the run it is the clue for, if any. */
export interface BlockCell {
  kind: "block";
  across?: number;
  down?: number;
}

/** A playable cell; `across`/`down` hold the ids of the two runs it belongs to. */
export interface WhiteCell {
  kind: "white";
  across: number;
  down: number;
}

export type Cell = BlockCell | WhiteCell;

export interface Puzzle {
  /** Grid size including the clue row and clue column. */
  width: number;
  height: number;
  cells: Cell[];
  runs: Run[];
  /** Solution digit per cell, 0 for block cells. */
  solution: number[];
}

export interface GridSize {
  width: number;
  height: number;
}
