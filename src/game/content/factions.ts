// Factions: hero classes, native terrain, starting armies, and the town fields
// (creature line-up, building tree, guild maximum). Names are in i18n (ru.factions).
import type { ArmySlot, TerrainId, Tier } from "../core";
import { TOWN_BUILDINGS, type BuildingId } from "./buildings";
import type { HeroClassId } from "./heroClasses";
import type { WarMachineId } from "./warMachines";

/** A key of FACTIONS. */
export type FactionId = string;

export interface FactionDef {
  /** The faction's might and magic hero classes (keys of HERO_CLASSES). */
  heroClasses: { might: HeroClassId; magic: HeroClassId };
  /** Its creatures fight better here (config NATIVE_TERRAIN_BONUS). */
  nativeTerrain: TerrainId;
  /** One army per starting hero, in order: the generator gives the i-th starting hero the i-th army. */
  startingArmy: ArmySlot[][];
  /** The creature of each tier (keys of CREATURES): the basic one and its upgrade. */
  creatures: Record<Tier, { base: string; upgraded: string }>;
  /** The highest mage guild level the faction's town can build. */
  mageGuildMax: 4 | 5;
  /** War machines the faction's blacksmith sells. docs/mechanics/blacksmith.md#content-tables */
  blacksmithMachines: WarMachineId[];
  /** Every building of the faction's tree (the keys of TOWN_BUILDINGS[faction]). */
  buildings: BuildingId[];
  /** Buildings a new town of the faction has. docs/mechanics/town-buildings.md#what-we-adopt */
  startingBuildings: BuildingId[];
}

/** Buildings every new town starts with, both factions. brief: docs/mechanics/town-buildings.md#what-we-adopt */
const STARTING_BUILDINGS: BuildingId[] = ["villageHall", "fort", "tavern", "dwelling1"];

export const FACTIONS: Record<FactionId, FactionDef> = {
  order: {
    heroClasses: { might: "marshal", magic: "chaplain" },
    nativeTerrain: "grass",
    startingArmy: [
      [
        { creature: "militia", count: 30 },
        { creature: "archer", count: 12 },
        { creature: "swordsman", count: 6 },
      ],
      [
        { creature: "militia", count: 16 },
        { creature: "archer", count: 6 },
      ],
    ],
    // Provisional line-up (placement P-16; final in stage 6).
    creatures: {
      1: { base: "slinger", upgraded: "hurler" },
      2: { base: "shieldbearer", upgraded: "ironclad" },
      3: { base: "wolfhound", upgraded: "warhound" },
      4: { base: "crossbowman", upgraded: "heavyCrossbowman" },
      5: { base: "standardBearer", upgraded: "guardCaptain" },
      6: { base: "templar", upgraded: "paladin" },
      7: { base: "sunLion", upgraded: "giantLion" },
    },
    mageGuildMax: 4,
    blacksmithMachines: ["ballista", "ammoCart"],
    buildings: Object.keys(TOWN_BUILDINGS.order),
    startingBuildings: [...STARTING_BUILDINGS],
  },
  forest: {
    heroClasses: { might: "hunter", magic: "seer" },
    nativeTerrain: "swamp",
    // Empty until the faction has its own creatures.
    startingArmy: [],
    // Provisional line-up (placement P-16; final in stage 6).
    creatures: {
      1: { base: "hornetSwarm", upgraded: "royalSwarm" },
      2: { base: "falconer", upgraded: "masterFalconer" },
      3: { base: "boar", upgraded: "tusker" },
      4: { base: "brownBear", upgraded: "rogueBear" },
      5: { base: "druid", upgraded: "archdruid" },
      6: { base: "werewolf", upgraded: "packLeader" },
      7: { base: "emeraldSerpent", upgraded: "ancientSerpent" },
    },
    mageGuildMax: 5,
    blacksmithMachines: ["firstAidTent", "ammoCart"],
    buildings: Object.keys(TOWN_BUILDINGS.forest),
    startingBuildings: [...STARTING_BUILDINGS],
  },
};
