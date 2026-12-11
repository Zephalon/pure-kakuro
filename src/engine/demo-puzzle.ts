import { puzzleFromSolution } from "./puzzle";

/**
 * Hand-made placeholder until the generator exists.
 * Its solution has not been checked for uniqueness.
 */
export const DEMO_LAYOUT = [
  "#######",
  "#13##79",
  "#214698",
  "##5218#",
  "#6897##",
  "#921357",
  "#84##91",
] as const;

export const demoPuzzle = puzzleFromSolution(DEMO_LAYOUT);
