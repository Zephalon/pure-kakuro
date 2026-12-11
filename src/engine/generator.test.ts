import { describe, expect, it } from "vitest";
import { formatCode, parseCode } from "./code";
import { generatePuzzle } from "./generator";
import { generateLayout } from "./layout";
import { DIFFICULTIES, SIZE_PRESETS } from "./presets";
import { puzzleFromGrid, puzzleFromSolution } from "./puzzle";
import { createRandom } from "./random";
import { rate, reduce, solve } from "./solver";
import { DEMO_LAYOUT } from "./demo-puzzle";

const AMBIGUOUS = puzzleFromSolution(["###", "#12", "#21"]);

describe("solve", () => {
  it("finds the solution a puzzle was built from", () => {
    const puzzle = puzzleFromSolution(["###", "#13", "#24"]);
    expect(solve(puzzle).solutions).toEqual([puzzle.solution]);
  });

  it("reports a second solution when sums are ambiguous", () => {
    expect(solve(AMBIGUOUS).solutions).toHaveLength(2);
  });

  it("solves the demo layout consistently with its sums", () => {
    const puzzle = puzzleFromSolution(DEMO_LAYOUT);
    const [solution] = solve(puzzle, 1).solutions;
    expect(puzzleFromGrid(puzzle.width, solution!).runs.map((run) => run.sum)).toEqual(puzzle.runs.map((run) => run.sum));
  });
});

describe("rate", () => {
  it("rates a puzzle of forced sums as easy", () => {
    expect(rate(puzzleFromSolution(["###", "#13", "#24"]))).toBe("easy");
  });

  it("refuses puzzles with several solutions", () => {
    expect(rate(AMBIGUOUS)).toBeNull();
    expect(reduce(AMBIGUOUS, "probing").open).toHaveLength(4);
  });
});

describe("generateLayout", () => {
  it.each(SIZE_PRESETS.map((size) => [`${size.width}×${size.height}`, size] as const))(
    "builds a valid symmetric %s layout",
    (_name, size) => {
      for (let seed = 1; seed <= 10; seed++) {
        const layout = generateLayout(size, { blockRatio: 0.32, maxRunLength: 9 }, createRandom(seed));
        if (!layout) continue;
        const { width, height } = size;
        // Point symmetry of the inner grid
        layout.forEach((block, index) => {
          const row = Math.floor(index / width);
          const col = index % width;
          if (row > 0 && col > 0) expect(layout[(height - row) * width + (width - col)]).toBe(block);
        });
        // Run lengths are validated when building a puzzle from the layout.
        expect(() => puzzleFromGrid(width, layout.map((block) => (block ? 0 : 1))).runs).toThrow(/repeats/);
      }
    },
  );
});

describe("generatePuzzle", () => {
  const cases = [SIZE_PRESETS[0]!, SIZE_PRESETS[1]!].flatMap((size) => DIFFICULTIES.map((difficulty) => ({ size, difficulty })));

  it.each(cases)("creates a unique $difficulty puzzle of $size.width×$size.height", ({ size, difficulty }) => {
    const { puzzle, difficulty: reached } = generatePuzzle({ size, difficulty, seed: 7 });
    expect([puzzle.width, puzzle.height]).toEqual([size.width, size.height]);
    expect(reached).toBe(difficulty);
    expect(rate(puzzle)).toBe(difficulty);
    expect(solve(puzzle).solutions).toEqual([puzzle.solution]);
  });

  it("is deterministic per seed", () => {
    const request = { size: SIZE_PRESETS[1]!, difficulty: "medium" as const };
    const first = generatePuzzle({ ...request, seed: 42 });
    expect(generatePuzzle({ ...request, seed: 42 }).puzzle).toEqual(first.puzzle);
    expect(generatePuzzle({ ...request, seed: 43 }).puzzle.solution).not.toEqual(first.puzzle.solution);
  });

  it("falls back to an easier puzzle when the grid is too small for the difficulty", () => {
    const { puzzle, difficulty } = generatePuzzle({ size: { width: 4, height: 4 }, difficulty: "hard", seed: 1 });
    expect(difficulty).not.toBe("hard");
    expect(rate(puzzle)).toBe(difficulty);
  });
});

describe("puzzle code", () => {
  const request = { size: { width: 9, height: 13 }, difficulty: "hard" as const, seed: 0xdeadbeef };

  it("round-trips a request", () => {
    expect(parseCode(formatCode(request))).toEqual(request);
    expect(parseCode(` ${formatCode(request).toLowerCase()} `)).toEqual(request);
  });

  it.each(["", "9x13H1", "3x13H1-AB", "9x21M1-AB", "9x13H2-AB", "9x13X1-AB", "9x13H1-ZZZZZZZ"])("rejects %j", (code) => {
    expect(parseCode(code)).toBeNull();
  });
});
