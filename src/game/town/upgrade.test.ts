import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArmyRef, Command, GameState, Hero, Rejection, Resources, TownObject } from "../core";
import { CREATURES } from "../content";
import { TEST_FACTION, addHero, addTown, flatWorld, installTestFaction, testCreature } from "../testing";
import { upgradeCheck, upgradeStack } from "./upgrade";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installTestFaction();
});
afterEach(() => cleanup());

const NONE: Resources = { gold: 0, wood: 0, ore: 0, mercury: 0, sulfur: 0, crystal: 0, gems: 0 };

/**
 * A test-faction town of player 0 with the basic and upgraded dwellings of
 * tiers 2 and 7 (example prices: tier 2 60 → 75 gold; tier 7 3000 gold + 1 gem
 * → 5000 gold + 3 gems) and a visiting hero with 10 tier-2 creatures.
 */
function scene(opts: { gold?: number; gems?: number; built?: string[] } = {}): { state: GameState; town: TownObject; hero: Hero } {
  const state = flatWorld(12, 12);
  state.players[0].resources = { ...NONE, gold: opts.gold ?? 100_000, gems: opts.gems ?? 100 };
  const town = addTown(state, TEST_FACTION, opts.built ?? ["villageHall", "fort", "dwelling2", "dwelling2Upgrade1", "dwelling7", "dwelling7Upgrade1"], {
    x: 5,
    y: 5,
    owner: 0,
  });
  const hero = addHero(state, { x: town.x, y: town.y, army: [{ creature: testCreature(2), count: 10 }] });
  town.visitingHeroId = hero.id;
  return { state, town, hero };
}

function cmd(townId: number, ref: ArmyRef, slot: number, count: number, to = testCreature(2, true)): Extract<Command, { type: "upgradeStack" }> {
  return { type: "upgradeStack", townId, ref, slot, count, to };
}

function expectRefused(state: GameState, c: Extract<Command, { type: "upgradeStack" }>, reason: Rejection): void {
  const before = JSON.stringify(state);
  expect(upgradeStack(state, c)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

describe("upgrade", () => {
  it("costs the price difference times the count: 150 gold for 10, 4000 gold and 4 gems for 2 of tier 7", () => {
    // brief: docs/mechanics/upgrade.md#tests (cost); example prices 60 → 75 gold, 3000 + 1 gem → 5000 + 3 gems
    const { state, town, hero } = scene();
    const ref: ArmyRef = { kind: "hero", heroId: hero.id };
    expect(upgradeCheck(state, ref, 0)).toEqual([{ to: testCreature(2, true), cost: { ...NONE, gold: 150 }, refusal: null }]);
    expect(upgradeStack(state, cmd(town.id, ref, 0, 10))).toEqual({
      ok: true,
      events: [{ type: "stackUpgraded", townId: town.id, ref, slot: 0, from: testCreature(2), to: testCreature(2, true), count: 10, cost: { gold: 150 } }],
    });
    expect(state.players[0].resources).toMatchObject({ gold: 100_000 - 150, gems: 100 });

    town.garrison = [{ creature: testCreature(7), count: 2 }];
    const garrison: ArmyRef = { kind: "garrison", townId: town.id };
    expect(upgradeStack(state, cmd(town.id, garrison, 0, 2, testCreature(7, true))).ok).toBe(true);
    expect(state.players[0].resources).toMatchObject({ gold: 100_000 - 150 - 4000, gems: 100 - 4 });
  });

  it("the stack keeps its slot and count and becomes the upgraded creature", () => {
    // brief: docs/mechanics/upgrade.md#tests (result)
    const { state, town, hero } = scene();
    hero.army = [{ creature: "militia", count: 3 }, { creature: testCreature(2), count: 10 }];
    expect(upgradeStack(state, cmd(town.id, { kind: "hero", heroId: hero.id }, 1, 10)).ok).toBe(true);
    expect(hero.army).toEqual([{ creature: "militia", count: 3 }, { creature: testCreature(2, true), count: 10, exp: 30 }]);
  });

  it("a visiting hero's stack and a garrison stack both upgrade in the same town", () => {
    // brief: docs/mechanics/upgrade.md#tests (allowed)
    const { state, town, hero } = scene();
    town.garrison = [{ creature: testCreature(2), count: 5 }];
    expect(upgradeStack(state, cmd(town.id, { kind: "hero", heroId: hero.id }, 0, 10)).ok).toBe(true);
    expect(upgradeStack(state, cmd(town.id, { kind: "garrison", townId: town.id }, 0, 5)).ok).toBe(true);
    expect(hero.army[0].creature).toBe(testCreature(2, true));
    expect(town.garrison[0]).toEqual({ creature: testCreature(2, true), count: 5, exp: 30 });
  });

  it("refuses without the upgraded dwelling, for another faction's creature, for an upgraded creature, without resources, away from the town", () => {
    // brief: docs/mechanics/upgrade.md#tests (refused, state unchanged)
    const noDwelling = scene({ built: ["villageHall", "fort", "dwelling2"] });
    const ref = (s: { hero: Hero }): ArmyRef => ({ kind: "hero", heroId: s.hero.id });
    expect(upgradeCheck(noDwelling.state, ref(noDwelling), 0)).toMatchObject([{ to: testCreature(2, true), refusal: "rule" }]);
    expectRefused(noDwelling.state, cmd(noDwelling.town.id, ref(noDwelling), 0, 10), "rule");

    const foreign = scene();
    const otherFaction = Object.keys(CREATURES).find((id) => CREATURES[id].faction !== TEST_FACTION && CREATURES[id].faction !== "neutral" && CREATURES[id].stage === 0)!;
    foreign.hero.army = [{ creature: otherFaction, count: 10 }];
    expectRefused(foreign.state, cmd(foreign.town.id, ref(foreign), 0, 10), "rule");

    const upgraded = scene();
    upgraded.hero.army = [{ creature: testCreature(2, true), count: 10 }];
    expectRefused(upgraded.state, cmd(upgraded.town.id, ref(upgraded), 0, 10), "rule");

    const poor = scene({ gold: 149 });
    expect(upgradeCheck(poor.state, ref(poor), 0)).toMatchObject([{ to: testCreature(2, true), refusal: "resources" }]);
    expectRefused(poor.state, cmd(poor.town.id, ref(poor), 0, 10), "resources");

    const away = scene();
    away.hero.x += 1; // one tile away from the entrance
    expectRefused(away.state, cmd(away.town.id, ref(away), 0, 10), "rule");
  });

  it("upgrades only a whole stack; an empty slot or a count outside the stack is invalid", () => {
    // brief: docs/mechanics/upgrade.md#what-we-adopt (the whole stack; a part is split off first)
    const { state, town, hero } = scene();
    const ref: ArmyRef = { kind: "hero", heroId: hero.id };
    expectRefused(state, cmd(town.id, ref, 0, 4), "rule");
    expectRefused(state, cmd(town.id, ref, 0, 11), "invalid");
    expectRefused(state, cmd(town.id, ref, 0, 0), "invalid");
    expectRefused(state, cmd(town.id, ref, 3, 1), "invalid");
    expectRefused(state, cmd(999, ref, 0, 10), "invalid");
  });
});
