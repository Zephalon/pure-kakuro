import { describe, expect, it } from "vitest";
import { puzzleFromSolution } from "../engine/puzzle";
import { bestIn, creditFor, isRated, parseLedger, totalOf, unaidedIn, unaidedRun, withCredit, type Credit } from "./ledger";
import { createGame, gameReducer, scoreOf } from "./state";

const game = createGame(puzzleFromSolution(["###", "#13", "#24"]), "hard", "3x3H1-1");
const credit = (changes: Partial<Credit> = {}): Credit => ({ ...creditFor(game, scoreOf(game), 1000), ...changes });

describe("ledger", () => {
  it("writes down what a solved sheet earned", () => {
    expect(credit()).toEqual({
      code: "3x3H1-1",
      width: 3,
      height: 3,
      difficulty: "hard",
      petals: 0,
      points: 12,
      solutionPrinted: false,
      solvedAt: 1000,
    });
    const helped = gameReducer(game, { type: "check" });
    expect(creditFor(helped, scoreOf(helped), 1000)).toMatchObject({ petals: 2, points: 11 });
  });

  it("rates every code once: the first result counts", () => {
    const ledger = withCredit([], credit({ points: 5 }));
    expect(isRated(ledger, "3x3H1-1")).toBe(true);
    expect(withCredit(ledger, credit({ points: 12 }))).toBe(ledger);
    expect(withCredit(ledger, credit({ code: "3x3H1-2" }))).toHaveLength(2);
  });

  it("adds up the points, counts the sheets solved without help and finds the best", () => {
    const ledger = [
      credit({ code: "a", points: 12 }),
      credit({ code: "b", points: 7, petals: 4 }),
      credit({ code: "c", points: 0, solutionPrinted: true }),
    ];
    expect([totalOf(ledger), unaidedIn(ledger), bestIn(ledger)]).toEqual([19, 1, 12]);
    expect(bestIn([])).toBe(0);
  });

  it("counts the latest sheets in a row that were solved without help", () => {
    const aided = credit({ petals: 1 });
    expect(unaidedRun([])).toBe(0);
    expect(unaidedRun([credit(), credit()])).toBe(2);
    expect(unaidedRun([credit(), aided, credit(), credit()])).toBe(2);
    expect(unaidedRun([credit(), aided])).toBe(0);
    expect(unaidedRun([credit(), credit({ solutionPrinted: true })])).toBe(0);
  });

  it("survives storage: reads what it wrote and drops what is damaged", () => {
    const ledger = [credit({ code: "a" }), credit({ code: "b" })];
    expect(parseLedger(JSON.stringify(ledger))).toEqual(ledger);
    expect(parseLedger(JSON.stringify([credit(), { code: "x" }, null, 3]))).toEqual([credit()]);
    expect(parseLedger(null)).toEqual([]);
    expect(parseLedger("{")).toEqual([]);
    expect(parseLedger('{"code":"a"}')).toEqual([]);
  });
});
