// The save-file schema: every type that GameState is made of, including a
// battle in progress. Everything here must stay plain JSON data (no classes,
// functions, Map/Set or cycles). Changing a persisted shape means bumping
// SAVE_VERSION and adding a migration in game/save.ts.

export interface Point {
  x: number;
  y: number;
}

export type TerrainId = "grass" | "dirt" | "sand" | "rough" | "snow" | "swamp" | "water" | "lava" | "subterranean";

export type ResourceId = "gold" | "wood" | "ore" | "crystal" | "gems" | "sulfur" | "mercury";

export type Resources = Record<ResourceId, number>;

/** Creature level, 1 (weakest) … 7. */
export type Tier = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Road surface; each kind has its own step cost (config ROAD_COST). */
export type RoadKind = "dirt" | "gravel" | "cobblestone";

export interface Tile {
  terrain: TerrainId;
  /** Road surface on this tile, or null when there is no road. */
  road: RoadKind | null;
  /** Visual variant (0..n), chosen at generation time. */
  variant: number;
}

export interface GameMap {
  width: number;
  height: number;
  /** Row-major: index = y * width + x. */
  tiles: Tile[];
}

interface ObjectBase {
  id: number;
  /** For multi-tile objects this is the entrance (visitable) tile. */
  x: number;
  y: number;
}

export interface TownObject extends ObjectBase {
  kind: "town";
  name: string;
  owner: number | null;
}

export interface MineObject extends ObjectBase {
  kind: "mine";
  resource: ResourceId;
  owner: number | null;
}

/** A pile of resources lying on the map; disappears when picked up. */
export interface PileObject extends ObjectBase {
  kind: "pile";
  resource: ResourceId;
  amount: number;
}

/** Treasure chest: the hero chooses gold or experience. */
export interface ChestObject extends ObjectBase {
  kind: "chest";
  gold: number;
  exp: number;
}

export interface CampfireObject extends ObjectBase {
  kind: "campfire";
  gold: number;
  resource: ResourceId;
  amount: number;
}

/** A neutral creature stack. Blocks its tile and guards the 8 tiles around it. */
export interface MonsterObject extends ObjectBase {
  kind: "monster";
  creature: string;
  count: number;
}

/**
 * Impassable scenery: trees and rocks on one tile, or big relief (mountains,
 * hills, craters) over w×h tiles, with (x, y) its bottom-left tile.
 */
export interface ObstacleObject extends ObjectBase {
  kind: "obstacle";
  sprites: string[];
  w?: number;
  h?: number;
}

/** Passable scenery: bushes, stumps. */
export interface DecorObject extends ObjectBase {
  kind: "decor";
  sprite: string;
}

export type MapObject =
  | TownObject
  | MineObject
  | PileObject
  | ChestObject
  | CampfireObject
  | MonsterObject
  | ObstacleObject
  | DecorObject;

export type MapObjectKind = MapObject["kind"];

export interface ArmySlot {
  creature: string;
  count: number;
}

export interface Hero {
  id: number;
  name: string;
  owner: number;
  x: number;
  y: number;
  /** Movement points left today. */
  mp: number;
  /** Movement points at the start of a day. */
  maxMp: number;
  level: number;
  exp: number;
  sprite: string;
  army: ArmySlot[];
  /** Planned route, excluding the hero's own tile. Empty = no route. */
  path: Point[];
  /** Asleep heroes are skipped by "next hero" until woken. */
  asleep?: boolean;
}

/** Player identity; its look (hex color) and name live in render/ and i18n/. */
export type PlayerColor = "blue" | "red" | "green" | "orange" | "purple" | "teal" | "pink" | "tan";

export interface Player {
  id: number;
  color: PlayerColor;
  isHuman: boolean;
  resources: Resources;
  /** Fog of war, row-major like tiles: 1 = explored. */
  explored: number[];
}

// ---------------------------------------------------------------------------
// Battle in progress (hex field)

export type Hex = Point;
export type Side = 0 | 1;

export interface BattleUnit {
  id: number;
  /** 0 = the hero's army (attacker, left), 1 = the neutral stack (right). */
  side: Side;
  creature: string;
  count: number;
  initialCount: number;
  /** Hit points left on the top creature of the stack. */
  hp: number;
  x: number;
  y: number;
  shots: number;
  /** Counter-attacks left this round. */
  retaliations: number;
  defending: boolean;
  waited: boolean;
  /** Index in the hero's army (side 0), to write the result back. */
  slot: number;
}

export interface BattleState {
  heroId: number;
  monsterId: number;
  terrain: TerrainId;
  width: number;
  height: number;
  units: BattleUnit[];
  /** Impassable hexes (indices). */
  obstacles: number[];
  round: number;
  /** Units still to act this round, in order. */
  queue: number[];
  /** Units that chose to wait: they act after the queue, in the order they waited. */
  waitQueue: number[];
  activeId: number;
  rngState: number;
  winner: Side | null;
}

// ---------------------------------------------------------------------------
// Whole game

/** Current save schema version. Bump it with every persisted shape change and add a migration in game/save.ts. */
export const SAVE_VERSION = 4;

export interface GameState {
  version: typeof SAVE_VERSION;
  seed: number;
  map: GameMap;
  objects: MapObject[];
  heroes: Hero[];
  players: Player[];
  /** 0-based count of elapsed days. */
  day: number;
  currentPlayer: number;
  nextId: number;
  /** The tactical battle being fought, if any. */
  battle: BattleState | null;
  /** RNG state for all non-battle randomness, advanced by rollState() (core/rng.ts). */
  rngState: number;
  /** Whether debug (cheat) commands are accepted; set at creation, saved, never changed by a command. */
  cheats: boolean;
}
