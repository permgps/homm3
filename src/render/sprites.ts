// Visual mapping of the game: semantic sprite names → frames of the Kenney
// "Medieval RTS" atlas (CC0) and our painted atlases, plus every color that
// stands for a game id (players, resources, minimap terrain). When we switch
// to our own art, only this file (and the atlases) changes.
import {
  ARTIFACTS,
  CREATURES,
  FACTIONS,
  HERO_CLASSES,
  HEROES,
  MAP_OBJECTS,
  SKILLS,
  SPELLS,
  WAR_MACHINES,
  type FactionId,
  type PlayerColor,
  type ResourceId,
  type RoadKind,
  type School,
  type TerrainId,
  type WarMachineId,
} from "../game";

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

  // Visitable map objects (MapObjectDef.sprite): placeholder frames until our own art.
  windmill: str(7),
  waterWheel: str(10),
  learningStone: env(9),
  treeOfKnowledge: env(1),
  arena: str(11),
  attackShrine: str(12),
  defenseShrine: str(13),
  powerShrine: env(11),
  knowledgeShrine: str(14),
  witchHut: str(15),
  spellShrine: str(16),
  manaWell: str(19),
  stables: str(21),
  temple: str(4),
  fountain: str(22),
  prison: str(23),

  // Map dwellings and artifacts lying on the map: one generic placeholder frame each until our own art.
  dwelling: str(18),
  mapArtifact: env(18),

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

  // Heroes on the map and the battlefield (HeroDef.portrait = Hero.sprite; MapRenderer, BattleScene): placeholder
  // unit frames until their own art. The interface shows PORTRAITS.heroes.
  heroOrderMarshalVane: unit(5),
  heroOrderChaplainCrane: unit(2),
  heroOrderMarshalBrand: unit(4),
  heroOrderMarshalHolt: unit(1),
  heroOrderMarshalCole: unit(5),
  heroOrderChaplainLark: unit(2),
  heroOrderChaplainReed: unit(2),
  heroOrderChaplainHale: unit(2),
  heroForestHunterCrane: unit(14),
  heroForestSeerVane: unit(8),
  heroForestHunterThorn: unit(14),
  heroForestHunterFen: unit(9),
  heroForestHunterBriar: unit(14),
  heroForestSeerMoss: unit(8),
  heroForestSeerRowan: unit(8),
  heroForestSeerWren: unit(8),

  // Creatures without their own art yet.
  boneWarrior: unit(24),
  airSpirit: unit(14),
  fireSpirit: unit(8),
  earthSpirit: unit(22),
  waterSpirit: unit(2),
  // Provisional faction creatures (keys are the creature ids): placeholder unit frames.
  slinger: unit(1),
  hurler: unit(1),
  shieldbearer: unit(3),
  ironclad: unit(21),
  wolfhound: unit(9),
  warhound: unit(9),
  crossbowman: unit(1),
  heavyCrossbowman: unit(1),
  standardBearer: unit(4),
  guardCaptain: unit(4),
  templar: unit(4),
  paladin: unit(5),
  sunLion: unit(22),
  giantLion: unit(22),
  hornetSwarm: unit(14),
  royalSwarm: unit(14),
  falconer: unit(14),
  masterFalconer: unit(14),
  boar: unit(21),
  tusker: unit(21),
  brownBear: unit(22),
  rogueBear: unit(22),
  druid: unit(8),
  archdruid: unit(2),
  werewolf: unit(9),
  packLeader: unit(9),
  emeraldSerpent: unit(22),
  ancientSerpent: unit(22),

  // Town buildings: "building" + the building id with a capital letter; placeholder structure frames.
  buildingVillageHall: str(18),
  buildingTownHall: str(17),
  buildingCityHall: str(5),
  buildingCapitol: str(6),
  buildingFort: str(1),
  buildingCitadel: str(5),
  buildingCastle: str(2),
  buildingTavern: str(9),
  buildingMarketplace: str(20),
  buildingResourceSilo: str(3),
  buildingBlacksmith: str(20),
  buildingMageGuild1: str(4),
  buildingMageGuild2: str(4),
  buildingMageGuild3: str(4),
  buildingMageGuild4: str(4),
  buildingMageGuild5: str(4),
  buildingDwelling: str(17),
  buildingUpgradedDwelling: str(18),
  buildingDrillYard: str(20),
  buildingSanctuaryOfGrowth: str(4),
  buildingKnightsCourt: str(9),
  buildingSpringOfLuck: str(17),

  // Towns: the panorama backdrop and the adventure-map frame per faction (placeholders).
  townPanoramaOrder: str(2),
  townPanoramaForest: str(6),
  townMapOrder: str(2),
  townMapForest: str(6),

  // Primary skills: "primary" + the skill name.
  primaryAttack: unit(3),
  primaryDefense: unit(21),
  primaryPower: unit(2),
  primaryKnowledge: str(4),

  // Hero screen: "slot" + the slot id with a capital letter (empty paper-doll slots); "specialty" + the kind.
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
  // War machines (keyed by WarMachineId): the battle's fallback frame when the painted animations are missing
  // (BattleScene); the battle draws MACHINE_ANIMATIONS and the interface ICONS.machines.
  ballista: env(7),
  ammoCart: str(3),
  firstAidTent: str(6),
  catapult: str(20),
  specialtyCreature: unit(3),
  specialtyResource: env(18),
  specialtySkill: unit(5),
  specialtySpell: unit(2),
  specialtySpeed: env(5),
  specialtyWarMachine: env(7),
};

/** The painted battlefield atlas: war machines, siege pieces, spell obstacles and projectiles. */
export const BATTLEFIELD_ATLAS = "creatures/battlefield";

/** Frame of each look of a siege part in BATTLEFIELD_ATLAS; each has a `<frame>_shadow` frame. */
export const SIEGE_FRAMES: Record<string, string> = {
  wall: "siege_wall",
  wallDamaged: "siege_wallDamaged",
  gate: "siege_gate",
  gateDamaged: "siege_gateDamaged",
  tower: "siege_tower",
  towerDamaged: "siege_towerDamaged",
  rubble: "siege_rubble",
};

/**
 * Spell obstacles by obstacle kind in BATTLEFIELD_ATLAS: `frame` is a still frame
 * or, with `animated`, an animation of the atlas (a loop); `shadow` its shadow frame.
 */
export const SPELL_OBSTACLE_FRAMES: Record<string, { frame: string; animated?: boolean; shadow?: string }> = {
  fire: { frame: "obstacle_fire", animated: true },
  mine: { frame: "obstacle_mine", shadow: "obstacle_mine_shadow" },
  force: { frame: "obstacle_force", shadow: "obstacle_force_shadow" },
  quicksand: { frame: "obstacle_quicksand" },
};

/** Projectile frames in BATTLEFIELD_ATLAS (all point right). */
export const PROJECTILES = {
  arrow: "projectile_arrow",
  stone: "projectile_stone",
  bolt: "projectile_bolt",
  druidBolt: "projectile_druidBolt",
  falcon: "projectile_falcon",
} as const;

/** The projectile of a town tower's shot. */
export const TOWER_PROJECTILE = PROJECTILES.arrow;

/**
 * The painted battle animations of a creature or war machine: animation names of
 * the PixiJS spritesheet `atlas` (a path under public/assets without `.json`).
 * The left-facing variant of each is `<name>_l`; the shadows are the frames
 * `<id>_shadow` and `<id>_shadow_l`. `shoot` and `projectile` (a frame of
 * BATTLEFIELD_ATLAS) are set exactly for units that shoot.
 */
export interface CreatureAnimations {
  atlas: string;
  idle: string;
  move: string;
  attack: string;
  hit: string;
  death: string;
  shoot?: string;
  projectile?: string;
}

function animationsOf(id: string, atlas: string, projectile?: string): CreatureAnimations {
  const a: CreatureAnimations = { atlas, idle: `${id}_idle`, move: `${id}_move`, attack: `${id}_attack`, hit: `${id}_hit`, death: `${id}_death` };
  if (projectile) {
    a.shoot = `${id}_shoot`;
    a.projectile = projectile;
  }
  return a;
}

/** Atlas and projectile (shooters only) of each creature's painted art (scripts/paint-creatures.mjs). */
const CREATURE_ART: Record<string, [atlas: string, projectile?: string]> = {
  militia: ["creatures/neutral"],
  archer: ["creatures/neutral", PROJECTILES.arrow],
  swordsman: ["creatures/neutral"],
  bandit: ["creatures/neutral"],
  cultist: ["creatures/neutral", PROJECTILES.druidBolt],
  sentinel: ["creatures/neutral"],
  marauder: ["creatures/neutral"],
  warden: ["creatures/neutral"],
  boneWarrior: ["creatures/neutral"],
  airSpirit: ["creatures/neutral"],
  fireSpirit: ["creatures/neutral"],
  earthSpirit: ["creatures/neutral"],
  waterSpirit: ["creatures/neutral"],
  slinger: ["creatures/order", PROJECTILES.stone],
  hurler: ["creatures/order", PROJECTILES.stone],
  shieldbearer: ["creatures/order"],
  ironclad: ["creatures/order"],
  wolfhound: ["creatures/order"],
  warhound: ["creatures/order"],
  crossbowman: ["creatures/order", PROJECTILES.bolt],
  heavyCrossbowman: ["creatures/order", PROJECTILES.bolt],
  standardBearer: ["creatures/order"],
  guardCaptain: ["creatures/order"],
  templar: ["creatures/order"],
  paladin: ["creatures/order"],
  sunLion: ["creatures/order"],
  giantLion: ["creatures/order"],
  hornetSwarm: ["creatures/forest"],
  royalSwarm: ["creatures/forest"],
  falconer: ["creatures/forest", PROJECTILES.falcon],
  masterFalconer: ["creatures/forest", PROJECTILES.falcon],
  boar: ["creatures/forest"],
  tusker: ["creatures/forest"],
  brownBear: ["creatures/forest"],
  rogueBear: ["creatures/forest"],
  druid: ["creatures/forest", PROJECTILES.druidBolt],
  archdruid: ["creatures/forest", PROJECTILES.druidBolt],
  werewolf: ["creatures/forest"],
  packLeader: ["creatures/forest"],
  emeraldSerpent: ["creatures/forest"],
  ancientSerpent: ["creatures/forest"],
};

/** Painted battle animations of every creature, by creature id. */
export const CREATURE_ANIMATIONS: Record<string, CreatureAnimations> = Object.fromEntries(
  Object.entries(CREATURE_ART).map(([id, [atlas, projectile]]) => [id, animationsOf(id, atlas, projectile)]),
);

/**
 * Painted battle animations of the war machines. They do not walk (move is the
 * idle); attack is the shot for the two shooters, the tending for the tent and
 * the idle for the ammo cart.
 */
export const MACHINE_ANIMATIONS: Record<WarMachineId, CreatureAnimations> = {
  ballista: { ...animationsOf("ballista", BATTLEFIELD_ATLAS, PROJECTILES.bolt), move: "ballista_idle", attack: "ballista_shoot" },
  catapult: { ...animationsOf("catapult", BATTLEFIELD_ATLAS, PROJECTILES.stone), move: "catapult_idle", attack: "catapult_shoot" },
  firstAidTent: { ...animationsOf("firstAidTent", BATTLEFIELD_ATLAS), move: "firstAidTent_idle" },
  ammoCart: { ...animationsOf("ammoCart", BATTLEFIELD_ATLAS), move: "ammoCart_idle", attack: "ammoCart_idle" },
};

/**
 * SPRITES keys whose entry is still a placeholder frame (replaced by own art later): map and
 * battlefield sprites (map objects, dwellings, map artifacts, heroes, town frames and buildings)
 * and the interface marks that are not portraits or icons (primary skills, paper-doll slots,
 * specialties).
 */
export const PLACEHOLDER_FRAMES: string[] = [
  "dwelling",
  "mapArtifact",
  ...[
    "windmill", "waterWheel", "learningStone", "treeOfKnowledge", "arena", "attackShrine", "defenseShrine", "powerShrine",
    "knowledgeShrine", "witchHut", "spellShrine", "manaWell", "stables", "temple", "fountain", "prison",
  ],
  "primaryAttack",
  "primaryDefense",
  "primaryPower",
  "primaryKnowledge",
  ...[
    "Head", "Neck", "Shoulders", "Torso", "RightHand", "LeftHand", "Ring1", "Ring2", "Feet", "Misc1", "Misc2", "Misc3", "Misc4", "Misc5",
    "Ballista", "AmmoCart", "FirstAidTent", "Catapult", "Spellbook",
  ].map((slot) => `slot${slot}`),
  ...["Creature", "Resource", "Skill", "Spell", "Speed", "WarMachine"].map((kind) => `specialty${kind}`),
  ...[
    "VillageHall", "TownHall", "CityHall", "Capitol", "Fort", "Citadel", "Castle", "Tavern", "Marketplace", "ResourceSilo", "Blacksmith",
    "MageGuild1", "MageGuild2", "MageGuild3", "MageGuild4", "MageGuild5", "Dwelling", "UpgradedDwelling", "DrillYard", "SanctuaryOfGrowth",
    "KnightsCourt", "SpringOfLuck",
  ].map((id) => `building${id}`),
  ...["heroOrderMarshalVane", "heroOrderChaplainCrane", "heroOrderMarshalBrand", "heroOrderMarshalHolt", "heroOrderMarshalCole", "heroOrderChaplainLark", "heroOrderChaplainReed", "heroOrderChaplainHale", "heroForestHunterCrane", "heroForestSeerVane", "heroForestHunterThorn", "heroForestHunterFen", "heroForestHunterBriar", "heroForestSeerMoss", "heroForestSeerRowan", "heroForestSeerWren"],
  "townPanoramaOrder",
  "townPanoramaForest",
  "townMapOrder",
  "townMapForest",
];

/**
 * A frame of one of our painted interface atlases (PaintedImage draws it):
 * `atlas` is its path under public/assets without the extension, `frame` the
 * frame name in that atlas (on whichever of its pages holds it).
 */
export interface AtlasRef {
  atlas: string;
  frame: string;
}

/** The portraits atlas (scripts/paint-portraits.mjs) and the game icons atlas (scripts/paint-icons-game.mjs). */
const PORTRAITS_ATLAS = "portraits/portraits";
const ICONS_ATLAS = "icons/game";

/** One frame per id: `<prefix><id>` of `atlas`. */
function painted(atlas: string, prefix: string, ids: string[]): Record<string, AtlasRef> {
  return Object.fromEntries(ids.map((id) => [id, { atlas, frame: `${prefix}${id}` }]));
}

/** Portraits of every creature (CREATURES id) and every hero (HEROES id). */
export const PORTRAITS: { creatures: Record<string, AtlasRef>; heroes: Record<string, AtlasRef> } = {
  creatures: painted(PORTRAITS_ATLAS, "portrait_creature_", Object.keys(CREATURES)),
  heroes: painted(PORTRAITS_ATLAS, "portrait_hero_", Object.keys(HEROES)),
};

/** The emblem of every hero class (HERO_CLASSES id). */
export const CLASS_ICONS: Record<string, AtlasRef> = painted(PORTRAITS_ATLAS, "class_", Object.keys(HERO_CLASSES));

/**
 * Game icons by family: spells (SPELLS ids), skills (SKILLS ids; the interface
 * draws the level mark), artifacts (ARTIFACTS ids, the spell book included),
 * war machines (WAR_MACHINES ids), map objects (MAP_OBJECTS types plus
 * `dwelling` and `chest`, for the object card) and towns (FACTIONS ids).
 */
export const ICONS: {
  spells: Record<string, AtlasRef>;
  skills: Record<string, AtlasRef>;
  artifacts: Record<string, AtlasRef>;
  machines: Record<string, AtlasRef>;
  objects: Record<string, AtlasRef>;
  towns: Record<string, AtlasRef>;
} = {
  spells: painted(ICONS_ATLAS, "icon_spell_", Object.keys(SPELLS)),
  skills: painted(ICONS_ATLAS, "icon_skill_", Object.keys(SKILLS)),
  artifacts: painted(ICONS_ATLAS, "icon_artifact_", Object.keys(ARTIFACTS)),
  machines: painted(ICONS_ATLAS, "icon_machine_", Object.keys(WAR_MACHINES)),
  objects: painted(ICONS_ATLAS, "icon_object_", [...Object.keys(MAP_OBJECTS), "dwelling", "chest"]),
  towns: painted(ICONS_ATLAS, "icon_town_", Object.keys(FACTIONS)),
};

/** Battle spell targeting: valid hexes, the previewed hex and the units a cast reaches (placeholder colours). */
export const SPELL_TARGET_COLORS = { valid: 0x9b7bff, preview: 0xe6dcff, affected: 0xb48cff, effect: 0xc9a2ff } as const;

/** Spell obstacles on the battlefield by obstacle kind (placeholder colours until the stage-9 art). */
export const SPELL_OBSTACLE_COLORS: Record<string, number> = { fire: 0xff6a1a, mine: 0x8e44ad, force: 0x6fc3ff, quicksand: 0xa0784a };

/** The previewed tile of a map jump: green when it may go there, red when not. */
export const MAP_SPELL_COLORS = { ok: 0x7be36b, refused: 0xff4b3a } as const;

/** Colour of each magic school; the values repeat scripts/paint/palette.mjs SCHOOL_COLORS. */
export const SCHOOL_COLORS: Record<School, number> = {
  air: 0x58c8f2, // palette.mjs SCHOOL_COLORS.air
  earth: 0xb8862c, // palette.mjs SCHOOL_COLORS.earth
  fire: 0xf0461c, // palette.mjs SCHOOL_COLORS.fire
  water: 0x2f6fe0, // palette.mjs SCHOOL_COLORS.water
};

/** SPRITES key of each building of the generic skeleton and of the dwellings (placeholders until the town atlases). */
const GENERIC_BUILDING_SPRITES: Record<string, string> = {
  villageHall: "buildingVillageHall",
  townHall: "buildingTownHall",
  cityHall: "buildingCityHall",
  capitol: "buildingCapitol",
  fort: "buildingFort",
  citadel: "buildingCitadel",
  castle: "buildingCastle",
  tavern: "buildingTavern",
  marketplace: "buildingMarketplace",
  resourceSilo: "buildingResourceSilo",
  blacksmith: "buildingBlacksmith",
  mageGuild1: "buildingMageGuild1",
  mageGuild2: "buildingMageGuild2",
  mageGuild3: "buildingMageGuild3",
  mageGuild4: "buildingMageGuild4",
  mageGuild5: "buildingMageGuild5",
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].flatMap((t) => [[`dwelling${t}`, "buildingDwelling"], [`upgradedDwelling${t}`, "buildingUpgradedDwelling"]])),
};

/** The rows without the fifth guild level (a tree whose guild stops at level 4). */
function withoutGuild5<T>(rows: Record<string, T>): Record<string, T> {
  const { mageGuild5: _guild5, ...rest } = rows;
  return rest;
}

/** Building id → SPRITES key of its frame, per faction (placeholders; task 41 replaces them with painted building sprites). */
export const BUILDING_SPRITES: Record<FactionId, Record<string, string>> = {
  order: { ...withoutGuild5(GENERIC_BUILDING_SPRITES), drillYard: "buildingDrillYard", knightsCourt: "buildingKnightsCourt" },
  forest: { ...GENERIC_BUILDING_SPRITES, sanctuaryOfGrowth: "buildingSanctuaryOfGrowth", springOfLuck: "buildingSpringOfLuck" },
};

/** Town art per faction: the town screen's backdrop and the adventure-map frame (SPRITES keys; placeholders). */
export const TOWN_ART: Record<FactionId, { panorama: string; mapFrame: string }> = {
  order: { panorama: "townPanoramaOrder", mapFrame: "townMapOrder" },
  forest: { panorama: "townPanoramaForest", mapFrame: "townMapForest" },
};

/** Size of the town panorama's drawing space; TOWN_LAYOUT positions are in it (the scene fits it to its box). */
export const TOWN_VIEW = { width: 1000, height: 430 } as const;

/**
 * Where each building stands in the panorama: the bottom centre of its sprite
 * in TOWN_VIEW units. Four rows from the back: the hall chain, the fort chain
 * and the silo; the seven dwellings; their upgrades; the services and guild
 * levels. Placeholder layout (task 41 folds it into the painted building sprites).
 */
const TOWN_POSITIONS: Record<string, { x: number; y: number }> = {
  fort: { x: 250, y: 105 },
  citadel: { x: 250, y: 105 },
  castle: { x: 250, y: 105 },
  villageHall: { x: 500, y: 105 },
  townHall: { x: 500, y: 105 },
  cityHall: { x: 500, y: 105 },
  capitol: { x: 500, y: 105 },
  resourceSilo: { x: 750, y: 105 },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].flatMap((t) => [[`dwelling${t}`, { x: 70 + 135 * (t - 1), y: 218 }], [`upgradedDwelling${t}`, { x: 70 + 135 * (t - 1), y: 308 }]])),
  mageGuild1: { x: 60, y: 410 },
  mageGuild2: { x: 165, y: 410 },
  mageGuild3: { x: 270, y: 410 },
  mageGuild4: { x: 375, y: 410 },
  mageGuild5: { x: 480, y: 410 },
  tavern: { x: 590, y: 410 },
  marketplace: { x: 690, y: 410 },
  blacksmith: { x: 790, y: 410 },
  drillYard: { x: 910, y: 410 },
  sanctuaryOfGrowth: { x: 910, y: 410 },
  // The faction's special building, on the back row beside the silo.
  knightsCourt: { x: 920, y: 105 },
  springOfLuck: { x: 920, y: 105 },
};

/** Building id → its place in the panorama, per faction: one entry for every building of the faction's tree. */
export const TOWN_LAYOUT: Record<FactionId, Record<string, { x: number; y: number }>> = {
  order: Object.fromEntries(Object.keys(BUILDING_SPRITES.order).map((id) => [id, TOWN_POSITIONS[id]])),
  forest: Object.fromEntries(Object.keys(BUILDING_SPRITES.forest).map((id) => [id, TOWN_POSITIONS[id]])),
};

/** Banner color of each faction (town screen, faction badges). */
export const FACTION_COLORS: Record<FactionId, number> = {
  order: 0xd8b04a, // palette.mjs FACTION_COLORS.order
  forest: 0x4f8f3a, // palette.mjs FACTION_COLORS.forest
};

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
