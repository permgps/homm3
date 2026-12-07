// The blacksmith: buying a war machine, one of each kind, what each faction
// sells, and the war-machine table. Prices are the brief's, kept here.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, TownObject } from "../core";
import { FACTIONS, WAR_MACHINES } from "../content";
import { addHero, addTown, flatWorld } from "../testing";
import { buyWarMachine } from "./blacksmith";

/** A rich player-0 town of the faction with a blacksmith and a visiting hero at its entrance. */
function scene(faction: string, built: string[] = ["villageHall", "blacksmith"]): { state: GameState; town: TownObject; hero: Hero } {
  const state = flatWorld(16, 16);
  state.players[0].resources.gold = 100_000;
  const town = addTown(state, faction, built, { x: 6, y: 6, owner: 0 });
  const hero = addHero(state, { x: town.x, y: town.y });
  town.visitingHeroId = hero.id;
  return { state, town, hero };
}

function expectRefused(state: GameState, run: () => { ok: boolean }, reason: string): void {
  const before = JSON.stringify(state);
  expect(run()).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

describe("WAR_MACHINES", () => {
  it("holds the four machines with the brief's prices and controlling skills", () => {
    // brief: docs/mechanics/blacksmith.md#content-tables
    expect(WAR_MACHINES.ballista).toMatchObject({ price: 2500, controlledBy: "artillery" });
    // brief: docs/mechanics/blacksmith.md#content-tables
    expect(WAR_MACHINES.ammoCart).toMatchObject({ price: 1000, controlledBy: null });
    // brief: docs/mechanics/blacksmith.md#content-tables
    expect(WAR_MACHINES.firstAidTent).toMatchObject({ price: 750, controlledBy: "firstAid" });
    // our value: not sold (price 0)
    expect(WAR_MACHINES.catapult).toMatchObject({ price: 0, controlledBy: "ballistics" });
    expect(Object.keys(WAR_MACHINES)).toEqual(["ballista", "ammoCart", "firstAidTent", "catapult"]);
  });

  it("each faction's blacksmith sells its machine and the ammo cart", () => {
    // brief: docs/mechanics/blacksmith.md#content-tables (FactionDef.blacksmithMachines; assumption A8)
    expect(FACTIONS.order.blacksmithMachines).toEqual(["ballista", "ammoCart"]);
    expect(FACTIONS.forest.blacksmithMachines).toEqual(["firstAidTent", "ammoCart"]);
  });
});

describe("buyWarMachine", () => {
  it("puts the machine in its slot and charges its price", () => {
    // brief: docs/mechanics/blacksmith.md#tests (buy)
    const cases: [string, string, number][] = [
      ["order", "ballista", 2500],
      ["order", "ammoCart", 1000],
      ["forest", "firstAidTent", 750],
      ["forest", "ammoCart", 1000],
    ];
    for (const [faction, machine, price] of cases) {
      const { state, town, hero } = scene(faction);
      expect(buyWarMachine(state, { townId: town.id, heroId: hero.id, machine })).toEqual({
        ok: true,
        events: [{ type: "warMachineBought", townId: town.id, heroId: hero.id, machine, price }],
      });
      expect(hero.artifacts.equipped[machine as "ballista"]).toBe(machine);
      expect(state.players[0].resources.gold).toBe(100_000 - price);
    }
  });

  it("refuses a second machine of the same kind", () => {
    // brief: docs/mechanics/blacksmith.md#tests (second of the same kind)
    const { state, town, hero } = scene("order");
    expect(buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "ballista" }).ok).toBe(true);
    expectRefused(state, () => buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "ballista" }), "rule");
    // Another kind still fits.
    expect(buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "ammoCart" }).ok).toBe(true);
  });

  it("refuses a machine the faction does not sell, and the catapult everywhere", () => {
    // brief: docs/mechanics/blacksmith.md#tests (not sold here)
    const order = scene("order");
    expectRefused(order.state, () => buyWarMachine(order.state, { townId: order.town.id, heroId: order.hero.id, machine: "firstAidTent" }), "rule");
    expectRefused(order.state, () => buyWarMachine(order.state, { townId: order.town.id, heroId: order.hero.id, machine: "catapult" }), "rule");
    const forest = scene("forest");
    expectRefused(forest.state, () => buyWarMachine(forest.state, { townId: forest.town.id, heroId: forest.hero.id, machine: "ballista" }), "rule");
    expectRefused(forest.state, () => buyWarMachine(forest.state, { townId: forest.town.id, heroId: forest.hero.id, machine: "catapult" }), "rule");
  });

  it("is refused without a blacksmith, for a hero not in the town, below the price and for an unknown machine", () => {
    // brief: docs/mechanics/blacksmith.md#tests (refusals; 2499 gold for a ballista, example)
    const bare = scene("order", ["villageHall"]);
    expectRefused(bare.state, () => buyWarMachine(bare.state, { townId: bare.town.id, heroId: bare.hero.id, machine: "ballista" }), "rule");

    const { state, town, hero } = scene("order");
    const nextTo = addHero(state, { x: town.x + 1, y: town.y + 1 });
    expectRefused(state, () => buyWarMachine(state, { townId: town.id, heroId: nextTo.id, machine: "ballista" }), "rule");
    town.visitingHeroId = null;
    hero.x = town.x + 2;
    expectRefused(state, () => buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "ballista" }), "rule");
    hero.x = town.x;
    town.visitingHeroId = hero.id;
    expectRefused(state, () => buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "trebuchet" }), "invalid");
    expectRefused(state, () => buyWarMachine(state, { townId: 424242, heroId: hero.id, machine: "ballista" }), "invalid");
    state.players[0].resources.gold = 2499;
    expectRefused(state, () => buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "ballista" }), "resources");
  });

  it("sells to the town's garrison hero too", () => {
    const { state, town, hero } = scene("forest");
    town.visitingHeroId = null;
    town.garrisonHeroId = hero.id;
    expect(buyWarMachine(state, { townId: town.id, heroId: hero.id, machine: "firstAidTent" }).ok).toBe(true);
    expect(hero.artifacts.equipped.firstAidTent).toBe("firstAidTent");
  });
});
