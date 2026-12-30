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
  /** The town's faction (a key of FACTIONS). */
  faction: string;
  /** Building ids (keys of TOWN_BUILDINGS[faction]) in the order they were built; replaced chain steps stay listed. */
  built: string[];
  /** A building was ordered in this town today (one per day; cleared at the next day start). */
  builtToday: boolean;
  /** Creatures for hire per tier (index tier − 1), one stock shared by the basic creature and every variant of its upgrade. */
  available: number[];
  /** The garrison row (at most MAX_ARMY_SLOTS stacks); empty while a garrison hero holds it. */
  garrison: ArmySlot[];
  /** The hero inside the town leading the garrison, or null. */
  garrisonHeroId: number | null;
  /** The hero standing at the town's entrance, or null. */
  visitingHeroId: number | null;
  /** Mage guild: one spell list per built guild level. */
  guild: string[][];
  /** Heroes that took this town's once-only visit bonuses. */
  visitedBy: number[];
}

export interface MineObject extends ObjectBase {
  kind: "mine";
  resource: ResourceId;
  owner: number | null;
  /** The AI value of its first guard (docs/mechanics/map-generator.md#guards-of-mines): the guard of an ownerless mine comes back by it. No field: the mine never gets one again. */
  guardTotal?: number;
}

/** A pile of resources lying on the map; disappears when picked up. */
export interface PileObject extends ObjectBase {
  kind: "pile";
  resource: ResourceId;
  amount: number;
}

/**
 * Treasure chest: the hero chooses gold or experience, or, when `artifact` (an ARTIFACTS id) is set, takes
 * that artifact without a choice (docs/mechanics/map-artifacts.md#what-we-adopt).
 */
export interface ChestObject extends ObjectBase {
  kind: "chest";
  gold: number;
  exp: number;
  artifact?: string;
}

export interface CampfireObject extends ObjectBase {
  kind: "campfire";
  gold: number;
  resource: ResourceId;
  amount: number;
}

/**
 * How readily a wandering stack avoids a fight: each disposition is a range of
 * moods the stack's reaction is drawn from
 * (docs/mechanics/neutral-creatures.md#what-we-adopt).
 */
export type NeutralDisposition = "compliant" | "friendly" | "aggressive" | "hostile" | "savage";

/** Every disposition, from the most willing to join to the most warlike. */
export const NEUTRAL_DISPOSITIONS: readonly NeutralDisposition[] = ["compliant", "friendly", "aggressive", "hostile", "savage"];

/** What a wandering stack does when a hero comes at it. `cost` is the gold asked for joining. */
export type NeutralReaction = { kind: "fight" } | { kind: "join" } | { kind: "joinForGold"; cost: number } | { kind: "flee" };

/** A neutral creature stack. Blocks its tile and guards the 8 tiles around it. */
export interface MonsterObject extends ObjectBase {
  kind: "monster";
  creature: string;
  count: number;
  /** The way to a creature of stage II or later, as in ArmySlot; the stack fights and joins with it. */
  path?: string[];
  disposition: NeutralDisposition;
  /** The stack fights instead of fleeing. */
  neverFlees?: boolean;
  /** The stack does not grow at the start of a week. */
  noGrowth?: boolean;
  /** The reaction drawn for a hero today: it waits for that hero's decision. */
  pendingReaction: { heroId: number; day: number; reaction: NeutralReaction } | null;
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

/**
 * A map object a hero visits for a reward (docs/mechanics/map-objects.md#what-we-adopt). `type` is a key of
 * MAP_OBJECTS (a VisitableType, validated by content). What the object keeps for its visit rule: `visitedBy`
 * the heroes that used it (oncePerHero; the player ids for oncePerPlayer), `visitedWeek` the week index
 * (day / days per week) it last yielded (oncePerWeek), `ownerPlayer` the last player that used it. Data
 * rolled at creation or at the first visit: `skill` (a SkillId the object teaches), `spell` (a SpellId) and
 * `level` (a spell shrine's spell level, or the index + 1 of a tree's fee among its fee options),
 * `prisonHero` (a HeroDef id held prisoner) and `prisonExp` (the experience it brings).
 */
export interface VisitableObject extends ObjectBase {
  kind: "visitable";
  type: string;
  visitedBy: number[];
  visitedWeek?: number;
  ownerPlayer?: number | null;
  skill?: string;
  spell?: string;
  prisonHero?: string;
  prisonExp?: number;
  level?: 1 | 2 | 3;
}

/**
 * A creature dwelling outside a town (docs/mechanics/creature-dwellings.md#what-we-adopt): `creature` is the one
 * basic creature id it houses, `owner` the player that flagged it, `available` the creatures for hire this week
 * (reset to the creature's weekly growth at every week start, never accumulated), `guard` the stack that must be
 * beaten before a hero of another player may take it (absent or empty: none).
 */
export interface DwellingObject extends ObjectBase {
  kind: "dwelling";
  creature: string;
  owner: number | null;
  available: number;
  guard?: ArmySlot[];
}

/**
 * An artifact lying on the map (an ARTIFACTS id); a hero that steps on it takes it. `guard` is the stack that
 * must be beaten first (absent or empty: none) (docs/mechanics/map-artifacts.md#what-we-adopt).
 */
export interface ArtifactObject extends ObjectBase {
  kind: "artifact";
  artifact: string;
  guard?: ArmySlot[];
}

export type MapObject =
  | TownObject
  | MineObject
  | PileObject
  | ChestObject
  | CampfireObject
  | MonsterObject
  | ObstacleObject
  | DecorObject
  | VisitableObject
  | DwellingObject
  | ArtifactObject;

export type MapObjectKind = MapObject["kind"];

export interface ArmySlot {
  creature: string;
  count: number;
  /** Stack experience, a whole number (docs/mechanics/creature-growth-paths.md); no field means 0, and 0 is never written. Stacks are made and merged by core/army.ts alone. */
  exp?: number;
  /** The creatures of the stages before the present one, from stage I on, in order; no field for a base creature and for stage I. */
  path?: string[];
}

// ---------------------------------------------------------------------------
// Bonuses: every modifier of a hero or a battle unit (docs/mechanics/bonus-system.md).
// Timed bonuses are stored on heroes and battle units, so the shapes are persisted.

/** What a bonus changes. A subtype narrows some types (a school, a resource, a spell, a skill). */
export type BonusType =
  | "attack"
  | "defense"
  | "spellPower"
  | "knowledge"
  | "speed"
  | "hp"
  | "morale"
  | "luck"
  | "manaMax"
  | "manaMaxPercent"
  | "manaRegen"
  | "movementLand"
  | "movementLandPercent"
  | "movementSea"
  | "magicResistance"
  | "spellDamagePercent"
  | "meleeDamagePercent"
  | "rangedDamagePercent"
  | "damageReductionPercent"
  | "schoolLevel"
  | "spellCostReduction"
  | "spellDuration"
  | "scoutingRadius"
  | "experiencePercent"
  | "goldPerDay"
  | "resourcePerDay"
  | "necromancyPercent"
  | "eagleEyeChance"
  | "surrenderCostPercent"
  | "neutralJoin"
  | "terrainPenaltyReduction"
  | "tacticsColumns"
  | "firstAidHeal"
  | "artilleryControl"
  | "ballisticsControl"
  | "immunity"
  | "skillEffectPercent"
  | "spellSpecialtyPercent"
  | "learnSpellLevel"
  | "eagleEyeSpellLevel"
  | "scholarSpellLevel"
  | "moraleMinimum"
  | "resourcePerWeek"
  | "terrainPenaltyRemoval"
  // Battle-spell types (docs/mechanics/battle-spells.md#bonus-types-proposed-by-the-spell-briefs,
  // docs/mechanics/battle-spells-earth.md#what-we-change-and-why).
  | "meleeAttack"
  | "rangedAttack"
  | "spellSchoolProtectionPercent"
  | "strikeDamageReductionPercent"
  | "retaliationsPerRound"
  | "spellReflectChance"
  | "meleeDamageReflectPercent"
  | "damageRoll"
  | "defenseToAttackPercent"
  | "attackAgainstClass"
  | "spellLevelImmunity"
  // A spell's hold on a battle unit (docs/mechanics/battle-spells.md#control): subtype = the control mode
  // (berserk-, hypnotize-, blind-, forgetful-like; "<mode>:melee" for the forgetful melee share; "lifetime"
  // for a copy's lifetime), value = the mode's number (blind: the retaliation percent, forgetful: the
  // shot or melee percent). Read from BattleUnit.effects by battle/spells.ts, not a unit total.
  | "control"
  // Adventure-spell states of a hero (docs/mechanics/adventure-spells.md#content-tables): `disguised` —
  // value 1–3, what an enemy view of the army shows; `flight` and `waterWalking` — value = the step price
  // percent over water and obstacles (flight) or water (waterWalking); a positive total means the mode is on.
  | "disguised"
  | "flight"
  | "waterWalking";

/** Every bonus type, as a registry (the type-literal check compares it with event names). */
export const BONUS_TYPES: Record<BonusType, true> = {
  attack: true,
  defense: true,
  spellPower: true,
  knowledge: true,
  speed: true,
  hp: true,
  morale: true,
  luck: true,
  manaMax: true,
  manaMaxPercent: true,
  manaRegen: true,
  movementLand: true,
  movementLandPercent: true,
  movementSea: true,
  magicResistance: true,
  spellDamagePercent: true,
  meleeDamagePercent: true,
  rangedDamagePercent: true,
  damageReductionPercent: true,
  schoolLevel: true,
  spellCostReduction: true,
  spellDuration: true,
  scoutingRadius: true,
  experiencePercent: true,
  goldPerDay: true,
  resourcePerDay: true,
  necromancyPercent: true,
  eagleEyeChance: true,
  surrenderCostPercent: true,
  neutralJoin: true,
  terrainPenaltyReduction: true,
  tacticsColumns: true,
  firstAidHeal: true,
  artilleryControl: true,
  ballisticsControl: true,
  immunity: true,
  skillEffectPercent: true,
  spellSpecialtyPercent: true,
  learnSpellLevel: true,
  eagleEyeSpellLevel: true,
  scholarSpellLevel: true,
  moraleMinimum: true,
  resourcePerWeek: true,
  terrainPenaltyRemoval: true,
  meleeAttack: true,
  rangedAttack: true,
  spellSchoolProtectionPercent: true,
  strikeDamageReductionPercent: true,
  retaliationsPerRound: true,
  spellReflectChance: true,
  meleeDamageReflectPercent: true,
  damageRoll: true,
  defenseToAttackPercent: true,
  attackAgainstClass: true,
  spellLevelImmunity: true,
  control: true,
  disguised: true,
  flight: true,
  waterWalking: true,
};

/**
 * What an adventure reveal shows its player (docs/mechanics/adventure-spells.md#content-tables):
 * exact sizes of wandering stacks near a hero, or map things of one kind beyond the fog.
 */
export type RevealKind = "stackCounts" | "artifacts" | "heroes" | "towns" | "resources" | "mines" | "terrain";

/**
 * One reveal a player holds: its kind and the last day it lasts; a stack-size reveal also names the
 * hero it surrounds and its radius in tiles (docs/mechanics/adventure-spells.md#what-we-adopt).
 */
export interface Reveal {
  kind: RevealKind;
  until: number;
  heroId?: number;
  radius?: number;
}

/** The four schools of magic (docs/mechanics/spell-book.md#what-we-adopt). */
export type School = "air" | "earth" | "fire" | "water";

/** Where a bonus comes from; bonuses with the same source, type and subtype do not stack. */
export interface BonusSource {
  kind: "skill" | "artifact" | "specialty" | "spell" | "building" | "terrain" | "object" | "creature" | "hero" | "faction" | "ability" | "captivity" | "errand" | "rank" | "level" | "bond" | "banner" | "breath";
  id: string;
}

export type BonusDuration =
  | { kind: "permanent" }
  | { kind: "rounds"; rounds: number }
  | { kind: "untilNextBattle" }
  /** Until the turn of the stack that carries it ends (a lost turn ends too, waiting does not). */
  | { kind: "untilOwnTurnEnd" }
  | { kind: "untilEndOfBattle" }
  | { kind: "untilEndOfDay" }
  | { kind: "untilEndOfWeek" }
  /** Counted down at every day start: given on day d it is over when the day is d + days. */
  | { kind: "days"; days: number };

/** Who a bonus reaches; every field that is set must match. Content ids are plain strings here. */
export interface BonusLimiter {
  side?: "own" | "enemy";
  tier?: Tier[];
  creature?: string[];
  faction?: string[];
  terrain?: TerrainId[];
  ranged?: boolean;
  living?: boolean;
  siegeDefender?: boolean;
  /**
   * Only units within `hexes` of the unit the bonus comes from, the nearest hexes of both counted; `self`: that unit
   * itself too. For bonuses that come from a unit on the battlefield (an ability, the banner).
   */
  radius?: { hexes: number; self: boolean };
}

/** A bonus as content tables write it; the collector adds the source. */
export interface BonusSpec {
  type: BonusType;
  subtype?: string;
  value: number;
  /** base: a starting value; percent: points of the base; add: a flat amount after the percent step. */
  mode: "add" | "percent" | "base";
  duration: BonusDuration;
  limiter?: BonusLimiter;
}

export interface Bonus extends BonusSpec {
  source: BonusSource;
}

/** A hero's four primary skills. */
export interface PrimarySkills {
  attack: number;
  defense: number;
  power: number;
  knowledge: number;
}

/** One secondary skill a level-up offers: the skill id (a SkillId) and the level it would reach. */
export type SkillOffer = { skill: string; level: 1 | 2 | 3 };

/**
 * A visit waiting for the player's choice (a visitable object's option, a treasure chest's
 * gold or experience): the object, how many options it offers (choices 0 … options − 1) and whether it
 * may be declined (choice null).
 */
export type PendingVisit = { objectId: number; options: number; declinable: boolean };

/** A level-up waiting for the player's skill choice: the level reached, the primary skill it raised, the offers (0–2). */
export type LevelUpOffer = { level: number; primary: keyof PrimarySkills; skills: SkillOffer[] };

/** The 19 places of a hero's paper doll, in the order the doll lists them (docs/mechanics/artifacts.md#shapes). */
export type SlotId =
  | "head"
  | "neck"
  | "shoulders"
  | "torso"
  | "rightHand"
  | "leftHand"
  | "ring1"
  | "ring2"
  | "feet"
  | "misc1"
  | "misc2"
  | "misc3"
  | "misc4"
  | "misc5"
  | "ballista"
  | "ammoCart"
  | "firstAidTent"
  | "catapult"
  | "spellbook";

/** Every slot, in doll order; the first free fitting slot of a kind is the first one in this list. */
export const SLOT_IDS: SlotId[] = [
  "head",
  "neck",
  "shoulders",
  "torso",
  "rightHand",
  "leftHand",
  "ring1",
  "ring2",
  "feet",
  "misc1",
  "misc2",
  "misc3",
  "misc4",
  "misc5",
  "ballista",
  "ammoCart",
  "firstAidTent",
  "catapult",
  "spellbook",
];

/** What a hero carries: artifact ids on the doll, the slots held by an assembled combination, and the unlimited backpack. */
export interface HeroArtifacts {
  equipped: Partial<Record<SlotId, string>>;
  /** Slots occupied by an assembled combination's other parts: nothing can be put there. */
  locked: SlotId[];
  backpack: string[];
}

export interface Hero {
  id: number;
  name: string;
  owner: number;
  /** Key of HERO_CLASSES. */
  classId: string;
  /** Key of HEROES. */
  defId: string;
  /** The hero's own primary skills (bonuses come on top, through the bonus system). */
  primary: PrimarySkills;
  /** Secondary skills in the order learnt; ids are SkillId values. */
  skills: { id: string; level: 1 | 2 | 3 }[];
  /**
   * The titles the hero has picked, in the order of picking; ids are RANK_TITLES keys. A title that still waits is not
   * stored: pendingRank (hero/ranks.ts) reads it from the level, the class, these ids and the waiting level-ups.
   */
  ranks: string[];
  /** Timed bonuses (object visits, adventure spells). */
  effects: Bonus[];
  /** The paper doll and the backpack. */
  artifacts: HeroArtifacts;
  /** Spell points left; may stand above the maximum after a doubling source. */
  mana: number;
  /** Level-ups waiting for a skill choice, oldest first (a pending decision: the hero's other commands wait). */
  levelUps: LevelUpOffer[];
  /** A visit waiting for the player's choice (a pending decision: the hero's other commands wait), or null. */
  pendingVisit: PendingVisit | null;
  /** Level at which Wisdom was last offered (0: never); drives the Wisdom guarantee. */
  lastWisdomOffer: number;
  /** Level at which a school of magic was last offered (0: never); drives the magic-school guarantee. */
  lastSchoolOffer: number;
  /** Spells in the hero's book, in the order learned; ids are SpellId values. */
  spells: string[];
  /** Adventure casts of each spell today (spells with a daily limit); emptied when the hero's day starts. */
  spellUsesToday: Record<string, number>;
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

/** Every player colour, in seating order. */
export const PLAYER_COLOR_IDS: readonly PlayerColor[] = ["blue", "red", "green", "orange", "purple", "teal", "pink", "tan"];

/** Size of a generated map (docs/mechanics/map-generator.md#what-we-adopt); its tiles are config MAP_SIZE_TILES. */
export type MapSize = "S" | "M" | "L";

/** How much a hero meets on a map, from the least to the most (docs/mechanics/map-generator.md#density-of-the-map); the numbers are config MAP_DENSITY. */
export const MAP_DENSITIES = ["veryRare", "rare", "normal", "often", "veryOften"] as const;
export type MapDensity = (typeof MAP_DENSITIES)[number];

/** Game difficulty, 0 (easiest) … 4; 1 is normal. */
export type Difficulty = 0 | 1 | 2 | 3 | 4;

export interface Player {
  id: number;
  color: PlayerColor;
  isHuman: boolean;
  resources: Resources;
  /** Fog of war, row-major like tiles: 1 = explored. */
  explored: number[];
  /** The player's faction (a key of FACTIONS). */
  faction: string;
  /** The heroes offered in the player's tavern: a HeroDef id per place, or null for an empty place. */
  tavern: (string | null)[];
  /**
   * Per tavern place, parallel to `tavern`: true when the place was refilled
   * after a hire during the week (its hero brings a one-creature army), false
   * for a week-start or new-game candidate. docs/mechanics/tavern.md#content-tables
   */
  tavernRefill: boolean[];
  /**
   * Per tavern place, parallel to `tavern`: how a hero that came back took it, or null for a drawn candidate
   * or an empty place. docs/mechanics/captivity.md#formula
   */
  tavernMarks: (TavernMark | null)[];
  /** The week (0 for the first) in which letting a captive go last raised this player's heroes' morale, or null. */
  mercyWeek: number | null;
  /**
   * The player's errand board, one for all its towns with a tavern: up to ERRAND_OFFERS places, null where the offer
   * was taken. docs/mechanics/errands.md#what-we-adopt
   */
  errands: (ErrandOffer | null)[];
  /** The chain in progress and the step to do next (0-based), or null: set when a hero is sent on a chain's first step. */
  errandChain: { errand: string; step: number } | null;
  /** The chains the player has completed: each is offered once per game. */
  errandChainsDone: string[];
  /** Reveals of the player's adventure spells still running (dropped at the day start after `until`). */
  revealed: Reveal[];
  /** Whether the player is out of the game (docs/mechanics/victory-loss.md#what-we-adopt); false at creation. */
  eliminated: boolean;
  /**
   * Day starts spent without a town since the player lost its last one: 0 at the loss, null while it holds
   * a town; the player is defeated at TOWNLESS_DAYS (docs/mechanics/victory-loss.md#what-we-adopt).
   */
  daysWithoutTown: number | null;
  /**
   * The stacks the player has replenished since the last day start, which drops the field, as they were right after it
   * (stackMark); absent for none. The computer player replenishes each once a turn. docs/mechanics/adventure-ai.md#growth-of-stacks
   */
  replenished?: string[];
}

/** How hard an errand (or a step of a chain) is: it sets the chance, the experience and the size of the reward. */
export type ErrandDifficulty = "easy" | "medium" | "hard";

/** One offer of an errand board: an ERRANDS id, and the 0-based step of a chain (null for a single errand). */
export interface ErrandOffer {
  errand: string;
  step: number | null;
}

/** A tavern place taken by a hero that came back: freed, escaped, or after leaving a battle. */
export interface TavernMark {
  /** The day the hero took the place. */
  day: number;
  /** Whether hiring it costs nothing. */
  free: boolean;
  /** Whether the player's turn of that day was already over: the place then lives through the coming week start. */
  turnOver: boolean;
}

/** A hero held by the player that beat it (docs/mechanics/captivity.md): `hero.owner` stays its former owner. */
export interface Captive {
  /** The hero as it was: no army, no timed effects, no route. */
  hero: Hero;
  /** The player that holds it. */
  holder: number;
  /** The holder's town it is kept in (a map object id). */
  townId: number;
  /** The day of the battle it was lost in. */
  capturedDay: number;
  /** The first day the holder may take it into service (anew after a change of holder). */
  serviceDay: number;
  /** The day it escapes, counted from the battle whatever happens to its holder. */
  escapeDay: number;
  ransomAllowed: boolean;
  /** The definition id of the hero that beat it, or null for a garrison without a hero. */
  capturedBy: string | null;
}

/** A hero away from the map on a task for some days; it still counts as its player's hero. */
export interface Absence {
  hero: Hero;
  owner: number;
  errand: string;
  step: number | null;
  townId: number;
  returnDay: number;
}

/** A hero not on the map, who may be offered in a tavern: its definition, and its saved state once it has played. */
export interface HeroPoolEntry {
  defId: string;
  saved?: Hero;
}

// ---------------------------------------------------------------------------
// Battle in progress (hex field)

export type Hex = Point;
export type Side = 0 | 1;

export interface BattleUnit {
  id: number;
  /** 0 = the attacker (left), 1 = the defender (right). */
  side: Side;
  creature: string;
  count: number;
  initialCount: number;
  /** Hit points left on the top creature of the stack. */
  hp: number;
  /** The head hex; a two-hex unit also occupies its tail hex (core/hex.ts tailHex). */
  x: number;
  y: number;
  /** Hexes the unit occupies: 1, or 2 for a large creature (CreatureDef.size). */
  size: 1 | 2;
  /** The side of the field the unit looks toward: 1 = the right edge, 0 = the left edge. A new unit looks at the enemy (1 − side). */
  facing: Side;
  shots: number;
  /** Counter-attacks left this round. */
  retaliationsLeft: number;
  /** Casts left in this battle (a spellcaster creature); 0 for others. */
  castsLeft: number;
  /** Breaths along a line left in this battle; absent = the full supply (the `uses` of lineBreath). */
  breathsLeft?: number;
  /** Burning ground has hurt the stack in its present turn, so it does not hurt it again before the turn ends. */
  burnt?: boolean;
  /** War-machine id, or null for a creature stack. */
  machine: string | null;
  /** Raised or summoned during the battle (not from an army slot). */
  summoned: boolean;
  /** The unit already had its good-morale extra action this round. */
  goodMoraleUsed: boolean;
  defending: boolean;
  waited: boolean;
  /**
   * Where the stack came from, to write the result back: the index in its hero's army (ownerHeroId set)
   * or in the defending town's garrison (a garrison unit); -1 for a wandering stack's part and a summoned stack.
   */
  slot: number;
  /** The hero whose army[slot] the unit came from; null for a wandering stack's part, a town garrison unit, a war machine or a summoned unit. */
  ownerHeroId: number | null;
  /** Timed bonuses on this stack (battle spells). */
  effects: Bonus[];
  /** Id of the unit whose binding holds this one in place (it cannot move while the binder lives and stays put). */
  boundBy?: number;
  /** The stack already rose again once this battle (rebirth). */
  reborn?: boolean;
  /** Revivals left this battle (reviveAlly); absent = the creature's `casts` parameter. */
  revivesLeft?: number;
  /**
   * The lowest count the stack had before a temporary raise this battle; at the battle's end the
   * count drops to it (docs/mechanics/battle-spells-earth.md#what-we-change-and-why).
   */
  lowestCount?: number;
  /** A copy made by a clone spell: the id of the unit it copies (removed at the battle's end, like a summoned stack). */
  cloneOf?: number;
  /** The stack experience it came with from its army slot; no field means 0. A battle does not change it: the gain comes with the result. */
  exp?: number;
  /** The path it came with from its army slot; its traits act beside the abilities of the creature (content/stages.ts stackDef). */
  path?: string[];
  /** The stack was sacrificed: it left no body, so nothing raises it. */
  noCorpse?: boolean;
}

/**
 * An obstacle a spell put on one hex (docs/mechanics/battle-spells.md#obstacles). `obstacle` is the
 * effect's obstacle kind, `side` the caster's side, `roundsLeft` null = no round limit; `spell` the spell
 * that made it, `damage` the caster's raw damage per touch (0 when it deals none; the target's own factors
 * apply when it is touched), `revealed` whether a hidden kind was touched and shown to both sides.
 * The fire of a breath along a line names its `element` and the breather `unitId` instead of a spell
 * (docs/mechanics/line-breath.md#the-burning-ground).
 */
export interface SpellObstacle {
  hex: number;
  obstacle: string;
  side: Side;
  roundsLeft: number | null;
  spell?: string;
  element?: string;
  unitId?: number;
  damage: number;
  revealed: boolean;
}

/**
 * The banner of a side led by a hero (docs/mechanics/battle-banner.md): the unit that carries it, whether it has fallen
 * (for good), and whether the side may still hand it over (until its first other action of the fight).
 */
export interface BannerState {
  unitId: number;
  fallen: boolean;
  passable: boolean;
}

/**
 * One side of a battle (index = Side; 0 attacks from the left, 1 defends on the right).
 * docs/mechanics/battle-heroes.md#what-we-adopt
 */
export interface BattleSideState {
  /** The side's player id; null for a wandering stack or a neutral town. */
  owner: number | null;
  /** The hero leading the side, or null. */
  heroId: number | null;
  /** The wandering stack (map object id) the side fights for, or null. */
  monsterId: number | null;
  /** The town (map object id) the defending side holds in a town battle, or null. */
  townId: number | null;
  /** The side's hero already cast this round (one hero cast per round; reset at every round start). */
  castThisRound: boolean;
  /** Spell ids the side's hero cast in this battle, in cast order (read by Eagle Eye after the battle). */
  spellsCast: string[];
  /** Columns from the side's own edge where it may place its stacks in the tactics phase; 0 without that right. */
  tacticsColumns: number;
  /** Side-wide bonuses for the side's units for the whole battle (a town's defence buildings), fixed at the start. */
  bonuses: Bonus[];
  /** The guarded dwelling or map artifact (map object id) the defending side holds in a guard battle, or null. */
  guardObjectId: number | null;
  /** How the side left the battle (retreat or surrender); null while it fights or when it fought to the end. */
  exit: { kind: "retreat" } | { kind: "surrender"; cost: number } | null;
  /** The side's banner; null without a hero, and in a battle saved before there were banners. */
  banner: BannerState | null;
}

/** The id of a wall segment of a battle's siege layout (layouts are data: not a closed union). */
export type WallSegmentId = string;

/**
 * The fortifications of a siege battle (docs/mechanics/siege.md#what-we-adopt): the wall segments
 * and the gate with their hexes (field indices) and hit points, the arrow towers (no hex and no
 * turn of their own; dead at hp 0) and the moat hexes. Built from a layout by battle/siege.ts.
 */
export interface SiegeState {
  walls: { id: WallSegmentId; hexes: number[]; hp: number; maxHp: number }[];
  gate: { hexes: number[]; hp: number; maxHp: number };
  towers: { id: string; hp: number; alive: boolean }[];
  moat: number[];
  /** The round whose tower volley was fired (absent before the first one): the towers shoot once per round. */
  volleyRound?: number;
}

export interface BattleState {
  /** The two sides: index 0 the attacker, 1 the defender. */
  sides: [BattleSideState, BattleSideState];
  /** "tactics": the side with the greater tacticsColumns places its stacks before round 1; "fight": the rounds. */
  phase: "tactics" | "fight";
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
  /** Obstacles made by spells (fire walls, mines, force fields, pits). */
  spellObstacles: SpellObstacle[];
  /** The walls, gate and towers of a siege; null for every battle that is not a siege. */
  siege: SiegeState | null;
  /** Passable hexes with an effect, by kind (BATTLE_RELIEF keys); fixed for the whole battle, empty in a siege. */
  relief: { x: number; y: number; kind: string }[];
}

// ---------------------------------------------------------------------------
// Whole game

/**
 * The human's goal of this game (docs/mechanics/challenges.md): the CHALLENGES id, the time limit in days (null:
 * none), and what the state cannot tell otherwise — the day starts in a row the human held the majority of the towns,
 * and the hero hunted of each opponent.
 */
export interface ChallengeState {
  id: string;
  dayLimit: number | null;
  daysHeld: number;
  /** Per opponent still in the game: its hunted hero (a HEROES id; null while it has none) and the day starts in a row that hero was off the map. */
  hunts: { playerId: number; heroDefId: string | null; daysOff: number }[];
}

/** How the game ended: why, and the player who won it (null: nobody). */
export interface SessionOutcome {
  reason: "conquest" | "challenge" | "timeLimit" | "defeat";
  winner: number | null;
}

/** A hero that lost a battle in this command: its definition and player, the player that won (null: neutrals), and where it went. */
export interface BeatenHero {
  defId: string;
  owner: number;
  winner: number | null;
  left: "captured" | "pool" | "retreat" | "surrender";
}

/**
 * The game session (docs/mechanics/victory-loss.md#what-we-adopt): the setup's difficulty and map size, whether
 * the game is still played, its winner (a player id, or null for none or for the human's defeat) and the order
 * in which the players take their turns (player ids, setup order).
 */
export interface SessionState {
  difficulty: Difficulty;
  size: MapSize;
  /** How much is met on the map; absent (a game of regions, a save from before the setting): DEFAULT_MAP_DENSITY. */
  density?: MapDensity;
  phase: "playing" | "over";
  winner: number | null;
  turnOrder: number[];
  challenge: ChallengeState;
  /** Set when the game ends; null while it is played (and for a game that ended in a save of version 10). */
  outcome: SessionOutcome | null;
}

/**
 * One region of the mode of regions (docs/mechanics/war-of-lands.md): a town of the service map with its land. Its id in
 * commands and events is the id of its town.
 */
export interface Region {
  /** The region's town (a TownObject of GameState.objects): owner, buildings, garrison and heroes are read there. */
  townId: number;
  terrain: TerrainId;
  /** The regions joined to it by a road, by their town ids; the relation is symmetrical. */
  neighbours: number[];
  /** Its place in the pattern: columns 0 to 3, rows 0 to 2. */
  cell: { column: number; row: number };
  /** Its border as a closed polygon (the last point joins the first) in cell units: x 0 to 4, y 0 to 3. */
  outline: Point[];
}

/** The state of a game of regions beside the ordinary one: the phase of the present player's turn, the turn's number, the graph. */
export interface LandsState {
  /** Every turn of a player opens with the gathering; beginCampaign ends it. */
  phase: "gathering" | "campaign";
  /** The number of the turn (a week), from 1. */
  turn: number;
  /** The regions, by cell: row by row, column by column. */
  regions: Region[];
  /** The heroes of the present player that have attacked this turn, by id. */
  attacked: number[];
}

/** Current save schema version. Bump it with every persisted shape change and add a migration in game/save.ts. */
export const SAVE_VERSION = 12;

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
  /** Heroes not on the map, from which taverns offer candidates. */
  heroPool: HeroPoolEntry[];
  /** Heroes held after a lost battle, in the order they were taken. */
  captives: Captive[];
  /** Heroes away from the map on a task. */
  absences: Absence[];
  /** The bonds (HERO_BONDS ids) whose meeting in a town has given its effect; each gives it once a game. */
  bondsMet: string[];
  /** The scenes of bonds already shown, "<bond id>:battle" and "<bond id>:town"; each plays once a game. */
  scenesShown: string[];
  /** The game session: difficulty, size, phase, winner and turn order. */
  session: SessionState;
  /** The regions of the mode of regions; null in an ordinary game. */
  lands: LandsState | null;
  /** Accepted commands so far: 0 when the game is created; raised only by dispatch (AI tie-break seeds read it). */
  commandCount: number;
}
