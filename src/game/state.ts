import { combinations, digitBit, type DigitSet } from "../engine/combinations";
import { NO_AIDS, score, worth, type AidCounts, type AidKind, type Score } from "../engine/score";
import type { Difficulty, Direction, Puzzle, Run } from "../engine/types";
import { eraseAt, type InkStroke } from "./ink";

export type MoveDirection = "up" | "down" | "left" | "right";

/** Content of one cell before a change, enough to undo it. */
export interface CellSnapshot {
  cell: number;
  value: number;
  notes: DigitSet;
  /** Set when the digit came from the app as a hint. */
  hinted?: boolean;
}

/** Optional comforts. With all of them off the app only does what it is told. */
export interface GameRules {
  /** Entering a digit removes it from the notes of the cell's two runs. */
  autoCleanNotes: boolean;
  /** After entering a digit the selection moves to the next empty cell of the run. */
  autoAdvance: boolean;
}

export const PURIST_RULES: GameRules = { autoCleanNotes: false, autoAdvance: false };

export interface GameState {
  /** Code that reproduces the puzzle. */
  code: string;
  difficulty: Difficulty;
  puzzle: Puzzle;
  /** Entered digit per cell, 0 for empty. */
  values: number[];
  /** Pencil marks per cell as a digit set. */
  notes: DigitSet[];
  /** Cells whose digit the app filled in as a hint; they stay recognisable as not the player's own. */
  hints: boolean[];
  /** Handwritten notes on top of the board. They are not part of the undo history. */
  ink: InkStroke[];
  /** The selected cell, or `NO_CELL` while the player is only looking. */
  selected: number;
  /** Further cells selected by dragging; notes and erasing apply to them too. */
  extra: number[];
  /** The direction the player is working in; decides where auto-advance goes. */
  axis: Direction;
  noteMode: boolean;
  /** Combinations are shown for the selected cell only and hide again on moving on. */
  showCombinations: boolean;
  /** The last action was a check; its result is announced until the next change. */
  checked: boolean;
  /** Cells the last check found wrong. Each stays marked until its digit changes. */
  marked: number[];
  /** How often the player asked for each kind of help. Undoing a move does not take a request back. */
  aids: AidCounts;
  /** The solution was printed while the puzzle was unsolved, so the sheet is worth nothing. */
  solutionPrinted: boolean;
  /** Points this sheet earned for the ledger, or null if it was not rated. */
  credited: number | null;
  /** Started with advanced options (a code or a size of one's own): this sheet is never rated. */
  unrated: boolean;
  /** Each step is the set of cells one action changed. */
  undo: CellSnapshot[][];
  redo: CellSnapshot[][];
  elapsedMs: number;
  solved: boolean;
}

/** Value of `selected` when no cell is selected. */
export const NO_CELL = -1;

/** How close (in cells) the eraser has to come to a stroke to remove it. The ring on the board shows this size. */
export const ERASER_RADIUS = 0.3;

export type GameAction =
  | { type: "select"; cell: number }
  | { type: "deselect" }
  | { type: "extend"; cell: number }
  | { type: "selectRun"; run: number }
  | { type: "move"; direction: MoveDirection }
  | { type: "digit"; digit: number; asNote?: boolean }
  | { type: "erase" }
  | { type: "toggleNoteMode" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "toggleCombinations" }
  | { type: "check" }
  | { type: "hint" }
  | { type: "tick"; ms: number }
  | { type: "draw"; stroke: InkStroke }
  | { type: "eraseInk"; x: number; y: number }
  | { type: "clearInk" }
  | { type: "solutionPrinted" }
  | { type: "credit"; points: number };

export function createGame(puzzle: Puzzle, difficulty: Difficulty, code: string, unrated = false): GameState {
  const empty = () => new Array<number>(puzzle.cells.length).fill(0);
  return {
    code,
    difficulty,
    puzzle,
    values: empty(),
    notes: empty(),
    hints: puzzle.cells.map(() => false),
    ink: [],
    selected: puzzle.cells.findIndex((cell) => cell.kind === "white"),
    extra: [],
    axis: "across",
    noteMode: false,
    showCombinations: false,
    checked: false,
    marked: [],
    aids: NO_AIDS,
    solutionPrinted: false,
    credited: null,
    unrated,
    undo: [],
    redo: [],
    elapsedMs: 0,
    solved: false,
  };
}

// ---------- Selectors ----------

/** The across and down run of a white cell. */
export function runsOfCell(puzzle: Puzzle, index: number): Run[] {
  const cell = puzzle.cells[index];
  if (cell?.kind !== "white") return [];
  return [puzzle.runs[cell.across], puzzle.runs[cell.down]].filter((run) => run !== undefined);
}

/** Combinations of a run that contain every digit already entered in it. */
export function fittingCombinations(state: GameState, run: Run): DigitSet[] {
  const placed = run.cells.reduce((set, cell) => set | (state.values[cell] ? digitBit(state.values[cell]!) : 0), 0);
  return combinations(run.sum, run.cells.length).filter((combination) => (combination & placed) === placed);
}

export const wrongCells = (state: Pick<GameState, "values" | "puzzle">): number[] =>
  state.values.flatMap((value, index) => (value !== 0 && value !== state.puzzle.solution[index] ? [index] : []));

export const isFull = (state: GameState): boolean =>
  state.puzzle.cells.every((cell, index) => cell.kind === "block" || state.values[index] !== 0);

/** Share of the white cells that hold a digit, from 0 to 1. It says how full the sheet is, never how right. */
export function fillRatio(state: GameState): number {
  const white = state.puzzle.cells.flatMap((cell, index) => (cell.kind === "white" ? [index] : []));
  return white.length === 0 ? 0 : white.filter((index) => state.values[index] !== 0).length / white.length;
}

/** What the sheet is worth right now: its value less the petals its aids have cost. */
export const scoreOf = (state: GameState): Score =>
  score(worth(state.puzzle, state.difficulty), state.aids, state.solutionPrinted);

/** Ids of the runs whose cells all hold a digit and whose digits pass the test. Pencil marks do not count. */
function filledRuns(state: GameState, test: (digits: number[], run: Run) => boolean): number[] {
  return state.puzzle.runs.flatMap((run, id) => {
    const digits = run.cells.map((cell) => state.values[cell] ?? 0);
    return !digits.includes(0) && test(digits, run) ? [id] : [];
  });
}

const sumOf = (digits: number[]) => digits.reduce((a, b) => a + b, 0);

/** Ids of runs that are filled completely, without repeats and with the right sum. */
export const completedRuns = (state: GameState): number[] =>
  filledRuns(state, (digits, run) => new Set(digits).size === digits.length && sumOf(digits) === run.sum);

/**
 * Ids of runs that are filled completely but add up to something else than
 * their sum. This checks the entries against the rules, never against the solution.
 */
export const mismatchedRuns = (state: GameState): number[] => filledRuns(state, (digits, run) => sumOf(digits) !== run.sum);

/** Per cell, the digits entered in its two runs: in an empty cell, pencil marks for these are spent. */
export function takenDigits(state: GameState): DigitSet[] {
  const taken = new Array<DigitSet>(state.puzzle.cells.length).fill(0);
  for (const run of state.puzzle.runs) {
    const entered = run.cells.reduce((set, cell) => set | (state.values[cell] ? digitBit(state.values[cell]!) : 0), 0);
    for (const cell of run.cells) taken[cell]! |= entered;
  }
  return taken;
}

// ---------- Changing cells ----------

const snapshotOf = (state: GameState, cell: number): CellSnapshot => ({
  cell,
  value: state.values[cell] ?? 0,
  notes: state.notes[cell] ?? 0,
  ...(state.hints[cell] && { hinted: true }),
});

/** Puts snapshots into the grid without touching the history. */
function apply(state: GameState, snapshots: readonly CellSnapshot[]): GameState {
  const values = [...state.values];
  const notes = [...state.notes];
  const hints = [...state.hints];
  for (const snapshot of snapshots) {
    values[snapshot.cell] = snapshot.value;
    notes[snapshot.cell] = snapshot.notes;
    hints[snapshot.cell] = snapshot.hinted ?? false;
  }
  const marked = state.marked.filter((cell) => values[cell] === state.values[cell]);
  return {
    ...state,
    values,
    notes,
    hints,
    checked: false,
    marked: marked.length === state.marked.length ? state.marked : marked,
    solved: values.every((entered, index) => entered === state.puzzle.solution[index]),
  };
}

/** Applies changes as one undoable step. Cells that would stay the same are left out. */
function commit(state: GameState, changes: readonly CellSnapshot[]): GameState {
  const effective = changes.filter(
    ({ cell, value, notes, hinted = false }) =>
      state.values[cell] !== value || state.notes[cell] !== notes || state.hints[cell] !== hinted,
  );
  if (effective.length === 0) return state;
  const before = effective.map(({ cell }) => snapshotOf(state, cell));
  return { ...apply(state, effective), undo: [...state.undo, before], redo: [] };
}

/** Moves the last step of one history stack into the grid and its counterpart onto the other. */
function travel(state: GameState, from: "undo" | "redo"): GameState {
  const step = state[from].at(-1);
  if (!step?.[0]) return state;
  const to = from === "undo" ? "redo" : "undo";
  return {
    ...apply(state, step),
    selected: step[0].cell,
    extra: [],
    showCombinations: false,
    [from]: state[from].slice(0, -1),
    [to]: [...state[to], step.map(({ cell }) => snapshotOf(state, cell))],
  };
}

// ---------- Selecting ----------

const isWhite = (state: GameState, cell: number) => state.puzzle.cells[cell]?.kind === "white";

const select = (state: GameState, cell: number): GameState =>
  !isWhite(state, cell) || (cell === state.selected && state.extra.length === 0)
    ? state
    : { ...state, selected: cell, extra: [], showCombinations: cell === state.selected && state.showCombinations };

function nextWhiteCell(state: GameState, direction: MoveDirection): number {
  const { width, cells } = state.puzzle;
  // With nothing selected, the arrow keys start at the first cell.
  if (!isWhite(state, state.selected)) return cells.findIndex((cell) => cell.kind === "white");
  const step = { up: -width, down: width, left: -1, right: 1 }[direction];
  const sameLine = (index: number) =>
    Math.abs(step) !== 1 || Math.floor(index / width) === Math.floor(state.selected / width);
  for (let index = state.selected + step; index >= 0 && index < cells.length && sameLine(index); index += step) {
    if (isWhite(state, index)) return index;
  }
  return state.selected;
}

/** The next empty cell after the selected one in the run the player is working along. */
function nextEmptyInRun(state: GameState): number {
  const run = runsOfCell(state.puzzle, state.selected).find(({ direction }) => direction === state.axis);
  const rest = run?.cells.slice(run.cells.indexOf(state.selected) + 1) ?? [];
  return rest.find((cell) => state.values[cell] === 0) ?? state.selected;
}

// ---------- Entering ----------

/**
 * Cells a note goes into. A single cell takes it even over its digit; across
 * several cells only the empty ones do, so dragging never wipes out entries.
 */
function noteTargets(state: GameState): number[] {
  const cells = [state.selected, ...state.extra].filter((cell) => isWhite(state, cell));
  return cells.length === 1 ? cells : cells.filter((cell) => state.values[cell] === 0);
}

/** A digit hides the notes of its cell, so replacing it starts from none. */
const visibleNotes = (state: GameState, cell: number): DigitSet => (state.values[cell] === 0 ? state.notes[cell]! : 0);

/** Pencil marks that every note target has. A note key for one of them takes it away again. */
export function sharedNotes(state: GameState): DigitSet {
  const targets = noteTargets(state);
  return targets.length === 0 ? 0 : targets.reduce((set, cell) => set & visibleNotes(state, cell), ~0);
}

/** Toggles a pencil mark in the note targets: on, unless all of them have it already. */
function enterNote(state: GameState, digit: number): GameState {
  const bit = digitBit(digit);
  const remove = (sharedNotes(state) & bit) !== 0;
  return commit(
    state,
    noteTargets(state).map((cell) => {
      const notes = visibleNotes(state, cell);
      return { cell, value: 0, notes: remove ? notes & ~bit : notes | bit };
    }),
  );
}

function enterValue(state: GameState, digit: number, rules: GameRules): GameState {
  const cell = state.selected;
  const value = state.values[cell] === digit ? 0 : digit; // the same digit again removes it
  const changes: CellSnapshot[] = [{ cell, value, notes: 0 }];
  if (value !== 0 && rules.autoCleanNotes) {
    const bit = digitBit(digit);
    for (const run of runsOfCell(state.puzzle, cell)) {
      for (const other of run.cells) {
        const notes = state.notes[other] ?? 0;
        if (other !== cell && notes & bit) changes.push({ ...snapshotOf(state, other), notes: notes & ~bit });
      }
    }
  }
  const next = select(commit(state, changes), cell);
  return value !== 0 && rules.autoAdvance && !next.solved ? select(next, nextEmptyInRun(next)) : next;
}

// ---------- Reducer ----------

const withAid = (state: GameState, kind: AidKind): GameState => ({
  ...state,
  aids: { ...state.aids, [kind]: state.aids[kind] + 1 },
});

export function gameReducer(state: GameState, action: GameAction, rules: GameRules = PURIST_RULES): GameState {
  // Looking around and scribbling always work; a solved puzzle can no longer be changed.
  switch (action.type) {
    case "select":
      return select(state, action.cell);
    case "deselect":
      return state.selected === NO_CELL ? state : { ...state, selected: NO_CELL, extra: [], showCombinations: false };
    case "draw":
      return action.stroke.points.length < 2 ? state : { ...state, ink: [...state.ink, action.stroke] };
    case "eraseInk": {
      const ink = eraseAt(state.ink, action.x, action.y, ERASER_RADIUS);
      return ink === state.ink ? state : { ...state, ink };
    }
    case "clearInk":
      return state.ink.length === 0 ? state : { ...state, ink: [] };
    case "extend":
      return !isWhite(state, action.cell) || action.cell === state.selected || state.extra.includes(action.cell)
        ? state
        : { ...state, extra: [...state.extra, action.cell] };
    case "selectRun": {
      const run = state.puzzle.runs[action.run];
      if (!run) return state;
      const target = run.cells.find((cell) => state.values[cell] === 0) ?? run.cells[0]!;
      return { ...select(state, target), axis: run.direction };
    }
    case "move": {
      const axis: Direction = action.direction === "left" || action.direction === "right" ? "across" : "down";
      return { ...select(state, nextWhiteCell(state, action.direction)), axis };
    }
    case "solutionPrinted":
      // Once the puzzle is solved its solution is no advantage any more.
      return state.solved || state.solutionPrinted ? state : { ...state, solutionPrinted: true };
    case "credit":
      return state.solved && state.credited === null ? { ...state, credited: action.points } : state;
  }
  if (state.solved) return state;

  switch (action.type) {
    case "digit":
    case "erase":
    case "toggleCombinations":
    case "hint":
      // These act on the selected cell, so they need one.
      if (!isWhite(state, state.selected)) return state;
  }

  switch (action.type) {
    case "digit":
      return (action.asNote ?? state.noteMode) ? enterNote(state, action.digit) : enterValue(state, action.digit, rules);
    case "erase":
      return commit(
        state,
        [state.selected, ...state.extra].map((cell) => ({ cell, value: 0, notes: 0 })),
      );
    case "toggleNoteMode":
      return { ...state, noteMode: !state.noteMode };
    case "undo":
    case "redo":
      return travel(state, action.type);
    case "toggleCombinations":
      // Only opening counts as asking for help.
      return { ...(state.showCombinations ? state : withAid(state, "combinations")), showCombinations: !state.showCombinations };
    case "check":
      return { ...withAid(state, "check"), checked: true, marked: wrongCells(state) };
    case "hint": {
      const solution = state.puzzle.solution[state.selected] ?? 0;
      if (state.values[state.selected] === solution) return state;
      return withAid(commit(state, [{ cell: state.selected, value: solution, notes: 0, hinted: true }]), "hint");
    }
    case "tick":
      return { ...state, elapsedMs: state.elapsedMs + action.ms };
  }
}
