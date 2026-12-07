// Factions: hero classes, native terrain, starting armies, and the town fields
// (creature line-up, building tree, guild maximum). Names are in i18n (ru.factions).
import type { ArmySlot, TerrainId, Tier } from "../core";
import { TOWN_BUILDINGS, type BuildingId } from "./buildings";
import type { HeroClassId } from "./heroClasses";
import type { SpellId } from "./spells";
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
    // The order's line-up (S-6.1).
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
    // The same shape as the order's two armies (tiers 1–3, then tiers 1–2), with the faction's own creatures.
    startingArmy: [
      [
        { creature: "hornetSwarm", count: 30 },
        { creature: "falconer", count: 12 },
        { creature: "boar", count: 6 },
      ],
      [
        { creature: "hornetSwarm", count: 16 },
        { creature: "falconer", count: 6 },
      ],
    ],
    // The forest's line-up (S-6.2).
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

/**
 * Mage guild: the weight of each spell in one slot of its level, per faction
 * (a spell of weight 0 or absent is never drawn). `order` takes the knights'
 * town column, `forest` the woodland town column of the reference table;
 * numbers 1:1 from docs/mechanics/mage-guild.md#content-tables (boat spells excluded).
 */
export const FACTION_SPELL_WEIGHTS: Record<FactionId, Partial<Record<SpellId, number>>> = {
  order: {
    bless: 10,
    bloodlust: 0,
    cure: 10,
    curse: 0,
    dispel: 10,
    haste: 5,
    magicArrow: 30,
    protectionFromFire: 3,
    protectionFromWater: 3,
    shield: 10,
    slow: 5,
    stoneSkin: 5,
    viewAir: 3,
    viewEarth: 3,
    blind: 4,
    deathRipple: 0,
    disguise: 2,
    disruptingRay: 6,
    fireWall: 4,
    fortune: 4,
    iceBolt: 50,
    lightningBolt: 4,
    precision: 6,
    protectionFromAir: 2,
    quicksand: 4,
    removeObstacle: 4,
    visions: 2,
    weakness: 2,
    airShield: 4,
    animateDead: 0,
    antiMagic: 12,
    destroyUndead: 12,
    earthquake: 4,
    fireball: 8,
    forceField: 4,
    forgetfulness: 8,
    frostRing: 16,
    hypnotize: 4,
    landMine: 8,
    mirth: 4,
    misfortune: 4,
    protectionFromEarth: 4,
    teleport: 8,
    armageddon: 0,
    berserk: 5,
    chainLightning: 10,
    clone: 5,
    counterstrike: 5,
    fireShield: 5,
    frenzy: 5,
    fireBlast: 5,
    meteorShower: 10,
    prayer: 10,
    resurrection: 10,
    slayer: 5,
    sorrow: 5,
    townPortal: 10,
    waterWalk: 10,
  },
  forest: {
    bless: 5,
    bloodlust: 0,
    cure: 10,
    curse: 0,
    dispel: 10,
    haste: 10,
    magicArrow: 30,
    protectionFromFire: 3,
    protectionFromWater: 3,
    shield: 3,
    slow: 10,
    stoneSkin: 5,
    viewAir: 3,
    viewEarth: 3,
    blind: 6,
    deathRipple: 0,
    disguise: 2,
    disruptingRay: 4,
    fireWall: 4,
    fortune: 6,
    iceBolt: 50,
    lightningBolt: 4,
    precision: 6,
    protectionFromAir: 2,
    quicksand: 4,
    removeObstacle: 4,
    visions: 2,
    weakness: 2,
    airShield: 8,
    animateDead: 0,
    antiMagic: 8,
    destroyUndead: 8,
    earthquake: 8,
    fireball: 8,
    forceField: 4,
    forgetfulness: 8,
    frostRing: 16,
    hypnotize: 4,
    landMine: 8,
    mirth: 4,
    misfortune: 4,
    protectionFromEarth: 4,
    teleport: 8,
    armageddon: 0,
    berserk: 5,
    chainLightning: 10,
    clone: 5,
    counterstrike: 10,
    fireShield: 5,
    frenzy: 5,
    fireBlast: 5,
    meteorShower: 10,
    prayer: 5,
    resurrection: 10,
    slayer: 5,
    sorrow: 5,
    townPortal: 10,
    waterWalk: 10,
    summonAirSpirit: 0,
    dimensionDoor: 20,
    summonEarthSpirit: 16,
    summonFireSpirit: 0,
    fly: 16,
    implosion: 16,
    magicMirror: 16,
    sacrifice: 0,
    summonWaterSpirit: 16,
  },
};
