"use client";

import { useEffect, useEffectEvent, useReducer, type Dispatch } from "react";
import { gameReducer, type GameAction, type GameRules, type GameState, type MoveDirection } from "./state";
import { loadGame, saveGame } from "./storage";

type Action = GameAction | { type: "start"; game: GameState };

const reduce = (state: GameState | null, action: Action, rules: GameRules): GameState | null => {
  if (action.type === "start") return action.game;
  return state && gameReducer(state, action, rules);
};

const TICK_MS = 1000;

const ARROWS: Record<string, MoveDirection> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const SHORTCUTS: Record<string, GameAction> = {
  Backspace: { type: "erase" },
  Delete: { type: "erase" },
  Escape: { type: "deselect" },
  n: { type: "toggleNoteMode" },
  k: { type: "toggleCombinations" },
  z: { type: "undo" },
  y: { type: "redo" },
};

/** While the pen is out, undo and redo belong to the handwritten notes. */
const INK_ACTIONS: Partial<Record<GameAction["type"], GameAction>> = { undo: { type: "undoInk" }, redo: { type: "redoInk" } };

function actionForKey(event: KeyboardEvent): GameAction | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  if (/^[1-9]$/.test(event.key)) return { type: "digit", digit: Number(event.key) };
  const direction = ARROWS[event.key];
  if (direction) return { type: "move", direction };
  if (event.key === "Z") return { type: "redo" }; // Shift+Z
  return SHORTCUTS[event.key] ?? SHORTCUTS[event.key.toLowerCase()] ?? null;
}

/**
 * The one current game: restored from storage on start, saved on every change.
 * `paused` stops the clock and the keyboard, e.g. while a dialog is open.
 * `intercept` sees what a key asks for first; returning true keeps it from being dispatched.
 * `sketching` says the pen is out, which turns undo and redo to the handwritten notes.
 */
export function useGame(
  paused: boolean,
  rules: GameRules,
  intercept?: (state: GameState, action: GameAction) => boolean,
  sketching = false,
): [GameState | null, Dispatch<Action>] {
  const [game, dispatch] = useReducer((state: GameState | null, action: Action) => reduce(state, action, rules), null, loadGame);
  const handleKey = useEffectEvent((pressed: GameAction) => {
    const action = (sketching && INK_ACTIONS[pressed.type]) || pressed;
    if (!game || !intercept?.(game, action)) dispatch(action);
  });
  const isRunning = game !== null && !game.solved && !paused;

  useEffect(() => {
    if (game) saveGame(game);
  }, [game]);

  // Ask the browser not to evict the saved game when storage runs low.
  const hasGame = game !== null;
  useEffect(() => {
    if (hasGame) navigator.storage?.persist?.().catch(() => {});
  }, [hasGame]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") dispatch({ type: "tick", ms: TICK_MS });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  useEffect(() => {
    if (paused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // Leave Enter/Space on buttons and typing in fields alone.
      if (target?.closest("input, select, textarea, dialog")) return;
      const action = actionForKey(event);
      if (!action) return;
      event.preventDefault();
      handleKey(action);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused]);

  return [game, dispatch];
}
