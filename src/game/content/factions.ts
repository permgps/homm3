// Factions: hero classes, native terrain, and the town fields
// (creature line-up, building tree, guild maximum). Names are in i18n (ru.factions).
import type { TerrainId, Tier } from "../core";
import { TOWN_BUILDINGS, type BuildingId } from "./buildings";
import type { HeroClassId } from "./heroClasses";
import type { SpellId } from "./spells";
import type { DirectionId } from "./stages";
import type { WarMachineId } from "./warMachines";

/** One line of creatures: the base one, and for every further stage the creature of each direction; stages[i] is stage i + 1, and a direction without its creature is absent. */
export interface FactionLine {
  base: string;
  stages: Partial<Record<DirectionId, string>>[];
}

/** A key of FACTIONS. */
export type FactionId = string;

export interface FactionDef {
  /** The faction's might and magic hero classes (keys of HERO_CLASSES). */
  heroClasses: { might: HeroClassId; magic: HeroClassId };
  /** Its creatures fight better here (config NATIVE_TERRAIN_BONUS). */
  nativeTerrain: TerrainId;
  /** The line of each creature level (keys of CREATURES). docs/mechanics/creature-growth-paths.md#content-tables */
  creatures: Record<Tier, FactionLine>;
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
    // The order's line-up.
    creatures: {
      1: { base: "slinger", stages: [{ onslaught: "hurler", fortitude: "shieldSlinger" }, { onslaught: "accurateHurler", fortitude: "watchSlinger" }, { onslaught: "fireHurler", fortitude: "slingerForeman" }] },
      2: { base: "shieldbearer", stages: [{ onslaught: "spearman", fortitude: "ironclad" }, { onslaught: "halberdier", fortitude: "lineGuard" }, { onslaught: "duellist", fortitude: "unbreakable" }] },
      3: { base: "wolfhound", stages: [{ onslaught: "warhound", fortitude: "watchdog" }, { onslaught: "dawnHound", fortitude: "chainDog" }, { onslaught: "sunHound", fortitude: "houndLeader" }] },
      4: { base: "crossbowman", stages: [{ onslaught: "siegeCrossbowman", fortitude: "heavyCrossbowman" }, { onslaught: "masterCrossbowman", fortitude: "paviseBearer" }, { onslaught: "dawnCrossbowman", fortitude: "shooterCaptain" }] },
      5: { base: "standardBearer", stages: [{ onslaught: "vanguardBearer", fortitude: "guardCaptain" }, { onslaught: "commander", fortitude: "bannerKeeper" }, { onslaught: "lineMarshal", fortitude: "dawnVoice" }] },
      6: { base: "templar", stages: [{ onslaught: "paladin", fortitude: "oathkeeper" }, { onslaught: "dawnKnight", fortitude: "faithShield" }, { onslaught: "punishingKnight", fortitude: "lightbearer" }] },
      7: { base: "sunLion", stages: [{ onslaught: "giantLion", fortitude: "guardianLion" }, { onslaught: "fireManeLion", fortitude: "stoneManeLion" }, { onslaught: "skyLion", fortitude: "bulwarkLion" }] },
    },
    mageGuildMax: 4,
    blacksmithMachines: ["ballista", "ammoCart"],
    buildings: Object.keys(TOWN_BUILDINGS.order),
    startingBuildings: [...STARTING_BUILDINGS],
  },
  forest: {
    heroClasses: { might: "hunter", magic: "seer" },
    nativeTerrain: "swamp",
    // The forest's line-up.
    creatures: {
      1: { base: "hornetSwarm", stages: [{ onslaught: "poisonSwarm", fortitude: "royalSwarm" }, { onslaught: "bloodSwarm", fortitude: "denseSwarm" }, { onslaught: "stormSwarm", fortitude: "eternalSwarm" }] },
      2: { base: "falconer", stages: [{ onslaught: "masterFalconer", fortitude: "forestFalconer" }, { onslaught: "eagler", fortitude: "watchFalconer" }, { onslaught: "hawkMaster", fortitude: "birdLord" }] },
      3: { base: "boar", stages: [{ onslaught: "tusker", fortitude: "bristleback" }, { onslaught: "ironBoar", fortitude: "seasonedBoar" }, { onslaught: "giantBoar", fortitude: "indomitableBoar" }] },
      4: { base: "brownBear", stages: [{ onslaught: "rogueBear", fortitude: "stoneBear" }, { onslaught: "caveBear", fortitude: "sleepingMountain" }, { onslaught: "ancientBear", fortitude: "mossBear" }] },
      5: { base: "druid", stages: [{ onslaught: "thornDruid", fortitude: "archdruid" }, { onslaught: "thunderDruid", fortitude: "groveKeeper" }, { onslaught: "stormDruid", fortitude: "forestSpeaker" }] },
      6: { base: "werewolf", stages: [{ onslaught: "packLeader", fortitude: "moonWerewolf" }, { onslaught: "greyHunter", fortitude: "oldWerewolf" }, { onslaught: "werewolfPrince", fortitude: "cursedLeader" }] },
      7: { base: "emeraldSerpent", stages: [{ onslaught: "fangedSerpent", fortitude: "ancientSerpent" }, { onslaught: "stormSerpent", fortitude: "scalySerpent" }, { onslaught: "progenitorSerpent", fortitude: "eternitySerpent" }] },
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
