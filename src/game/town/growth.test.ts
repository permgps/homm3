import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState, Tier, TownObject } from "../core";
import { CREATURES, TOWN_BUILDINGS } from "../content";
import { startNewDay } from "../adventure";
import { TEST_FACTION, TEST_GROWTH, addTown, flatWorld, installTestFaction, testCreature } from "../testing";
import { build } from "./buildings";
import { applyWeeklyGrowth, initialStock, weekEffect, weeklyGrowth } from "./growth";

let cleanup: () => void = () => {};
beforeEach(() => {
  cleanup = installTestFaction();
});
afterEach(() => cleanup());

/** A world with one town of the test faction owned by player 0 with plenty of gold. */
function testTown(built: string[]): { state: GameState; town: TownObject } {
  const state = flatWorld(12, 12);
  state.players[0].resources = { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 };
  const town = addTown(state, TEST_FACTION, built, { x: 5, y: 5, owner: 0 });
  return { state, town };
}

const FORT = ["villageHall", "fort"];
const CITADEL = [...FORT, "citadel"];
const CASTLE = [...CITADEL, "castle"];

/** Runs end-of-days until `day` (0-based state.day). */
function advanceTo(state: GameState, day: number): void {
  while (state.day < day) startNewDay(state);
}

describe("weekly growth", () => {
  it("worked examples of the formula: fort only, citadel, castle, with and without a growth building", () => {
    // brief: docs/mechanics/creature-growth.md#tests (weekly growth, worked examples); test-faction growths 14/8/7/1 (example)
    const rows: { tier: Tier; growthBuilding: string | null; expected: [number, number, number] }[] = [
      { tier: 2, growthBuilding: null, expected: [8, 12, 16] },
      { tier: 2, growthBuilding: TEST_GROWTH[2].id, expected: [12, 16, 20] },
      { tier: 1, growthBuilding: TEST_GROWTH[1].id, expected: [21, 28, 35] },
      { tier: 3, growthBuilding: TEST_GROWTH[3].id, expected: [10, 13, 17] },
      { tier: 7, growthBuilding: null, expected: [1, 1, 2] },
    ];
    for (const { tier, growthBuilding, expected } of rows) {
      [FORT, CITADEL, CASTLE].forEach((forts, i) => {
        const built = [...forts, `dwelling${tier}`, ...(growthBuilding ? [growthBuilding] : [])];
        const { state, town } = testTown(built);
        expect(weeklyGrowth(state, town.id, tier), `tier ${tier} ${growthBuilding ?? "-"} ${forts.at(-1)}`).toBe(expected[i]);
      });
    }
  });

  it("a growth building helps only its tier", () => {
    // brief: docs/mechanics/creature-growth.md#tests (a growth building helps only its tier)
    const { state, town } = testTown([...FORT, "dwelling1", "dwelling2", TEST_GROWTH[2].id]);
    expect(weeklyGrowth(state, town.id, 1)).toBe(14);
    expect(weeklyGrowth(state, town.id, 2)).toBe(12);
  });

  it("no dwelling: growth 0 and stock 0 after a week start", () => {
    // brief: docs/mechanics/creature-growth.md#tests (no dwelling)
    const { state, town } = testTown([...CASTLE, "dwelling1"]);
    expect(weeklyGrowth(state, town.id, 3)).toBe(0);
    advanceTo(state, 7);
    expect(town.available[2]).toBe(0);
  });

  it("an upgraded dwelling alone also grows its tier's stock", () => {
    // brief: docs/mechanics/creature-growth.md#formula (a dwelling of the tier, basic or upgraded)
    const { state, town } = testTown([...FORT, "dwelling2", "upgradedDwelling2"]);
    town.built = town.built.filter((b) => b !== "dwelling2");
    expect(weeklyGrowth(state, town.id, 2)).toBe(8);
  });

  it("an owned external dwelling adds 1 to its creature's tier, a foreign or another creature's adds nothing", () => {
    // brief: docs/mechanics/creature-growth.md#formula (term 4) and docs/mechanics/creature-dwellings.md#tests — growth 14 (example) gets 15 with one owned dwelling, 16 with two
    const { state, town } = testTown([...FORT, "dwelling1", "dwelling2"]);
    const dwelling = (creature: string, owner: number | null) =>
      state.objects.push({ id: state.nextId++, kind: "dwelling", x: 1, y: 1, creature, owner, available: 0 });
    expect(weeklyGrowth(state, town.id, 1)).toBe(14);
    dwelling(testCreature(1), 0);
    expect(weeklyGrowth(state, town.id, 1)).toBe(15);
    dwelling(testCreature(1), 0);
    expect(weeklyGrowth(state, town.id, 1)).toBe(16);
    dwelling(testCreature(1), 1);
    dwelling(testCreature(1), null);
    dwelling(testCreature(2), 0);
    expect(weeklyGrowth(state, town.id, 1)).toBe(16);
    expect(weeklyGrowth(state, town.id, 2)).toBe(9);
  });

  it("an injected growth building adds to its tier only", () => {
    // brief: docs/mechanics/creature-growth.md#what-we-adopt (growth buildings are rows with growthFlat)
    TOWN_BUILDINGS[TEST_FACTION].extraGrowth = { kind: "growth", tier: 4, cost: { gold: 1 }, requires: ["dwelling4"], effects: [{ kind: "growthFlat", tier: 4, amount: 5 }] };
    const { state, town } = testTown([...FORT, "dwelling3", "dwelling4", "extraGrowth"]);
    expect(weeklyGrowth(state, town.id, 4)).toBe(4 + 5);
    expect(weeklyGrowth(state, town.id, 3)).toBe(7);
  });
});

describe("fort", () => {
  it("citadel adds half of the basic growth, castle all of it, rounded down", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (growth with the fort chain); example basic growths 7, 9, 14, 1
    const cases: { growth: number; expected: [number, number, number] }[] = [
      { growth: 7, expected: [7, 10, 14] },
      { growth: 9, expected: [9, 13, 18] },
      { growth: 14, expected: [14, 21, 28] },
      { growth: 1, expected: [1, 1, 2] },
    ];
    for (const { growth, expected } of cases) {
      // The test faction's tier-3 creature gets the example's basic growth (the installed faction is rebuilt per test).
      CREATURES[testCreature(3)] = { ...CREATURES[testCreature(3)], growth };
      [FORT, CITADEL, CASTLE].forEach((forts, i) => {
        const { state, town } = testTown([...forts, "dwelling3"]);
        expect(weeklyGrowth(state, town.id, 3), `growth ${growth} ${forts.at(-1)}`).toBe(expected[i]);
      });
    }
  });

  it("the fort's share ignores growth buildings: 8 + 4 + 4 = 16", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (the share ignores growth buildings)
    const { state, town } = testTown([...CITADEL, "dwelling2", TEST_GROWTH[2].id]);
    expect(weeklyGrowth(state, town.id, 2)).toBe(16);
  });

  it("the fort itself adds nothing", () => {
    // brief: docs/mechanics/town-hall-fort.md#edge-cases (fort only)
    const { state, town } = testTown([...FORT, "dwelling1"]);
    expect(weeklyGrowth(state, town.id, 1)).toBe(14);
  });
});

describe("stock", () => {
  it("a new basic dwelling stocks its basic growth at once; the week start adds the full growth", () => {
    // brief: docs/mechanics/creature-growth.md#tests (first-week stock)
    // A castle town builds its tier-2 dwelling (basic growth 8) on day 3, then the growth building (+4) the next day.
    const { state, town } = testTown([...CASTLE, "dwelling1"]);
    advanceTo(state, 2); // day 3
    expect(build(state, town.id, "dwelling2").ok).toBe(true);
    expect(town.available[1]).toBe(8); // not 20
    startNewDay(state);
    expect(build(state, town.id, TEST_GROWTH[2].id).ok).toBe(true);
    expect(town.available[1]).toBe(8);
    advanceTo(state, 7); // day 8
    expect(town.available[1]).toBe(28);
  });

  it("two weeks of accumulation: 14, 28, 42; recruiting 10 on day 9 leaves 32 on day 15", () => {
    // brief: docs/mechanics/creature-growth.md#tests (two weeks of accumulation)
    const { state, town } = testTown([...FORT, "tavern", "dwelling1"]);
    expect(town.available[0]).toBe(14);
    const seen: number[] = [];
    for (let day = 1; day <= 14; day++) {
      startNewDay(state);
      seen.push(town.available[0]);
    }
    expect(seen).toEqual([14, 14, 14, 14, 14, 14, 28, 28, 28, 28, 28, 28, 28, 42]);

    const other = testTown([...FORT, "tavern", "dwelling1"]);
    advanceTo(other.state, 8); // day 9
    other.town.available[0] -= 10; // ten hired (recruit.test.ts covers the command)
    advanceTo(other.state, 14); // day 15
    expect(other.town.available[0]).toBe(32);
  });

  it("an upgraded dwelling adds nothing to the shared stock", () => {
    // brief: docs/mechanics/creature-growth.md#tests (one stock for both forms)
    const { state, town } = testTown([...FORT, "dwelling1"]);
    expect(build(state, town.id, "upgradedDwelling1").ok).toBe(true);
    expect(town.available[0]).toBe(14);
  });

  it("the initial stock gives each built basic dwelling its basic growth", () => {
    // brief: docs/mechanics/creature-growth.md#edge-cases
    expect(initialStock(TEST_FACTION, [...FORT, "dwelling1", "dwelling2", "upgradedDwelling2"])).toEqual([14, 8, 0, 0, 0, 0, 0]);
    expect(initialStock("noSuchFaction", ["dwelling1"])).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it("applyWeeklyGrowth adds every town's growth and reports each town that grew", () => {
    // brief: docs/mechanics/creature-growth.md#formula
    const { state, town } = testTown([...CITADEL, "dwelling1", "dwelling7"]);
    const empty = addTown(state, TEST_FACTION, FORT, { x: 8, y: 8, owner: null });
    const before = [...town.available];
    expect(applyWeeklyGrowth(state)).toEqual([{ type: "townGrowth", townId: town.id, added: [21, 0, 0, 0, 0, 0, 1] }]);
    expect(town.available).toEqual([before[0] + 21, 0, 0, 0, 0, 0, before[6] + 1]);
    expect(empty.available).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe("week effect", () => {
  it("is null in every week, changes nothing and draws no random number", () => {
    // brief: docs/mechanics/creature-growth.md#tests (week effect); its shape is WeekEffect | null, and it is always null
    const { state, town } = testTown([...FORT, "dwelling1"]);
    for (let week = 1; week <= 8; week++) {
      // The week start draws for the taverns (docs/mechanics/tavern.md), never for the week effect.
      const rng = state.rngState;
      expect(weekEffect(state)).toBeNull();
      expect(state.rngState).toBe(rng);
      advanceTo(state, week * 7);
    }
    expect(town.available[0]).toBe(14 + 8 * 14);
  });
});
