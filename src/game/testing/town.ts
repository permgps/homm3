// A test faction for town tests: example creatures and a tree injected into the
// content tables, removed again by the returned cleanup. Test-only.
import type { Tier } from "../core";
import { CREATURES, DIRECTIONS, FACTIONS, TOWN_BUILDINGS, type BuildingDef, type CreatureDef, type FactionLine } from "../content";

/** Key of the injected test faction in FACTIONS and TOWN_BUILDINGS. */
export const TEST_FACTION = "testFaction";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The test faction's basic and upgraded creature ids of a tier. */
export function testCreature(tier: Tier, upgraded = false): string {
  return `testTier${tier}${upgraded ? "Up" : ""}`;
}

/** Example basic growth per tier (the reference tier medians). */
const GROWTH: Record<Tier, number> = { 1: 14, 2: 8, 3: 7, 4: 4, 5: 3, 6: 2, 7: 1 };

/**
 * Example prices (docs/mechanics/creature-growth.md#tests, docs/mechanics/upgrade.md#tests):
 * tier 1 costs 100 gold (upgraded 120), tier 2 60 → 75 gold, tier 7 3000 gold + 1 gem → 5000 gold + 3 gems;
 * the other tiers 200 → 250 gold.
 */
const COST: Record<Tier, { base: CreatureDef["cost"]; upgraded: CreatureDef["cost"] }> = {
  1: { base: { gold: 100 }, upgraded: { gold: 120 } },
  2: { base: { gold: 60 }, upgraded: { gold: 75 } },
  3: { base: { gold: 200 }, upgraded: { gold: 250 } },
  4: { base: { gold: 200 }, upgraded: { gold: 250 } },
  5: { base: { gold: 200 }, upgraded: { gold: 250 } },
  6: { base: { gold: 200 }, upgraded: { gold: 250 } },
  7: { base: { gold: 3000, gems: 1 }, upgraded: { gold: 5000, gems: 3 } },
};

/**
 * Example growth buildings of the test tree, one per tier 1–3:
 * `testGrowth1` +7 (tier 1), `testGrowth2` +4 (tier 2), `testGrowth3` +3 (tier 3).
 */
export const TEST_GROWTH: Record<1 | 2 | 3, { id: string; amount: number }> = {
  1: { id: "testGrowth1", amount: 7 },
  2: { id: "testGrowth2", amount: 4 },
  3: { id: "testGrowth3", amount: 3 },
};

/**
 * Injects the test faction: 14 example creatures (stats copied from the first
 * creature of CREATURES, growth and cost from the tables above), a tree made of
 * the generic rows and dwellings of the first faction's tree with every dwelling
 * needing only `fort` (its upgrade also the basic dwelling), and the growth
 * buildings of TEST_GROWTH. Returns the cleanup that removes all of it.
 */
export function installTestFaction(): () => void {
  const proto = CREATURES[Object.keys(CREATURES)[0]];
  const firstFaction = Object.keys(FACTIONS)[0];
  const creatureIds: string[] = [];
  for (const tier of TIERS) {
    for (const upgraded of [false, true]) {
      const id = testCreature(tier, upgraded);
      const def: CreatureDef = {
        ...proto,
        faction: TEST_FACTION,
        tier,
        line: testCreature(tier),
        stage: upgraded ? 1 : 0,
        direction: upgraded ? DIRECTIONS[0] : null,
        growth: GROWTH[tier],
        cost: upgraded ? COST[tier].upgraded : COST[tier].base,
        abilities: [],
        trait: [],
      };
      CREATURES[id] = def;
      creatureIds.push(id);
    }
  }

  const tree: Record<string, BuildingDef> = {};
  for (const [id, row] of Object.entries(TOWN_BUILDINGS[firstFaction])) {
    if (row.kind === "growth" || row.kind === "special") continue;
    if (row.kind === "dwelling") {
      tree[id] = { ...row, requires: row.upgraded ? [`dwelling${row.tier}`] : ["fort"] };
    } else tree[id] = row;
  }
  for (const tier of [1, 2, 3] as const) {
    const { id, amount } = TEST_GROWTH[tier];
    tree[id] = { kind: "growth", tier, cost: { gold: 1000 }, requires: [`dwelling${tier}`], effects: [{ kind: "growthFlat", tier, amount }] };
  }
  TOWN_BUILDINGS[TEST_FACTION] = tree;

  FACTIONS[TEST_FACTION] = {
    ...FACTIONS[firstFaction],
    creatures: Object.fromEntries(TIERS.map((t) => [t, { base: testCreature(t), stages: [{ [DIRECTIONS[0]]: testCreature(t, true) }] }])) as Record<Tier, FactionLine>,
    buildings: Object.keys(tree),
    startingBuildings: ["villageHall", "fort", "tavern", "dwelling1"],
  };

  return () => {
    for (const id of creatureIds) delete CREATURES[id];
    delete TOWN_BUILDINGS[TEST_FACTION];
    delete FACTIONS[TEST_FACTION];
  };
}
