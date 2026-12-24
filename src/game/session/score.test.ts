// The score of a won game on the worked numbers of the brief, and the medals. docs/mechanics/victory-loss.md#score
import { describe, expect, it } from "vitest";
import type { Difficulty, GameState } from "../core";
import { captivityWorld, addTown } from "../testing";
import { gameScore, medalOf } from ".";

/**
 * A finished game of three players: the human ends it on calendar day `days` with `towns` towns; `allOut`: both
 * opponents are out of the game.
 */
function won(days: number, towns: number, difficulty: Difficulty, allOut: boolean): GameState {
  const { state } = captivityWorld();
  const mine = state.objects.filter((o) => o.kind === "town" && o.owner === 0);
  for (let i = mine.length; i < towns; i++) addTown(state, "order", ["villageHall"], { owner: 0, x: 3 + i * 4, y: 30 });
  expect(state.objects.filter((o) => o.kind === "town" && o.owner === 0)).toHaveLength(towns);
  state.day = days - 1;
  state.session.difficulty = difficulty;
  for (const p of state.players) if (!p.isHuman) p.eliminated = allOut;
  Object.assign(state.session, { phase: "over", winner: 0, outcome: { reason: allOut ? "conquest" : "challenge", winner: 0 } });
  return state;
}

describe("the score of a won game", () => {
  it("worked number A: day 112, 2 towns, easy, an opponent left", () => {
    // (200 - 122 / 7) * 0.8 = 146.06
    expect(gameScore(won(112, 2, 0, false))).toBe(146);
  });

  it("worked number B: day 30, 4 towns, normal, every opponent beaten", () => {
    // (200 - 40 / 9 + 25) * 1 = 220.56
    expect(gameScore(won(30, 4, 1, true))).toBe(220);
  });

  it("worked number C: day 84, 8 towns, impossible, every opponent beaten", () => {
    // (200 - 94 / 13 + 25) * 2 = 435.54
    expect(gameScore(won(84, 8, 4, true))).toBe(435);
  });

  it("the multiplier of every difficulty", () => {
    // 200 - 20 / 10 = 198 with 5 towns on day 10; an opponent left.
    expect(([0, 1, 2, 3, 4] as const).map((d) => gameScore(won(10, 5, d, false)))).toEqual([158, 198, 257, 316, 396]);
  });

  it("the bonus needs every opponent beaten, not one", () => {
    const state = won(30, 4, 1, false);
    state.players[1].eliminated = true;
    expect(gameScore(state)).toBe(195);
  });

  it("the highest scores of easy and normal: 179 and 224", () => {
    const best = (difficulty: 0 | 1) => Math.max(...Array.from({ length: 40 }, (_, i) => gameScore(won(1, i + 1, difficulty, true))!));
    // The formula's bound is 225 points: 180 and 225 are never reached.
    expect([best(0), best(1)]).toEqual([179, 224]);
    expect([gameScore(won(1, 4, 0, true)), gameScore(won(1, 6, 1, true))]).toEqual([179, 224]);
  });

  it("a lost game and a game in play have no score", () => {
    const lost = won(30, 4, 1, false);
    Object.assign(lost.session, { winner: 1, outcome: { reason: "defeat", winner: 1 } });
    expect(gameScore(lost)).toBeNull();
    const timed = won(30, 4, 1, false);
    Object.assign(timed.session, { winner: null, outcome: { reason: "timeLimit", winner: null } });
    expect(gameScore(timed)).toBeNull();
    const playing = won(30, 4, 1, false);
    Object.assign(playing.session, { phase: "playing", winner: null, outcome: null });
    expect(gameScore(playing)).toBeNull();
  });
});

describe("medals", () => {
  it("bronze from 120, silver from 200, gold from 260", () => {
    expect([0, 119, 120, 199, 200, 259, 260, 500].map(medalOf)).toEqual([null, null, "bronze", "bronze", "silver", "silver", "gold", "gold"]);
  });
});
