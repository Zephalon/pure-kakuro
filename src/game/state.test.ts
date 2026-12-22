import { describe, expect, it } from "vitest";
import { digitBit, digitsOf } from "../engine/combinations";
import { puzzleFromSolution } from "../engine/puzzle";
import { NO_AIDS } from "../engine/score";
import {
  aidOf,
  completedRuns,
  createGame,
  fillRatio,
  fittingCombinations,
  gameReducer,
  isFull,
  mismatchedRuns,
  NO_CELL,
  NO_INK_HISTORY,
  runsOfCell,
  scoreOf,
  sharedNotes,
  takenDigits,
  wrongCells,
  type GameAction,
  type GameRules,
  type GameState,
} from "./state";
import { addPoint, eraserPath, rubOut, strokePath, type InkStroke, type Stroke } from "./ink";
import { parseSavedGame } from "./storage";

// Cells 4, 5, 7, 8 are white; sums: across 4 and 6, down 3 and 7.
const puzzle = puzzleFromSolution(["###", "#13", "#24"]);
const start = () => createGame(puzzle, "easy", "3x3E1-1");
const play = (state: GameState, ...actions: GameAction[]) => actions.reduce((current, action) => gameReducer(current, action), state);
const playWith = (rules: Partial<GameRules>, state: GameState, ...actions: GameAction[]) =>
  actions.reduce((current, action) => gameReducer(current, action, { autoCleanNotes: false, autoAdvance: false, ...rules }), state);
const digit = (value: number): GameAction => ({ type: "digit", digit: value });
const select = (cell: number): GameAction => ({ type: "select", cell });

describe("entering digits", () => {
  it("starts on the first white cell", () => {
    expect(start().selected).toBe(4);
  });

  it("sets a digit and removes it when entered again", () => {
    const state = play(start(), digit(5));
    expect(state.values[4]).toBe(5);
    expect(play(state, digit(5)).values[4]).toBe(0);
  });

  it("accepts wrong digits without comment", () => {
    const state = play(start(), digit(9));
    expect(state.values[4]).toBe(9);
    expect(state.checked).toBe(false);
  });

  it("clears the notes of a cell when it gets a digit", () => {
    const state = play(start(), { type: "toggleNoteMode" }, digit(1), { type: "toggleNoteMode" }, digit(3));
    expect([state.values[4], state.notes[4]]).toEqual([3, 0]);
  });
});

describe("notes", () => {
  const noting = () => play(start(), { type: "toggleNoteMode" });

  it("toggles pencil marks", () => {
    const state = play(noting(), digit(1), digit(3), digit(9), digit(3));
    expect(digitsOf(state.notes[4]!)).toEqual([1, 9]);
  });

  it("keeps notes of other cells when a digit is placed", () => {
    const state = play(noting(), digit(1), select(5), { type: "toggleNoteMode" }, digit(1));
    expect(state.notes[4]).toBe(digitBit(1));
  });
});

describe("history", () => {
  it("undoes and redoes changes in order", () => {
    const state = play(start(), digit(1), select(5), digit(3));
    const undone = play(state, { type: "undo" }, { type: "undo" });
    expect(undone.values).toEqual(start().values);
    expect(undone.selected).toBe(4);
    expect(play(undone, { type: "redo" }, { type: "redo" }).values).toEqual(state.values);
  });

  it("drops the redo history after a new change", () => {
    const state = play(start(), digit(1), { type: "undo" }, digit(2), { type: "redo" });
    expect(state.values[4]).toBe(2);
  });

  it("does nothing when there is no history", () => {
    const state = start();
    expect(play(state, { type: "undo" }, { type: "redo" })).toBe(state);
  });
});

describe("moving", () => {
  it("moves to the next white cell and stays at the edge", () => {
    expect(play(start(), { type: "move", direction: "right" }).selected).toBe(5);
    expect(play(start(), { type: "move", direction: "down" }).selected).toBe(7);
    expect(play(start(), { type: "move", direction: "left" }).selected).toBe(4);
    expect(play(start(), { type: "move", direction: "up" }).selected).toBe(4);
  });

  it("ignores block cells", () => {
    expect(play(start(), select(0)).selected).toBe(4);
  });
});

describe("help on request", () => {
  it("counts opening the combinations, not closing them", () => {
    const opened = play(start(), { type: "toggleCombinations" });
    expect([opened.showCombinations, opened.aids.combinations]).toEqual([true, 1]);
    expect(play(opened, { type: "toggleCombinations" }).aids).toEqual({ ...NO_AIDS, combinations: 1 });
  });

  it("hides the combinations when moving on", () => {
    expect(play(start(), { type: "toggleCombinations" }, select(5)).showCombinations).toBe(false);
  });

  it("lists only combinations that contain the entered digits", () => {
    const [across] = runsOfCell(puzzle, 7);
    expect(fittingCombinations(start(), across!).map((set) => digitsOf(set).join(""))).toEqual(["15", "24"]);
    const state = play(start(), select(7), digit(2));
    expect(fittingCombinations(state, across!).map((set) => digitsOf(set).join(""))).toEqual(["24"]);
  });

  it("marks wrong entries after a check until they are changed", () => {
    const checked = play(start(), digit(9), select(5), digit(9), { type: "check" });
    expect([checked.checked, checked.aids.check, checked.marked]).toEqual([true, 1, [4, 5]]);
    // Changing one of them ends the announcement and takes only its own mark away.
    const corrected = play(checked, digit(8));
    expect([corrected.checked, corrected.marked]).toEqual([false, [4]]);
    expect(play(corrected, select(6), digit(9)).marked).toEqual([4]);
    expect(play(corrected, select(4), { type: "erase" }).marked).toEqual([]);
  });

  it("does not mark entries that went wrong after the check", () => {
    const state = play(start(), { type: "check" }, digit(9));
    expect([state.marked, wrongCells(state)]).toEqual([[], [4]]);
  });

  it("reveals the selected cell as a hint", () => {
    const state = play(start(), { type: "hint" });
    expect([state.values[4], state.aids.hint]).toEqual([1, 1]);
    expect(play(state, { type: "hint" }).aids).toEqual({ ...NO_AIDS, hint: 1 });
  });

  it("keeps an aid counted when its move is undone", () => {
    expect(play(start(), { type: "hint" }, { type: "undo" }).aids.hint).toBe(1);
  });

  it("remembers which digits were hints, through undo and redo, until the player overwrites them", () => {
    const hinted = play(start(), { type: "hint" });
    expect(hinted.hints[4]).toBe(true);
    const undone = play(hinted, { type: "undo" });
    expect([undone.values[4], undone.hints[4]]).toEqual([0, false]);
    expect(play(undone, { type: "redo" }).hints[4]).toBe(true);
    expect(play(hinted, digit(5)).hints[4]).toBe(false);
    expect(play(hinted, { type: "erase" }).hints[4]).toBe(false);
  });
});

describe("finishing", () => {
  const solve = () => play(start(), digit(1), select(5), digit(3), select(7), digit(2), select(8), digit(4));

  it("measures how full the sheet is, whatever was entered", () => {
    expect(fillRatio(start())).toBe(0);
    expect(fillRatio(play(start(), digit(9), select(5), digit(9)))).toBe(0.5);
    expect(fillRatio(solve())).toBe(1);
  });

  it("detects the solved puzzle and locks it", () => {
    const solved = solve();
    expect(solved.solved).toBe(true);
    expect(play(solved, digit(9), { type: "erase" }, { type: "undo" }, { type: "tick", ms: 1000 })).toBe(solved);
  });

  it("tells a full but wrong grid apart", () => {
    const state = play(start(), digit(1), select(5), digit(3), select(7), digit(2), select(8), digit(5));
    expect([isFull(state), state.solved]).toEqual([true, false]);
  });

  it("counts time while playing", () => {
    expect(play(start(), { type: "tick", ms: 1000 }, { type: "tick", ms: 500 }).elapsedMs).toBe(1500);
  });
});

describe("scoring", () => {
  const solve = (state: GameState) => play(state, select(4), digit(1), select(5), digit(3), select(7), digit(2), select(8), digit(4));

  it("is worth its cells times its level, less the petals its aids cost", () => {
    // A 3 × 3 has 2 × 2 cells besides the clues; easy counts once.
    expect(scoreOf(start())).toEqual({ aids: 0, petals: 0, share: 1, points: 4 });
    const helped = play(start(), { type: "toggleCombinations" }, { type: "check" }, select(5), { type: "hint" });
    expect(scoreOf(helped)).toMatchObject({ aids: 3, petals: 6, points: 3 });
  });

  it("is worth nothing once the solution was printed, but can still be solved", () => {
    const printed = play(start(), { type: "solutionPrinted" });
    expect([printed.solutionPrinted, scoreOf(printed).points]).toEqual([true, 0]);
    expect(solve(printed).solved).toBe(true);
  });

  it("does not mind a solution printed after solving", () => {
    const solved = solve(start());
    expect(play(solved, { type: "solutionPrinted" })).toBe(solved);
  });

  it("is credited once, and only when solved", () => {
    expect(play(start(), { type: "credit", points: 4 }).credited).toBeNull();
    const credited = play(solve(start()), { type: "credit", points: 4 });
    expect(credited.credited).toBe(4);
    expect(play(credited, { type: "credit", points: 9 })).toBe(credited);
  });
});

describe("notes over a digit", () => {
  it("replaces the digit of a single selected cell", () => {
    const state = play(start(), digit(5), { type: "toggleNoteMode" }, digit(3));
    expect([state.values[4], state.notes[4]]).toEqual([0, digitBit(3)]);
    expect(play(state, { type: "undo" }).values[4]).toBe(5);
  });

  it("replaces a hinted digit and forgets that it was one", () => {
    const state = play(start(), { type: "hint" }, { type: "digit", digit: 2, asNote: true });
    expect([state.values[4], state.hints[4], state.notes[4]]).toEqual([0, false, digitBit(2)]);
  });

  it("tells which notes the keys would take away again", () => {
    const state = play(start(), { type: "toggleNoteMode" }, digit(1), digit(3), { type: "extend", cell: 5 }, digit(3));
    expect(sharedNotes(state)).toBe(digitBit(3));
    expect(sharedNotes(play(start(), digit(5)))).toBe(0);
    expect(sharedNotes(play(start(), { type: "deselect" }))).toBe(0);
  });

  it("leaves digits alone when several cells are selected", () => {
    const state = play(start(), digit(5), { type: "extend", cell: 5 }, { type: "digit", digit: 3, asNote: true });
    expect([state.values[4], state.notes[4], state.notes[5]]).toEqual([5, 0, digitBit(3)]);
  });
});

describe("selecting several cells", () => {
  const extend = (cell: number): GameAction => ({ type: "extend", cell });

  it("puts a note into every selected empty cell", () => {
    const state = play(start(), extend(5), extend(7), { type: "digit", digit: 3, asNote: true });
    expect([4, 5, 7, 8].map((cell) => state.notes[cell])).toEqual([digitBit(3), digitBit(3), digitBit(3), 0]);
  });

  it("removes a note only when all selected cells have it", () => {
    const some = play(start(), { type: "digit", digit: 3, asNote: true }, extend(5));
    const all = play(some, { type: "digit", digit: 3, asNote: true });
    expect([all.notes[4], all.notes[5]]).toEqual([digitBit(3), digitBit(3)]);
    expect(play(all, { type: "digit", digit: 3, asNote: true }).notes[5]).toBe(0);
  });

  it("undoes a multi-cell change in one step", () => {
    const state = play(start(), extend(5), { type: "digit", digit: 3, asNote: true }, { type: "undo" });
    expect(state.notes).toEqual(start().notes);
  });

  it("erases all selected cells and drops the selection on a plain select", () => {
    const state = play(start(), digit(1), select(5), digit(3), extend(4), { type: "erase" });
    expect([state.values[4], state.values[5]]).toEqual([0, 0]);
    expect(play(state, select(5)).extra).toEqual([]);
  });

  it("ignores blocks and cells that are already selected", () => {
    expect(play(start(), extend(0), extend(4), extend(5), extend(5)).extra).toEqual([5]);
  });
});

describe("noting a single digit", () => {
  it("notes the digit without switching the mode", () => {
    const state = play(start(), { type: "digit", digit: 6, asNote: true });
    expect([state.notes[4], state.values[4], state.noteMode]).toEqual([digitBit(6), 0, false]);
  });
});

describe("selecting by clue", () => {
  it("goes to the first empty cell of the run and follows its direction", () => {
    const downRun = puzzle.runs.findIndex((run) => run.direction === "down" && run.cells.includes(4));
    const state = play(start(), digit(1), { type: "selectRun", run: downRun });
    expect([state.selected, state.axis]).toEqual([7, "down"]);
  });
});

describe("optional comforts", () => {
  it("leaves notes alone by default", () => {
    const state = play(start(), select(5), { type: "digit", digit: 1, asNote: true }, select(4), digit(1));
    expect(state.notes[5]).toBe(digitBit(1));
  });

  it("can clean notes in both runs and undo that together with the digit", () => {
    const prepared = play(start(), select(5), { type: "digit", digit: 1, asNote: true }, select(7), { type: "digit", digit: 1, asNote: true }, select(8), { type: "digit", digit: 1, asNote: true }, select(4));
    const state = playWith({ autoCleanNotes: true }, prepared, digit(1));
    expect([5, 7, 8].map((cell) => state.notes[cell])).toEqual([0, 0, digitBit(1)]);
    expect(play(state, { type: "undo" }).notes).toEqual(prepared.notes);
  });

  it("can advance along the working direction", () => {
    expect(playWith({ autoAdvance: true }, start(), digit(1)).selected).toBe(5);
    const down = playWith({ autoAdvance: true }, start(), { type: "move", direction: "down" }, { type: "move", direction: "up" }, digit(1));
    expect(down.selected).toBe(7);
    expect(playWith({ autoAdvance: true }, start(), select(5), digit(3)).selected).toBe(5);
  });
});

describe("completed sums", () => {
  it("lists runs that are filled in correctly", () => {
    const across = puzzle.runs.findIndex((run) => run.direction === "across" && run.cells.includes(4));
    expect(completedRuns(play(start(), digit(1), select(5), digit(3)))).toEqual([across]);
    expect(completedRuns(play(start(), digit(2), select(5), digit(2)))).toEqual([]);
  });

  it("lists full runs that do not add up, whatever the solution says", () => {
    const across = puzzle.runs.findIndex((run) => run.direction === "across" && run.cells.includes(4));
    // 3 + 1 is the sum of 4 as well, only the wrong way round: by the rules this run is fine.
    expect(mismatchedRuns(play(start(), digit(3), select(5), digit(1)))).toEqual([]);
    expect(mismatchedRuns(play(start(), digit(2), select(5), digit(3)))).toEqual([across]);
  });

  it("leaves runs alone that are not full, and does not count pencil marks", () => {
    expect(mismatchedRuns(play(start(), digit(9)))).toEqual([]);
    expect(mismatchedRuns(play(start(), digit(9), select(5), { type: "digit", digit: 9, asNote: true }))).toEqual([]);
  });

  it("knows per cell which digits its row and column already hold", () => {
    // Cell 4 holds 1 and cell 8 holds 4: cell 5 shares a run with each, cell 7 as well.
    const taken = takenDigits(play(start(), digit(1), select(8), digit(4)));
    expect([5, 7].map((cell) => digitsOf(taken[cell]!))).toEqual([[1, 4], [1, 4]]);
    expect(takenDigits(start()).every((set) => set === 0)).toBe(true);
  });
});

describe("no selection", () => {
  const idle = () => play(start(), digit(1), { type: "deselect" });

  it("deselects and hides the combinations", () => {
    const state = play(start(), { type: "toggleCombinations" }, { type: "deselect" });
    expect([state.selected, state.showCombinations]).toEqual([NO_CELL, false]);
  });

  it("ignores entries while nothing is selected", () => {
    const state = idle();
    expect(play(state, digit(5), { type: "erase" }, { type: "hint" }, { type: "toggleCombinations" })).toBe(state);
  });

  it("starts at the first cell when an arrow key is pressed", () => {
    expect(play(idle(), { type: "move", direction: "right" }).selected).toBe(4);
  });
});

describe("telling aids apart", () => {
  const counted = (state: GameState, action: GameAction) => {
    const after = play(state, action);
    return (Object.keys(after.aids) as (keyof typeof after.aids)[]).find((kind) => after.aids[kind] > state.aids[kind]) ?? null;
  };
  const states = {
    fresh: start(),
    "combinations open": play(start(), { type: "toggleCombinations" }),
    "cell already right": play(start(), digit(1)),
    "nothing selected": play(start(), { type: "deselect" }),
    solved: play(start(), digit(1), select(5), digit(3), select(7), digit(2), select(8), digit(4)),
  };
  const actions: GameAction[] = [{ type: "check" }, { type: "toggleCombinations" }, { type: "hint" }, digit(2), { type: "undo" }];

  it.each(Object.entries(states))("names the aid the reducer counts, %s", (_, state) => {
    for (const action of actions) expect(aidOf(state, action)).toBe(counted(state, action));
  });
});

describe("handwritten notes", () => {
  const ink = (color: InkStroke["color"], ...points: number[]): InkStroke => ({ color, points });
  const drawn = () => play(start(), { type: "draw", stroke: ink("ai", 1, 1, 1.5, 1.5) }, { type: "draw", stroke: ink("fuji", 2, 2) });

  it("collects strokes with their colour, without touching the history of the cells", () => {
    const state = drawn();
    expect(state.ink.map(({ color }) => color)).toEqual(["ai", "fuji"]);
    expect(state.undo).toHaveLength(0);
  });

  it("ignores strokes without a point", () => {
    const state = start();
    expect(play(state, { type: "draw", stroke: ink("ai") })).toBe(state);
  });

  it("rubs out only what lies under the eraser, and keeps the colour of what is left", () => {
    // The stroke runs from (1, 1) to (3, 1); the eraser takes 0.2 on either side of x = 2.
    const state = play(start(), { type: "draw", stroke: ink("moegi", 1, 1, 3, 1) }, { type: "eraseInk", x: 2, y: 1 });
    expect(state.ink).toEqual([ink("moegi", 1, 1, 1.8, 1), ink("moegi", 2.2, 1, 3, 1)]);
  });

  it("removes a dot or a short stroke that lies under it completely", () => {
    expect(play(drawn(), { type: "eraseInk", x: 2, y: 2 }).ink).toEqual([ink("ai", 1, 1, 1.5, 1.5)]);
    expect(play(start(), { type: "draw", stroke: ink("ai", 1, 1, 1.1, 1.1) }, { type: "eraseInk", x: 1.05, y: 1.05 }).ink).toEqual([]);
  });

  it("leaves everything as it is where it touches nothing", () => {
    const state = drawn();
    expect(play(state, { type: "eraseInk", x: 0, y: 2.5 })).toBe(state);
  });

  it("cuts strokes with several points at the edge of its circle", () => {
    // An L from (0, 0) over (2, 0) to (2, 2), rubbed at its corner.
    expect(rubOut([0, 0, 2, 0, 2, 2], 2, 0, 0.5)).toEqual([
      [0, 0, 1.5, 0],
      [2, 0.5, 2, 2],
    ]);
    expect(rubOut([0, 0, 2, 0], 1, 1, 0.5)).toBeNull();
  });

  it("follows a quick swipe in steps of half its radius", () => {
    expect(eraserPath(0, 0, 1, 0, 0.2)).toHaveLength(10);
    expect(eraserPath(0, 0, 0, 0, 0.2)).toEqual([[0, 0]]);
  });

  it("clears everything", () => {
    expect(play(drawn(), { type: "clearInk" }).ink).toEqual([]);
  });

  describe("their own history", () => {
    const undo: GameAction = { type: "undoInk" };
    const redo: GameAction = { type: "redoInk" };
    const rub = (x: number, starts = false): GameAction => ({ type: "eraseInk", x, y: 1, starts });
    // A line from (0, 1) to (4, 1): every rub at an integer x cuts a piece out of it.
    const line = () => play(start(), { type: "draw", stroke: ink("ai", 0, 1, 4, 1) });

    it("takes back strokes one by one, and brings them back", () => {
      const state = drawn();
      expect(play(state, undo).ink).toEqual([ink("ai", 1, 1, 1.5, 1.5)]);
      expect(play(state, undo, undo).ink).toEqual([]);
      expect(play(state, undo, undo, redo, redo).ink).toEqual(state.ink);
    });

    it("takes back clearing", () => {
      const state = drawn();
      expect(play(state, { type: "clearInk" }, undo).ink).toEqual(state.ink);
    });

    it("counts one gesture of the eraser as one step, however much it rubs out", () => {
      const state = line();
      const rubbed = play(state, rub(1, true), rub(2), rub(3));
      expect(rubbed.ink).toHaveLength(4);
      expect(play(rubbed, undo).ink).toEqual(state.ink);
    });

    it("starts a new step with every gesture, even one that begins on bare paper", () => {
      const state = line();
      const once = play(state, rub(1, true));
      expect(play(once, { type: "eraseInk", x: 9, y: 9, starts: true }, rub(3), undo).ink).toEqual(once.ink);
    });

    it("makes no step where nothing changes", () => {
      expect(play(line(), { type: "eraseInk", x: 9, y: 9, starts: true }, undo).ink).toEqual([]);
    });

    it("forgets what was undone once something new is drawn", () => {
      const state = play(drawn(), undo, { type: "draw", stroke: ink("moegi", 3, 3) });
      expect(state.inkHistory.redo).toEqual([]);
      expect(play(state, redo)).toBe(state);
    });

    it("works on a solved sheet and leaves the cell history alone", () => {
      const solved = play(start(), digit(1), select(5), digit(3), select(7), digit(2), select(8), digit(4));
      expect(solved.solved).toBe(true);
      const state = play(solved, { type: "draw", stroke: ink("ai", 1, 1) }, undo);
      expect(state.ink).toEqual([]);
      expect(state.undo).toEqual(solved.undo);
    });
  });

  it("builds path data, with a dot for a single point", () => {
    expect(strokePath([1, 1, 1.5, 2])).toBe("M1 1L1.5 2");
    expect(strokePath([2, 2])).toBe("M2 2L2 2");
  });

  it("merges points that are too close while drawing", () => {
    const stroke: Stroke = [];
    expect([addPoint(stroke, 1, 1), addPoint(stroke, 1.001, 1), addPoint(stroke, 1.234, 1)]).toEqual([true, false, true]);
    expect(stroke).toEqual([1, 1, 1.23, 1]);
  });
});

describe("saved games", () => {
  /** A game as version 4 saved it: aids were one number, and there was no rating. */
  const asVersion4 = (current: GameState, aids = 0): Record<string, unknown> => {
    const old: Record<string, unknown> = { ...current, aids };
    delete old.solutionPrinted;
    delete old.credited;
    return old;
  };

  it("reads the current format, without the history of the handwritten notes", () => {
    const state = play(start(), digit(1), { type: "check" }, { type: "draw", stroke: { color: "moegi", points: [1, 1] } });
    expect(parseSavedGame(JSON.stringify({ version: 8, state }))).toEqual({ ...state, inkHistory: NO_INK_HISTORY });
  });

  it("converts saves from version 7, whose sheets could all be rated", () => {
    const { unrated, ...old } = createGame(puzzle, "easy", "3x3E1-1", true);
    expect(unrated).toBe(true);
    expect(parseSavedGame(JSON.stringify({ version: 7, state: old }))).toEqual(start());
  });

  it("converts saves from version 6, which marked all wrong entries while a check was fresh", () => {
    const withoutMarks = (current: GameState): Record<string, unknown> => {
      const old: Record<string, unknown> = { ...current };
      delete old.marked;
      return old;
    };
    const checked = play(start(), digit(9), { type: "check" });
    expect(parseSavedGame(JSON.stringify({ version: 6, state: withoutMarks(checked) }))).toEqual(checked);
    const moved = play(checked, select(5), digit(9));
    expect(parseSavedGame(JSON.stringify({ version: 6, state: withoutMarks(moved) }))?.marked).toEqual([]);
  });

  it("converts saves from version 5, whose strokes were all indigo", () => {
    const current = play(start(), { type: "draw", stroke: { color: "ai", points: [1, 1, 2, 2] } });
    const old = { ...current, ink: [[1, 1, 2, 2]] };
    expect(parseSavedGame(JSON.stringify({ version: 5, state: old }))).toEqual({ ...current, inkHistory: NO_INK_HISTORY });
  });

  it("converts saves from version 4, whose aids each count as one petal", () => {
    const current = play(start(), digit(1));
    const state = parseSavedGame(JSON.stringify({ version: 4, state: asVersion4(current, 3) }));
    expect(state).toEqual({ ...current, aids: { ...NO_AIDS, earlier: 3 } });
    expect(scoreOf(state!)).toMatchObject({ aids: 3, petals: 3 });
  });

  it("converts saves from version 3", () => {
    const current = play(start(), digit(1));
    const old = asVersion4(current);
    delete old.hints;
    expect(parseSavedGame(JSON.stringify({ version: 3, state: old }))).toEqual(current);
  });

  it("converts saves from version 2", () => {
    const current = play(start(), digit(1));
    const old = asVersion4(current);
    delete old.ink;
    delete old.hints;
    expect(parseSavedGame(JSON.stringify({ version: 2, state: old }))).toEqual(current);
  });

  it("converts saves from version 1", () => {
    const current = play(start(), digit(1));
    const old: Record<string, unknown> = { ...asVersion4(current), undo: current.undo.flat() };
    delete old.extra;
    delete old.axis;
    delete old.ink;
    delete old.hints;
    const state = parseSavedGame(JSON.stringify({ version: 1, state: old }));
    expect(state?.undo).toEqual([[{ cell: 4, value: 0, notes: 0 }]]);
    expect(state?.ink).toEqual([]);
    expect(play(state!, { type: "undo" }).values[4]).toBe(0);
  });

  it("rejects damaged or unknown saves", () => {
    expect(parseSavedGame(null)).toBeNull();
    expect(parseSavedGame("{")).toBeNull();
    expect(parseSavedGame(JSON.stringify({ version: 99, state: start() }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ version: 0, state: start() }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ version: 8, state: { ...start(), values: [] } }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ version: 8, state: { ...start(), hints: [] } }))).toBeNull();
    expect(parseSavedGame(JSON.stringify({ version: 8, state: { ...start(), aids: 2 } }))).toBeNull();
  });
});
