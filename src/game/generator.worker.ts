import { generatePuzzle, type GenerateRequest } from "../engine/generator";

// Generation can take seconds on large grids, so it runs off the main thread.
self.onmessage = (event: MessageEvent<GenerateRequest>) => {
  self.postMessage(generatePuzzle(event.data));
};
