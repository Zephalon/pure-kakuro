import { NO_AIDS } from "../engine/score";
import { DEFAULT_INK, type Stroke } from "./ink";
import { NO_INK_HISTORY, wrongCells, type CellSnapshot, type GameState } from "./state";

const STORAGE_KEY = "pure-kakuro:game";

/** The history of the handwritten notes only lives as long as the page. */
type SavedState = Omit<GameState, "inkHistory">;

interface SavedGame {
  version: number;
  state: SavedState;
}

/** Version 1 had one cell per history step and no multi-selection or working direction. */
type GameStateV1 = Omit<GameStateV2, "undo" | "redo" | "extra" | "axis"> & { undo: CellSnapshot[]; redo: CellSnapshot[] };
/** Version 2 had no handwritten notes. */
type GameStateV2 = Omit<GameStateV3, "ink">;
/** Version 3 did not remember which digits were hints. */
type GameStateV3 = Omit<GameStateV4, "hints">;
/** Version 4 counted aids as one number and knew neither a printed solution nor a rating. */
type GameStateV4 = Omit<GameStateV5, "aids" | "solutionPrinted" | "credited"> & { aids: number };
/** Version 5 had one pen colour, so strokes were bare lists of points. */
type GameStateV5 = Omit<GameStateV6, "ink"> & { ink: Stroke[] };
/** Version 6 marked every wrong entry while the check was fresh and none afterwards. */
type GameStateV6 = Omit<GameStateV7, "marked">;
/** Version 7 had no advanced options, so every sheet could be rated. */
type GameStateV7 = Omit<SavedState, "unrated">;

function fromV1(old: GameStateV1): GameStateV2 {
  const steps = (history: CellSnapshot[]) => history.map((snapshot) => [snapshot]);
  return { ...old, extra: [], axis: "across", undo: steps(old.undo), redo: steps(old.redo) };
}

const fromV2 = (old: GameStateV2): GameStateV3 => ({ ...old, ink: [] });

const fromV3 = (old: GameStateV3): GameStateV4 => ({ ...old, hints: old.values.map(() => false) });

/** The kind of the old aids is unknown, so each of them counts as the cheapest. */
const fromV4 = (old: GameStateV4): GameStateV5 => ({
  ...old,
  aids: { ...NO_AIDS, earlier: old.aids },
  solutionPrinted: false,
  credited: null,
});

const fromV5 = (old: GameStateV5): GameStateV6 => ({
  ...old,
  ink: old.ink.map((points) => ({ color: DEFAULT_INK, points })),
});

const fromV6 = (old: GameStateV6): GameStateV7 => {
  const state = { ...old, marked: [] };
  return old.checked ? { ...state, marked: wrongCells(state) } : state;
};

const fromV7 = (old: GameStateV7): SavedState => ({ ...old, unrated: false });

/** Each step lifts a save by one version: the first turns version 1 into 2. */
const STEPS: ((old: never) => unknown)[] = [fromV1, fromV2, fromV3, fromV4, fromV5, fromV6, fromV7];
/** When the saved shape changes, add a step for the previous shape; the version follows. */
const SAVE_VERSION = STEPS.length + 1;

function migrate(saved: SavedGame | null): SavedState | null {
  const version = saved?.version ?? 0;
  if (!saved || !Number.isInteger(version) || version < 1 || version > SAVE_VERSION) return null;
  const steps = STEPS.slice(version - 1) as ((old: unknown) => unknown)[];
  return steps.reduce((state, step) => step(state), saved.state as unknown) as SavedState;
}

/** There is exactly one save slot; saving replaces it. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the ink history is left out on purpose
export function saveGame({ inkHistory: _, ...state }: GameState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SAVE_VERSION, state } satisfies SavedGame));
  } catch {
    // Storage can be full or blocked; the game goes on unsaved.
  }
}

/** Parses a stored save. Returns null if it is missing, damaged or from an unknown version. */
export function parseSavedGame(raw: string | null): GameState | null {
  try {
    const state = migrate(JSON.parse(raw ?? "null") as SavedGame | null);
    if (!state) return null;
    const cellCount = state.puzzle.cells.length;
    const isIntact =
      [state.values, state.notes, state.hints].every((perCell) => perCell.length === cellCount) &&
      cellCount > 0 &&
      Array.isArray(state.ink) &&
      Array.isArray(state.marked) &&
      typeof state.aids === "object";
    return isIntact ? { ...state, inkHistory: NO_INK_HISTORY } : null;
  } catch {
    return null;
  }
}

export function loadGame(): GameState | null {
  try {
    return parseSavedGame(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
