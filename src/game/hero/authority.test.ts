// Authority: the weight of the advanced stacks a hero leads. Expected values: docs/mechanics/creature-growth-paths.md#formula
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CREATURES, DIRECTIONS } from "../content";
import type { ArmySlot, Tier } from "../core";
import { addHero, flatWorld, installStageFaction, stageCreature } from "../testing";
import { armyWeight, fitsAuthority, heroAuthority, leadArmy, mostThatFits, stackWeight, takeStacks } from "./authority";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installStageFaction();
});
afterEach(() => cleanup());

const [A, B] = DIRECTIONS;
const of = (tier: Tier, stage: number, count: number, extra: Partial<ArmySlot> = {}): ArmySlot => ({ creature: stageCreature(tier, stage, A), count, ...extra });
const heads = (army: readonly ArmySlot[]) => army.reduce((sum, s) => sum + s.count, 0);

describe("the weight and the Authority", () => {
  it("Authority by the hero's level", () => {
    expect([1, 3, 5, 10, 15, 20].map(heroAuthority)).toEqual([107, 213, 335, 710, 1185, 1760]);
  });

  it("a creature weighs by its level, times one, two and three for the stages; a base one and one of no faction nothing", () => {
    const tiers: Tier[] = [1, 2, 3, 4, 5, 6, 7];
    const weights = [1, 2, 3, 6, 8, 17, 50];
    for (const stage of [0, 1, 2, 3]) expect(tiers.map((tier) => stackWeight(of(tier, stage, 1)))).toEqual(weights.map((w) => w * stage));
    const wild = Object.keys(CREATURES).filter((id) => CREATURES[id].faction === "neutral");
    expect(wild.map((creature) => stackWeight({ creature, count: 9 }))).toEqual(wild.map(() => 0));
    expect(stackWeight({ creature: "noSuchCreature", count: 9 })).toBe(0);
  });

  it("a week's growth of all seven lines weighs 183, 366 and 549", () => {
    // The growth of the levels 1–7: 14, 8, 7, 4, 3, 2, 1
    const growth = [14, 8, 7, 4, 3, 2, 1];
    expect([1, 2, 3].map((stage) => armyWeight(growth.map((count, i) => of((i + 1) as Tier, stage, count))))).toEqual([183, 366, 549]);
  });

  it("a hero of level 1 leads 17 crossbowmen of stage I or 5 of stage III", () => {
    expect(mostThatFits([], { creature: "siegeCrossbowman", count: 100 }, 1)).toBe(17);
    expect(mostThatFits([], of(4, 3, 100), 1)).toBe(5);
  });

  it("an army fits within Authority, or when it is no heavier than before", () => {
    const limit = [of(1, 1, 107)];
    expect(fitsAuthority([], limit, 1)).toBe(true);
    expect(fitsAuthority([], [of(1, 1, 108)], 1)).toBe(false);
    // An army above its Authority, of an old save, may shrink and change places, and take what weighs nothing.
    const over = [of(1, 1, 300)];
    expect(fitsAuthority(over, [of(1, 1, 300)], 1)).toBe(true);
    expect(fitsAuthority(over, [of(1, 1, 200)], 1)).toBe(true);
    expect(fitsAuthority(over, [of(1, 1, 301)], 1)).toBe(false);
    expect(mostThatFits(over, of(1, 1, 5), 1)).toBe(0);
    expect(mostThatFits(over, of(1, 0, 5), 1)).toBe(5);
  });
});

describe("the taking of stacks", () => {
  it("each as far as it fits, in order, the next ones still tried; the parts keep experience and path", () => {
    const path = [stageCreature(7, 1, B)];
    const incoming = [of(7, 2, 3, { exp: 90, path }), of(2, 1, 40, { exp: 44 }), of(1, 0, 500), of(1, 1, 9)];
    const { army, taken, left } = takeStacks([of(3, 0, 1)], incoming, 1);
    // 107: one of weight 100, three of weight 2, all that weigh nothing, one of weight 1.
    expect(taken).toEqual([of(7, 2, 1, { exp: 90, path }), of(2, 1, 3, { exp: 44 }), of(1, 0, 500), of(1, 1, 1)]);
    expect(army).toEqual([of(3, 0, 1), ...taken]);
    expect(left).toEqual([of(7, 2, 2, { exp: 90, path }), of(2, 1, 37, { exp: 44 }), of(1, 1, 8)]);
  });

  it("an equal stack takes in before a place is asked for; one of another path is no equal", () => {
    const seven = ([1, 2, 3, 4, 5, 6] as Tier[]).map((tier) => of(tier, 0, 1));
    const mine = of(1, 2, 4, { exp: 80, path: [stageCreature(1, 1, A)] });
    const other = { ...mine, count: 2, path: [stageCreature(1, 1, B)] };
    const { army, left } = takeStacks([...seven, mine], [other, { ...mine, count: 3 }, of(7, 0, 1)], 20);
    expect(army).toEqual([...seven, { ...mine, count: 7 }]);
    expect(left).toEqual([other, of(7, 0, 1)]);
  });

  it("changes neither army and loses no creature, whatever the armies and the level", () => {
    const pool = [of(1, 1, 60, { exp: 30 }), of(4, 2, 9, { exp: 80 }), of(7, 3, 2, { exp: 150 }), of(2, 0, 33), of(6, 1, 7, { exp: 31 }), of(1, 1, 80, { exp: 60 }), of(5, 0, 2)];
    for (let level = 1; level <= 20; level++) {
      for (let cut = 0; cut <= pool.length; cut++) {
        const [mine, theirs] = [pool.slice(cut, cut + 3), [...pool.slice(0, cut), ...pool.slice(cut + 3)]];
        const before = JSON.stringify([mine, theirs]);
        const { army, taken, left } = takeStacks(mine, theirs, level);
        expect(JSON.stringify([mine, theirs])).toBe(before);
        expect(heads(army) + heads(left)).toBe(heads(mine) + heads(theirs));
        expect(heads(taken)).toBe(heads(army) - heads(mine));
        expect(fitsAuthority(mine, army, level)).toBe(true);
        expect(army.length).toBeLessThanOrEqual(7);
      }
    }
  });

  it("leadArmy throws for an army nobody has asked about", () => {
    const hero = addHero(flatWorld(5, 5), { x: 1, y: 1, army: [of(1, 0, 1)] });
    expect(() => leadArmy(hero, [of(1, 1, 108)])).toThrow();
    leadArmy(hero, [of(1, 1, 107)]);
    expect(heads(hero.army)).toBe(107);
  });
});
