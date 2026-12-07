// Visual mapping of the game: semantic sprite names → frames of the Kenney
// "Medieval RTS" atlas (CC0) and our painted atlases, plus every color that
// stands for a game id (players, resources, minimap terrain). When we switch
// to our own art, only this file (and the atlases) changes.
import type { PlayerColor, ResourceId, RoadKind, TerrainId } from "../game";

export const TILE = 64;

const env = (n: number) => `medievalEnvironment_${String(n).padStart(2, "0")}`;
const str = (n: number) => `medievalStructure_${String(n).padStart(2, "0")}`;
const unit = (n: number) => `medievalUnit_${String(n).padStart(2, "0")}`;

/** Channel order of the terrain types in the ground shader (TerrainLayer). */
export const TERRAIN_ORDER: TerrainId[] = ["grass", "dirt", "sand", "rough", "snow", "swamp", "water", "lava", "subterranean"];

/**
 * Our own painted ground textures (scripts/paint-terrain.mjs, `npm run paint`).
 * Each is seamless, 512 px, and covers GROUND_TEXTURE_TILES × GROUND_TEXTURE_TILES map tiles.
 */
export const GROUND_TEXTURES: Record<TerrainId | "road", string> = {
  grass: "terrain/grass.webp",
  dirt: "terrain/dirt.webp",
  sand: "terrain/sand.webp",
  rough: "terrain/rough.webp",
  snow: "terrain/snow.webp",
  swamp: "terrain/swamp.webp",
  water: "terrain/water.webp",
  lava: "terrain/lava.webp",
  subterranean: "terrain/subterranean.webp",
  road: "terrain/road.webp",
};
export const GROUND_TEXTURE_TILES = 4;

/**
 * Tint multiplied into the painted road texture per road kind (TerrainLayer):
 * pale stone for cobblestone, warm earth for dirt, grey-beige for gravel.
 */
export const ROAD_TINTS: Record<RoadKind, number> = {
  cobblestone: 0xf2f0ec,
  gravel: 0xc9c0ae,
  dirt: 0xb07a4a,
};

/**
 * Our own painted trees, bushes and rocks (scripts/paint-nature.mjs,
 * `npm run paint:nature`): kind → number of variants in assets/nature/nature.json.
 * Frames are named `<kind>_<k>` with a matching `<kind>_<k>_shadow`; the anchor
 * is the foot of the trunk or the front of the rock.
 */
export const TREE_VARIANTS: Record<string, number> = {
  oak: 4,
  autumn: 3,
  blossom: 2,
  fir: 4,
  firSnow: 3,
  willow: 3,
  bush: 3,
};

export const ROCK_VARIANTS: Record<string, number> = {
  boulder: 4,
  boulderSand: 3,
  boulderSnow: 3,
  boulderMoss: 2,
  crag: 3,
  cragSand: 2,
  stones: 3,
  stonesSand: 2,
  boulderLava: 2,
  stonesLava: 2,
  boulderCave: 2,
  stonesCave: 2,
};

/**
 * Painted relief (assets/relief/relief.json, same script): kind → variants.
 * The anchor is the centre of the footprint on the ground; footprints are in
 * config RELIEF.
 */
export const RELIEF_VARIANTS: Record<string, number> = {
  mountain: 3,
  peak: 2,
  snowMountain: 3,
  snowPeak: 2,
  mesa: 2,
  volcano: 2,
  hills: 2,
  crater: 2,
  lavaCrater: 1,
  stalagmites: 2,
};

export const isRelief = (name: string): boolean => name in RELIEF_VARIANTS;

const PAINTED_VARIANTS: Record<string, number> = { ...TREE_VARIANTS, ...ROCK_VARIANTS, ...RELIEF_VARIANTS };

export const isTree = (name: string): boolean => name in TREE_VARIANTS;
export const isPainted = (name: string): boolean => name in PAINTED_VARIANTS;

/** Variant frame of a painted kind; `pick` in [0, 1). */
export function paintedFrame(kind: string, pick: number): string {
  const n = PAINTED_VARIANTS[kind];
  return `${kind}_${Math.min(n - 1, Math.floor(pick * n))}`;
}

/** Tree species that grows on each terrain (battlefield decoration). */
export const TERRAIN_TREES: Record<TerrainId, string[]> = {
  grass: ["oak", "oak", "fir"],
  dirt: ["autumn", "oak"],
  sand: [],
  rough: ["fir"],
  snow: ["firSnow"],
  swamp: ["willow", "bush"],
  water: ["oak"],
  lava: [],
  subterranean: [],
};

/** Painted rocks of each terrain: a big obstacle and small decor stones. */
export const TERRAIN_ROCKS: Record<TerrainId, { big: string; small: string }> = {
  grass: { big: "boulder", small: "stones" },
  dirt: { big: "boulder", small: "stones" },
  sand: { big: "boulderSand", small: "stonesSand" },
  rough: { big: "crag", small: "stones" },
  snow: { big: "boulderSnow", small: "stones" },
  swamp: { big: "boulderMoss", small: "stones" },
  water: { big: "boulder", small: "stones" },
  lava: { big: "boulderLava", small: "stonesLava" },
  subterranean: { big: "boulderCave", small: "stonesCave" },
};

export const SPRITES: Record<string, string> = {
  treeRoundTall: env(1),
  treePineTall: env(2),
  treePine: env(3),
  stump: env(4),
  log: env(5),
  rockSmall: env(6),
  rock: env(7),
  rockPile: env(8),
  rockBig: env(9),
  rockOre: env(10),
  rockCrystal: env(11),
  bush: env(12),
  rockSandSmall: env(13),
  rockSand: env(14),
  rockSandPile: env(15),
  rockSandBig: env(16),
  rockSandOre: env(17),
  rockGold: env(18),
  berryBush: env(19),
  campfire: env(20),
  treeRound: env(21),

  towerRed: str(1),
  castleRed: str(2),
  sawmill: str(3),
  chapel: str(4),
  keepGrey: str(5),
  castleGrey: str(6),
  mineShaft: str(8),
  tavern: str(9),
  houseGreen: str(17),
  houseSmall: str(18),
  workshop: str(20),

  unitBlueScout: unit(1),
  unitBlueMage: unit(2),
  unitBlueSoldier: unit(3),
  unitBlueKnight: unit(4),
  unitBlueKing: unit(5),
  unitRedMage: unit(8),
  unitRedSoldier: unit(9),
  unitGreenWarden: unit(14),
  unitGreySoldier: unit(21),
  unitGreySentinel: unit(22),

  // Hero classes: placeholders until their own art (keys are the class ids).
  marshal: unit(5),
  chaplain: unit(2),
  hunter: unit(14),
  seer: unit(8),

  // Creatures without their own art yet.
  boneWarrior: unit(24),

  // Secondary skills (keys are the skill ids): placeholder frames until their own icons.
  pathfinding: env(5),
  archery: unit(1),
  logistics: str(3),
  scouting: env(2),
  diplomacy: str(9),
  navigation: env(13),
  leadership: unit(5),
  wisdom: str(4),
  mysticism: unit(8),
  luck: env(19),
  ballistics: env(7),
  eagleEye: env(1),
  necromancy: unit(24),
  estates: env(18),
  fireMagic: env(20),
  airMagic: env(21),
  waterMagic: env(12),
  earthMagic: env(10),
  scholar: str(18),
  tactics: unit(4),
  artillery: str(20),
  learning: str(17),
  offense: unit(9),
  armorer: unit(22),
  intelligence: env(11),
  sorcery: unit(2),
  resistance: env(9),
  firstAid: str(6),

  // Primary skills: "primary" + the skill name.
  primaryAttack: unit(3),
  primaryDefense: unit(21),
  primaryPower: unit(2),
  primaryKnowledge: str(4),

  // Hero screen: "slot" + the slot id with a capital letter; the spell book artifact (key = artifact id); "specialty" + the kind.
  slotHead: unit(4),
  slotNeck: env(11),
  slotShoulders: str(18),
  slotTorso: unit(22),
  slotRightHand: unit(9),
  slotLeftHand: unit(21),
  slotRing1: env(18),
  slotRing2: env(18),
  slotFeet: env(5),
  slotMisc1: env(19),
  slotMisc2: env(19),
  slotMisc3: env(19),
  slotMisc4: env(19),
  slotMisc5: env(19),
  slotBallista: env(7),
  slotAmmoCart: str(3),
  slotFirstAidTent: str(6),
  slotCatapult: str(20),
  slotSpellbook: str(4),
  spellbook: str(4),
  specialtyCreature: unit(3),
  specialtyResource: env(18),
  specialtySkill: unit(5),
  specialtySpell: unit(2),
  specialtySpeed: env(5),
  specialtyWarMachine: env(7),
};

/** SPRITES keys whose entry is still a placeholder frame (replaced by own art later). */
export const PLACEHOLDER_FRAMES: string[] = [
  "marshal",
  "chaplain",
  "hunter",
  "seer",
  "boneWarrior",
  ...[
    "pathfinding", "archery", "logistics", "scouting", "diplomacy", "navigation", "leadership", "wisdom", "mysticism", "luck",
    "ballistics", "eagleEye", "necromancy", "estates", "fireMagic", "airMagic", "waterMagic", "earthMagic", "scholar", "tactics",
    "artillery", "learning", "offense", "armorer", "intelligence", "sorcery", "resistance", "firstAid",
  ],
  "primaryAttack",
  "primaryDefense",
  "primaryPower",
  "primaryKnowledge",
  ...[
    "Head", "Neck", "Shoulders", "Torso", "RightHand", "LeftHand", "Ring1", "Ring2", "Feet", "Misc1", "Misc2", "Misc3", "Misc4", "Misc5",
    "Ballista", "AmmoCart", "FirstAidTent", "Catapult", "Spellbook",
  ].map((slot) => `slot${slot}`),
  "spellbook",
  ...["Creature", "Resource", "Skill", "Spell", "Speed", "WarMachine"].map((kind) => `specialty${kind}`),
];

export function frame(name: string): string {
  return SPRITES[name] ?? name;
}

/** Ground piece under a resource pile, plus an optional tint. */
export const PILE_SPRITES: Record<ResourceId, { sprite: string; tint?: number }> = {
  gold: { sprite: "rockGold" },
  wood: { sprite: "log" },
  ore: { sprite: "rockPile" },
  crystal: { sprite: "rockCrystal", tint: 0xffb0b8 },
  gems: { sprite: "rockSandOre", tint: 0xb0f0ff },
  sulfur: { sprite: "rockSandPile", tint: 0xfff070 },
  mercury: { sprite: "rockSmall", tint: 0xd0d8ff },
};

/** Building and a prop next to it for each mine type. */
export const MINE_SPRITES: Record<ResourceId, { building: string; prop?: string; tint?: number }> = {
  gold: { building: "mineShaft", prop: "rockGold" },
  wood: { building: "sawmill", prop: "log" },
  ore: { building: "mineShaft", prop: "rockPile" },
  crystal: { building: "mineShaft", prop: "rockCrystal" },
  gems: { building: "mineShaft", prop: "rockSandOre" },
  sulfur: { building: "mineShaft", prop: "rockSandPile", tint: 0xfff4a0 },
  mercury: { building: "workshop" },
};

/** Flag and minimap color of each player color id. */
export const PLAYER_COLORS: Record<PlayerColor, number> = {
  blue: 0x3b7bd8,
  red: 0xd0402f,
  green: 0x3f9a3a,
  orange: 0xe08a2c,
  purple: 0x8a4fc0,
  teal: 0x2fa8a0,
  pink: 0xd86aa8,
  tan: 0xb89a6a,
};
/** Color of unowned towns and mines. */
export const NEUTRAL_COLOR = 0xb8b8b8;

/** Icon tint of each resource. */
export const RESOURCE_COLORS: Record<ResourceId, number> = {
  gold: 0xf2c94c,
  wood: 0xa0703c,
  ore: 0x9aa3a6,
  crystal: 0xe0485a,
  gems: 0x5ad1e0,
  sulfur: 0xf0e040,
  mercury: 0xc8c8d8,
};

/** Terrain colors on the minimap. */
export const MINIMAP_TERRAIN_COLORS: Record<TerrainId, number> = {
  grass: 0x3f8a2a,
  dirt: 0x8f5e30,
  sand: 0xe4bd6c,
  rough: 0x7f6a52,
  snow: 0xdfe9f7,
  swamp: 0x3e5a2e,
  water: 0x2463ad,
  lava: 0x4a3430,
  subterranean: 0x6b5a4a,
};

/** CSS color string for a 0xRRGGBB number. */
export function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}
