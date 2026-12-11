import { describe, expect, it } from "vitest";
import { combinations, digitsOf } from "./combinations";
import { DEMO_LAYOUT } from "./demo-puzzle";
import { puzzleFromSolution } from "./puzzle";

const asDigits = (sum: number, length: number) => combinations(sum, length).map((set) => digitsOf(set).join(""));

describe("combinations", () => {
  it("finds the only set for forced sums", () => {
    expect(asDigits(3, 2)).toEqual(["12"]);
    expect(asDigits(17, 2)).toEqual(["89"]);
    expect(asDigits(45, 9)).toEqual(["123456789"]);
  });

  it("lists every set for open sums", () => {
    expect(asDigits(10, 2).sort()).toEqual(["19", "28", "37", "46"]);
  });

  it("returns nothing for impossible sums", () => {
    expect(combinations(2, 2)).toEqual([]);
    expect(combinations(18, 2)).toEqual([]);
  });
});

describe("puzzleFromSolution", () => {
  const puzzle = puzzleFromSolution(DEMO_LAYOUT);

  it("derives size, runs and sums from the solved grid", () => {
    expect([puzzle.width, puzzle.height]).toEqual([7, 7]);
    expect(puzzle.runs).toHaveLength(17);
    expect(puzzle.runs[0]).toEqual({ direction: "across", cells: [8, 9], sum: 4, clueCell: 7 });
  });

  it("links every white cell to one run per direction", () => {
    puzzle.cells.forEach((cell, index) => {
      if (cell.kind !== "white") return;
      expect(puzzle.runs[cell.across]?.cells).toContain(index);
      expect(puzzle.runs[cell.down]?.cells).toContain(index);
    });
  });

  it("links clue cells to the runs they label", () => {
    expect(puzzle.cells[7]).toEqual({ kind: "block", across: 0, down: undefined });
    const downClue = puzzle.cells[1];
    expect(downClue?.kind === "block" && puzzle.runs[downClue.down ?? -1]?.sum).toBe(3);
  });

  it.each([
    ["rows of unequal length", ["###", "#12", "#2"]],
    ["a repeated digit in a run", ["###", "#11", "#23"]],
    ["a run of a single cell", ["###", "#1#", "###"]],
    ["a white cell without a clue cell", ["#12", "#21"]],
    ["an unknown character", ["###", "#1x", "#23"]],
  ])("rejects %s", (_name, rows) => {
    expect(() => puzzleFromSolution(rows)).toThrow();
  });
});
