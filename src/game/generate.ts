import { formatCode } from "../engine/code";
import type { GeneratedPuzzle, GenerateRequest } from "../engine/generator";
import { createGame, NO_CELL, type GameState } from "./state";

function generateInWorker(request: GenerateRequest): Promise<GeneratedPuzzle> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./generator.worker.ts", import.meta.url));
    const finish = (settle: () => void) => {
      worker.terminate();
      settle();
    };
    worker.onmessage = (event: MessageEvent<GeneratedPuzzle>) => finish(() => resolve(event.data));
    worker.onerror = (event) => finish(() => reject(new Error(event.message)));
    worker.postMessage(request);
  });
}

export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

/** Creates a fresh game. The same request always leads to the same puzzle. `unrated` marks one made with advanced options. */
export async function generateGame(request: GenerateRequest, unrated = false): Promise<GameState> {
  const generated = await generateInWorker(request);
  // A fresh sheet starts untouched: no cell is selected, so nothing lies on it but the puzzle.
  return { ...createGame(generated.puzzle, generated.difficulty, formatCode(request), unrated), selected: NO_CELL };
}
