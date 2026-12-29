import { describe, expect, it } from "vitest";
import type { GameState, Resources } from "../core";
import { FACTIONS, RESOURCE_IDS, TOWN_BUILDINGS, dwellingStage } from "../content";
import { DWELLING_COST_TOLERANCE_PERCENT } from "../config";
import { startNewDay } from "../adventure";
import { addTown, flatWorld } from "../testing";
import { activeBuildings, build, canBuild } from "./buildings";

const FACTION_IDS = Object.keys(FACTIONS);

/** Plenty of every resource. */
const RICH: Resources = { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 };

/** A flat world whose player 0 has `resources`, with one town of `faction` owned by player 0 and `built` built. */
function townWorld(faction: string, built: string[], resources: Resources = RICH): { state: GameState; townId: number } {
  const state = flatWorld(12, 12);
  state.players[0].resources = { ...resources };
  const town = addTown(state, faction, built, { x: 5, y: 5, owner: 0 });
  return { state, townId: town.id };
}

/** Calls `build` expecting a refusal with `reason` and an unchanged state. */
function expectBuildRefused(state: GameState, townId: number, building: string, reason: string): void {
  const before = JSON.stringify(state);
  expect(build(state, townId, building)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

// brief: docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees
const GENERIC_REQUIRES: Record<string, string[]> = {
  villageHall: [],
  townHall: ["villageHall", "tavern"],
  cityHall: ["townHall", "blacksmith", "mageGuild1", "marketplace"],
  capitol: ["cityHall", "castle"],
  fort: ["villageHall"],
  citadel: ["fort"],
  castle: ["citadel"],
  tavern: ["villageHall"],
  marketplace: ["villageHall"],
  resourceSilo: ["marketplace"],
  blacksmith: ["villageHall"],
  mageGuild1: ["villageHall"],
  mageGuild2: ["mageGuild1"],
  mageGuild3: ["mageGuild2"],
  mageGuild4: ["mageGuild3"],
  mageGuild5: ["mageGuild4"],
};

// brief: docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees
const GENERIC_COST: Record<string, Partial<Resources>> = {
  villageHall: {},
  townHall: { gold: 2500 },
  cityHall: { gold: 5000 },
  capitol: { gold: 10000 },
  fort: { gold: 5000, wood: 20, ore: 20 },
  citadel: { gold: 2500, ore: 5 },
  castle: { gold: 5000, wood: 10, ore: 10 },
  tavern: { gold: 500, wood: 5 },
  marketplace: { gold: 500, wood: 5 },
  resourceSilo: { gold: 5000, ore: 5 },
  blacksmith: { gold: 1000, wood: 5 },
  mageGuild1: { gold: 2000, wood: 5, ore: 5 },
  mageGuild2: { gold: 1000, wood: 5, ore: 5, mercury: 4, sulfur: 4, crystal: 4, gems: 4 },
  mageGuild3: { gold: 1000, wood: 5, ore: 5, mercury: 6, sulfur: 6, crystal: 6, gems: 6 },
  mageGuild4: { gold: 1000, wood: 5, ore: 5, mercury: 8, sulfur: 8, crystal: 8, gems: 8 },
  mageGuild5: { gold: 1000, wood: 5, ore: 5, mercury: 10, sulfur: 10, crystal: 10, gems: 10 },
};

/** Generic ids of a faction's tree (mageGuild5 only where the guild reaches level 5). */
function genericIds(faction: string): string[] {
  return Object.keys(GENERIC_REQUIRES).filter((id) => id !== "mageGuild5" || FACTIONS[faction].mageGuildMax === 5);
}

/** Every prerequisite of `id` by the expected table, transitively, without `id` itself. */
function closure(id: string, requires: Record<string, string[]>): string[] {
  const out = new Set<string>();
  const visit = (b: string) => {
    for (const r of requires[b] ?? []) {
      if (out.has(r)) continue;
      out.add(r);
      visit(r);
    }
  };
  visit(id);
  return [...out];
}

describe("dependencies", () => {
  for (const faction of FACTION_IDS) {
    it(`${faction}: every generic building needs each prerequisite of its chain`, () => {
      // brief: docs/mechanics/town-buildings.md#tests (dependency chain of every generic building)
      for (const id of genericIds(faction)) {
        expect(TOWN_BUILDINGS[faction][id].requires, id).toEqual(GENERIC_REQUIRES[id]);
        const all = closure(id, GENERIC_REQUIRES);
        // Each direct requirement missing (with the rest of the chain built) blocks the building.
        for (const missing of GENERIC_REQUIRES[id]) {
          const { state, townId } = townWorld(faction, all.filter((b) => b !== missing));
          expect(canBuild(state, townId, id), `${id} without ${missing}`).toBe("requirements");
          expectBuildRefused(state, townId, id, "rule");
        }
        const { state, townId } = townWorld(faction, all);
        expect(canBuild(state, townId, id), `${id} with its chain`).toBe("ok");
        expect(build(state, townId, id).ok).toBe(true);
      }
    });
  }

  it("dwelling dependencies of the order tree", () => {
    // brief: docs/mechanics/town-buildings.md#order-tree-shape-of-the-knights-town
    const tree = TOWN_BUILDINGS.order;
    expect(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((t) => [t, tree[`dwelling${t}`].requires]))).toEqual({
      1: ["fort"],
      2: ["dwelling1"],
      3: ["dwelling4"],
      4: ["dwelling1", "blacksmith"],
      5: ["mageGuild1", "dwelling4"],
      6: ["dwelling4"],
      7: ["dwelling5"],
    });
    for (const t of [1, 2, 3, 4, 5, 6, 7]) expect(tree[`dwelling${t}Upgrade1`].requires).toEqual([`dwelling${t}`]);
  });

  it("dwelling dependencies of the forest tree", () => {
    // brief: docs/mechanics/town-buildings.md#forest-tree-shape-of-the-woodland-town
    const tree = TOWN_BUILDINGS.forest;
    expect(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((t) => [t, tree[`dwelling${t}`].requires]))).toEqual({
      1: ["fort"],
      2: ["dwelling1"],
      3: ["dwelling1"],
      4: ["dwelling3"],
      5: ["dwelling3"],
      6: ["dwelling4", "dwelling5"],
      7: ["mageGuild2", "dwelling6"],
    });
    for (const t of [1, 2, 3, 4, 5, 6]) expect(tree[`dwelling${t}Upgrade1`].requires).toEqual([`dwelling${t}`]);
    expect(tree.dwelling7Upgrade1.requires).toEqual(["mageGuild3", "dwelling7"]);
  });

  it("every dwelling of tier 2 or more has a lower-tier dwelling in its requirement closure", () => {
    // brief: docs/mechanics/town-buildings.md#tests (dwelling dependencies)
    for (const faction of FACTION_IDS) {
      const requires = Object.fromEntries(Object.entries(TOWN_BUILDINGS[faction]).map(([id, row]) => [id, row.requires]));
      for (const t of [2, 3, 4, 5, 6, 7]) {
        const lower = closure(`dwelling${t}`, requires).filter((id) => TOWN_BUILDINGS[faction][id].kind === "dwelling" && (TOWN_BUILDINGS[faction][id].tier ?? 0) < t);
        expect(lower.length, `${faction} dwelling${t}`).toBeGreaterThan(0);
      }
    }
  });

  it("the chain order of the fort and the halls is enforced", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (chain order)
    for (const faction of FACTION_IDS) {
      const noFort = townWorld(faction, ["villageHall"]);
      expect(canBuild(noFort.state, noFort.townId, "citadel")).toBe("requirements");
      const noCitadel = townWorld(faction, ["villageHall", "fort"]);
      expect(canBuild(noCitadel.state, noCitadel.townId, "castle")).toBe("requirements");
      const noCastle = townWorld(faction, ["villageHall", "tavern", "townHall", "blacksmith", "mageGuild1", "marketplace", "cityHall", "fort", "citadel"]);
      expect(canBuild(noCastle.state, noCastle.townId, "capitol")).toBe("requirements");
    }
  });

  it("a requirement that another building replaced still counts", () => {
    // brief: docs/mechanics/town-buildings.md#tests (requirement on a replaced building)
    const halls = townWorld("order", ["villageHall", "tavern", "townHall"]);
    expect(activeBuildings(halls.state, halls.townId)).toEqual(["tavern", "townHall"]);
    expect(canBuild(halls.state, halls.townId, "fort")).toBe("ok");
    const forts = townWorld("forest", ["villageHall", "fort", "citadel"]);
    expect(activeBuildings(forts.state, forts.townId)).toEqual(["villageHall", "citadel"]);
    expect(canBuild(forts.state, forts.townId, "dwelling1")).toBe("ok");
  });

  it("refuses a missing requirement, missing resources, a built building, an id without a row", () => {
    // brief: docs/mechanics/town-buildings.md#tests (refusals, state unchanged)
    const a = townWorld("order", ["villageHall"]);
    expect(canBuild(a.state, a.townId, "townHall")).toBe("requirements");
    expectBuildRefused(a.state, a.townId, "townHall", "rule");

    const poor = townWorld("order", ["villageHall"], { ...RICH, gold: 4999 }); // example
    expect(canBuild(poor.state, poor.townId, "fort")).toBe("resources");
    expectBuildRefused(poor.state, poor.townId, "fort", "resources");

    const twice = townWorld("order", ["villageHall"]);
    expect(build(twice.state, twice.townId, "tavern").ok).toBe(true);
    startNewDay(twice.state);
    expect(canBuild(twice.state, twice.townId, "tavern")).toBe("built");
    expectBuildRefused(twice.state, twice.townId, "tavern", "rule");

    const order = townWorld("order", ["villageHall", "mageGuild1", "mageGuild2", "mageGuild3", "mageGuild4"]);
    expect(canBuild(order.state, order.townId, "mageGuild5")).toBe("notInFaction");
    expectBuildRefused(order.state, order.townId, "mageGuild5", "invalid");
    // A town of another player is refused by dispatch's owner guard (commands.test.ts, refusals: build).
  });
});

describe("per day", () => {
  it("one building per town per day; the next day it is allowed again", () => {
    // brief: docs/mechanics/town-buildings.md#tests (one per day); BUILDINGS_PER_DAY = 1
    for (const faction of FACTION_IDS) {
      const { state, townId } = townWorld(faction, ["villageHall"]);
      const second = addTown(state, faction, ["villageHall"], { x: 8, y: 8, owner: 0 });
      expect(build(state, townId, "tavern").ok).toBe(true);
      expect(canBuild(state, townId, "marketplace")).toBe("builtToday");
      expectBuildRefused(state, townId, "marketplace", "rule");
      // Another town of the same player still builds today.
      expect(build(state, second.id, "marketplace").ok).toBe(true);
      startNewDay(state);
      expect(canBuild(state, townId, "marketplace")).toBe("ok");
      expect(build(state, townId, "marketplace").ok).toBe(true);
      expect(state.objects.find((o) => o.id === townId)).toMatchObject({ built: ["villageHall", "tavern", "marketplace"], builtToday: true });
    }
  });

  it("a build pays the cost and emits buildingBuilt", () => {
    // brief: docs/mechanics/town-buildings.md#formula
    const { state, townId } = townWorld("forest", ["villageHall"]);
    expect(build(state, townId, "tavern")).toEqual({ ok: true, events: [{ type: "buildingBuilt", townId, building: "tavern" }] });
    expect(state.players[0].resources).toEqual({ ...RICH, gold: RICH.gold - 500, wood: RICH.wood - 5 });
  });
});

describe("skeleton", () => {
  /** The special rows each faction's final tree may hold beyond the skeleton and its growth rows. */
  const SPECIAL_ROWS: Record<string, string[]> = { order: ["knightsCourt"], forest: ["springOfLuck"] };

  for (const faction of FACTION_IDS) {
    it(`${faction} has the generic skeleton, 7 dwellings with three upgrades each and its growth building`, () => {
      // brief: docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees
      const tree = TOWN_BUILDINGS[faction];
      const guild = Array.from({ length: FACTIONS[faction].mageGuildMax }, (_, i) => `mageGuild${i + 1}`);
      const expected = [
        "villageHall",
        "townHall",
        "cityHall",
        "capitol",
        "fort",
        "citadel",
        "castle",
        "tavern",
        "marketplace",
        "resourceSilo",
        "blacksmith",
        ...guild,
        ...[1, 2, 3, 4, 5, 6, 7].map((t) => `dwelling${t}`),
        ...[1, 2, 3, 4, 5, 6, 7].flatMap((t) => [1, 2, 3].map((stage) => `dwelling${t}Upgrade${stage}`)),
      ];
      for (const id of expected) expect(tree[id], id).toBeDefined();
      expect(tree[`mageGuild${guild.length + 1}`]).toBeUndefined();
      const growth = Object.entries(tree).filter(([, row]) => row.kind === "growth");
      expect(growth.length).toBeGreaterThanOrEqual(1);
      expect(growth.length).toBeLessThanOrEqual(2);
      const special = SPECIAL_ROWS[faction];
      expect(special, "listed special rows").toBeDefined();
      for (const id of special) expect(tree[id]?.kind, `special row ${id}`).toBe("special");
      expect(Object.keys(tree).sort(), "tree keys").toEqual([...expected, ...growth.map(([id]) => id), ...special].sort());
      expect(FACTIONS[faction].buildings.sort()).toEqual(Object.keys(tree).sort());
    });
  }

  it("the guild reaches level 4 in order and 5 in forest; the growth buildings sit on their tiers", () => {
    // brief: docs/mechanics/town-buildings.md#order-tree-shape-of-the-knights-town, #forest-tree-shape-of-the-woodland-town
    expect(FACTIONS.order.mageGuildMax).toBe(4);
    expect(FACTIONS.forest.mageGuildMax).toBe(5);
    expect(TOWN_BUILDINGS.order.drillYard).toMatchObject({ kind: "growth", tier: 2, effects: [{ kind: "growthFlat", tier: 2, amount: 4 }] });
    expect(TOWN_BUILDINGS.forest.sanctuaryOfGrowth).toMatchObject({ kind: "growth", tier: 1, effects: [{ kind: "growthFlat", tier: 1, amount: 7 }] });
  });

  it("a new town of either faction starts with the village hall, fort, tavern and first dwelling", () => {
    // brief: docs/mechanics/town-buildings.md#tests (starting buildings)
    for (const faction of FACTION_IDS) expect(FACTIONS[faction].startingBuildings).toEqual(["villageHall", "fort", "tavern", "dwelling1"]);
  });
});

/** The 14 dwelling cost medians. brief: docs/mechanics/town-buildings.md#dwelling-cost-medians */
const DWELLING_MEDIANS: Record<string, Partial<Resources>> = {
  "1": { gold: 400, wood: 5, ore: 5 },
  "1u": { gold: 1000, wood: 5 },
  "2": { gold: 1000, ore: 5 },
  "2u": { gold: 1000, wood: 5 },
  "3": { gold: 1500, wood: 5, ore: 5 },
  "3u": { gold: 1500, ore: 1, mercury: 1 },
  "4": { gold: 2000, wood: 5, ore: 5 },
  "4u": { gold: 2000, wood: 5, ore: 5 },
  "5": { gold: 2500, ore: 10 },
  "5u": { gold: 2000, ore: 2 },
  "6": { gold: 4000, wood: 5, ore: 5 },
  "6u": { gold: 3000, mercury: 3, sulfur: 2, gems: 2 },
  "7": { gold: 10000, wood: 10, ore: 10 },
  "7u": { gold: 15000, wood: 5, ore: 10 },
};

describe("costs", () => {
  for (const faction of FACTION_IDS) {
    it(`${faction}: every generic building costs and requires what the brief says`, () => {
      // brief: docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees
      for (const id of genericIds(faction)) {
        expect(TOWN_BUILDINGS[faction][id].cost, id).toEqual(GENERIC_COST[id]);
        expect(TOWN_BUILDINGS[faction][id].requires, id).toEqual(GENERIC_REQUIRES[id]);
      }
    });

    it(`${faction}: every dwelling and its first upgrade cost within ±10 % of their tier median`, () => {
      // brief: docs/mechanics/town-buildings.md#dwelling-cost-medians (band floor(m·90/100)…ceil(m·110/100))
      expect(DWELLING_COST_TOLERANCE_PERCENT).toBe(10);
      const dwellings = Object.entries(TOWN_BUILDINGS[faction]).filter(([, row]) => row.kind === "dwelling" && dwellingStage(row) <= 1);
      expect(dwellings).toHaveLength(14);
      for (const [id, row] of dwellings) {
        const median = DWELLING_MEDIANS[`${row.tier}${dwellingStage(row) === 1 ? "u" : ""}`];
        for (const r of RESOURCE_IDS) {
          const m = median[r] ?? 0;
          const cost = row.cost[r] ?? 0;
          expect(cost, `${id} ${r}`).toBeGreaterThanOrEqual(Math.floor((m * (100 - DWELLING_COST_TOLERANCE_PERCENT)) / 100));
          expect(cost, `${id} ${r}`).toBeLessThanOrEqual(Math.ceil((m * (100 + DWELLING_COST_TOLERANCE_PERCENT)) / 100));
        }
      }
    });
  }

  it("the generic buildings except the guild sum to 37000 gold, 45 wood, 40 ore", () => {
    // brief: docs/mechanics/town-buildings.md#tests (cost of every generic building)
    for (const faction of FACTION_IDS) {
      const sum: Record<string, number> = {};
      for (const id of genericIds(faction).filter((b) => !b.startsWith("mageGuild"))) {
        for (const [r, n] of Object.entries(TOWN_BUILDINGS[faction][id].cost)) sum[r] = (sum[r] ?? 0) + (n ?? 0);
      }
      expect(sum).toEqual({ gold: 37000, wood: 45, ore: 40 });
    }
  });

  it("the growth buildings cost 1000 gold and need their basic dwelling", () => {
    // brief: docs/mechanics/town-buildings.md#tests (growth buildings)
    expect(TOWN_BUILDINGS.order.drillYard).toMatchObject({ cost: { gold: 1000 }, requires: ["dwelling2"] });
    expect(TOWN_BUILDINGS.forest.sanctuaryOfGrowth).toMatchObject({ cost: { gold: 1000 }, requires: ["dwelling1"] });
  });
});
