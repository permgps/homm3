import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArmyRef, ArmySlot, GameState, Hero, RecruitSource, Rejection, TownObject } from "../core";
import { CREATURES, DIRECTIONS } from "../content";
import { STAGE_FACTION, addHero, addTown, flatWorld, installStageFaction, stageCreature, stageUpgrade } from "../testing";
import { replenishCheck, replenishStack } from "./replenish";

// Expected values: docs/mechanics/creature-growth-paths.md#formula; the prices are of the test faction, 100 gold per level.
let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installStageFaction();
});
afterEach(() => cleanup());

const A = DIRECTIONS[0];
const ALL = [1, 2, 3].map((stage) => stageUpgrade(1, stage));

interface Scene {
  state: GameState;
  town: TownObject;
  hero: Hero;
  ref: ArmyRef;
}

/** A town with 100 creatures of level 1 for hire and a hero of level 20 at its gates. */
function scene(army: ArmySlot[], opts: { gold?: number; built?: string[]; level?: number; stock?: number } = {}): Scene {
  const state = flatWorld(12, 12);
  state.players[0].resources.gold = opts.gold ?? 1_000_000;
  const town = addTown(state, STAGE_FACTION, ["villageHall", "fort", "dwelling1", ...(opts.built ?? ALL)], { x: 5, y: 5, owner: 0 });
  town.available = [opts.stock ?? 100, 0, 0, 0, 0, 0, 0];
  const hero = addHero(state, { x: town.x, y: town.y, army });
  hero.level = opts.level ?? 20;
  town.visitingHeroId = hero.id;
  return { state, town, hero, ref: { kind: "hero", heroId: hero.id } };
}

const check = ({ state, town, ref }: Scene, source: RecruitSource = "stock", slot = 0) => replenishCheck(state, town.id, ref, slot, source);
const replenish = ({ state, town, ref }: Scene, count: number, source: RecruitSource = "stock", slot = 0) => replenishStack(state, { type: "replenishStack", townId: town.id, ref, slot, count, source });

function expectRefused(s: Scene, count: number, reason: Rejection, source: RecruitSource = "stock", extra: object = {}): void {
  const before = JSON.stringify(s.state);
  expect(check(s, source).refusal(count)).toBe(reason);
  expect(replenish(s, count, source)).toEqual({ ok: false, reason, ...extra });
  expect(JSON.stringify(s.state)).toBe(before);
}

const stageOne = (count: number, exp: number): ArmySlot => ({ creature: stageCreature(1, 1, A), count, exp });

describe("replenish", () => {
  it("takes 16 recruits and not 17 into 20 creatures of stage I with 55 points of experience", () => {
    const s = scene([stageOne(20, 55)]);
    expect(check(s).most).toBe(16);
    expect(check(s).refusal(16)).toBeNull();
    expectRefused(s, 17, "noExperience");
    expect(replenish(s, 16).ok).toBe(true);
    // (20 × 55) ÷ 36 = 30.55…, rounded down
    expect(s.hero.army).toEqual([stageOne(36, 30)]);
    expect(s.town.available[0]).toBe(84);
  });

  it("holds the average above the least experience of each stage", () => {
    [[1, 30], [2, 80], [3, 150]].forEach(([stage, least]) => {
      const creature = stageCreature(1, stage, A);
      // Twice the least bears as many recruits as there are creatures.
      expect(check(scene([{ creature, count: 7, exp: least * 2 }])).most).toBe(7);
      const none = scene([{ creature, count: 7, exp: least }]);
      expect(check(none).most).toBe(0);
      expectRefused(none, 1, "noExperience");
    });
  });

  it("asks the prices of all passed stages for each recruit, and the hiring price besides for those of the town", () => {
    const own: ArmySlot = { creature: stageCreature(1), count: 5 };
    // 100 gold: 50, 50 + 75, 50 + 75 + 100 for the stages
    [50, 125, 225].forEach((stages, i) => {
      const s = scene([{ creature: stageCreature(1, i + 1, A), count: 10, exp: 400 }, own]);
      const source: RecruitSource = { ref: s.ref, slot: 1 };
      expect(check(s).cost(4)).toBe((stages + 100) * 4);
      expect(check(s, source).cost(4)).toBe(stages * 4);
      const { gold } = s.state.players[0].resources;
      expect(replenish(s, 4, source)).toMatchObject({ ok: true, events: [{ type: "stackReplenished", count: 4, from: "stack", cost: { gold: stages * 4 } }] });
      expect(replenish(s, 1)).toMatchObject({ ok: true, events: [{ type: "stackReplenished", count: 1, from: "stock", cost: { gold: stages + 100 } }] });
      expect(s.state.players[0].resources.gold).toBe(gold - stages * 5 - 100);
    });
  });

  it("counts gold in the refusal and not in the greatest number", () => {
    // 150 gold for each: five are paid for
    const s = scene([stageOne(20, 55)], { gold: 799 });
    expect(check(s).most).toBe(16);
    expect(check(s).refusal(5)).toBeNull();
    expectRefused(s, 16, "gold");
    expect(replenish(s, 5).ok).toBe(true);
    expect(s.state.players[0].resources.gold).toBe(49);
  });

  it("asks the other resources of the hiring price from the town's stock only", () => {
    CREATURES[stageCreature(1)].cost = { gold: 100, gems: 1 };
    const s = scene([stageOne(20, 55), { creature: stageCreature(1), count: 5 }]);
    s.state.players[0].resources.gems = 2;
    expect(check(s).refusal(2)).toBeNull();
    expectRefused(s, 3, "resources");
    expect(check(s, { ref: s.ref, slot: 1 }).refusal(3)).toBeNull();
    expect(replenish(s, 2)).toMatchObject({ ok: true, events: [{ cost: { gold: 300, gems: 2 } }] });
    expect(s.state.players[0].resources.gems).toBe(0);
  });

  it("takes an own base stack of the line with the experience it has, and closes its place when it is used up", () => {
    const s = scene([{ creature: stageCreature(1), count: 10, exp: 15 }, stageOne(10, 60)]);
    const source: RecruitSource = { ref: s.ref, slot: 0 };
    const c = check(s, source, 1);
    expect(c.most).toBe(10);
    // (10 × 60 + 10 × 15) ÷ 20 = 37
    expect(c.level(10)).toBe(11);
    expect(replenish(s, 10, source, 1)).toMatchObject({ ok: true, events: [{ slot: 0, level: 11 }] });
    expect(s.hero.army).toEqual([stageOne(20, 37)]);

    // Recruits of level 10 cost no experience.
    const trained = scene([stageOne(1, 30), { creature: stageCreature(1), count: 50, exp: 30 }]);
    expect(check(trained, { ref: trained.ref, slot: 1 }).most).toBe(50);
  });

  it("takes from the garrison and from the other hero in the town, but not the last creature of a hero", () => {
    const s = scene([stageOne(20, 200)]);
    s.town.garrison = [{ creature: stageCreature(1), count: 5 }];
    const garrison: RecruitSource = { ref: { kind: "garrison", townId: s.town.id }, slot: 0 };
    expect(replenish(s, 5, garrison).ok).toBe(true);
    expect(s.town.garrison).toEqual([]);
    const other = addHero(s.state, { x: s.town.x, y: s.town.y, army: [{ creature: stageCreature(1), count: 5 }] });
    s.town.garrisonHeroId = other.id;
    const last: RecruitSource = { ref: { kind: "hero", heroId: other.id }, slot: 0 };
    expect(check(s, last).most).toBe(4);
    expectRefused(s, 5, "noCreatures", last);
    expect(replenish(s, 4, last).ok).toBe(true);
    expect(other.army).toEqual([{ creature: stageCreature(1), count: 1 }]);
    expect(s.hero.army[0].count).toBe(29);
  });

  it("takes no stack of another line, no advanced one and no more than there are", () => {
    const s = scene([stageOne(20, 200), { creature: stageCreature(2), count: 5 }, { creature: stageCreature(1, 1, DIRECTIONS[1]), count: 5, exp: 30 }], { stock: 3 });
    for (const slot of [0, 1, 2]) expectRefused(s, 1, "noCreatures", { ref: s.ref, slot });
    expect(check(s).most).toBe(3);
    expectRefused(s, 4, "noCreatures");
    expect(replenish(s, 1, { ref: s.ref, slot: 5 })).toEqual({ ok: false, reason: "invalid" });
    for (const count of [0, -1, 1.5]) expect(replenish(s, count)).toEqual({ ok: false, reason: "invalid" });
  });

  it("keeps to the Authority of the hero; the garrison has none", () => {
    const s = scene([stageOne(100, 60)], { level: 1 });
    expect(check(s).most).toBe(7);
    expectRefused(s, 8, "authority", "stock", { most: 7 });
    expect(replenish(s, 7).ok).toBe(true);
    s.town.garrison = [stageOne(100, 60)];
    expect(check({ ...s, ref: { kind: "garrison", townId: s.town.id } }).most).toBe(93);
  });

  it("asks a town of the line with every upgrade up to the stage, and no hero over the garrison", () => {
    const two = [{ creature: stageCreature(1, 2, A), count: 5, exp: 200 }];
    expectRefused(scene(two, { built: [stageUpgrade(1, 2)] }), 1, "building");
    expectRefused(scene(two, { built: [stageUpgrade(1, 1)] }), 1, "building");
    expect(check(scene(two, { built: ALL.slice(0, 2) })).refusal(1)).toBeNull();
    expectRefused(scene([{ creature: stageCreature(1), count: 5, exp: 200 }]), 1, "level");

    const away = scene(two);
    away.town.visitingHeroId = null;
    expectRefused(away, 1, "wrongTown");
    const foreign = scene(two);
    foreign.town.faction = Object.keys(CREATURES).map((id) => CREATURES[id].faction).find((f) => f !== STAGE_FACTION && f !== "neutral")!;
    expectRefused(foreign, 1, "wrongTown");

    const led = scene(two);
    led.town.visitingHeroId = null;
    led.town.garrisonHeroId = led.hero.id;
    led.town.garrison = [{ ...two[0] }];
    const rest: Scene = { ...led, ref: { kind: "garrison", townId: led.town.id } };
    expect(check(rest).most).toBe(0);
    expectRefused(rest, 1, "garrisonRest");
    expect(check(led).refusal(1)).toBeNull();
  });

  it("is refused outside the phase in which towns are used", () => {
    const s = scene([stageOne(20, 55)]);
    s.state.lands = { phase: "campaign" } as GameState["lands"];
    expect(check(s).refusal(1)).toBe("wrongPhase");
  });
});
