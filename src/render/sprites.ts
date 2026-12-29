// Visual mapping of the game: game ids and semantic sprite names → frames of
// our painted atlases, plus every color that stands for a game id (players,
// resources, minimap terrain). To swap art, only this file (and the atlases)
// changes.
import type { EffectId } from "./effects/spellEffects";
import { CREATURE_ATLASES } from "./creatureAtlases";
import {
  ARTIFACTS,
  CREATURES,
  FACTIONS,
  HERO_CLASSES,
  HEROES,
  MAP_OBJECTS,
  RANK_TITLES,
  RESOURCE_IDS,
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
  MEDAL_SCORES,
  type Medal,
  type AimedStrike,
} from "../game";

export const TILE = 64;

/** The primary skills and the specialty kinds that have a mark on the hero screen. */
const PRIMARY_MARKS: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];
const SPECIALTY_KINDS: SpecialtySpec["kind"][] = ["creature", "resource", "skill", "spell", "speed", "warMachine"];
/** SPRITES entries `<prefix><Id>` → the game icon `icon_<prefix>_<id>`. */
const marks = (prefix: string, ids: readonly string[]): Record<string, string> =>
  Object.fromEntries(ids.map((id) => [`${prefix}${id[0].toUpperCase()}${id.slice(1)}`, `icon_${prefix}_${id}`]));

/** Channel order of the terrain types in the ground shader (TerrainLayer). */
export const TERRAIN_ORDER: TerrainId[] = ["grass", "dirt", "sand", "rough", "snow", "swamp", "water", "lava", "subterranean"];

/**
 * Our own painted ground textures (painted pictures made seamless by minimum-error cuts).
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

/** Painted trees, bushes, rocks and ground decor (stump, log) of the adventure map and the battlefield edge. */
export const NATURE_ATLAS = "nature/painted";
/** Painted relief: mountains, peaks, mesas, volcanoes, hills, craters, stalagmites. */
export const RELIEF_ATLAS = "relief/painted";

/**
 * Painted trees, bushes, rocks and ground decor (NATURE_ATLAS): kind → number of variants.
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
  stump: 1,
  log: 1,
};

/**
 * Painted relief (RELIEF_ATLAS): kind → variants.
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
  stalagmites: 1,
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

/**
 * Semantic sprite keys that are not content ids: the heroes on the battlefield and the hero screen marks.
 */
export const SPRITES: Record<string, string> = {
  // Heroes on the battlefield (HeroDef.portrait = Hero.sprite; BattleScene): the mounted figure of the
  // hero's class in BATTLEFIELD_ATLAS (scripts/paint/battleHeroes.mjs), with `_l`, `_flag` and `_shadow`
  // frames. The map draws HERO_WALK, the interface PORTRAITS.heroes.
  ...Object.fromEntries(Object.values(HEROES).map((h) => [h.portrait, `battlehero_${h.classId}`])),

  // Hero screen marks, painted frames of the icons atlas (the interface draws them through markIcon): "primary" + the skill name, "slot" + the slot id with a capital letter (empty
  // paper-doll slots), "specialty" + the kind.
  ...marks("primary", PRIMARY_MARKS),
  ...marks("slot", SLOT_IDS),
  ...marks("specialty", SPECIALTY_KINDS),
};

/** The 3D-painted battlefield atlas: war machines, the burning-ground loop, projectiles and battle heroes. */
export const BATTLEFIELD_ATLAS = "creatures/battlefield";
/** The painted battle stills: siege pieces and the still spell obstacles, each with `<frame>_shadow`. */
export const BATTLE_PAINTED_ATLAS = "battle/painted";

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
 * Spell obstacles by obstacle kind: `frame` is a still frame of BATTLE_PAINTED_ATLAS or, with `animated`, an
 * animation of BATTLEFIELD_ATLAS (a loop); `shadow` its shadow frame. The battle scene looks both atlases up as one.
 */
export const SPELL_OBSTACLE_FRAMES: Record<string, { frame: string; animated?: boolean; shadow?: string }> = {
  fire: { frame: "obstacle_fire", animated: true },
  breathFire: { frame: "obstacle_fire", animated: true },
  mine: { frame: "obstacle_mine", shadow: "obstacle_mine_shadow" },
  force: { frame: "obstacle_force", shadow: "obstacle_force_shadow" },
  quicksand: { frame: "obstacle_quicksand", shadow: "obstacle_quicksand_shadow" },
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
 * BATTLEFIELD_ATLAS) are set exactly for units that shoot. `defend`, `breath` and
 * `cast` are named for every figure with an atlas of its own, which holds them when
 * the creature needs them.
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
  defend?: string;
  breath?: string;
  cast?: string;
}

function animationsOf(id: string, atlas: string, projectile?: string): CreatureAnimations {
  const a: CreatureAnimations = { atlas, idle: `${id}_idle`, move: `${id}_move`, attack: `${id}_attack`, hit: `${id}_hit`, death: `${id}_death` };
  if (projectile) {
    a.shoot = `${id}_shoot`;
    a.projectile = projectile;
  }
  return a;
}

/** The atlas of the faction and the projectile (shooters only) of each creature's figure without an atlas of its own (scripts/paint-creatures.mjs). */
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
  siegeCrossbowman: ["creatures/order", PROJECTILES.bolt],
  standardBearer: ["creatures/order"],
  guardCaptain: ["creatures/order"],
  templar: ["creatures/order"],
  paladin: ["creatures/order"],
  oathkeeper: ["creatures/order"],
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
  stoneBear: ["creatures/forest"],
  druid: ["creatures/forest", PROJECTILES.druidBolt],
  archdruid: ["creatures/forest", PROJECTILES.druidBolt],
  thornDruid: ["creatures/forest", PROJECTILES.druidBolt],
  werewolf: ["creatures/forest"],
  packLeader: ["creatures/forest"],
  emeraldSerpent: ["creatures/forest"],
  ancientSerpent: ["creatures/forest"],
};

/** The creature a line begins with. */
export function lineBase(id: string): string {
  return CREATURES[id]?.line ?? id;
}

/** The creature of stage I that a creature of a later stage went on from, of its own direction; undefined for every other. */
function firstOfDirection(id: string): string | undefined {
  const def = CREATURES[id];
  if (!def || def.stage <= 1 || def.direction === null) return undefined;
  return FACTIONS[def.faction]?.creatures[def.tier].stages[0]?.[def.direction];
}

/** The creatures whose pictures a creature may be shown by, the best first: its own, those of stage I of its direction, those of its line's base. */
const pictured = (id: string): string[] => [...new Set([id, firstOfDirection(id) ?? id, lineBase(id)])];

/** The nearest of them that is painted in the atlases all creatures share (portraits, wandering figures): the creature itself when it is. */
const stagedArt = (id: string): string => pictured(id).find((one) => CREATURE_ART[one]) ?? id;

const presentFigure = (id: string): CreatureAnimations[] => (CREATURE_ART[id] ? [animationsOf(id, ...CREATURE_ART[id])] : []);

/** The figure in the creature's own atlas (creatureAtlases.ts), if it has one. */
function ownFigure(id: string): CreatureAnimations[] {
  const own = CREATURE_ATLASES[id];
  if (!own) return [];
  const projectile = CREATURES[id].shots > 0 ? (own.projectile ?? CREATURE_ART[lineBase(id)]?.[1]) : undefined;
  return [{ ...animationsOf(id, `creatures/${id}`, projectile), defend: `${id}_defend`, breath: `${id}_breath`, cast: `${id}_cast` }];
}

/**
 * The figures a creature may be drawn with, the best first: its own atlas, its present figure in the atlas of its
 * faction, then those of the creature of stage I of its direction, then those of the base of its line. The next one
 * stands in when a creature has none, or when the atlas of the one before cannot be loaded.
 */
export function creatureFigures(id: string): CreatureAnimations[] {
  if (!CREATURES[id]) return [];
  return pictured(id).flatMap((one) => [...ownFigure(one), ...presentFigure(one)]);
}

/** Painted battle animations of every creature, by creature id. */
export const CREATURE_ANIMATIONS: Record<string, CreatureAnimations> = Object.fromEntries(
  Object.keys(CREATURES).flatMap((id) => creatureFigures(id).slice(0, 1).map((figure) => [id, figure])),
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
 * A frame of one of our painted interface atlases (PaintedImage draws it):
 * `atlas` is its path under public/assets without the extension, `frame` the
 * frame name in that atlas (on whichever of its pages holds it).
 */
export interface AtlasRef {
  atlas: string;
  frame: string;
}

/** The portraits atlas (painted pictures, scripts/pack-art.mjs). */
const PORTRAITS_ATLAS = "portraits/portraits";
/**
 * The painted icons atlas (pictures packed by scripts/pack-art.mjs): spells, skills, artifacts, machines, objects,
 * towns, resources and the hero screen marks (primary skills, specialty kinds, empty paper-doll slots).
 */
export const PAINTED_ICONS_ATLAS = "icons/painted";

/** One frame per id: `<prefix><id>` of `atlas`. */
function painted(atlas: string, prefix: string, ids: string[]): Record<string, AtlasRef> {
  return Object.fromEntries(ids.map((id) => [id, { atlas, frame: `${prefix}${id}` }]));
}

/** Portraits of every creature (CREATURES id; one without a portrait of its own shows that of stagedArt) and every hero (HEROES id). */
export const PORTRAITS: { creatures: Record<string, AtlasRef>; heroes: Record<string, AtlasRef> } = {
  creatures: Object.fromEntries(Object.keys(CREATURES).map((id) => [id, { atlas: PORTRAITS_ATLAS, frame: `portrait_creature_${stagedArt(id)}` }])),
  heroes: painted(PORTRAITS_ATLAS, "portrait_hero_", Object.keys(HEROES)),
};

/** The emblem of every hero class (HERO_CLASSES id). */
export const CLASS_ICONS: Record<string, AtlasRef> = painted(PORTRAITS_ATLAS, "class_", Object.keys(HERO_CLASSES));

/**
 * A hero screen mark by its SPRITES key (`primaryAttack`, `slotHead`, `specialtySpell`, …): its frame
 * in the painted icons atlas (an unknown key gets an empty frame, drawn as an empty box).
 */
export function markIcon(key: string): AtlasRef {
  const name = SPRITES[key] ?? "";
  return { atlas: PAINTED_ICONS_ATLAS, frame: name.startsWith("icon_") ? name : "" };
}

/** The picture of every resource (RESOURCE_IDS): resource bar, costs, market, the badge over a pile on the map. */
export const RESOURCE_ICONS: Record<ResourceId, AtlasRef> = painted(PAINTED_ICONS_ATLAS, "icon_resource_", [...RESOURCE_IDS]) as Record<ResourceId, AtlasRef>;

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
  spells: painted(PAINTED_ICONS_ATLAS, "icon_spell_", Object.keys(SPELLS)),
  skills: painted(PAINTED_ICONS_ATLAS, "icon_skill_", Object.keys(SKILLS)),
  artifacts: painted(PAINTED_ICONS_ATLAS, "icon_artifact_", Object.keys(ARTIFACTS)),
  machines: painted(PAINTED_ICONS_ATLAS, "icon_machine_", Object.keys(WAR_MACHINES)),
  objects: painted(PAINTED_ICONS_ATLAS, "icon_object_", [...Object.keys(MAP_OBJECTS), "dwelling", "chest"]),
  towns: painted(PAINTED_ICONS_ATLAS, "icon_town_", Object.keys(FACTIONS)),
};

/** The icons of the heroes' titles (RANK_TITLES keys), in an atlas of their own (144 px: the choice window shows them large). */
export const RANK_ICONS_ATLAS = "icons/ranks";
export const RANK_ICONS: Record<string, AtlasRef> = painted(RANK_ICONS_ATLAS, "icon_rank_", Object.keys(RANK_TITLES));

/** The three medals of a won game (MEDAL_SCORES keys), 144 px like the titles, on a clear ground. */
export const MEDAL_ICONS: Record<Medal, AtlasRef> = painted("icons/medals", "medal_", Object.keys(MEDAL_SCORES)) as Record<Medal, AtlasRef>;

/** The hexes a stack can reach: darkened, on the grounds that are dark themselves lightened. */
const REACH_DARK = { color: 0x000000, alpha: 0.22 };
const REACH_LIGHT = { color: 0xdfe8c8, alpha: 0.13 };
export const reachFill = (terrain: TerrainId): { color: number; alpha: number } => (terrain === "swamp" || terrain === "lava" || terrain === "subterranean" ? REACH_LIGHT : REACH_DARK);

/** Painted hexes of the battlefield's relief: squares whose height is the hex's height. */
export const BATTLE_RELIEF_ATLAS = "battle/relief";
/**
 * The pictures of every kind of relief (BATTLE_RELIEF key): the variants for any ground, and the variants of a ground
 * that has its own.
 */
export const BATTLE_RELIEF_FRAMES: Record<string, { frames: readonly string[]; on?: Partial<Record<TerrainId, readonly string[]>> }> = {
  forest: { frames: ["forest_a", "forest_b"], on: { snow: ["forest_snow_a", "forest_snow_b"], swamp: ["forest_swamp_a", "forest_swamp_b"] } },
  hill: {
    frames: ["hill_grass"],
    on: { dirt: ["hill_dirt"], snow: ["hill_snow"], sand: ["hill_sand"], rough: ["hill_rough"], lava: ["hill_lava"], subterranean: ["hill_subterranean"] },
  },
  swamp: { frames: ["swamp_a", "swamp_b"] },
};

/** The picture of a kind of relief on a ground; `k` picks among its variants. */
export function battleReliefImage(kind: string, terrain: TerrainId, k = 0): AtlasRef {
  const art = BATTLE_RELIEF_FRAMES[kind];
  const frames = art?.on?.[terrain] ?? art?.frames ?? [];
  return { atlas: BATTLE_RELIEF_ATLAS, frame: frames[k % frames.length] ?? "" };
}

/**
 * The hero's banner on the battlefield: the pole with its fringe, the grey cloth that takes the player's colour (two
 * frames of one picture), and the icon of handing it over.
 */
export const BATTLE_BANNER_ATLAS = "battle/banner";
export const BANNER_FRAMES = { pole: "banner_pole", cloth: "banner_cloth" } as const;
export const BANNER_ICON: AtlasRef = { atlas: BATTLE_BANNER_ATLAS, frame: "banner_icon" };
/** The outline of the hexes a banner reaches: light dashes on a dark line. */
export const BANNER_OUTLINE_COLORS = { line: 0xfffbe8, edge: 0x120c06 } as const;

/** The town list picture of every faction (FACTIONS id): 2:1, it covers the whole list slot (PaintedCover). */
export const TOWN_LIST_PICS: Record<string, AtlasRef> = painted(PAINTED_ICONS_ATLAS, "list_town_", Object.keys(FACTIONS));

/** Battle spell targeting: valid hexes, the previewed hex and the units a cast reaches (placeholder colours). */
export const SPELL_TARGET_COLORS = { valid: 0x9b7bff, preview: 0xe6dcff, affected: 0xb48cff, effect: 0xc9a2ff } as const;

/** The stacks that help an aimed strike: the outline of their hexes and the arrowhead toward the target, on a dark edge that keeps them readable on every ground. */
export const STRIKE_HELPER_COLORS = { line: 0x5ff0d0, edge: 0x0d1f1b } as const;

/**
 * Zones of the enemy and the way of a move. Every mark differs in form too (render/battle/battleZones.ts): the zone is
 * hatched inside a saw-toothed line, a hex where a move is cut short has two bars, the way is dots, a stack that holds
 * a zone has a double line, and the hexes an enemy can get to have diamonds.
 */
export const BATTLE_ZONE_COLORS = { zone: 0xe59a7a, edge: 0x2a0f0a, cut: 0xffe0c8, path: 0xfff3c4, holder: 0xff8f5e, threat: 0xf0b8d8 } as const;

/**
 * An aimed strike (render/battle/battleAim.ts): the target with the arrow to it, other enemies hit (a dashed line), own
 * stacks hit (a full line and an exclamation mark), the places to strike from, and the dark edge of them all.
 */
export const BATTLE_AIM_COLORS = { target: 0xff5a3c, hit: 0xffb347, own: 0xe58cff, place: 0xfff3c4, edge: 0x1f0d08, closed: 0x8d8678 } as const;

/** The jets of a breath by its element (content/breathElements.ts), from the brightest colour to the darkest. */
export const BREATH_JET_COLORS: Record<string, readonly [number, number, number]> = {
  fire: [0xffe07a, 0xff7a1e, 0xd12a0c],
  ice: [0xf2fdff, 0x8fd8ff, 0x3f8fd0],
  acid: [0xe9ff8a, 0x8fd42a, 0x4f8a12],
};

/** What floats up over a stack hit by a breath or its fire: the damage, or that the element does nothing to it. */
export const BREATH_BADGE = { hurt: 0xffd0c0, immune: 0xd0d0d0 } as const;

/** The signs of the types of a strike as SVG paths in a box of 24 × 24, drawn by us: on the field and on the buttons. */
export const STRIKE_GLYPHS: Readonly<Record<AimedStrike | "creatureCast", string>> = {
  melee: "M21 3 L20 7.5 L11.8 15.7 L8.3 12.2 L16.5 4 Z M6.3 11.8 L12.2 17.7 L10.6 19.3 L8.6 17.3 L5.3 20.6 L3.4 18.7 L6.7 15.4 L4.7 13.4 Z",
  shoot: "M21 3 L19.6 10 L17.3 7.7 L8.4 16.6 L8.4 19 L4.6 22 L4.2 19.8 L2 19.4 L5 15.6 L7.4 15.6 L16.3 6.7 L14 4.4 Z",
  lineBreath: "M12 2 C13 6 18 8.5 18 14.5 C18 18.8 15.3 22 12 22 C8.7 22 6 18.8 6 15.5 C6 12.5 7.6 11.5 8 9 C9.6 10 10.2 11.2 10.3 12.6 C11.8 10.2 12.6 6.5 12 2 Z",
  creatureCast: "M12 2 L14.3 9.7 L22 12 L14.3 14.3 L12 22 L9.7 14.3 L2 12 L9.7 9.7 Z",
};

/** The badge of a stack on the battlefield: the plate of each side with its edge, the number, the level with the sign of the stage on their dark plate and the gem of a spell with its edge. */
export const BADGE_COLORS = { plates: [0x1d3f7a, 0x6e1f17], edge: 0xe9c46a, number: 0xfff6dc, mark: 0x160d06, level: 0xffffff, sign: 0xffd84a, spellEdge: 0x2a1840 } as const;

/** The words that float up over a stack: it has got the banner, or the banner has fallen. */
export const BANNER_TEXT_COLORS = { passed: 0xffe6a0, fallen: 0xffd0c0 } as const;

/** The tint that leaves a picture as it is painted. */
export const NO_TINT = 0xffffff;

/** Spell obstacles on the battlefield by obstacle kind. */
export const SPELL_OBSTACLE_COLORS: Record<string, number> = { fire: 0xff6a1a, breathFire: 0xff3d14, mine: 0x8e44ad, force: 0x6fc3ff, quicksand: 0xa0784a };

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
    villageHall: { frame: "order_villageHall", x: 330, y: 300, z: 3000 },
    townHall: { frame: "order_townHall", x: 330, y: 301, z: 3010 },
    cityHall: { frame: "order_cityHall", x: 330, y: 302, z: 3020 },
    capitol: { frame: "order_capitol", x: 330, y: 303, z: 3030 },
    fort: { frame: "order_fort", x: 250, y: 190, z: 1900 },
    citadel: { frame: "order_citadel", x: 250, y: 191, z: 1910 },
    castle: { frame: "order_castle", x: 250, y: 192, z: 1920 },
    tavern: { frame: "order_tavern", x: 650, y: 295, z: 2950 },
    marketplace: { frame: "order_marketplace", x: 485, y: 300, z: 3000 },
    resourceSilo: { frame: "order_resourceSilo", x: 560, y: 422, z: 4220 },
    blacksmith: { frame: "order_blacksmith", x: 580, y: 345, z: 3450 },
    mageGuild1: { frame: "order_mageGuild1", x: 870, y: 205, z: 2050 },
    mageGuild2: { frame: "order_mageGuild2", x: 870, y: 206, z: 2060 },
    mageGuild3: { frame: "order_mageGuild3", x: 870, y: 207, z: 2070 },
    mageGuild4: { frame: "order_mageGuild4", x: 870, y: 208, z: 2080 },
    dwelling1: { frame: "order_dwelling1", x: 420, y: 350, z: 3500 },
    dwelling1Upgrade1: { frame: "order_dwelling1Upgrade1", x: 420, y: 351, z: 3510 },
    dwelling1Upgrade2: { frame: "order_dwelling1Upgrade2", x: 420, y: 352, z: 3520 },
    dwelling1Upgrade3: { frame: "order_dwelling1Upgrade3", x: 420, y: 353, z: 3530 },
    dwelling2: { frame: "order_dwelling2", x: 150, y: 270, z: 2700 },
    dwelling2Upgrade1: { frame: "order_dwelling2Upgrade1", x: 150, y: 271, z: 2710 },
    dwelling2Upgrade2: { frame: "order_dwelling2Upgrade2", x: 150, y: 272, z: 2720 },
    dwelling2Upgrade3: { frame: "order_dwelling2Upgrade3", x: 150, y: 273, z: 2730 },
    dwelling3: { frame: "order_dwelling3", x: 735, y: 345, z: 3450 },
    dwelling3Upgrade1: { frame: "order_dwelling3Upgrade1", x: 735, y: 346, z: 3460 },
    dwelling3Upgrade2: { frame: "order_dwelling3Upgrade2", x: 735, y: 347, z: 3470 },
    dwelling3Upgrade3: { frame: "order_dwelling3Upgrade3", x: 735, y: 348, z: 3480 },
    dwelling4: { frame: "order_dwelling4", x: 248, y: 318, z: 3180 },
    dwelling4Upgrade1: { frame: "order_dwelling4Upgrade1", x: 248, y: 319, z: 3190 },
    dwelling4Upgrade2: { frame: "order_dwelling4Upgrade2", x: 248, y: 320, z: 3200 },
    dwelling4Upgrade3: { frame: "order_dwelling4Upgrade3", x: 248, y: 321, z: 3210 },
    dwelling5: { frame: "order_dwelling5", x: 800, y: 280, z: 2800 },
    dwelling5Upgrade1: { frame: "order_dwelling5Upgrade1", x: 800, y: 281, z: 2810 },
    dwelling5Upgrade2: { frame: "order_dwelling5Upgrade2", x: 800, y: 282, z: 2820 },
    dwelling5Upgrade3: { frame: "order_dwelling5Upgrade3", x: 800, y: 283, z: 2830 },
    dwelling6: { frame: "order_dwelling6", x: 565, y: 238, z: 2380 },
    dwelling6Upgrade1: { frame: "order_dwelling6Upgrade1", x: 565, y: 239, z: 2390 },
    dwelling6Upgrade2: { frame: "order_dwelling6Upgrade2", x: 565, y: 240, z: 2400 },
    dwelling6Upgrade3: { frame: "order_dwelling6Upgrade3", x: 565, y: 241, z: 2410 },
    dwelling7: { frame: "order_dwelling7", x: 715, y: 215, z: 2150 },
    dwelling7Upgrade1: { frame: "order_dwelling7Upgrade1", x: 715, y: 216, z: 2160 },
    dwelling7Upgrade2: { frame: "order_dwelling7Upgrade2", x: 715, y: 217, z: 2170 },
    dwelling7Upgrade3: { frame: "order_dwelling7Upgrade3", x: 715, y: 218, z: 2180 },
    drillYard: { frame: "order_drillYard", x: 700, y: 414, z: 4140 },
    knightsCourt: { frame: "order_knightsCourt", x: 420, y: 232, z: 2320 },
  },
  forest: {
    villageHall: { frame: "forest_villageHall", x: 400, y: 300, z: 3000 },
    townHall: { frame: "forest_townHall", x: 400, y: 301, z: 3010 },
    cityHall: { frame: "forest_cityHall", x: 400, y: 302, z: 3020 },
    capitol: { frame: "forest_capitol", x: 400, y: 303, z: 3030 },
    fort: { frame: "forest_fort", x: 250, y: 225, z: 2250 },
    citadel: { frame: "forest_citadel", x: 250, y: 226, z: 2260 },
    castle: { frame: "forest_castle", x: 250, y: 227, z: 2270 },
    tavern: { frame: "forest_tavern", x: 720, y: 300, z: 3000 },
    marketplace: { frame: "forest_marketplace", x: 520, y: 345, z: 3450 },
    resourceSilo: { frame: "forest_resourceSilo", x: 965, y: 330, z: 3300 },
    blacksmith: { frame: "forest_blacksmith", x: 640, y: 395, z: 3950 },
    mageGuild1: { frame: "forest_mageGuild1", x: 800, y: 215, z: 2150 },
    mageGuild2: { frame: "forest_mageGuild2", x: 800, y: 216, z: 2160 },
    mageGuild3: { frame: "forest_mageGuild3", x: 800, y: 217, z: 2170 },
    mageGuild4: { frame: "forest_mageGuild4", x: 800, y: 218, z: 2180 },
    mageGuild5: { frame: "forest_mageGuild5", x: 800, y: 219, z: 2190 },
    dwelling1: { frame: "forest_dwelling1", x: 205, y: 320, z: 3200 },
    dwelling1Upgrade1: { frame: "forest_dwelling1Upgrade1", x: 205, y: 321, z: 3210 },
    dwelling1Upgrade2: { frame: "forest_dwelling1Upgrade2", x: 205, y: 322, z: 3220 },
    dwelling1Upgrade3: { frame: "forest_dwelling1Upgrade3", x: 205, y: 323, z: 3230 },
    dwelling2: { frame: "forest_dwelling2", x: 115, y: 235, z: 2350 },
    dwelling2Upgrade1: { frame: "forest_dwelling2Upgrade1", x: 115, y: 236, z: 2360 },
    dwelling2Upgrade2: { frame: "forest_dwelling2Upgrade2", x: 115, y: 237, z: 2370 },
    dwelling2Upgrade3: { frame: "forest_dwelling2Upgrade3", x: 115, y: 238, z: 2380 },
    dwelling3: { frame: "forest_dwelling3", x: 110, y: 400, z: 4000 },
    dwelling3Upgrade1: { frame: "forest_dwelling3Upgrade1", x: 110, y: 401, z: 4010 },
    dwelling3Upgrade2: { frame: "forest_dwelling3Upgrade2", x: 110, y: 402, z: 4020 },
    dwelling3Upgrade3: { frame: "forest_dwelling3Upgrade3", x: 110, y: 403, z: 4030 },
    dwelling4: { frame: "forest_dwelling4", x: 900, y: 300, z: 3000 },
    dwelling4Upgrade1: { frame: "forest_dwelling4Upgrade1", x: 900, y: 301, z: 3010 },
    dwelling4Upgrade2: { frame: "forest_dwelling4Upgrade2", x: 900, y: 302, z: 3020 },
    dwelling4Upgrade3: { frame: "forest_dwelling4Upgrade3", x: 900, y: 303, z: 3030 },
    dwelling5: { frame: "forest_dwelling5", x: 330, y: 395, z: 3950 },
    dwelling5Upgrade1: { frame: "forest_dwelling5Upgrade1", x: 330, y: 396, z: 3960 },
    dwelling5Upgrade2: { frame: "forest_dwelling5Upgrade2", x: 330, y: 397, z: 3970 },
    dwelling5Upgrade3: { frame: "forest_dwelling5Upgrade3", x: 330, y: 398, z: 3980 },
    dwelling6: { frame: "forest_dwelling6", x: 640, y: 240, z: 2400 },
    dwelling6Upgrade1: { frame: "forest_dwelling6Upgrade1", x: 640, y: 241, z: 2410 },
    dwelling6Upgrade2: { frame: "forest_dwelling6Upgrade2", x: 640, y: 242, z: 2420 },
    dwelling6Upgrade3: { frame: "forest_dwelling6Upgrade3", x: 640, y: 243, z: 2430 },
    dwelling7: { frame: "forest_dwelling7", x: 770, y: 420, z: 4200 },
    dwelling7Upgrade1: { frame: "forest_dwelling7Upgrade1", x: 770, y: 421, z: 4210 },
    dwelling7Upgrade2: { frame: "forest_dwelling7Upgrade2", x: 770, y: 422, z: 4220 },
    dwelling7Upgrade3: { frame: "forest_dwelling7Upgrade3", x: 770, y: 423, z: 4230 },
    sanctuaryOfGrowth: { frame: "forest_sanctuaryOfGrowth", x: 500, y: 245, z: 2450 },
    springOfLuck: { frame: "forest_springOfLuck", x: 450, y: 422, z: 4220 },
  },
};

/** The construction-grid icon of every building, per faction (frames of the faction's town atlas). */
export const BUILDING_ICONS: Record<FactionId, Record<string, AtlasRef>> = Object.fromEntries(
  Object.entries(BUILDING_SPRITES).map(([faction, buildings]) => [
    faction,
    Object.fromEntries(Object.entries(buildings).map(([id, { frame }]) => [id, { atlas: `town/${faction}`, frame: `icon_building_${frame}` }])),
  ]),
);

/**
 * Town art per faction: `panorama` is the town atlas (path under public/assets without the
 * extension; its frame TOWN_PANORAMA_FRAME is the backdrop, anchored at its top left, and it holds
 * the BUILDING_SPRITES frames), `mapFrame` the town's frame in MAP_PAINTED_ATLAS, `flag` where the
 * owner's MAP_FLAG stands relative to the town's anchor (world px), `music` the town's own track in public/assets/music
 * (absent: the common town theme).
 */
export const TOWN_ART: Record<FactionId, { panorama: string; mapFrame: string; flag: { x: number; y: number }; music?: string }> = {
  order: { panorama: "town/order", mapFrame: "town_order", flag: { x: -TILE * 1.1, y: -6 }, music: "town-order" },
  forest: { panorama: "town/forest", mapFrame: "town_forest", flag: { x: -TILE * 1.1, y: -6 }, music: "town-forest" },
};

/** The backdrop frame of every town atlas. */
export const TOWN_PANORAMA_FRAME = "panorama";

/**
 * The atlases of the adventure map's figures: heroes (scripts/paint-heroes.mjs) and the animated pieces of
 * scripts/paint-map-objects.mjs (wandering monsters, the flag pole and cloth).
 */
export const HEROES_ATLAS = "heroes/heroes";
export const MAP_OBJECTS_ATLAS = "map-objects/map-objects";
/**
 * The painted stills of the adventure map: mines, resource piles, the campfire, visitable objects, dwellings,
 * artifacts, the chest and the towns; every frame `<x>` has its cast shadow `<x>_shadow`.
 */
export const MAP_PAINTED_ATLAS = "map/painted";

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

/** Every MAP_OBJECTS type: its frame in MAP_PAINTED_ATLAS (shadow `<frame>_shadow`). */
export const MAP_OBJECT_SPRITES: Record<string, string> = Object.fromEntries(Object.keys(MAP_OBJECTS).map((type) => [type, `object_${type}`]));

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

/** The owner's flag beside a dwelling, mine or town: the pole frame and the cloth animation (tinted), in MAP_OBJECTS_ATLAS. */
export const MAP_FLAG = { pole: "flag_pole", anim: "flag" } as const;

/** The wandering monster of every creature that is not summoned only: its idle loop in MAP_OBJECTS_ATLAS (shadow `monster_<id>_shadow`), or that of stagedArt. */
export const MONSTER_SPRITES: Record<string, string> = Object.fromEntries(
  Object.entries(CREATURES)
    .filter(([, c]) => !c.summonOnly)
    .map(([id]) => [id, `monster_${stagedArt(id)}_idle`]),
);

/** Banner color of each faction (town screen, faction badges). */
export const FACTION_COLORS: Record<FactionId, number> = {
  order: 0xd8b04a, // palette.mjs FACTION_COLORS.order
  forest: 0x4f8f3a, // palette.mjs FACTION_COLORS.forest
};

/** The frame of a SPRITES key (a hero's battlefield figure, a hero screen mark); any other name is itself. */
export function frame(name: string): string {
  return SPRITES[name] ?? name;
}

/** A resource pile on the map, by resource: its frame in MAP_PAINTED_ATLAS. */
export const PILE_SPRITES = Object.fromEntries(RESOURCE_IDS.map((r) => [r, `pile_${r}`])) as Record<ResourceId, string>;

/** A mine on the map, by resource (the sawmill, the quicksilver works…): its frame in MAP_PAINTED_ATLAS. */
export const MINE_SPRITES = Object.fromEntries(RESOURCE_IDS.map((r) => [r, `mine_${r}`])) as Record<ResourceId, string>;

/** The campfire on the map (MAP_PAINTED_ATLAS); the renderer makes it flicker. */
export const CAMPFIRE_SPRITE = "campfire";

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

/** Icons of the interface: beside the words of a window or a panel, the brighter ones of a toast and of the hero list, and on a light button. */
export const UI_ICON_COLORS = { title: 0xe9c46a, bright: 0xf2d68a, onLight: 0x2f1d0c } as const;

/** The region map: the ground of a region nobody has seen, and an owner's mark (nobody knows whose, and the edge of every mark). */
export const REGION_MAP_COLORS = { unseen: 0x5d5a55, unknownOwner: 0xe8e2d0, markEdge: 0x120b06 } as const;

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
