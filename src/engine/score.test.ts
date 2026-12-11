import { describe, expect, it } from "vitest";
import { SIZE_PRESETS } from "./presets";
import { bloomCount, NO_AIDS, PETALS_PER_PUZZLE, score, worth } from "./score";

describe("worth", () => {
  it("counts the cells without the clue row and column, times the level", () => {
    expect(worth({ width: 7, height: 7 }, "medium")).toBe(72);
    expect(worth({ width: 9, height: 13 }, "easy")).toBe(96);
    expect(SIZE_PRESETS.map((size) => worth(size, "hard"))).toEqual([75, 147, 243, 288, 507]);
  });
});

describe("score", () => {
  it("credits the full worth without aids", () => {
    expect(score(72, NO_AIDS)).toEqual({ aids: 0, petals: 0, share: 1, points: 72 });
  });

  it("charges each aid its price in petals, a twentieth of the worth each", () => {
    // One look at the combinations and one hint: 1 + 3 petals.
    expect(score(72, { ...NO_AIDS, combinations: 1, hint: 1 })).toEqual({ aids: 2, petals: 4, share: 0.8, points: 58 });
    expect(score(100, { ...NO_AIDS, check: 3 })).toMatchObject({ aids: 3, petals: 6, points: 70 });
  });

  it("charges one petal for each aid of a save that did not tell them apart", () => {
    expect(score(100, { ...NO_AIDS, earlier: 4 })).toMatchObject({ aids: 4, petals: 4, points: 80 });
  });

  it("never drops below zero, however much help was asked for", () => {
    const result = score(72, { ...NO_AIDS, hint: 9 });
    expect(result).toEqual({ aids: 9, petals: PETALS_PER_PUZZLE, share: 0, points: 0 });
  });

  it("is worth nothing once the solution was printed", () => {
    expect(score(72, NO_AIDS, true)).toEqual({ aids: 0, petals: 0, share: 0, points: 0 });
  });

  it("rounds to whole points", () => {
    expect(score(25, { ...NO_AIDS, combinations: 1 }).points).toBe(24); // 23.75
    expect(score(25, { ...NO_AIDS, check: 1 }).points).toBe(23); // 22.5 rounds up
  });
});

describe("bloomCount", () => {
  it("opens every bud only if nothing was lost, and none if nothing is left", () => {
    expect(bloomCount(1, 6)).toBe(6);
    expect(bloomCount(0, 6)).toBe(0);
  });

  it("opens at least one and never all in between", () => {
    expect(bloomCount(0.95, 6)).toBe(5);
    expect(bloomCount(0.8, 6)).toBe(5);
    expect(bloomCount(0.5, 6)).toBe(3);
    expect(bloomCount(0.05, 6)).toBe(1);
  });
});
