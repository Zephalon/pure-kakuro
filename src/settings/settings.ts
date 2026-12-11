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
  showTimer: boolean;
  /** Puzzles have a worth, aids cost petals, solved puzzles earn points. Off, the app shows no number and no price. */
  scoring: boolean;
  /** No koi and no ripples: the water under the sheet lies still. */
  calmStage: boolean;
  theme: Theme;
}

/** The purist default: every comfort that takes over bookkeeping is off. */
export const DEFAULT_SETTINGS: Settings = {
  autoCleanNotes: false,
  autoAdvance: false,
  markCompletedSums: false,
  showTimer: true,
  scoring: false,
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
