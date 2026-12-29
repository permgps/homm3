// Town building trees: one tree per faction, keyed by building id. Costs,
// requirements and effects are transcribed from docs/mechanics/town-buildings.md
// (generic rows and the two faction trees), incomes and the fort chain from
// docs/mechanics/town-hall-fort.md, growth-building amounts from
// docs/mechanics/creature-growth.md. Rules find buildings by kind, level, tier
// and effects, never by id. No display text here: names and descriptions are
// in src/i18n/ru.ts (ru.buildings[faction][id]).
import type { BonusSpec, ResourceId, Resources, Tier } from "../core";
import type { FactionId } from "./factions";
import { STAGES } from "./stages";

/** A building id: a key of TOWN_BUILDINGS[faction]. */
export type BuildingId = string;

/** What a building does while it is active (built and not replaced). */
export type BuildingEffect =
  /** Gold paid to the owner every day (halls). */
  | { kind: "income"; gold: number }
  /** Percent of each dwelling's basic growth added every week (citadel, castle). */
  | { kind: "growthPercent"; percent: number }
  /** Creatures added to one tier's weekly growth (growth buildings). */
  | { kind: "growthFlat"; tier: Tier; amount: number }
  /** A resource paid to the owner every day (resource silo). */
  | { kind: "resourcePerDay"; resource: ResourceId; amount: number }
  | { kind: "marketplace" }
  | { kind: "tavern" }
  /** A mage guild level; the town's guild level is its highest one. */
  | { kind: "guildLevel"; level: number }
  | { kind: "blacksmith" }
  /** A dwelling of a tier: its base creature is hired. */
  | { kind: "dwelling"; tier: Tier }
  /** Lets the stacks of a tier advance into the stage (a key of STAGES). */
  | { kind: "advancement"; tier: Tier; stage: number }
  /** A bonus for the town's defenders in a siege. */
  | { kind: "defenderBonus"; bonus: BonusSpec }
  /** A bonus a hero gets by visiting the town: once per hero, or on every visit. */
  | { kind: "visitBonus"; bonus: BonusSpec; once: boolean }
  /** The fortification step a siege uses. */
  | { kind: "walls"; level: number }
  /** A bonus every hero of the town's owner has while the building stands. */
  | { kind: "heroBonus"; bonus: BonusSpec };

export interface BuildingDef {
  kind: "hall" | "fort" | "tavern" | "marketplace" | "silo" | "blacksmith" | "mageGuild" | "dwelling" | "growth" | "special";
  /** Step within a chain: hall 1–4, fort 1–3, mage guild level. Absent for other kinds. */
  level?: number;
  /** Creature tier of a dwelling or a growth building. */
  tier?: Tier;
  cost: Partial<Resources>;
  /** Buildings that must stand in the town's built list first (a replaced chain step still counts). */
  requires: BuildingId[];
  /** The chain step below, made inactive when this one is built. */
  replaces?: BuildingId;
  effects: BuildingEffect[];
}

// --- Generic rows: the same costs and requirements in every tree -------------------
// brief: docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees

/** Rare-resource cost of the mage guild levels 2…5 (each of mercury, sulfur, crystal and gems). */
const GUILD_RARE: Record<number, number> = { 2: 4, 3: 6, 4: 8, 5: 10 };

function mageGuild(level: number): BuildingDef {
  const rare = GUILD_RARE[level];
  return {
    kind: "mageGuild",
    level,
    cost: level === 1 ? { gold: 2000, wood: 5, ore: 5 } : { gold: 1000, wood: 5, ore: 5, mercury: rare, sulfur: rare, crystal: rare, gems: rare },
    requires: [level === 1 ? "villageHall" : `mageGuild${level - 1}`],
    effects: [{ kind: "guildLevel", level }],
  };
}

/** The generic buildings of a tree whose mage guild goes up to `guildMax`; the silo's yield is the faction's. */
function genericRows(guildMax: number, silo: BuildingEffect[]): Record<BuildingId, BuildingDef> {
  const rows: Record<BuildingId, BuildingDef> = {
    villageHall: { kind: "hall", level: 1, cost: {}, requires: [], effects: [{ kind: "income", gold: 500 }] },
    townHall: { kind: "hall", level: 2, cost: { gold: 2500 }, requires: ["villageHall", "tavern"], replaces: "villageHall", effects: [{ kind: "income", gold: 1000 }] },
    cityHall: {
      kind: "hall",
      level: 3,
      cost: { gold: 5000 },
      requires: ["townHall", "blacksmith", "mageGuild1", "marketplace"],
      replaces: "townHall",
      effects: [{ kind: "income", gold: 2000 }],
    },
    capitol: { kind: "hall", level: 4, cost: { gold: 10000 }, requires: ["cityHall", "castle"], replaces: "cityHall", effects: [{ kind: "income", gold: 4000 }] },
    fort: { kind: "fort", level: 1, cost: { gold: 5000, wood: 20, ore: 20 }, requires: ["villageHall"], effects: [{ kind: "walls", level: 1 }] },
    citadel: {
      kind: "fort",
      level: 2,
      cost: { gold: 2500, ore: 5 },
      requires: ["fort"],
      replaces: "fort",
      effects: [{ kind: "walls", level: 2 }, { kind: "growthPercent", percent: 50 }],
    },
    castle: {
      kind: "fort",
      level: 3,
      cost: { gold: 5000, wood: 10, ore: 10 },
      requires: ["citadel"],
      replaces: "citadel",
      effects: [{ kind: "walls", level: 3 }, { kind: "growthPercent", percent: 100 }],
    },
    tavern: { kind: "tavern", cost: { gold: 500, wood: 5 }, requires: ["villageHall"], effects: [{ kind: "tavern" }] },
    marketplace: { kind: "marketplace", cost: { gold: 500, wood: 5 }, requires: ["villageHall"], effects: [{ kind: "marketplace" }] },
    resourceSilo: { kind: "silo", cost: { gold: 5000, ore: 5 }, requires: ["marketplace"], effects: silo },
    blacksmith: { kind: "blacksmith", cost: { gold: 1000, wood: 5 }, requires: ["villageHall"], effects: [{ kind: "blacksmith" }] },
  };
  for (let level = 1; level <= guildMax; level++) rows[`mageGuild${level}`] = mageGuild(level);
  return rows;
}

// --- Dwellings: each costs its tier's reference median ------------------------------
// brief: docs/mechanics/town-buildings.md#dwelling-cost-medians (every cost is the median)

const DWELLING_COST: Record<Tier, { base: Partial<Resources>; upgraded: Partial<Resources> }> = {
  1: { base: { gold: 400, wood: 5, ore: 5 }, upgraded: { gold: 1000, wood: 5 } },
  2: { base: { gold: 1000, ore: 5 }, upgraded: { gold: 1000, wood: 5 } },
  3: { base: { gold: 1500, wood: 5, ore: 5 }, upgraded: { gold: 1500, ore: 1, mercury: 1 } },
  4: { base: { gold: 2000, wood: 5, ore: 5 }, upgraded: { gold: 2000, wood: 5, ore: 5 } },
  5: { base: { gold: 2500, ore: 10 }, upgraded: { gold: 2000, ore: 2 } },
  6: { base: { gold: 4000, wood: 5, ore: 5 }, upgraded: { gold: 3000, mercury: 3, sulfur: 2, gems: 2 } },
  7: { base: { gold: 10000, wood: 10, ore: 10 }, upgraded: { gold: 15000, wood: 5, ore: 10 } },
};

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The id of a dwelling of the tier (`stage` 0) or of its upgrade that opens the stage. */
export function dwellingId(tier: Tier, stage = 0): BuildingId {
  return stage === 0 ? `dwelling${tier}` : `dwelling${tier}Upgrade${stage}`;
}

/** `percent` of a cost, every resource rounded up. */
function costPercent(cost: Partial<Resources>, percent: number): Partial<Resources> {
  return Object.fromEntries(Object.entries(cost).map(([resource, amount]) => [resource, Math.ceil((amount * percent) / 100)]));
}

/**
 * The dwellings of a tree, each with an upgrade for every stage of STAGES: so many buildings as the table has rows.
 * `requires[t]` lists the requirements of the dwelling of tier t; `upgradeRequires[t]` the extra requirements of its
 * first upgrade. Every upgrade needs the one before it, the first the dwelling; the stage adds its own price and
 * requirement. docs/mechanics/town-buildings.md#upgrades-of-the-dwellings
 */
export function dwellings(requires: Record<Tier, BuildingId[]>, upgradeRequires: Partial<Record<Tier, BuildingId[]>> = {}): Record<BuildingId, BuildingDef> {
  const rows: Record<BuildingId, BuildingDef> = {};
  for (const tier of TIERS) {
    rows[dwellingId(tier)] = { kind: "dwelling", tier, cost: DWELLING_COST[tier].base, requires: requires[tier], effects: [{ kind: "dwelling", tier }] };
    for (let stage = 1; stage < STAGES.length; stage++) {
      const { dwellingCostPercent, requires: building } = STAGES[stage];
      rows[dwellingId(tier, stage)] = {
        kind: "dwelling",
        tier,
        cost: costPercent(DWELLING_COST[tier].upgraded, dwellingCostPercent),
        requires: [...(stage === 1 ? (upgradeRequires[tier] ?? []) : []), dwellingId(tier, stage - 1), ...(building ? [building] : [])],
        effects: [{ kind: "advancement", tier, stage }],
      };
    }
  }
  return rows;
}

/**
 * Every faction's tree: the generic skeleton, 7 dwellings with their upgrades, the growth
 * building(s) and the faction's special building. Growth buildings add half the basic growth of their
 * tier's basic creature, rounded up (docs/mechanics/creature-growth.md#what-we-adopt),
 * and cost 1000 gold, needing their basic dwelling
 * (docs/mechanics/town-buildings.md#what-we-adopt); a content test keeps the
 * amount in step with the creature's growth.
 */
export const TOWN_BUILDINGS: Record<FactionId, Record<BuildingId, BuildingDef>> = {
  // Shape of the reference knights' town (docs/mechanics/town-buildings.md#order-tree-shape-of-the-knights-town); guild 1–4.
  order: {
    ...genericRows(4, [
      { kind: "resourcePerDay", resource: "wood", amount: 1 },
      { kind: "resourcePerDay", resource: "ore", amount: 1 },
    ]),
    ...dwellings({
      1: ["fort"],
      2: ["dwelling1"],
      3: ["dwelling4"],
      4: ["dwelling1", "blacksmith"],
      5: ["mageGuild1", "dwelling4"],
      6: ["dwelling4"],
      7: ["dwelling5"],
    }),
    drillYard: { kind: "growth", tier: 2, cost: { gold: 1000 }, requires: ["dwelling2"], effects: [{ kind: "growthFlat", tier: 2, amount: 4 }] },
    // Special building: cost and requirement of the reference knights' siege-morale building
    // (docs/mechanics/town-buildings.md#what-we-adopt, special buildings cost rule); effects fixed by the user.
    knightsCourt: {
      kind: "special",
      cost: { gold: 500, wood: 5 },
      requires: ["tavern"],
      effects: [
        { kind: "defenderBonus", bonus: { type: "morale", value: 1, mode: "add", duration: { kind: "permanent" }, limiter: { siegeDefender: true } } },
        { kind: "visitBonus", bonus: { type: "attack", value: 1, mode: "add", duration: { kind: "permanent" } }, once: true },
      ],
    },
  },
  // Shape of the reference woodland town (docs/mechanics/town-buildings.md#forest-tree-shape-of-the-woodland-town); guild 1–5.
  forest: {
    ...genericRows(5, [{ kind: "resourcePerDay", resource: "gems", amount: 1 }]),
    ...dwellings(
      {
        1: ["fort"],
        2: ["dwelling1"],
        3: ["dwelling1"],
        4: ["dwelling3"],
        5: ["dwelling3"],
        6: ["dwelling4", "dwelling5"],
        7: ["mageGuild2", "dwelling6"],
      },
      { 7: ["mageGuild3"] },
    ),
    sanctuaryOfGrowth: { kind: "growth", tier: 1, cost: { gold: 1000 }, requires: ["dwelling1"], effects: [{ kind: "growthFlat", tier: 1, amount: 7 }] },
    // Special building: cost of the reference woodland siege-luck building, requiring the village hall
    // (docs/mechanics/town-buildings.md#what-we-adopt, #what-we-change-and-why); effects fixed by the user.
    springOfLuck: {
      kind: "special",
      cost: { gold: 1500, crystal: 10 },
      requires: ["villageHall"],
      effects: [
        { kind: "defenderBonus", bonus: { type: "luck", value: 1, mode: "add", duration: { kind: "permanent" }, limiter: { siegeDefender: true } } },
        { kind: "visitBonus", bonus: { type: "luck", value: 1, mode: "add", duration: { kind: "untilNextBattle" } }, once: false },
      ],
    },
  },
};

/** Whether `id` is a building of the faction's tree (dispatch validates building ids with it). */
export function isBuildingId(faction: string, id: string): boolean {
  const tree = TOWN_BUILDINGS[faction];
  return tree !== undefined && typeof id === "string" && Object.prototype.hasOwnProperty.call(tree, id);
}

/** The stage an upgrade of a dwelling opens; 0 for the dwelling itself and for every other building. */
export function dwellingStage(def: BuildingDef): number {
  return Math.max(0, ...def.effects.map((e) => (e.kind === "advancement" ? e.stage : 0)));
}

/**
 * The chain a building belongs to (the halls, the forts, the guild levels, a tier's dwelling with its upgrades) and its
 * step in it; a building outside any chain is a chain of its own.
 */
export function buildingChain(faction: string, id: BuildingId): { key: string; step: number } {
  const def = TOWN_BUILDINGS[faction]?.[id];
  switch (def?.kind) {
    case "hall":
    case "fort":
    case "mageGuild":
      return { key: def.kind, step: def.level ?? 0 };
    case "dwelling":
      return { key: `dwelling${def.tier}`, step: dwellingStage(def) };
    default:
      return { key: id, step: 0 };
  }
}
