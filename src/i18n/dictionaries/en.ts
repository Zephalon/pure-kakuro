import type { AidKind } from "@/engine/score";
import type { Difficulty } from "@/engine/types";
import type { InkColor } from "@/game/ink";
import type { Theme } from "@/settings/settings";
import { shortDate } from "../format";

/** Whole numbers the way the language groups them. */
const formatNumber = (value: number) => value.toLocaleString("en");
const pointsUnit = (count: number): string => (count === 1 ? "point" : "points");
const petalPrice = (petals: number) => `costs ${petals} ${petals === 1 ? "petal" : "petals"}`;
const points = (count: number) => `${formatNumber(count)} ${pointsUnit(count)}`;
const solvedWith = (aids: number) => (aids === 0 ? "Solved without help" : `Solved with ${aids} ${aids === 1 ? "aid" : "aids"}`);

export const en = {
  languageName: "English",
  formatNumber,
  formatDate: shortDate("en"),
  languageSwitch: "Language",

  boardLabel: "Puzzle grid",
  cellLabel: (row: number, column: number, value: number) =>
    `Row ${row}, column ${column}, ${value === 0 ? "empty" : value}`,
  time: "Time",
  difficulty: "Difficulty",
  difficultyNames: { easy: "Easy", medium: "Medium", hard: "Hard" } satisfies Record<Difficulty, string>,

  undo: "Undo",
  redo: "Redo",
  erase: "Erase",
  notes: "Notes",
  digits: "Digits",
  inputMode: "Input mode",

  menu: "Menu",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fitBoard: "Show whole grid",

  sketch: "Write by hand",
  pen: "Pen",
  eraser: "Eraser",
  penColor: "Pen colour",
  penColors: { ai: "Indigo", moegi: "Green", yamabuki: "Yellow", fuji: "Violet" } satisfies Record<InkColor, string>,
  clearSketch: "Clear all",
  sketchDone: "Done",
  sketchTool: "Tool",

  help: "Help on request",
  combinations: "Combinations",
  check: "Check",
  hint: "Hint",
  noCombinations: "none",

  /** Read out for the twig in the bar, which shows a petal for every aid. */
  aidsUsed: (aids: number) => (aids === 0 ? "No aids used" : `${aids} ${aids === 1 ? "aid" : "aids"} used`),
  solved: "Solved",
  solvedDetail: (aids: number) => (aids === 0 ? "Without help" : `With ${aids} ${aids === 1 ? "aid" : "aids"}`),
  solvedWith,
  statusSolved: (aids: number) => `${solvedWith(aids)}.`,
  statusFullButWrong: "Not right yet.",
  statusChecked: (wrong: number) =>
    wrong === 0 ? "Everything is right so far." : `${wrong} ${wrong === 1 ? "entry is" : "entries are"} wrong.`,

  score: "Score",
  points,
  /** The word alone, for a number that is set larger than its unit. */
  pointsUnit,
  pointsNow: (count: number) => `now ${points(count)}`,
  /** The sum on the tally: what the sheet was worth, and what its aids took off. */
  worthMinus: (worth: number, deduction: number) => `Worth ${formatNumber(worth)} − ${formatNumber(deduction)}`,
  total: "Total",
  /** On the tally, once more was asked for than a sheet has petals. */
  atMost: "At most",
  alreadyRated: "already rated",
  solutionPrinted: "Solution printed",
  /** Aids from a save made before the app told them apart. */
  earlierAids: "Aids from an older save",
  petalPrice,
  tally: "Tally",
  /** Asked once per puzzle, before its first aid, when the setting is on. */
  firstAidTitle: "Use an aid?",
  firstAidWarning: (aid: string, petals: number) =>
    `“${aid}” ${petalPrice(petals)} and lowers the points for this puzzle. After this, the app does not ask again on this puzzle.`,
  useAid: "Use aid",
  worthNotice: (count: number) => `This puzzle is worth ${points(count)}.`,
  printWorthNotice: "With its solution printed this puzzle is worth 0 points.",
  solvedPuzzles: "Solved",
  solvedUnaided: "Without help",
  /** Stands right after the count of unaided puzzles: how many of the latest were unaided in a row. */
  unaidedRun: "In a row",
  bestResult: "Best puzzle",
  /** Read out for the strip of petals beside a result. */
  petalsKept: (kept: number, total: number) => `${kept} of ${total} petals kept`,
  recentCredits: "Latest",
  noCredits: "Nothing rated yet.",
  scoreRules: "How scoring works",
  resetScore: "Reset",
  resetScoreConfirm: "Really reset?",
  ruleWorth: "Worth = (width − 1) × (height − 1) × level.",
  rulePetals: (petals: number, percent: number) =>
    `Every aid costs petals, ${petals} at most. Each one takes ${percent}% of the worth.`,
  ruleOnce:
    "Every code is rated once. A puzzle from the advanced options is not rated at all, and with its solution printed it is worth 0 points.",
  aid: "Aid",
  price: "Price",
  aidReasons: {
    combinations: "A table one could learn by heart.",
    check: "Says what is wrong, but not what would be right.",
    hint: "The app enters a digit.",
  } satisfies Partial<Record<AidKind, string>>,

  newGame: "New game",
  size: "Size",
  startGame: "Start game",
  cancel: "Cancel",
  generating: "Creating puzzle …",
  generationFailed: "The puzzle could not be created. Please try again.",
  replaceWarning: "Your current game will be replaced.",
  puzzleCode: "Puzzle code",
  puzzleCodeHint: "replays a puzzle",
  /** The switch in the new game dialog that opens a code and a size of one's own, and takes the points away. */
  advanced: "Advanced",
  advancedHint: "Custom size or puzzle code",
  advancedUnrated: "With advanced options you play without points.",
  customSize: "Custom size",
  /** The range each side of a custom grid may have. */
  sizeRange: (min: number, max: number) => `${min} to ${max}`,
  width: "Width",
  height: "Height",
  invalidCode: "This code is not valid.",

  print: "Print",
  printContent: "Content",
  printEmpty: "Empty puzzle",
  printProgress: "Current state",
  printExtras: "Extras",
  printNotes: "Include notes",
  printSolution: "Solution on a second page",
  solution: "Solution",

  install: "Install",
  installHintIos: "In Safari, tap Share, then “Add to Home Screen”.",
  updateReady: "A new version is ready.",
  updateNow: "Update",

  about: "About this app",
  aboutText:
    "Kakuro without distractions: a sheet of paper on still water, puzzles of any size, and help only when you ask for it. Everything runs on your device, offline too.",
  aboutAuthor: "Made by",
  aboutSource: "Source code",

  settings: "Settings",
  close: "Close",
  comfort: "Comfort",
  comfortNote: "All off is the purist way: the app keeps no books for you.",
  markWrongSums: "Mark full sums that do not add up",
  strikeTakenNotes: "Strike through notes whose digit is already entered",
  autoCleanNotes: "Tidy notes when a digit is entered",
  autoAdvance: "Move on to the next empty cell",
  markCompletedSums: "Dim completed sums",
  scoring: "Count points",
  scoringNote: "Every puzzle has a worth. Aids cost petals, solved puzzles earn points.",
  confirmFirstAid: "Ask before the first aid on a puzzle",
  display: "Display",
  showTimer: "Show time",
  calmStage: "Calm stage: no koi, no ripples",
  theme: "Appearance",
  themeNames: { system: "Device", light: "Light", dark: "Dark" } satisfies Record<Theme, string>,
};

export type Dictionary = typeof en;
