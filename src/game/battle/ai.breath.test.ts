// The computer player and the breath along a line: it breathes when that is worth more than its best strike, and of equal
// places it takes one off a line it would share. Oracle: docs/mechanics/battle-ai.md#breath-along-a-line.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyAction, autoResolve, chooseAction, meleeScore, reachable, type BattleAction } from ".";
import { breathScore, linedUp, sharedLines } from "./aiBreath";
import { better, type Scored } from "./aiScore";
import { coverHex, stepBack } from "./aiZones";
import { stepToward } from "./walk";
import { AI_BANNER_VALUE, AI_WOUND_VALUE_PERCENT } from "../config";
import { CREATURES, type CreatureDef } from "../content";
import type { BattleState, BattleUnit, GameState, Side } from "../core";
import { battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
type Params = NonNullable<CreatureDef["abilities"][number]["params"]>;
const acid: Params = { element: "acid", length: 3, percent: 75, uses: 2 };
/** Attack equals defense; 1000 health and an AI value of 1000, so a point of damage that kills nobody is worth the wound percent of a point. */
const plain = (stats: Partial<CreatureDef>): CreatureDef => ({ ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 30, maxDamage: 30, speed: 9, hp: 1000, shots: 0, size: 1, aiValue: 1000, abilities: [], ...stats }) as CreatureDef;
const KINDS: Record<string, Partial<CreatureDef>> = {
  aBreather: { abilities: [{ id: "lineBreath", params: acid }] },
  aFire: { abilities: [{ id: "lineBreath", params: { ...acid, element: "fire" } }] },
  aPlain: {},
  aCheap: { aiValue: 10 },
  aFireproof: { abilities: [{ id: "spellImmunity", params: { schools: ["fire"] } }] },
  aShooter: { shots: 10, abilities: [{ id: "shooter" }] },
};
beforeAll(() => {
  for (const [id, stats] of Object.entries(KINDS)) table[id] = plain(stats);
});
afterAll(() => {
  for (const id of Object.keys(KINDS)) delete table[id];
});

type Placed = [side: Side, creature: string, x: number, y: number, count?: number];
const field = (...units: Placed[]): { state: GameState; b: BattleState; u: BattleUnit[] } => {
  const b = battleOf(units.map(([side, creature, x, y, count = 10]) => ({ side, creature, x, y, count })));
  return { state: flatWorld(10, 10), b, u: b.units };
};
const breathe = (direction: number): BattleAction => ({ type: "breathe", direction });
/** Ten breathe for 10 × 30 × 75 % = 225 of 1000 health of an AI value of 1000. */
const WOUND = (225 * AI_WOUND_VALUE_PERCENT) / 100;

describe("what a breath is worth", () => {
  it("the value taken from enemies less the value taken from its own, nothing for the immune", () => {
    const { state, b, u } = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5], [1, "aPlain", 7, 5], [0, "aCheap", 8, 5], [1, "aPlain", 4, 5], [0, "aPlain", 3, 5]);
    expect(breathScore(state, b, u[0], 0)).toBeCloseTo(2 * WOUND - WOUND / 100);
    expect(breathScore(state, b, u[0], 3)).toBeCloseTo(0);
    const fire = field([0, "aFire", 5, 5], [1, "aFireproof", 6, 5], [1, "aPlain", 7, 5]);
    expect(breathScore(fire.state, fire.b, fire.u[0], 0)).toBeCloseTo(WOUND);
  });

  it("the banner of the enemy counts by the share of its bearer's health", () => {
    const { state, b, u } = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5]);
    b.sides[1].banner = { unitId: 2, fallen: false, passable: false };
    // The bearer has a point of defense more by its own banner: 2.5 % less damage.
    const damage = 10 * 30 * 0.75 * 0.975;
    expect(breathScore(state, b, u[0], 0)).toBeCloseTo((Math.floor(damage) * AI_WOUND_VALUE_PERCENT) / 100 + (AI_BANNER_VALUE * Math.floor(damage)) / 10_000, 6);
  });
});

describe("the choice", () => {
  it("breathes on two enemies in a line, where one blow would reach one", () => {
    const { state, b, u } = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5], [1, "aPlain", 7, 5]);
    expect(breathScore(state, b, u[0], 0)).toBeGreaterThan(meleeScore(state, b, u[0], u[1], u[0]));
    expect(chooseAction(state, b)).toEqual(breathe(0));
  });

  it("strikes when the blow is worth more: one enemy that cannot answer, or its own on the line", () => {
    const one = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5]);
    one.u[1].retaliationsLeft = 0;
    expect(chooseAction(one.state, one.b)).toMatchObject({ type: "attack", targetId: 2 });
    const own = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5], [0, "aPlain", 7, 5]);
    own.u[1].retaliationsLeft = 0;
    expect(chooseAction(own.state, own.b)).toMatchObject({ type: "attack", targetId: 2 });
  });

  it("does not breathe for nothing, nor without a breath left", () => {
    const immune = field([0, "aFire", 5, 5], [1, "aFireproof", 6, 5], [1, "aFireproof", 7, 5]);
    expect(chooseAction(immune.state, immune.b).type).toBe("attack");
    const spent = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5], [1, "aPlain", 7, 5]);
    spent.u[0].breathsLeft = 0;
    expect(chooseAction(spent.state, spent.b).type).toBe("attack");
  });

  it("a battle of the computer against itself uses every breath and ends", () => {
    const { state, b, u } = field([0, "emeraldSerpent", 3, 5, 5], [1, "waterSpirit", 11, 5, 40], [0, "fireSpirit", 2, 2, 40], [1, "aPlain", 12, 2, 5]);
    const events = autoResolve(state, b);
    expect(events.filter((e) => e.type === "breathed").length).toBeGreaterThan(1);
    expect(b.winner).not.toBeNull();
    expect(u.every((x) => (x.breathsLeft ?? 0) >= 0)).toBe(true);
  });
});

describe("not on one line before a breather", () => {
  it("the shared lines are those with another stack of the side, while the enemy has a breath", () => {
    const { state, b, u } = field([0, "aPlain", 0, 0], [1, "aBreather", 7, 5], [0, "aPlain", 6, 5]);
    expect([...sharedLines(state, b, u[0])].sort((p, q) => p - q)).toEqual([79, 80, 81]);
    expect([linedUp(b, u[0], { x: 5, y: 5 }, sharedLines(state, b, u[0])), linedUp(b, u[0], { x: 7, y: 4 }, sharedLines(state, b, u[0]))]).toEqual([1, 0]);
    u[1].breathsLeft = 0;
    expect(sharedLines(state, b, u[0]).size).toBe(0);
  });

  it("of two strikes of equal worth the one off the line is better; a greater worth goes first", () => {
    const scored = (score: number, lined: number, hex: number): Scored => ({ action: { type: "defend" }, score, targetId: 2, hex, standing: [], lined });
    expect([better(scored(5, 1, 0), scored(5, 0, 9)), better(scored(5, 0, 9), scored(5, 1, 0)), better(scored(6, 1, 0), scored(5, 0, 9))]).toEqual([false, true, true]);
  });

  // Each field: what is chosen while the enemy breather still has a breath, and once it has none.
  it("it strikes from a hex off the line of its fellow", () => {
    const choose = (left: number) => {
      const { state, b, u } = field([0, "aPlain", 8, 2], [1, "aBreather", 7, 5], [0, "aPlain", 6, 2]);
      u[1].breathsLeft = left;
      return chooseAction(state, b);
    };
    // (7, 4), (6, 3), (6, 2) is the line up and to the left.
    expect(choose(0)).toEqual({ type: "attack", targetId: 2, from: { x: 7, y: 4 } });
    expect(choose(1)).toEqual({ type: "attack", targetId: 2, from: { x: 8, y: 4 } });
  });

  it("it goes forward, covers its shooter and steps back off the line", () => {
    const shared = (f: ReturnType<typeof field>, unit: BattleUnit) => sharedLines(f.state, f.b, unit);
    const way = field([0, "aPlain", 9, 0], [1, "aBreather", 8, 5], [0, "aShooter", 10, 2], [0, "aPlain", 8, 4]);
    const reach = reachable(way.state, way.b, way.u[0]);
    expect(stepToward(way.state, way.b, way.u[0], reach, [way.u[1]])).toEqual({ x: 9, y: 4 });
    expect(stepToward(way.state, way.b, way.u[0], reach, [way.u[1]], shared(way, way.u[0]))).toEqual({ x: 7, y: 5 });

    const cover = field([0, "aPlain", 9, 8], [1, "aBreather", 7, 10], [0, "aShooter", 5, 7], [0, "aPlain", 1, 3]);
    const open = [...reachable(cover.state, cover.b, cover.u[0]).keys()];
    expect(coverHex(cover.state, cover.b, cover.u[0], open)).toEqual({ x: 6, y: 9 });
    expect(coverHex(cover.state, cover.b, cover.u[0], open, shared(cover, cover.u[0]))).toEqual({ x: 7, y: 9 });

    const back = field([0, "aPlain", 9, 6], [1, "aBreather", 5, 6], [0, "aShooter", 6, 6], [0, "aPlain", 6, 3]);
    const steps = [...reachable(back.state, back.b, back.u[2]).keys()];
    expect(stepBack(back.state, back.b, back.u[2], steps, null)).toEqual({ type: "move", to: { x: 5, y: 5 } });
    expect(stepBack(back.state, back.b, back.u[2], steps, null, shared(back, back.u[2]))).toEqual({ type: "move", to: { x: 6, y: 5 } });
  });
});

it("quick battles draw from the same rules: the chosen breath is legal and is carried out", () => {
  const { state, b } = field([0, "aBreather", 5, 5], [1, "aPlain", 6, 5], [1, "aPlain", 7, 5]);
  expect(applyAction(state, b, chooseAction(state, b))[0]).toMatchObject({ type: "breathed", unitId: 1, element: "acid", direction: 0 });
});
