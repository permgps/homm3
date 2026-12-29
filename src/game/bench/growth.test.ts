// The figures of growth in the bench of whole games. Oracle: docs/mechanics/creature-growth-paths.md#pace-and-balance-of-growth
import { describe, expect, it } from "vitest";
import { CREATURES } from "../content";
import { countAdvances, countGrowth, firstAdvanceMedian, newGrowthOfGame, noGrowthCounts } from ".";
import { addHero, addTown, flatWorld } from "../testing";

const advanced = (to: string) => ({ type: "stackAdvanced", to });

/** One game: who advanced what on which day, and what the winner, player 0, leads or keeps at the end. */
function game(into: ReturnType<typeof noGrowthCounts>, steps: [player: number, day: number, to: string][], army: string, garrison?: string, winner: number | null = 0): void {
  const one = newGrowthOfGame();
  for (const [player, day, to] of steps) countAdvances(into, one, [{ type: "buildingBuilt" }, advanced(to)], player, day);
  const state = flatWorld(10, 10);
  addHero(state, { x: 1, y: 1, army: [{ creature: army, count: 1 }] });
  addHero(state, { x: 2, y: 2, owner: 1, army: [{ creature: "guardianLion", count: 1 }] });
  if (garrison) addTown(state, "order", [], { x: 5, y: 5, owner: 0 }).garrison = [{ creature: garrison, count: 1 }];
  state.session.phase = "over";
  state.session.winner = winner;
  countGrowth(into, one, state);
}

const stage = (n: number) => Object.keys(CREATURES).find((id) => CREATURES[id].line === "slinger" && CREATURES[id].stage === n)!;

describe("the growth of stacks in whole games", () => {
  it("counts the winner's first advancement, its stage at the end and a stage III before day 28", () => {
    const [i, ii, iii] = [stage(1), stage(2), stage(3)];
    const counts = noGrowthCounts();
    game(counts, [[1, 2, i], [0, 9, i], [0, 12, i]], i);
    game(counts, [[0, 20, i], [0, 40, ii]], i, ii);
    game(counts, [[1, 5, i], [1, 27, iii]], "slinger");
    // Nobody won: only the early stage counts.
    game(counts, [[0, 28, iii]], iii, undefined, null);
    expect(counts).toEqual({ won: 3, firstDays: { 9: 1, 20: 1 }, winnerStage: 1, early: 1, advanced: 8 });
  });

  it("the median counts a winner that never advanced as later than any day", () => {
    const counts = noGrowthCounts();
    expect(firstAdvanceMedian(counts)).toBeNull();
    expect(firstAdvanceMedian({ ...counts, won: 5, firstDays: { 30: 1, 4: 1, 11: 1 } })).toBe(30);
    expect(firstAdvanceMedian({ ...counts, won: 5, firstDays: { 4: 1, 11: 1 } })).toBeNull();
  });
});
