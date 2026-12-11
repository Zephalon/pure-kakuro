import type { Digit } from "./types";

/** A set of digits 1–9 stored as a bitmask (bit 0 = digit 1). */
export type DigitSet = number;

export const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const digitBit = (digit: number): DigitSet => 1 << (digit - 1);

export const digitsOf = (set: DigitSet): Digit[] => DIGITS.filter((digit) => set & digitBit(digit));

const tableKey = (sum: number, length: number) => `${sum}/${length}`;

// All 511 non-empty digit sets, grouped by their sum and size.
const table = new Map<string, DigitSet[]>();
for (let set = 1; set < 1 << DIGITS.length; set++) {
  const digits = digitsOf(set);
  const key = tableKey(digits.reduce((total, digit) => total + digit, 0), digits.length);
  table.set(key, [...(table.get(key) ?? []), set]);
}
// List them the way people read them: 126 before 135 before 234.
const readingOrder = (set: DigitSet) => digitsOf(set).join("");
for (const sets of table.values()) sets.sort((a, b) => readingOrder(a).localeCompare(readingOrder(b)));

/** Every set of `length` distinct digits that adds up to `sum`. */
export const combinations = (sum: number, length: number): readonly DigitSet[] =>
  table.get(tableKey(sum, length)) ?? [];
