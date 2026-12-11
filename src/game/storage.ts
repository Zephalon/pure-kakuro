import { NO_AIDS } from "../engine/score";
import type { CellSnapshot, GameState } from "./state";

const STORAGE_KEY = "pure-kakuro:game";
/** Bump when the shape of GameState changes, and convert older saves in `migrate`. */
const SAVE_VERSION = 5;

interface SavedGame {
  version: number;
  state: GameState;
}

/** Version 1 had one cell per history step and no multi-selection or working direction. */
type GameStateV1 = Omit<GameStateV2, "undo" | "redo" | "extra" | "axis"> & { undo: CellSnapshot[]; redo: CellSnapshot[] };
/** Version 2 had no handwritten notes. */
type GameStateV2 = Omit<GameStateV3, "ink">;
/** Version 3 did not remember which digits were hints. */
type GameStateV3 = Omit<GameStateV4, "hints">;
/** Version 4 counted aids as one number and knew neither a printed solution nor a rating. */
type GameStateV4 = Omit<GameState, "aids" | "solutionPrinted" | "credited"> & { aids: number };

function fromV1(old: GameStateV1): GameStateV2 {
  const steps = (history: CellSnapshot[]) => history.map((snapshot) => [snapshot]);
  return { ...old, extra: [], axis: "across", undo: steps(old.undo), redo: steps(old.redo) };
}

const fromV2 = (old: GameStateV2): GameStateV3 => ({ ...old, ink: [] });

const fromV3 = (old: GameStateV3): GameStateV4 => ({ ...old, hints: old.values.map(() => false) });

/** The kind of the old aids is unknown, so each of them counts as the cheapest. */
const fromV4 = (old: GameStateV4): GameState => ({
  ...old,
  aids: { ...NO_AIDS, earlier: old.aids },
  solutionPrinted: false,
  credited: null,
});

function migrate(saved: SavedGame | null): GameState | null {
  switch (saved?.version) {
    case SAVE_VERSION:
      return saved.state;
    case 4:
      return fromV4(saved.state as unknown as GameStateV4);
    case 3:
      return fromV4(fromV3(saved.state as unknown as GameStateV3));
    case 2:
      return fromV4(fromV3(fromV2(saved.state as unknown as GameStateV2)));
    case 1:
      return fromV4(fromV3(fromV2(fromV1(saved.state as unknown as GameStateV1))));
    default:
      return null;
  }
}

/** There is exactly one save slot; saving replaces it. */
export function saveGame(state: GameState): void {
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
      typeof state.aids === "object";
    return isIntact ? state : null;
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
