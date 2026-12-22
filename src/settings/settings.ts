import { createLocalStore } from "@/lib/local-store";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  /** Entering a digit removes it from the notes of its row and column. */
  autoCleanNotes: boolean;
  /** After entering a digit the selection moves to the next empty cell of the sum. */
  autoAdvance: boolean;
  /** Sums that are filled in correctly step back. */
  markCompletedSums: boolean;
  /** A sum whose cells are all filled but add up to something else is marked. Rules only, never the solution. */
  markWrongSums: boolean;
  /** Pencil marks are struck through once their digit is entered in the same row or column. */
  strikeTakenNotes: boolean;
  showTimer: boolean;
  /** Puzzles have a worth, aids cost petals, solved puzzles earn points. Off, the app shows no number and no price. */
  scoring: boolean;
  /** With scoring on, the first aid on a puzzle asks before it costs anything, so a slip of the finger does not. */
  confirmFirstAid: boolean;
  /** No koi and no ripples: the water under the sheet lies still. */
  calmStage: boolean;
  theme: Theme;
}

/**
 * Comforts that change the sheet or move the selection are off. The two that
 * only point out what the rules already say (a full sum that does not add up, a
 * note whose digit is taken) are on. The clock is hidden: it is a pressure
 * nobody asked for.
 */
export const DEFAULT_SETTINGS: Settings = {
  autoCleanNotes: false,
  autoAdvance: false,
  markCompletedSums: false,
  markWrongSums: true,
  strikeTakenNotes: true,
  showTimer: false,
  scoring: false,
  confirmFirstAid: true,
  calmStage: false,
  theme: "system",
};

/** Also read by the inline script in the root layout that sets the theme before first paint. */
export const SETTINGS_KEY = "pure-kakuro:settings";

function decode(raw: string | null): Settings {
  try {
    const stored = JSON.parse(raw ?? "{}") as Partial<Settings>;
    // Unknown or missing entries fall back to the defaults, so old saves survive new settings.
    return { ...DEFAULT_SETTINGS, ...stored, theme: THEMES.includes(stored.theme as Theme) ? stored.theme! : "system" };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export const settingsStore = createLocalStore<Settings>(SETTINGS_KEY, decode, JSON.stringify);
