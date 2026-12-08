// Visual mapping of the game: semantic sprite names → frames of the Kenney
// "Medieval RTS" atlas (CC0) and our painted atlases, plus every color that
// stands for a game id (players, resources, minimap terrain). When we switch
// to our own art, only this file (and the atlases) changes.
import type { EffectId } from "./effects/spellEffects";
import {
  ARTIFACTS,
  CREATURES,
  FACTIONS,
  HERO_CLASSES,
  HEROES,
  MAP_OBJECTS,
  SKILLS,
  SLOT_IDS,
  SPELLS,
  WAR_MACHINES,
  type FactionId,
  type PrimarySkills,
  type SpecialtySpec,
  type PlayerColor,
  type ResourceId,
  type RoadKind,
  type School,
  type SpellDef,
  type TerrainId,
  type WarMachineId,
} from "../game";

export const TILE = 64;

const env = (n: number) => `medievalEnvironment_${String(n).padStart(2, "0")}`;
const str = (n: number) => `medievalStructure_${String(n).padStart(2, "0")}`;
const unit = (n: number) => `medievalUnit_${String(n).padStart(2, "0")}`;

/** The primary skills and the specialty kinds that have a mark on the hero screen. */
const PRIMARY_MARKS: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];
const SPECIALTY_KINDS: SpecialtySpec["kind"][] = ["creature", "resource", "skill", "spell", "speed", "warMachine"];
/** SPRITES entries `<prefix><Id>` → the game icon `icon_<prefix>_<id>`. */
const marks = (prefix: string, ids: readonly string[]): Record<string, string> =>
  Object.fromEntries(ids.map((id) => [`${prefix}${id[0].toUpperCase()}${id.slice(1)}`, `icon_${prefix}_${id}`]));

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

  // Visitable map objects (MapObjectDef.sprite): their painted frames in the map-objects atlas
  // (MAP_OBJECTS_ATLAS; MapRenderer draws them through MAP_OBJECT_SPRITES).
  ...Object.fromEntries(Object.entries(MAP_OBJECTS).map(([type, def]) => [def.sprite, `object_${type}`])),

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

  // Heroes on the battlefield (HeroDef.portrait = Hero.sprite; BattleScene): the mounted figure of the
  // hero's class in BATTLEFIELD_ATLAS (scripts/paint/battleHeroes.mjs), with `_l`, `_flag` and `_shadow`
  // frames. The map draws HERO_WALK, the interface PORTRAITS.heroes.
  ...Object.fromEntries(Object.values(HEROES).map((h) => [h.portrait, `battlehero_${h.classId}`])),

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


  // Hero screen marks, frames of the game icons atlas (scripts/paint-icons-game.mjs; the interface draws
  // them through markIcon): "primary" + the skill name, "slot" + the slot id with a capital letter (empty
  // paper-doll slots), "specialty" + the kind.
  ...marks("primary", PRIMARY_MARKS),
  ...marks("slot", SLOT_IDS),
  ...marks("specialty", SPECIALTY_KINDS),
  // War machines (keyed by WarMachineId): the battle's fallback frame when the painted animations are missing
  // (BattleScene); the battle draws MACHINE_ANIMATIONS and the interface ICONS.machines.
  ballista: env(7),
  ammoCart: str(3),
  firstAidTent: str(6),
  catapult: str(20),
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
 * SPRITES keys whose entry is a placeholder frame. Empty since stage 9: sprites.test.ts ("no
 * placeholders") asserts that no id of the game resolves to a frame of the Kenney atlas.
 */
export const PLACEHOLDER_FRAMES: string[] = [];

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
 * A hero screen mark by its SPRITES key (`primaryAttack`, `slotHead`, `specialtySpell`, …): its frame
 * in the game icons atlas (an unknown key gets an empty frame, drawn as an empty box).
 */
export function markIcon(key: string): AtlasRef {
  const name = SPRITES[key] ?? "";
  return { atlas: ICONS_ATLAS, frame: name.startsWith("icon_") ? name : "" };
}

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

/**
 * The effect each battle spell plays (src/render/effects/spellEffects.ts): the first rule that matches,
 * looking at the effect kinds over the four school levels: a chain effect → chain; a summon → summon; a
 * resurrect (raising and animating spells) → resurrect; a damage effect on more than a single unit (an
 * area of hexes, or every unit on the field) → area; otherwise the spell's first school.
 */
function spellEffectOf(def: SpellDef): EffectId {
  const kinds = new Set(def.effects.flat().map((e) => e.kind));
  if (kinds.has("chain")) return "chain";
  if (kinds.has("summon")) return "summon";
  if (kinds.has("resurrect")) return "resurrect";
  if (kinds.has("damage") && def.target.area.some((a) => a !== "single")) return "area";
  return def.schools[0];
}

export const SPELL_EFFECTS: Record<string, EffectId> = Object.fromEntries(
  Object.entries(SPELLS)
    .filter(([, def]) => def.kind === "battle")
    .map(([id, def]) => [id, spellEffectOf(def)]),
);

/** Size of the town panorama's drawing space; BUILDING_SPRITES positions are in it (the scene fits it to its box). */
export const TOWN_VIEW = { width: 1000, height: 430 } as const;

/**
 * A building of the town screen: its frame in the faction's town atlas (TOWN_ART panorama path),
 * the bottom centre of its foot in TOWN_VIEW units (the frame's anchor), its draw order (higher
 * in front) and, when it has moving parts (flags, smoke, water), their looping animation drawn
 * over it at the same anchor.
 */
export interface BuildingSprite {
  frame: string;
  x: number;
  y: number;
  z: number;
  anim?: string;
}

/**
 * Building id → its painted sprite and place, per faction (scripts/paint-town.mjs prints these
 * places). A later level of a chain (hall, fort, guild, a dwelling's upgrade) stands on its
 * predecessor's spot one unit forward and replaces it on the screen.
 */
export const BUILDING_SPRITES: Record<FactionId, Record<string, BuildingSprite>> = {
  order: {
    villageHall: { frame: "order_villageHall", x: 800, y: 206, z: 2060, anim: "order_villageHall_anim" },
    townHall: { frame: "order_townHall", x: 800, y: 207, z: 2061, anim: "order_townHall_anim" },
    cityHall: { frame: "order_cityHall", x: 800, y: 208, z: 2062, anim: "order_cityHall_anim" },
    capitol: { frame: "order_capitol", x: 800, y: 209, z: 2063, anim: "order_capitol_anim" },
    fort: { frame: "order_fort", x: 520, y: 196, z: 1960, anim: "order_fort_anim" },
    citadel: { frame: "order_citadel", x: 520, y: 197, z: 1961, anim: "order_citadel_anim" },
    castle: { frame: "order_castle", x: 520, y: 198, z: 1962, anim: "order_castle_anim" },
    tavern: { frame: "order_tavern", x: 370, y: 300, z: 3000, anim: "order_tavern_anim" },
    marketplace: { frame: "order_marketplace", x: 560, y: 322, z: 3220 },
    resourceSilo: { frame: "order_resourceSilo", x: 935, y: 362, z: 3620 },
    blacksmith: { frame: "order_blacksmith", x: 780, y: 312, z: 3120, anim: "order_blacksmith_anim" },
    mageGuild1: { frame: "order_mageGuild1", x: 130, y: 200, z: 2000 },
    mageGuild2: { frame: "order_mageGuild2", x: 130, y: 201, z: 2001 },
    mageGuild3: { frame: "order_mageGuild3", x: 130, y: 202, z: 2002 },
    mageGuild4: { frame: "order_mageGuild4", x: 130, y: 203, z: 2003 },
    dwelling1: { frame: "order_dwelling1", x: 80, y: 302, z: 3020, anim: "order_dwelling1_anim" },
    upgradedDwelling1: { frame: "order_upgradedDwelling1", x: 80, y: 303, z: 3021, anim: "order_upgradedDwelling1_anim" },
    dwelling2: { frame: "order_dwelling2", x: 225, y: 334, z: 3340 },
    upgradedDwelling2: { frame: "order_upgradedDwelling2", x: 225, y: 335, z: 3341, anim: "order_upgradedDwelling2_anim" },
    dwelling3: { frame: "order_dwelling3", x: 430, y: 396, z: 3960 },
    upgradedDwelling3: { frame: "order_upgradedDwelling3", x: 430, y: 397, z: 3961 },
    dwelling4: { frame: "order_dwelling4", x: 60, y: 418, z: 4180 },
    upgradedDwelling4: { frame: "order_upgradedDwelling4", x: 60, y: 419, z: 4181, anim: "order_upgradedDwelling4_anim" },
    dwelling5: { frame: "order_dwelling5", x: 650, y: 412, z: 4120, anim: "order_dwelling5_anim" },
    upgradedDwelling5: { frame: "order_upgradedDwelling5", x: 650, y: 413, z: 4121, anim: "order_upgradedDwelling5_anim" },
    dwelling6: { frame: "order_dwelling6", x: 660, y: 252, z: 2520 },
    upgradedDwelling6: { frame: "order_upgradedDwelling6", x: 660, y: 253, z: 2521 },
    dwelling7: { frame: "order_dwelling7", x: 915, y: 270, z: 2700 },
    upgradedDwelling7: { frame: "order_upgradedDwelling7", x: 915, y: 271, z: 2701, anim: "order_upgradedDwelling7_anim" },
    drillYard: { frame: "order_drillYard", x: 840, y: 418, z: 4180 },
    knightsCourt: { frame: "order_knightsCourt", x: 300, y: 212, z: 2120, anim: "order_knightsCourt_anim" },
  },
  forest: {
    villageHall: { frame: "forest_villageHall", x: 790, y: 210, z: 2100, anim: "forest_villageHall_anim" },
    townHall: { frame: "forest_townHall", x: 790, y: 211, z: 2101, anim: "forest_townHall_anim" },
    cityHall: { frame: "forest_cityHall", x: 790, y: 212, z: 2102, anim: "forest_cityHall_anim" },
    capitol: { frame: "forest_capitol", x: 790, y: 213, z: 2103, anim: "forest_capitol_anim" },
    fort: { frame: "forest_fort", x: 500, y: 192, z: 1920 },
    citadel: { frame: "forest_citadel", x: 500, y: 193, z: 1921, anim: "forest_citadel_anim" },
    castle: { frame: "forest_castle", x: 500, y: 194, z: 1922, anim: "forest_castle_anim" },
    tavern: { frame: "forest_tavern", x: 360, y: 302, z: 3020, anim: "forest_tavern_anim" },
    marketplace: { frame: "forest_marketplace", x: 560, y: 322, z: 3220 },
    resourceSilo: { frame: "forest_resourceSilo", x: 935, y: 366, z: 3660 },
    blacksmith: { frame: "forest_blacksmith", x: 770, y: 316, z: 3160, anim: "forest_blacksmith_anim" },
    mageGuild1: { frame: "forest_mageGuild1", x: 140, y: 206, z: 2060 },
    mageGuild2: { frame: "forest_mageGuild2", x: 140, y: 207, z: 2061 },
    mageGuild3: { frame: "forest_mageGuild3", x: 140, y: 208, z: 2062 },
    mageGuild4: { frame: "forest_mageGuild4", x: 140, y: 209, z: 2063 },
    mageGuild5: { frame: "forest_mageGuild5", x: 140, y: 210, z: 2064 },
    dwelling1: { frame: "forest_dwelling1", x: 80, y: 302, z: 3020 },
    upgradedDwelling1: { frame: "forest_upgradedDwelling1", x: 80, y: 303, z: 3021 },
    dwelling2: { frame: "forest_dwelling2", x: 230, y: 336, z: 3360 },
    upgradedDwelling2: { frame: "forest_upgradedDwelling2", x: 230, y: 337, z: 3361 },
    dwelling3: { frame: "forest_dwelling3", x: 420, y: 398, z: 3980 },
    upgradedDwelling3: { frame: "forest_upgradedDwelling3", x: 420, y: 399, z: 3981 },
    dwelling4: { frame: "forest_dwelling4", x: 80, y: 418, z: 4180 },
    upgradedDwelling4: { frame: "forest_upgradedDwelling4", x: 80, y: 419, z: 4181 },
    dwelling5: { frame: "forest_dwelling5", x: 650, y: 414, z: 4140 },
    upgradedDwelling5: { frame: "forest_upgradedDwelling5", x: 650, y: 415, z: 4141, anim: "forest_upgradedDwelling5_anim" },
    dwelling6: { frame: "forest_dwelling6", x: 660, y: 252, z: 2520 },
    upgradedDwelling6: { frame: "forest_upgradedDwelling6", x: 660, y: 253, z: 2521, anim: "forest_upgradedDwelling6_anim" },
    dwelling7: { frame: "forest_dwelling7", x: 900, y: 282, z: 2820, anim: "forest_dwelling7_anim" },
    upgradedDwelling7: { frame: "forest_upgradedDwelling7", x: 900, y: 283, z: 2821, anim: "forest_upgradedDwelling7_anim" },
    sanctuaryOfGrowth: { frame: "forest_sanctuaryOfGrowth", x: 850, y: 418, z: 4180, anim: "forest_sanctuaryOfGrowth_anim" },
    springOfLuck: { frame: "forest_springOfLuck", x: 310, y: 216, z: 2160, anim: "forest_springOfLuck_anim" },
  },
};

/** The construction-grid icon of every building, per faction (frames of the faction's town atlas). */
export const BUILDING_ICONS: Record<FactionId, Record<string, AtlasRef>> = Object.fromEntries(
  Object.entries(BUILDING_SPRITES).map(([faction, buildings]) => [faction, painted(`town/${faction}`, `icon_building_${faction}_`, Object.keys(buildings))]),
);

/**
 * Town art per faction: `panorama` is the town atlas (path under public/assets without the
 * extension; its frame TOWN_PANORAMA_FRAME is the backdrop, anchored at its top left, and it holds
 * the BUILDING_SPRITES frames), `mapFrame` the town's frame in MAP_OBJECTS_ATLAS (its owner flags
 * are the animation `<mapFrame>_flag`, tinted), `music` the town's own track in public/assets/music
 * (absent: the common town theme).
 */
export const TOWN_ART: Record<FactionId, { panorama: string; mapFrame: string; music?: string }> = {
  order: { panorama: "town/order", mapFrame: "town_order", music: "town-order" },
  forest: { panorama: "town/forest", mapFrame: "town_forest", music: "town-forest" },
};

/** The backdrop frame of every town atlas. */
export const TOWN_PANORAMA_FRAME = "panorama";

/** The atlases of the adventure map's heroes and objects (scripts/paint-heroes.mjs, scripts/paint-map-objects.mjs). */
export const HEROES_ATLAS = "heroes/heroes";
export const MAP_OBJECTS_ATLAS = "map-objects/map-objects";

/** The eight map directions; screen up is n. */
export type Dir8 = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export const DIRS8: Dir8[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

const STEP_DIRS: Record<string, Dir8> = { "0,-1": "n", "1,-1": "ne", "1,0": "e", "1,1": "se", "0,1": "s", "-1,1": "sw", "-1,0": "w", "-1,-1": "nw" };

/** Direction of a step from one tile to the next (y down); undefined for no step. */
export function stepDir(dx: number, dy: number): Dir8 | undefined {
  return STEP_DIRS[`${Math.sign(dx)},${Math.sign(dy)}`];
}

/**
 * The mounted hero of every hero class (HERO_CLASSES id) in HEROES_ATLAS: per direction the walk
 * animation (its frame 0 is the standing pose), the banner layer in step with it (light grey,
 * tinted with the owner's colour) and the cast shadow frame.
 */
export const HERO_WALK: Record<string, { atlas: string; walk: Record<Dir8, string>; flag: Record<Dir8, string>; shadow: Record<Dir8, string> }> =
  Object.fromEntries(
    Object.keys(HERO_CLASSES).map((id) => {
      const per = (kind: string) => Object.fromEntries(DIRS8.map((d) => [d, `hero_${id}_${kind}_${d}`])) as Record<Dir8, string>;
      return [id, { atlas: HEROES_ATLAS, walk: per("walk"), flag: per("flag"), shadow: per("shadow") }];
    }),
  );

/** Map objects that loop (sails, wheels, water): they also have the animation `<frame>_loop`. */
const LOOPING_OBJECTS = new Set(["windmill", "waterWheel", "manaWell", "fountain"]);

/** Every MAP_OBJECTS type: its frame in MAP_OBJECTS_ATLAS (shadow `<frame>_shadow`) and its loop, if any. */
export const MAP_OBJECT_SPRITES: Record<string, { frame: string; anim?: string }> = Object.fromEntries(
  Object.keys(MAP_OBJECTS).map((type) => [type, LOOPING_OBJECTS.has(type) ? { frame: `object_${type}`, anim: `object_${type}_loop` } : { frame: `object_${type}` }]),
);

/** Creature dwellings on the map by the creature's faction and tier (every pair with a creature that is not summoned only). */
export const DWELLING_SPRITES: Record<string, Record<number, string>> = (() => {
  const out: Record<string, Record<number, string>> = {};
  for (const c of Object.values(CREATURES)) if (!c.summonOnly) (out[c.faction] ??= {})[c.tier] = `dwelling_${c.faction}_${c.tier}`;
  return out;
})();

/** An artifact lying on the map, by ArtifactDef.class. */
export const MAP_ARTIFACT_SPRITES: Record<string, string> = Object.fromEntries(
  [...new Set(Object.values(ARTIFACTS).map((a) => a.class))].map((cls) => [cls, `artifact_${cls}`]),
);

/** The treasure chest on the map. */
export const CHEST_SPRITE = "chest";

/** The owner's flag beside a dwelling: the pole frame and the cloth animation (tinted). */
export const MAP_FLAG = { pole: "flag_pole", anim: "flag" } as const;

/** The wandering monster of every creature that is not summoned only: its idle loop in MAP_OBJECTS_ATLAS (shadow `monster_<id>_shadow`). */
export const MONSTER_SPRITES: Record<string, string> = Object.fromEntries(
  Object.entries(CREATURES)
    .filter(([, c]) => !c.summonOnly)
    .map(([id]) => [id, `monster_${id}_idle`]),
);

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
