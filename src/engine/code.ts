import { GENERATOR_VERSION, type GenerateRequest } from "./generator";
import { SIZE_LIMITS } from "./presets";
import type { Difficulty } from "./types";

const LETTER_OF: Record<Difficulty, string> = { easy: "E", medium: "M", hard: "H" };
const DIFFICULTY_OF: Record<string, Difficulty> = { E: "easy", M: "medium", H: "hard" };
const PATTERN = /^(\d{1,2})X(\d{1,2})([EMH])(\d+)-([0-9A-Z]{1,7})$/;

/** Short code that reproduces a puzzle, e.g. `10x10M1-K3F9Z2`. */
export function formatCode({ size, difficulty, seed }: GenerateRequest): string {
  return `${size.width}x${size.height}${LETTER_OF[difficulty]}${GENERATOR_VERSION}-${(seed >>> 0).toString(36).toUpperCase()}`;
}

/** Reads a puzzle code. Returns null if it is malformed or from another generator version. */
export function parseCode(code: string): GenerateRequest | null {
  const match = PATTERN.exec(code.trim().toUpperCase());
  if (!match) return null;
  const [, width, height, letter, version, seedText] = match;
  const size = { width: Number(width), height: Number(height) };
  const seed = parseInt(seedText!, 36);
  const inRange = (side: number) => side >= SIZE_LIMITS.min && side <= SIZE_LIMITS.max;
  if (!inRange(size.width) || !inRange(size.height) || Number(version) !== GENERATOR_VERSION || seed > 0xffffffff) {
    return null;
  }
  return { size, difficulty: DIFFICULTY_OF[letter!]!, seed };
}
