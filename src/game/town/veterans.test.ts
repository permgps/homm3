// The experience of stacks in the town: hires, upgrades, heroes entering the garrison, errands. brief: docs/mechanics/creature-growth-paths.md
import { describe, expect, it } from "vitest";
import type { ArmySlot, GameState, Hero, TownObject } from "../core";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, comeBack, placeHero, sendAway } from "../testing";
import { hireHero, joinedArmy, recruit, swapTownHeroes, townDefenders, upgradeStack } from ".";

/** The first two creatures of the order: what its dwellings and its errands give. */
const slingers = (count: number, exp?: number): ArmySlot => ({ creature: "slinger", count, ...(exp === undefined ? {} : { exp }) });
const bearers = (count: number, exp?: number): ArmySlot => ({ ...slingers(count, exp), creature: "shieldbearer" });

/** The town of player 0 with the first dwelling and its upgrade, and a hero of its at the gates. */
function atGates(army: ArmySlot[]): { state: GameState; town: TownObject; hero: Hero } {
  const { state, towns } = captivityWorld();
  const [town] = towns;
  town.built.push("dwelling1", "dwelling1Upgrade1");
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

describe("hiring creatures of stage I", () => {
  it("they come with the least experience of their stage, and thin that of a stack above it", () => {
    const { state, town, hero } = atGates([]);
    hero.army = [{ creature: "hurler", count: 10, exp: 80 }];
    const hire = (to: "garrison" | "visiting") => expect(recruit(state, { type: "recruit", townId: town.id, creature: "hurler", count: 10, to })).toMatchObject({ ok: true });
    hire("visiting");
    hire("garrison");
    expect([hero.army, town.garrison]).toStrictEqual([[{ creature: "hurler", count: 20, exp: 55 }], [{ creature: "hurler", count: 10, exp: 30 }]]);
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

  it("joinedArmy changes neither army and refuses an eighth stack", () => {
    const army = [slingers(10, 80)];
    const incoming = [slingers(10)];
    expect(joinedArmy(army, incoming)).toStrictEqual([slingers(20, 40)]);
    expect([army, incoming]).toStrictEqual([[slingers(10, 80)], [slingers(10)]]);
    const kinds = ["archer", "bandit", "cultist", "sentinel", "marauder", "warden", "swordsman"];
    expect(joinedArmy(army, kinds.map((creature) => ({ creature, count: 1 })))).toBeNull();
  });

  it("defends with its experience", () => {
    const { state, town } = atGates([slingers(1)]);
    state.heroes = [];
    town.visitingHeroId = null;
    town.garrison = [slingers(10, 80)];
    expect(townDefenders(state, town.id).army).toStrictEqual([slingers(10, 80)]);
  });
});

describe("an upgrade", () => {
  it("brings the least experience of stage I and no path", () => {
    const { state, town, hero } = atGates([slingers(10, 80)]);
    const r = upgradeStack(state, { type: "upgradeStack", townId: town.id, ref: { kind: "hero", heroId: hero.id }, slot: 0, count: 10, to: "hurler" });
    expect(r).toMatchObject({ ok: true });
    expect(hero.army).toStrictEqual([{ creature: "hurler", count: 10, exp: 30 }]);
  });
});

describe("errands", () => {
  it("the army goes and comes back with its experience; creatures of the reward are recruits", () => {
    const { state, town, hero } = atGates([slingers(10, 80), bearers(10, 80)]);
    sendAway(state, hero, town, "drillRecruits");
    const events = comeBack(state, hero.id, "success");
    const reward = events.flatMap((e) => (e.type === "heroReturned" ? e.reward : [])).find((g) => g.kind === "creatures")!;
    const [grown, other] = reward.creature === "slinger" ? [0, 1] : [1, 0];
    expect(hero.army[grown]).toStrictEqual({ creature: reward.creature, count: 10 + reward.count, exp: Math.floor(800 / (10 + reward.count)) });
    expect(hero.army[other]).toMatchObject({ count: 10, exp: 80 });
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
