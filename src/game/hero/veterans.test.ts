// The experience of stacks in the army commands, the raised dead and the strength of an army. brief: docs/mechanics/creature-growth-paths.md
import { describe, expect, it } from "vitest";
import type { ArmySlot, GameState } from "../core";
import { addHero, flatWorld } from "../testing";
import { applyNecromancy, armyStrength, createHero, heroMovementPoints, moveStack, splitArmyStack } from ".";

const militia = (count: number, exp?: number): ArmySlot => ({ creature: "militia", count, ...(exp === undefined ? {} : { exp }) });
const archers = (count: number, exp?: number): ArmySlot => ({ ...militia(count, exp), creature: "archer" });
const ref = (heroId: number) => ({ kind: "hero" as const, heroId });

function pair(first: ArmySlot[], second: ArmySlot[] = [archers(1)]) {
  const state = flatWorld(12, 12);
  return { state, a: addHero(state, { x: 3, y: 3, army: first }), b: addHero(state, { x: 4, y: 3, army: second }) };
}

describe("army commands", () => {
  it("a new hero's army keeps the experience it is given", () => {
    const [defId] = [addHero(flatWorld(4, 4), { x: 1, y: 1 }).defId];
    expect(createHero({ id: 1, defId, owner: 0, at: { x: 0, y: 0 }, army: [militia(3, 44), archers(2)] }).army).toStrictEqual([militia(3, 44), archers(2)]);
  });

  it("a split keeps the experience in both parts", () => {
    const { state, a } = pair([militia(10, 83)]);
    expect(splitArmyStack(state, ref(a.id), 0, 1, 4)).toMatchObject({ ok: true });
    expect(a.army).toStrictEqual([militia(6, 83), militia(4, 83)]);
  });

  it("a merge inside one army and with the other hero's: the average by the numbers, rounded down", () => {
    const { state, a, b } = pair([militia(10, 80), militia(1), archers(3, 50)], [archers(7, 81), militia(4)]);
    expect(moveStack(state, ref(a.id), 1, ref(a.id), 0)).toMatchObject({ ok: true });
    expect(a.army).toStrictEqual([militia(11, 72), archers(3, 50)]);
    expect(moveStack(state, ref(a.id), 1, ref(b.id), 0)).toMatchObject({ ok: true });
    expect(b.army).toStrictEqual([archers(10, 71), militia(4)]);
  });

  it("a swap and a move to an empty slot carry the stack as it is", () => {
    const { state, a, b } = pair([militia(10, 80), archers(2, 9)], [{ creature: "bandit", count: 3, exp: 31 }]);
    moveStack(state, ref(a.id), 0, ref(b.id), 0);
    expect([a.army[0], b.army[0]]).toStrictEqual([{ creature: "bandit", count: 3, exp: 31 }, militia(10, 80)]);
    moveStack(state, ref(a.id), 1, ref(b.id), 5);
    expect(b.army).toStrictEqual([militia(10, 80), archers(2, 9)]);
  });
});

describe("the raised dead", () => {
  it("join their stack without experience", () => {
    const { state, a } = pair([militia(1), { creature: "boneWarrior", count: 10, exp: 80 }]);
    a.skills = [{ id: "necromancy", level: 3 }];
    const [raised] = applyNecromancy(state, a.id, [{ creature: "bandit", count: 100 }]) as { count: number }[];
    expect(raised.count).toBeGreaterThan(0);
    expect(a.army[1]).toStrictEqual({ creature: "boneWarrior", count: 10 + raised.count, exp: Math.floor(800 / (10 + raised.count)) });
  });
});

describe("armyStrength", () => {
  const strength = (army: ArmySlot[], state: GameState = flatWorld(4, 4)) => armyStrength(state, army, null);

  it("a stack counts five percent more per increase of its level", () => {
    // Levels 1, 4, 5, 14, 15, 24, 25, 29 and 30.
    expect([0, 13, 14, 54, 55, 114, 115, 149, 150].map((exp) => strength([militia(10, exp)]))).toEqual([850, 850, 892, 892, 935, 935, 977, 977, 1020]);
  });

  it("each stack is rounded down by itself; without an increase nothing changes", () => {
    expect(strength([militia(1, 30), militia(1, 30), militia(1, 30)])).toBe(3 * 89);
    expect(strength([militia(3, 13), archers(2)])).toBe(3 * 85 + 2 * 135);
  });
});

describe("the speed on the map", () => {
  it("is read from the creatures alone: no level gives movement points", () => {
    const { state, a, b } = pair([militia(5)]);
    a.skills = b.skills = [];
    // brief: docs/mechanics/core-numbers.md — militia have speed 4: 1560 points a day; speed 5 would be 1630.
    expect(heroMovementPoints(state, a)).toBe(1560);
    for (const exp of [30, 80, 150, 5000]) {
      a.army = [militia(5, exp)];
      expect(heroMovementPoints(state, a), `${exp}`).toBe(1560);
    }
    // The slowest stack counts, whatever its level.
    a.army = [militia(5, 150), archers(5)];
    expect(heroMovementPoints(state, a)).toBe(1560);
  });
});
