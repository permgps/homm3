// The experience of stacks in the town: hires, heroes entering the garrison, errands. brief: docs/mechanics/creature-growth-paths.md
import { describe, expect, it } from "vitest";
import type { ArmySlot, GameState, Hero, TownObject } from "../core";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, comeBack, placeHero, sendAway } from "../testing";
import { hireHero, recruit, swapTownHeroes, townDefenders } from ".";

/** The first two creatures of the order: what its dwellings and its errands give. */
const slingers = (count: number, exp?: number): ArmySlot => ({ creature: "slinger", count, ...(exp === undefined ? {} : { exp }) });
const bearers = (count: number, exp?: number): ArmySlot => ({ ...slingers(count, exp), creature: "shieldbearer" });

/** The town of player 0 with the first dwelling, and a hero of its at the gates. */
function atGates(army: ArmySlot[]): { state: GameState; town: TownObject; hero: Hero } {
  const { state, towns } = captivityWorld();
  const [town] = towns;
  town.built.push("dwelling1");
  town.available[0] = 100;
  const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army });
  town.visitingHeroId = hero.id;
  return { state, town, hero };
}

describe("hiring", () => {
  it("recruits thin the experience of the stack they join, in the garrison and in the hero's army", () => {
    const { state, town, hero } = atGates([slingers(10, 80)]);
    town.garrison = [slingers(30, 41)];
    const hire = (to: "garrison" | "visiting", count: number) => recruit(state, { type: "recruit", townId: town.id, creature: "slinger", count, to });
    expect(hire("visiting", 10)).toMatchObject({ ok: true });
    expect(hire("garrison", 10)).toMatchObject({ ok: true });
    expect([hero.army, town.garrison]).toStrictEqual([[slingers(20, 40)], [slingers(40, 30)]]);
    town.garrison = [bearers(1, 9)];
    hire("garrison", 2);
    expect(town.garrison).toStrictEqual([bearers(1, 9), slingers(2)]);
  });
});

describe("the garrison", () => {
  it("a hero entering takes its stacks: each merge is an average, a new stack keeps its own", () => {
    const { state, town, hero } = atGates([slingers(10, 80), bearers(4)]);
    town.garrison = [bearers(4, 61), { creature: "bandit", count: 2, exp: 33 }, slingers(10)];
    expect(swapTownHeroes(state, { townId: town.id })).toMatchObject({ ok: true });
    expect(hero.army).toStrictEqual([slingers(20, 40), bearers(8, 30), { creature: "bandit", count: 2, exp: 33 }]);
    expect(town.garrison).toEqual([]);
  });

  it("defends with its experience", () => {
    const { state, town } = atGates([slingers(1)]);
    state.heroes = [];
    town.visitingHeroId = null;
    town.garrison = [slingers(10, 80)];
    expect(townDefenders(state, town.id).army).toStrictEqual([slingers(10, 80)]);
  });
});

describe("errands", () => {
  it("the army goes and comes back with its experience; creatures of the reward take a place of their own rather than cost a stack its increase", () => {
    const { state, town, hero } = atGates([slingers(10, 80), bearers(10, 80)]);
    sendAway(state, hero, town, "drillRecruits");
    const events = comeBack(state, hero.id, "success");
    const reward = events.flatMap((e) => (e.type === "heroReturned" ? e.reward : [])).find((g) => g.kind === "creatures")!;
    expect(hero.army).toStrictEqual([slingers(10, 80), bearers(10, 80), { creature: reward.creature, count: reward.count }]);
  });

  it("creatures of the reward merge when nothing is lost by it, and when no place is free", () => {
    const others = ["archer", "bandit", "cultist", "sentinel", "marauder"].map((creature) => ({ creature, count: 1 }));
    for (const army of [[slingers(10, 6), bearers(10, 6)], [slingers(10, 80), bearers(10, 80), ...others]]) {
      const { state, town, hero } = atGates(army);
      sendAway(state, hero, town, "drillRecruits");
      const events = comeBack(state, hero.id, "success");
      const reward = events.flatMap((e) => (e.type === "heroReturned" ? e.reward : [])).find((g) => g.kind === "creatures")!;
      const exp = (army[0] as ArmySlot).exp!;
      expect(hero.army).toHaveLength(army.length);
      expect(hero.army.find((s) => s.creature === reward.creature)).toStrictEqual({ creature: reward.creature, count: 10 + reward.count, exp: Math.floor((10 * exp) / (10 + reward.count)) });
    }
  });

  it("a hero back into the garrison joins its stacks as an average", () => {
    const { state, town, hero } = atGates([slingers(10, 80)]);
    sendAway(state, hero, town, "drillRecruits");
    town.garrison = [slingers(10)];
    const other = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: town.x, y: town.y });
    town.visitingHeroId = other.id;
    comeBack(state, hero.id, "nothing");
    expect(town.garrisonHeroId).toBe(hero.id);
    expect(hero.army).toStrictEqual([slingers(20, 40)]);
  });
});

describe("the tavern", () => {
  it("a hero saved with its army is hired with its experience", () => {
    const { state, town, hero } = atGates([slingers(10, 80)]);
    state.heroes = [];
    town.visitingHeroId = null;
    state.heroPool.push({ defId: hero.defId, saved: hero });
    state.players[0].tavern = [hero.defId, FOREST_HEROES[0]];
    expect(hireHero(state, { townId: town.id, slot: 0 })).toMatchObject({ ok: true });
    expect(state.heroes[0].army).toStrictEqual([slingers(10, 80)]);
  });
});
