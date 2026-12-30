// Rule and balance numbers, each transcribed from its brief in docs/mechanics.
// Definition tables (creatures, terrain, relief, resources) are in content/.
import type { Difficulty, ErrandDifficulty, MapDensity, MapSize, NeutralDisposition, ResourceId, Resources, RoadKind, TerrainId, Tier } from "./core";

// --- Adventure map ---------------------------------------------------------------

/**
 * Straight step from a road tile to a road tile, by the road kind of the tile
 * left, regardless of terrain. docs/mechanics/core-numbers.md#step-cost-formula
 */
export const ROAD_COST: Record<RoadKind, number> = {
  dirt: 75,
  gravel: 65,
  cobblestone: 50,
};
/** Diagonal steps cost √2 times more (rounded down). Unchanged: docs/mechanics/core-numbers.md#step-cost-formula */
export const DIAGONAL_FACTOR = Math.SQRT2;
/**
 * Road tiles within this many tiles (Chebyshev distance) of a town are
 * cobblestone, the rest dirt. Our value, not a reference number:
 * docs/mechanics/core-numbers.md#our-own-values
 */
export const TOWN_ROAD_RADIUS = 6;

/**
 * Movement points at the start of a day by the speed of the slowest creature
 * in the army: index = speed, a faster army uses the last entry.
 * docs/mechanics/core-numbers.md#movement-points-formula
 */
export const MOVEMENT_POINTS_BY_SPEED = [1300, 1360, 1430, 1500, 1560, 1630, 1700, 1760, 1830, 1900, 1960, 2000];
/**
 * Movement points of a hero whose army has no creature. Our value (the
 * reference game never lets an army be empty): docs/mechanics/core-numbers.md#our-own-values
 */
export const MOVEMENT_POINTS_NO_ARMY = 2000;

/** One starting-resources row: gold, wood and ore each, and each of the four rare resources. */
const startingRow = (gold: number, common: number, rare: number): Resources => ({
  gold,
  wood: common,
  ore: common,
  crystal: rare,
  gems: rare,
  sulfur: rare,
  mercury: rare,
});

/**
 * What each player starts with, by difficulty: the human player and the computer players.
 * brief: docs/mechanics/difficulty.md#content-tables
 */
export const STARTING_RESOURCES_BY_DIFFICULTY: Record<Difficulty, { human: Resources; ai: Resources }> = {
  0: { human: startingRow(30000, 30, 15), ai: startingRow(5000, 5, 2) },
  1: { human: startingRow(20000, 20, 10), ai: startingRow(7500, 10, 4) },
  2: { human: startingRow(15000, 15, 7), ai: startingRow(10000, 15, 7) },
  3: { human: startingRow(10000, 10, 4), ai: startingRow(10000, 15, 7) },
  4: { human: startingRow(0, 0, 0), ai: startingRow(10000, 15, 7) },
};

/** Daily income of an owned mine. Unchanged: docs/mechanics/core-numbers.md#content-tables */
export const MINE_INCOME: Record<ResourceId, number> = {
  gold: 1000,
  wood: 2,
  ore: 2,
  crystal: 1,
  gems: 1,
  sulfur: 1,
  mercury: 1,
};

// --- Towns -------------------------------------------------------------------------

/** Buildings a town may order per day; the mark clears at the next day start. docs/mechanics/town-buildings.md#configts-keys */
export const BUILDINGS_PER_DAY = 1;
/** Capitols a player may own at once. docs/mechanics/town-hall-fort.md#configts-keys */
export const MAX_CAPITOLS_PER_PLAYER = 1;
/** A dwelling's cost lies within this percent of its tier's reference median (fixed by the user). docs/mechanics/town-buildings.md#configts-keys */
export const DWELLING_COST_TOLERANCE_PERCENT = 10;

// --- Town services: marketplace, tavern (docs/mechanics/marketplace.md, tavern.md) --

/** What a marketplace trade swaps, by the classes of the two resources: gold, common (wood, ore), rare (the other four). */
export type MarketPairClass =
  | "goldToCommon"
  | "goldToRare"
  | "commonToGold"
  | "commonToCommon"
  | "commonToRare"
  | "rareToGold"
  | "rareToCommon"
  | "rareToRare";

/** The rate count above which trading gets no better. */
export const MARKET_MAX_COUNT = 9; // brief: docs/mechanics/marketplace.md#configts-keys

/**
 * Marketplace rates by the number of the player's marketplaces (1 … MARKET_MAX_COUNT,
 * the last row for that many or more): one lot gives `give` units of one
 * resource and takes `take` units of the other.
 */
export const MARKET_RATES: Record<number, Record<MarketPairClass, { give: number; take: number }>> = {
  // brief: docs/mechanics/marketplace.md#content-tables
  1: rates([2500, 1], [5000, 1], [1, 25], [10, 1], [20, 1], [1, 50], [5, 1], [10, 1]),
  2: rates([1667, 1], [3333, 1], [1, 37], [7, 1], [13, 1], [1, 75], [3, 1], [7, 1]),
  3: rates([1250, 1], [2500, 1], [1, 50], [5, 1], [10, 1], [1, 100], [3, 1], [5, 1]),
  4: rates([1000, 1], [2000, 1], [1, 62], [4, 1], [8, 1], [1, 125], [2, 1], [4, 1]),
  5: rates([833, 1], [1667, 1], [1, 75], [3, 1], [7, 1], [1, 150], [2, 1], [3, 1]),
  6: rates([714, 1], [1429, 1], [1, 88], [3, 1], [6, 1], [1, 175], [1, 1], [3, 1]),
  7: rates([625, 1], [1250, 1], [1, 100], [3, 1], [5, 1], [1, 200], [1, 1], [3, 1]),
  8: rates([556, 1], [1111, 1], [1, 112], [2, 1], [4, 1], [1, 225], [1, 1], [2, 1]),
  9: rates([500, 1], [1000, 1], [1, 125], [2, 1], [4, 1], [1, 250], [1, 1], [2, 1]),
};

/** One row of MARKET_RATES from its cells in the column order of the brief's table. */
function rates(...cells: [number, number][]): Record<MarketPairClass, { give: number; take: number }> {
  const order: MarketPairClass[] = ["goldToCommon", "goldToRare", "commonToGold", "commonToCommon", "commonToRare", "rareToGold", "rareToCommon", "rareToRare"];
  return Object.fromEntries(order.map((c, i) => [c, { give: cells[i][0], take: cells[i][1] }])) as Record<MarketPairClass, { give: number; take: number }>;
}

/** Gold a tavern hire costs. */
export const HERO_HIRE_COST = 2500; // brief: docs/mechanics/tavern.md#configts-keys
/** Hero places of each player's tavern. */
export const TAVERN_SLOTS = 2; // fixed by the user; brief: docs/mechanics/tavern.md#configts-keys
/** Heroes a player may have on the map (garrison heroes are not counted). */
export const MAX_HEROES_PER_PLAYER = 8; // fixed by the user; brief: docs/mechanics/tavern.md#configts-keys
/** Chance in percent that a hired hero brings its first, second and third stack (tiers 1, 2, 3). */
export const HERO_ARMY_STACK_CHANCE_PERCENT = [100, 88, 25]; // brief: docs/mechanics/tavern.md#configts-keys
/** Creature counts [min, max] of a new hero's first, second and third default stack (the faction's tier 1, 2, 3 basic creature): the ranges of every HEROES[*].startingArmy row; read here by the prison's freed hero (its first stack). */
export const HERO_ARMY_STACK_COUNTS: [number, number][] = [
  [10, 20],
  [4, 7],
  [2, 3],
]; // brief: docs/mechanics/tavern.md#content-tables
/** Tier-1 basic creatures a hero brings when it refilled a tavern place freed by a hire during the week. */
export const TAVERN_REFILL_ARMY_COUNT = 1; // brief: docs/mechanics/tavern.md#configts-keys
/**
 * Creatures of its first default stack (the faction's tier-1 basic creature) a hero brings when hired
 * again after leaving a battle without its army — a retreat, or a defeat (docs/mechanics/battle-heroes.md#what-we-adopt).
 */
export const RETREAT_ARMY_COUNT = 1; // brief: docs/mechanics/tavern.md#configts-keys
/** Days a captive is held before its holder may take it into service. */
export const CAPTIVE_SERVICE_DAYS = 14; // brief: docs/mechanics/captivity.md#configts-keys
/** Days after the battle a captive escapes, whoever holds it by then. */
export const CAPTIVE_ESCAPE_DAYS = 28; // brief: docs/mechanics/captivity.md#configts-keys
/** The ransom of a captive: RANSOM_BASE + RANSOM_PER_LEVEL × its level, in gold. */
export const RANSOM_BASE = 1000; // brief: docs/mechanics/captivity.md#configts-keys
export const RANSOM_PER_LEVEL = 400; // brief: docs/mechanics/captivity.md#configts-keys
/** Creatures of its faction's first tier a ransomed or recruited captive brings. */
export const CAPTIVE_ARMY_COUNT = 1; // brief: docs/mechanics/captivity.md#configts-keys
/** Morale the holder's heroes gain until the end of the week for letting a captive go, at most once a week. */
export const CAPTIVE_MERCY_MORALE = 1; // brief: docs/mechanics/captivity.md#configts-keys
/** Offers on a player's errand board. */
export const ERRAND_OFFERS = 3; // brief: docs/mechanics/errands.md#configts-keys
/**
 * Chance of an errand's success in percent: the base of its difficulty, ERRAND_CHANCE_PER_LEVEL for every hero level
 * above the first and ERRAND_CHANCE_FIT when the hero fits, held within ERRAND_CHANCE_MIN and ERRAND_CHANCE_MAX.
 */
export const ERRAND_CHANCE_BASE: Record<ErrandDifficulty, number> = { easy: 70, medium: 50, hard: 30 }; // brief: docs/mechanics/errands.md#configts-keys
export const ERRAND_CHANCE_PER_LEVEL = 5; // brief: docs/mechanics/errands.md#configts-keys
export const ERRAND_CHANCE_FIT = 15; // brief: docs/mechanics/errands.md#configts-keys
export const ERRAND_CHANCE_MIN = 10; // brief: docs/mechanics/errands.md#configts-keys
export const ERRAND_CHANCE_MAX = 95; // brief: docs/mechanics/errands.md#configts-keys
/** Experience of a successful errand by its difficulty (before the hero's own experience bonus). */
export const ERRAND_EXPERIENCE: Record<ErrandDifficulty, number> = { easy: 300, medium: 700, hard: 1500 }; // brief: docs/mechanics/errands.md#configts-keys
/** Chance in percent that a failed errand brings a wound; else the hero comes back with nothing. */
export const ERRAND_WOUND_CHANCE = 50; // brief: docs/mechanics/errands.md#configts-keys
/** Days a wound lasts, counted from the day of the return; a wounded hero goes on no errand. */
export const WOUND_DAYS = 3; // brief: docs/mechanics/errands.md#configts-keys
/** What a wound does to the hero's movement points, in percent. */
export const WOUND_MOVEMENT_PERCENT = -20; // brief: docs/mechanics/errands.md#configts-keys
/** Chance in percent that a hired war-machine specialist brings its machine. */
export const WAR_MACHINE_SPECIALIST_START_PERCENT = 88; // brief: docs/mechanics/tavern.md#configts-keys

/**
 * Fog of war: on, so a player sees the computer's moves only within its field
 * of view (docs/mechanics/adventure-ai.md). Set to false in development to start
 * every new or loaded game with the whole map explored.
 */
export const FOG_OF_WAR = true;

export const SCOUT_RADIUS_HERO = 5;
export const SCOUT_RADIUS_TOWN = 7;

export const DAYS_PER_WEEK = 7;
export const WEEKS_PER_MONTH = 4;

// --- Neutral stacks: reactions, growth, generated sizes, threat ----------------------

/**
 * Weekly growth of neutral stacks (share of the stack, rounded down), from the
 * second week on; none for a stack marked noGrowth.
 * docs/mechanics/neutral-creatures.md#weekly-growth
 */
export const NEUTRAL_WEEKLY_GROWTH = 0.1;
/** Weekly growth never takes a neutral stack above this size. docs/mechanics/neutral-creatures.md#weekly-growth */
export const NEUTRAL_MAX_COUNT = 9999;
/** A new stack keeps this many tiles (the greater coordinate difference) from every town and from the other new ones. docs/mechanics/neutral-creatures.md#new-packs */
export const WEEKLY_PACK_DISTANCE = 4;
/** Strength (AI value) of a new stack at that distance in the first week it may come. docs/mechanics/neutral-creatures.md#new-packs */
export const WEEKLY_PACK_STRENGTH = 800;
/** What each tile further from the nearest town adds, by map size: the bigger the map, the longer its distances. docs/mechanics/neutral-creatures.md#new-packs */
export const WEEKLY_PACK_SLOPE: Record<MapSize, number> = { S: 250, M: 125, L: 83 };
/** The strength of new stacks is multiplied by this for every week after the second. docs/mechanics/neutral-creatures.md#new-packs */
export const WEEKLY_PACK_WEEK_FACTOR = 1.35;
/** From this many tiles to the nearest town on a place is far. docs/mechanics/neutral-creatures.md#new-packs */
export const FAR_FROM_TOWN: Record<MapSize, number> = { S: 10, M: 20, L: 30 };
/** Far stacks may be creatures of the later stages from this week on (1 is the first week of a game). docs/mechanics/neutral-creatures.md#new-packs */
export const LATE_STAGE_WEEK = 5;
/**
 * Mood range of each disposition, both ends included: the reaction to a hero
 * is drawn from it, one mood value as likely as another.
 * docs/mechanics/neutral-creatures.md#reaction
 */
export const NEUTRAL_MOOD_RANGE: Record<NeutralDisposition, readonly [number, number]> = {
  compliant: [-4, -4],
  friendly: [1, 7],
  aggressive: [1, 10],
  hostile: [4, 10],
  savage: [10, 10],
};
/** The disposition of a stack that nothing else decides. docs/mechanics/neutral-creatures.md#reaction */
export const DEFAULT_NEUTRAL_DISPOSITION: NeutralDisposition = "aggressive";
/** Weights of the dispositions the map generator draws for its stacks. docs/mechanics/neutral-creatures.md#stack-size */
export const GENERATED_DISPOSITION_WEIGHTS: Record<NeutralDisposition, number> = {
  compliant: 0,
  friendly: 0,
  aggressive: 0,
  hostile: 1,
  savage: 0,
};
/**
 * Strength factor of the hero's charisma, from k = hero army strength ÷ stack
 * strength: k ≥ CAP_RATIO gives CAP; 1 ≤ k < CAP_RATIO gives
 * floor(SLOPE × (k − 1)); below 1 the first band whose minRatio ≤ k gives its
 * factor; below every band, FLOOR. docs/mechanics/neutral-creatures.md#reaction
 */
export const NEUTRAL_STRENGTH_CAP_RATIO = 7;
export const NEUTRAL_STRENGTH_CAP = 11;
export const NEUTRAL_STRENGTH_SLOPE = 2;
export const NEUTRAL_STRENGTH_BANDS: readonly { minRatio: number; factor: number }[] = [
  { minRatio: 0.5, factor: -1 },
  { minRatio: 0.333, factor: -2 },
];
export const NEUTRAL_STRENGTH_FLOOR = -3;
/** Diplomacy factor = this + the hero's neutralJoin total (the skill level). docs/mechanics/neutral-creatures.md#reaction */
export const NEUTRAL_DIPLOMACY_BASE = 1;
/**
 * Sympathy factor: SOME when the hero's army holds creatures of the stack's
 * kind, MOST when they are more than MOST_SHARE of its creatures.
 * docs/mechanics/neutral-creatures.md#reaction
 */
export const NEUTRAL_SYMPATHY_SOME = 1;
export const NEUTRAL_SYMPATHY_MOST = 2;
export const NEUTRAL_SYMPATHY_MOST_SHARE = 0.5;
/**
 * A stack that will not fight offers to join for gold when the diplomatic
 * factors fall short of its mood by at most this much.
 * docs/mechanics/neutral-creatures.md#reaction
 */
export const NEUTRAL_JOIN_FOR_GOLD_MARGIN = 2;
/** Price of joining for gold: this share of the stack's gold recruit cost. docs/mechanics/neutral-creatures.md#join-price */
export const NEUTRAL_JOIN_GOLD_SHARE = 1;
/**
 * A leading hero multiplies its army's strength by
 * sqrt((1 + STEP × attack) × (1 + STEP × defense)).
 * docs/mechanics/neutral-creatures.md#army-strength
 */
export const ARMY_STRENGTH_SKILL_STEP = 0.05;
/**
 * Threat bands shown for a stack: thresholds of stack strength ÷ hero army
 * strength, ascending; the band is the number of thresholds at or below the
 * ratio. docs/mechanics/neutral-creatures.md#threat
 */
export const THREAT_BANDS: readonly number[] = [1 / 7, 1 / 2, 1, 2, 3];
/**
 * A generated stack holds its tier's weekly growth (TIER_GROWTH) times a
 * number of weeks drawn from this range, times the spot's guard strength.
 * docs/mechanics/neutral-creatures.md#stack-size
 */
export const NEUTRAL_STACK_WEEKS: readonly [number, number] = [1, 2];

/**
 * Experience needed to reach level L is LEVEL_EXP[L] (index 0 unused); the
 * last index is the highest level. docs/mechanics/core-numbers.md#experience-table
 */
export const LEVEL_EXP = [
  0, 0, 1000, 2000, 3200, 4600, 6200, 8000, 10000, 12200, 14700, 17500, 20600, 24320, 28784, 34140, 40567, 48279, 57533,
  68637, 81961, 97949, 117134, 140156, 167782, 200933, 240714, 288451, 345735, 414475, 496963, 595948, 714730, 857268,
  1028313, 1233567, 1479871, 1775435, 2130111, 2555722, 3066455, 3679334, 4414788, 5297332, 6356384, 7627246, 9152280,
  10982320, 13178368, 15813625, 18975933, 22770702, 27324424, 32788890, 39346249, 47215079, 56657675, 67988790, 81586128,
  97902933, 117483099, 140979298, 169174736, 203009261, 243610691, 292332407, 350798466, 420957736, 505148860, 606178208,
  727413425, 872895685, 1047474397, 1256968851, 1508362195,
];

/**
 * Lower bounds of the stack-size tiers shown on hover instead of exact counts
 * (words for each tier are in i18n).
 */
export const STACK_SIZE_TIERS = [1, 5, 10, 20, 50, 100];

// --- Battle -----------------------------------------------------------------------

/** Battlefield size in hexes. */
export const BATTLE_WIDTH = 15;
export const BATTLE_HEIGHT = 11;
/** The hexes a stack may walk in one battle turn (index = its speed with every bonus; a faster one reads the last entry). */
export const BATTLE_STEPS_BY_SPEED: readonly number[] = [0, 1, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7]; // brief: docs/mechanics/battle-zones.md#configts-keys
/** Damage bonus per point of attack above the target's defense. docs/mechanics/core-numbers.md#damage-formula */
export const ATTACK_BONUS_PER_POINT = 0.05;
/** The attack bonus never exceeds this share (+300 %). docs/mechanics/core-numbers.md#damage-formula */
export const ATTACK_BONUS_CAP = 3;
/** Damage reduction per point of defense above the attacker's attack. docs/mechanics/core-numbers.md#damage-formula */
export const DEFENSE_REDUCTION_PER_POINT = 0.025;
/** The defense reduction never exceeds this share (−70 %). docs/mechanics/core-numbers.md#damage-formula */
export const DEFENSE_REDUCTION_CAP = 0.7;
/** Surround: extra melee damage per other living stack fighting for the attacker's side beside the target (+10 %; a whole percent). docs/mechanics/surround.md#configts-keys */
export const SURROUND_DAMAGE_STEP = 0.1;
/** Surround counts at most this many stacks (so +30 % at most). docs/mechanics/surround.md#configts-keys */
export const SURROUND_MAX_ALLIES = 3;
/**
 * A shooter fighting hand to hand, or shooting further than this many hexes,
 * deals half damage. docs/mechanics/core-numbers.md#damage-formula, docs/mechanics/battle-zones.md#bench
 */
export const SHOOTER_MELEE_FACTOR = 0.5;
export const LONG_SHOT_DISTANCE = 4;
export const LONG_SHOT_FACTOR = 0.5;
/**
 * Defend: defense grows by this share (rounded down) until the stack's next
 * turn; no minimum. docs/mechanics/core-numbers.md#defend-formula
 */
export const DEFEND_BONUS = 0.2;
/** A neutral stack splits into one battle stack per this many creatures (max 5). */
export const NEUTRAL_SPLIT = 10;
export const MAX_NEUTRAL_STACKS = 5;
/** Experience for a victory: this much per hit point of every enemy creature killed. docs/mechanics/core-numbers.md#battle-experience-formula */
export const EXP_PER_KILLED_HP = 1;
/** Extra experience for defeating an enemy hero (one that neither retreated nor surrendered). docs/mechanics/battle-heroes.md#what-we-adopt */
export const EXP_FOR_DEFEATED_HERO = 500;
/** Safety net: an unfinished battle after this many rounds goes to the defender. */
export const MAX_BATTLE_ROUNDS = 100;
/**
 * Random obstacles of a field battle (none in a siege): between MIN and MAX of them, each at least
 * MARGIN columns away from either edge so the deployment columns stay free. Our values, kept from the
 * prototype; no brief transcribes them yet.
 */
export const BATTLE_OBSTACLES_MIN = 3; // brief: docs/mechanics/siege.md#what-we-change-and-why (our value)
export const BATTLE_OBSTACLES_MAX = 6; // brief: docs/mechanics/siege.md#what-we-change-and-why (our value)
export const BATTLE_OBSTACLE_MARGIN = 3; // brief: docs/mechanics/siege.md#what-we-change-and-why (our value)
/**
 * Relief of a field battle (docs/mechanics/battle-relief.md#configts-keys): the number of patches, the hexes of
 * one, and how many hexes of one kind a half of the field may have more than the other. It keeps the obstacles' margin.
 */
export const BATTLE_RELIEF_PATCHES_MIN = 2;
export const BATTLE_RELIEF_PATCHES_MAX = 3;
export const BATTLE_RELIEF_PATCH_MIN = 2;
export const BATTLE_RELIEF_PATCH_MAX = 4;
export const BATTLE_RELIEF_UNFAIR_MAX = 1;
/**
 * The banner of a side led by a hero (docs/mechanics/battle-banner.md#configts-keys): own stacks within the radius
 * (hexes, the bearer included) get the attack and the defense; when the bearer falls, the morale of its side and of the
 * enemy changes until the end of the battle.
 */
export const BANNER_RADIUS = 3;
export const BANNER_ATTACK = 1;
export const BANNER_DEFENSE = 1;
export const BANNER_FALL_MORALE = { own: -1, enemy: 1 } as const;
/**
 * What the elements of a breath along a line leave behind (docs/mechanics/line-breath.md#configts-keys): acid takes points
 * of defense for some rounds, ice a percent of the speed until the end of the target's next turn, fire burns on the
 * hexes for a percent of the breather's mean base damage.
 */
export const BREATH_ACID_DEFENSE = 3;
export const BREATH_ACID_ROUNDS = 2;
export const BREATH_ICE_SPEED_PERCENT = 25;
export const BREATH_FIRE_PERCENT = 25;
/** The starts of rounds after which the fire of a breather that is gone goes out; a living one's goes out with its next turn. */
export const BREATH_FIRE_ROUNDS = 2;

// --- Morale and luck (docs/mechanics/morale-luck.md) ---------------------------------

/** Lowest and highest morale of a unit; totals beyond are clamped. docs/mechanics/morale-luck.md#configts-keys */
export const MORALE_MIN = -3;
export const MORALE_MAX = 3;
/** Lowest and highest luck of a unit; totals beyond are clamped. docs/mechanics/morale-luck.md#configts-keys */
export const LUCK_MIN = -3;
export const LUCK_MAX = 3;
/**
 * Chance by morale: positive values give one more action right after the
 * unit's action, negative values freeze the unit at the start of its turn.
 * docs/mechanics/morale-luck.md#configts-keys
 */
export const MORALE_CHANCE: Record<number, number> = { 3: 1 / 8, 2: 1 / 12, 1: 1 / 24, 0: 0, [-1]: 1 / 12, [-2]: 1 / 6, [-3]: 1 / 4 };
/**
 * Chance of a lucky strike by luck. The reference edition has no bad luck, so
 * negative luck never triggers. docs/mechanics/morale-luck.md#configts-keys
 */
export const LUCK_CHANCE: Record<number, number> = { 3: 1 / 8, 2: 1 / 12, 1: 1 / 24, 0: 0, [-1]: 0, [-2]: 0, [-3]: 0 };
/** A lucky strike adds this to the damage increasers: +100 % of the base damage. docs/mechanics/morale-luck.md#configts-keys */
export const LUCK_DAMAGE_INCREASER = 1;
/** Morale of a hero's army by the number of different factions in it (neutrals count as one). docs/mechanics/morale-luck.md#configts-keys */
export const MORALE_FACTION_MIX: Record<number, number> = { 1: 1, 2: 0, 3: -1, 4: -2, 5: -3, 6: -4, 7: -5 };
/** Morale of the living units of a hero's army that holds an undead unit. docs/mechanics/morale-luck.md#configts-keys */
export const MORALE_UNDEAD_IN_ARMY = -1;

// --- Creature abilities (docs/mechanics/creature-abilities.md) ----------------------

/** Retaliations per round of a unit without the retaliations ability. docs/mechanics/creature-abilities.md#configts-keys */
export const RETALIATIONS_PER_ROUND = 1;
/** A death blow multiplies the base damage by this (bonuses stay single). docs/mechanics/creature-abilities.md#configts-keys */
export const DEATH_BLOW_MULTIPLIER = 2;
/** Charge: extra damage in percent per hex between the start and end of the move. docs/mechanics/creature-growth-paths.md#the-charge */
export const CHARGE_BONUS_PERCENT_PER_HEX = 6;
/** Regeneration: health restored to the top creature at the start of the unit's turn. docs/mechanics/creature-abilities.md#configts-keys */
export const REGENERATION_HP = 50;
/** Life drain: health regained, in percent of the damage dealt. docs/mechanics/creature-abilities.md#configts-keys */
export const LIFE_DRAIN_PERCENT = 100;

// --- Creature balance (docs/mechanics/creature-balance.md) -------------------------

/** min / median / max of each characteristic over the reference creatures of one tier and group. */
export type Corridor = Record<
  "attack" | "defense" | "hp" | "minDamage" | "maxDamage" | "speed" | "cost" | "growth" | "fightValue" | "aiValue",
  { min: number; median: number; max: number }
>;

/** Tier corridors, base and upgraded. docs/mechanics/creature-balance.md#corridor-table */
export const CREATURE_CORRIDORS: Record<Tier, { base: Corridor; upgraded: Corridor }> = {
  1: {
    base: {
      attack: { min: 1, median: 4, max: 5 },
      defense: { min: 1, median: 3, max: 5 },
      hp: { min: 1, median: 5, max: 10 },
      minDamage: { min: 1, median: 1, max: 2 },
      maxDamage: { min: 1, median: 3, max: 3 },
      speed: { min: 3, median: 4, max: 7 },
      cost: { min: 10, median: 50, max: 70 },
      growth: { min: 12, median: 15, max: 25 },
      fightValue: { min: 15, median: 60, max: 100 },
      aiValue: { min: 15, median: 59, max: 100 },
    },
    upgraded: {
      attack: { min: 2, median: 5, max: 6 },
      defense: { min: 2, median: 4, max: 6 },
      hp: { min: 3, median: 6, max: 10 },
      minDamage: { min: 1, median: 1, max: 2 },
      maxDamage: { min: 2, median: 3, max: 3 },
      speed: { min: 5, median: 5, max: 9 },
      cost: { min: 30, median: 65, max: 90 },
      growth: { min: 12, median: 14, max: 20 },
      fightValue: { min: 55, median: 84, max: 115 },
      aiValue: { min: 60, median: 85, max: 138 },
    },
  },
  2: {
    base: {
      attack: { min: 5, median: 6, max: 9 },
      defense: { min: 3, median: 5, max: 9 },
      hp: { min: 10, median: 14, max: 25 },
      minDamage: { min: 1, median: 2, max: 2 },
      maxDamage: { min: 3, median: 4, max: 8 },
      speed: { min: 3, median: 6, max: 7 },
      cost: { min: 100, median: 120, max: 250 },
      growth: { min: 6, median: 8, max: 9 },
      fightValue: { min: 115, median: 140, max: 324 },
      aiValue: { min: 98, median: 138, max: 356 },
    },
    upgraded: {
      attack: { min: 5, median: 7, max: 9 },
      defense: { min: 3, median: 6, max: 9 },
      hp: { min: 10, median: 15, max: 25 },
      minDamage: { min: 1, median: 2, max: 3 },
      maxDamage: { min: 3, median: 4, max: 8 },
      speed: { min: 4, median: 6, max: 9 },
      cost: { min: 125, median: 150, max: 275 },
      growth: { min: 6, median: 8, max: 9 },
      fightValue: { min: 115, median: 174, max: 324 },
      aiValue: { min: 128, median: 203, max: 486 },
    },
  },
  3: {
    base: {
      attack: { min: 7, median: 8, max: 10 },
      defense: { min: 4, median: 7, max: 10 },
      hp: { min: 15, median: 25, max: 30 },
      minDamage: { min: 2, median: 3, max: 4 },
      maxDamage: { min: 5, median: 5, max: 7 },
      speed: { min: 3, median: 5, max: 9 },
      cost: { min: 150, median: 200, max: 300 },
      growth: { min: 5, median: 7, max: 8 },
      fightValue: { min: 175, median: 270, max: 415 },
      aiValue: { min: 192, median: 270, max: 357 },
    },
    upgraded: {
      attack: { min: 7, median: 9, max: 10 },
      defense: { min: 4, median: 8, max: 10 },
      hp: { min: 15, median: 22, max: 35 },
      minDamage: { min: 2, median: 3, max: 4 },
      maxDamage: { min: 5, median: 5, max: 7 },
      speed: { min: 5, median: 7, max: 13 },
      cost: { min: 165, median: 240, max: 375 },
      growth: { min: 5, median: 7, max: 8 },
      fightValue: { min: 195, median: 252, max: 412 },
      aiValue: { min: 240, median: 367, max: 448 },
    },
  },
  4: {
    base: {
      attack: { min: 9, median: 10, max: 13 },
      defense: { min: 7, median: 9, max: 12 },
      hp: { min: 15, median: 32.5, max: 40 },
      minDamage: { min: 4, median: 6, max: 8 },
      maxDamage: { min: 6, median: 9, max: 12 },
      speed: { min: 4, median: 5, max: 9 },
      cost: { min: 250, median: 312.5, max: 400 },
      growth: { min: 4, median: 4, max: 5 },
      fightValue: { min: 345, median: 431.5, max: 520 },
      aiValue: { min: 345, median: 517.5, max: 585 },
    },
    upgraded: {
      attack: { min: 9, median: 12, max: 13 },
      defense: { min: 7, median: 10, max: 12 },
      hp: { min: 30, median: 35, max: 60 },
      minDamage: { min: 4, median: 6, max: 7 },
      maxDamage: { min: 6, median: 9, max: 12 },
      speed: { min: 5, median: 7, max: 12 },
      cost: { min: 270, median: 400, max: 500 },
      growth: { min: 4, median: 4, max: 5 },
      fightValue: { min: 360, median: 480, max: 672 },
      aiValue: { min: 470, median: 588, max: 783 },
    },
  },
  5: {
    base: {
      attack: { min: 9, median: 12, max: 14 },
      defense: { min: 7, median: 12, max: 14 },
      hp: { min: 30, median: 45, max: 70 },
      minDamage: { min: 4, median: 11, max: 13 },
      maxDamage: { min: 8, median: 15, max: 20 },
      speed: { min: 3, median: 6, max: 7 },
      cost: { min: 350, median: 500, max: 600 },
      growth: { min: 3, median: 3, max: 4 },
      fightValue: { min: 415, median: 742, max: 1024 },
      aiValue: { min: 330, median: 835, max: 1027 },
    },
    upgraded: {
      attack: { min: 9, median: 12, max: 15 },
      defense: { min: 10, median: 12, max: 16 },
      hp: { min: 30, median: 45, max: 70 },
      minDamage: { min: 6, median: 11, max: 13 },
      maxDamage: { min: 10, median: 15, max: 20 },
      speed: { min: 4, median: 7, max: 11 },
      cost: { min: 425, median: 600, max: 700 },
      growth: { min: 3, median: 3, max: 4 },
      fightValue: { min: 490, median: 869, max: 1071 },
      aiValue: { min: 490, median: 1028, max: 1224 },
    },
  },
  6: {
    base: {
      attack: { min: 13, median: 15, max: 17 },
      defense: { min: 12, median: 13, max: 16 },
      hp: { min: 30, median: 80, max: 120 },
      minDamage: { min: 10, median: 15, max: 20 },
      maxDamage: { min: 14, median: 20, max: 30 },
      speed: { min: 5, median: 7, max: 9 },
      cost: { min: 750, median: 850, max: 1200 },
      growth: { min: 2, median: 2, max: 2 },
      fightValue: { min: 775, median: 1413, max: 2016 },
      aiValue: { min: 775, median: 1669, max: 2087 },
    },
    upgraded: {
      attack: { min: 14, median: 16, max: 18 },
      defense: { min: 13, median: 14, max: 18 },
      hp: { min: 70, median: 90, max: 120 },
      minDamage: { min: 14, median: 16, max: 30 },
      maxDamage: { min: 20, median: 24, max: 30 },
      speed: { min: 7, median: 9, max: 13 },
      cost: { min: 800, median: 1100, max: 1600 },
      growth: { min: 2, median: 2, max: 2 },
      fightValue: { min: 1110, median: 1724, max: 2840 },
      aiValue: { min: 1443, median: 2012, max: 2840 },
    },
  },
  7: {
    base: {
      attack: { min: 16, median: 19, max: 50 },
      defense: { min: 15, median: 19, max: 50 },
      hp: { min: 150, median: 180, max: 1000 },
      minDamage: { min: 20, median: 40, max: 70 },
      maxDamage: { min: 30, median: 50, max: 80 },
      speed: { min: 5, median: 11, max: 19 },
      cost: { min: 1500, median: 2500, max: 30000 },
      growth: { min: 1, median: 1, max: 2 },
      fightValue: { min: 2420, median: 3759, max: 56315 },
      aiValue: { min: 3162, median: 4872, max: 78845 },
    },
    upgraded: {
      attack: { min: 18, median: 24, max: 30 },
      defense: { min: 17, median: 24, max: 30 },
      hp: { min: 200, median: 250, max: 300 },
      minDamage: { min: 25, median: 30, max: 50 },
      maxDamage: { min: 40, median: 50, max: 60 },
      speed: { min: 7, median: 15, max: 21 },
      cost: { min: 2000, median: 4000, max: 5000 },
      growth: { min: 1, median: 1, max: 2 },
      fightValue: { min: 3228, median: 5272, max: 6783 },
      aiValue: { min: 4696, median: 7115, max: 8776 },
    },
  },
};

/** Weekly growth of a creature by tier. docs/mechanics/creature-balance.md#tier-growth */
export const TIER_GROWTH: Record<Tier, number> = { 1: 14, 2: 8, 3: 7, 4: 4, 5: 3, 6: 2, 7: 1 };

/** Average faction strength (Σ aiValue × growth) of the reference towns. docs/mechanics/creature-balance.md#faction-strength */
export const FACTION_STRENGTH_AVERAGE: { base: number; upgraded: number } = { base: 16024, upgraded: 21956.375 };

/** Gold per point of AI value by tier. docs/mechanics/creature-balance.md#cost-per-ai-value */
export const COST_PER_AI_VALUE: Record<Tier, number> = { 1: 0.6909, 2: 0.7908, 3: 0.7371, 4: 0.614, 5: 0.6111, 6: 0.5732, 7: 0.5303 };

/**
 * The value of a creature of stage II over one of stage I, and of stage III over II, of one direction. The corridors of these
 * stages, which have no reference rows, are those of stage I moved by it. docs/mechanics/creature-balance.md#corridors-of-the-stages-ii-and-iii
 */
export const STAGE_VALUE_RATIOS: readonly number[] = [1.25, 1.2];
/** Allowed deviation from STAGE_VALUE_RATIOS. docs/mechanics/creature-balance.md#corridors-of-the-stages-ii-and-iii */
export const STAGE_VALUE_TOLERANCE = 0.1;
/** How far the AI values of the two directions of one stage may lie apart. docs/mechanics/creature-balance.md#corridors-of-the-stages-ii-and-iii */
export const DIRECTION_VALUE_TOLERANCE = 0.08;
/**
 * The creatures whose value the battles set and not the value method alone: `factor` times what the method gives, and why. Every
 * other creature is worth what the method says. docs/mechanics/creature-balance.md#creatures-valued-by-battles
 */
export const VALUE_BY_BATTLES: Readonly<Record<string, { factor: number; reason: string }>> = {
  unbreakable: { factor: 0.86, reason: "at the value of the method it loses to the two strikes of duellist, which meet its one: its health is weighed too high for a creature this small" },
  giantLion: { factor: 0.89, reason: "stands alone or in twos in an army, runs ahead and is struck first; its aura takes nothing from a lone enemy" },
  guardianLion: { factor: 1.46, reason: "stands alone or in twos in an army, where the health it gets back every turn is a fifth of the whole stack" },
  fireManeLion: { factor: 0.9, reason: "stands alone or in twos in an army, runs ahead and is struck first" },
  stoneManeLion: { factor: 1.3, reason: "stands alone or in twos in an army, where a lone creature of this health outlasts what the method expects of it" },
  skyLion: { factor: 0.93, reason: "stands alone or in twos in an army, runs ahead and is struck first" },
  bulwarkLion: { factor: 1.42, reason: "stands alone or in twos in an army, where a lone creature of this health outlasts what the method expects of it" },
  moonWerewolf: { factor: 1.19, reason: "the life it drains gives back its fallen, which the method does not weigh" },
  eternitySerpent: { factor: 1.32, reason: "stands alone or in twos in an army, where the health it gets back every turn is a fifth of the whole stack" },
};

/** Median attack and hp of the tier's creatures that neither fly, shoot nor avoid retaliation. docs/mechanics/creature-balance.md#pure-fighter-medians */
export const PURE_FIGHTER_MEDIANS: Record<Tier, { attack: number; hp: number }> = {
  1: { attack: 4, hp: 6 },
  2: { attack: 7, hp: 15 },
  3: { attack: 8.5, hp: 30 },
  4: { attack: 11, hp: 35 },
  5: { attack: 11, hp: 50 },
  6: { attack: 15, hp: 100 },
  7: { attack: 19, hp: 230 },
};

/** One stat may leave its corridor by this share, only with a strong ability. Fixed by the user: docs/mechanics/creature-balance.md#what-we-change-and-why */
export const STAT_TOLERANCE = 0.15;
/** Allowed deviation of cost / aiValue from COST_PER_AI_VALUE. Fixed by the user: docs/mechanics/creature-balance.md#what-we-change-and-why */
export const COST_TOLERANCE = 0.1;
/** Allowed deviation of a faction's strength from the average. Fixed by the user: docs/mechanics/creature-balance.md#what-we-change-and-why */
export const FACTION_STRENGTH_TOLERANCE = 0.1;

// --- Heroes and bonuses ------------------------------------------------------------

/** A level-up to this level or higher rolls its primary skill with the class's high band. */
export const PRIMARY_CHANCE_HIGH_FROM_LEVEL = 10; // fixed by the user
/** The levels at which a hero picks one of the titles of its class (content/rankTitles.ts), rising. */
export const RANK_LEVELS: readonly number[] = [5, 10]; // brief: docs/mechanics/rank-titles.md#configts-keys
/** Maximum spell points per point of knowledge. */
export const MANA_PER_KNOWLEDGE = 10; // fixed by the user
/** Creatures of a faction fighting on its native terrain get these additions. */
export const NATIVE_TERRAIN_BONUS = {
  attack: 1, // brief: docs/mechanics/bonus-system.md#what-a-modifier-is-in-the-reference-rules
  defense: 1, // brief: docs/mechanics/bonus-system.md#what-a-modifier-is-in-the-reference-rules
  speed: 1, // brief: docs/mechanics/bonus-system.md#what-a-modifier-is-in-the-reference-rules
} as const;

/** Spell points a hero regains each day before skills and artifacts. */
export const MANA_REGEN_BASE = 1; // brief: docs/mechanics/mana-and-experience.md#configts-keys
/** Most secondary skills a hero can hold. */
export const MAX_SECONDARY_SKILLS = 8; // fixed by the user
/** Highest level of a secondary skill (1 basic, 2 advanced, 3 expert). */
export const SKILL_LEVEL_MAX = 3; // brief: docs/mechanics/secondary-skills.md#configts-keys
/** Wisdom is offered at the latest this many levels after its last offer, by class kind. */
export const WISDOM_GUARANTEE_LEVELS = { might: 6, magic: 3 } as const; // brief: docs/mechanics/secondary-skills.md#configts-keys
/** A school of magic is offered at the latest this many levels after the last one, by class kind. */
export const MAGIC_SCHOOL_GUARANTEE_LEVELS = { might: 4, magic: 3 } as const; // brief: docs/mechanics/secondary-skills.md#configts-keys
/** The share of killed creatures raised from the dead never exceeds this percentage. */
export const NECROMANCY_MAX_PERCENT = 100; // brief: docs/mechanics/secondary-skills.md#configts-keys
/** The terrain-penalty skill never lowers a step below this cost. */
export const PATHFINDING_MIN_STEP_COST = 100; // brief: docs/mechanics/secondary-skills.md#configts-keys
/**
 * Straight step cost of a terrain without penalty (grass, dirt): what a step on a
 * terrain whose penalty an army ignores (terrainPenaltyRemoval) costs.
 * docs/mechanics/core-numbers.md#step-costs-table, docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows
 */
export const NO_PENALTY_STEP_COST = 100;
/** Movement points at sea before the sea-movement skill (no boats yet). */
export const MOVEMENT_POINTS_SEA = 1500; // brief: docs/mechanics/secondary-skills.md#configts-keys
/** The stacks an army can hold: core/army.ts needs it, and core may not read it from here (docs/mechanics/hero-screen.md#parts). */
export { MAX_ARMY_SLOTS } from "./core";

// --- Levels of stacks (docs/mechanics/creature-growth-paths.md#configts-keys) ------

/** What a stack gains when it reaches a level, for as long as it has it; the increases add up. */
export const LEVEL_INCREASES: readonly ({ level: number } & Partial<Record<"attack" | "defense" | "morale", number>>)[] = [
  { level: 5, attack: 1, defense: 1 },
  { level: 15, attack: 1, defense: 1 },
  { level: 25, attack: 1, defense: 1 },
  { level: 30, morale: 1 },
];
/** What one creature of stage I weighs on the Authority of its hero, by its level; the later stages weigh STAGES[stage].weightFactor times as much. Starting numbers. */
export const AUTHORITY_WEIGHT_BY_TIER: Record<Tier, number> = { 1: 1, 2: 2, 3: 3, 4: 6, 5: 8, 6: 17, 7: 50 }; // brief: docs/mechanics/creature-growth-paths.md#formula
/** Authority of a hero = base + per level × level + per level squared × level². Starting numbers. */
export const AUTHORITY_BASE = 60; // brief: docs/mechanics/creature-growth-paths.md#formula
export const AUTHORITY_PER_LEVEL = 45; // brief: docs/mechanics/creature-growth-paths.md#formula
export const AUTHORITY_PER_LEVEL_SQUARED = 2; // brief: docs/mechanics/creature-growth-paths.md#formula
/** Stack experience of a won battle. docs/mechanics/creature-growth-paths.md#pace-and-balance-of-growth */
export const VETERAN_EXP_WIN = 20;
/** The same against an enemy whose army was at least as strong at the start. */
export const VETERAN_EXP_HARD_WIN = 40;
/** A win over an army below this percentage of the own strength brings nothing. */
export const VETERAN_MIN_ENEMY_PERCENT = 25;
/** armyStrength counts a stack stronger by this percentage per increase of its level reached. */
export const INCREASE_STRENGTH_PERCENT = 5;

// --- Bonds of heroes (docs/mechanics/hero-bonds.md#configts-keys) -----------------
/** Luck each of two rivals' sides gets in a battle of the two. */
export const BOND_RIVAL_LUCK = 1;
/** Knowledge each of two kin gains when they first meet in a town. */
export const BOND_KIN_KNOWLEDGE = 1;
/** Morale each of two friends gets, until its next battle, when they first meet in a town. */
export const BOND_FRIEND_MORALE = 1;
/** Experience the pupil gets when it first meets its mentor in a town. */
export const BOND_PUPIL_EXP = 500;
/** The percentage of the ransom asked for a captive taken by a hero bonded to it, rounded down (rivals pay in full). */
export const BOND_RANSOM_PERCENT = 50;

// --- Specialties (docs/mechanics/specialties.md#configts-keys) --------------------

/** A skill specialist raises the skill's effect by this many percent of it per hero level. */
export const SPECIALTY_SKILL_PERCENT_PER_LEVEL = 5; // fixed by the user; brief: docs/mechanics/specialties.md#configts-keys
/** A spell specialist raises the spell's effect by this many percent per hero level, divided by the target's tier. */
export const SPECIALTY_SPELL_PERCENT_PER_LEVEL = 3; // brief: docs/mechanics/specialties.md#configts-keys
/** A creature specialist raises the creature's attack and defense by this percent per completed step of tier-many levels. */
export const SPECIALTY_CREATURE_PERCENT_PER_STEP = 5; // brief: docs/mechanics/specialties.md#configts-keys
/** A creature specialist gives the creature this much speed. */
export const SPECIALTY_CREATURE_SPEED = 1; // brief: docs/mechanics/specialties.md#configts-keys
/** A war-machine specialist raises the machine's attack and defense by this percent per step. */
export const SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP = 5; // brief: docs/mechanics/specialties.md#configts-keys
/** Hero levels per step of a war-machine specialty. */
export const SPECIALTY_WAR_MACHINE_LEVEL_STEP = 5; // brief: docs/mechanics/specialties.md#configts-keys

// --- Artifacts and heroes (docs/mechanics/artifacts.md, hero-screen.md) ------------

/** Hero class kinds that start with a spell book. Our value: the reference gives the book to its magic classes. */
export const STARTING_SPELLBOOK_CLASS_KINDS: ReadonlyArray<"might" | "magic"> = ["magic"];
/** Value classes of artifacts: AI value of each. docs/mechanics/artifacts.md#configts-keys */
export const ARTIFACT_CLASS_AI_VALUE = { treasure: 2000, minor: 5000, major: 10000, relic: 20000 } as const; // brief: docs/mechanics/artifacts.md#configts-keys
/**
 * What a thing is worth in gold where different things are compared: the computer's choice of an errand and the
 * incomes of the balance bench. A resource stands between the market's best buying and selling rates; an artifact by
 * its class; a point of a primary skill; a hero at the price of its hire. Creatures count at their hiring price.
 */
export const GOLD_VALUES = {
  resource: { gold: 1, wood: 250, ore: 250, crystal: 500, gems: 500, sulfur: 500, mercury: 500 } as Record<ResourceId, number>,
  artifact: ARTIFACT_CLASS_AI_VALUE,
  primarySkill: 2000,
  hero: HERO_HIRE_COST,
} as const; // brief: docs/mechanics/errands.md#configts-keys
/** Artifact transfer and army moves between two heroes need them this close (Chebyshev distance). Brief: docs/mechanics/artifacts.md#transfer */
export const HERO_MEETING_DISTANCE = 1; // brief: docs/mechanics/artifacts.md#what-we-change-and-why

// --- Magic: spell book, costs, power, the mage guild (docs/mechanics/spell-book.md, mage-guild.md, battle-spells.md) ---

/** Gold a hero pays for a spell book in a guild town. */
export const SPELL_BOOK_PRICE = 500; // brief: docs/mechanics/spell-book.md#configts-keys
/** A spell's mana cost never drops below this after every reduction. Our value. */
export const SPELL_COST_MIN = 0; // brief: docs/mechanics/spell-book.md#configts-keys
/** Highest school level: 0 none, 1 basic, 2 advanced, 3 expert. */
export const SCHOOL_LEVEL_MAX = 3; // brief: docs/mechanics/spell-book.md#configts-keys
/** A hero's spell power counts as at least this much. */
export const SPELL_POWER_MIN = 1; // brief: docs/mechanics/battle-spells.md#configts-keys (SPELL_DURATION_MIN_ROUNDS row: "derived: power ≥ 1")
/** A power-scaled spell effect lasts at least this many rounds. */
export const SPELL_DURATION_MIN_ROUNDS = 1; // brief: docs/mechanics/battle-spells.md#configts-keys
/** Spells a guild level offers, by guild level 1–5. */
export const GUILD_SPELLS_PER_LEVEL: Readonly<Record<1 | 2 | 3 | 4 | 5, number>> = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1 }; // brief: docs/mechanics/mage-guild.md#configts-keys
/** Highest spell level a hero without Wisdom may learn (Wisdom's learnSpellLevel raises it). */
export const SPELL_LEVEL_WITHOUT_WISDOM = 2; // brief: docs/mechanics/mage-guild.md#configts-keys
/** A magic-resistance chance never passes this percent. Our value. */
export const MAGIC_RESISTANCE_MAX_PERCENT = 100; // brief: docs/mechanics/battle-spells.md#configts-keys
/** Spells a side's hero may cast per battle round. Fixed by the user. */
export const HERO_CASTS_PER_ROUND = 1; // brief: docs/mechanics/battle-spells.md#configts-keys
/** Turns a berserk unit stays berserk at most (the effect usually ends after its first attack). */
export const BERSERK_MAX_TURNS = 255; // brief: docs/mechanics/battle-spells.md#configts-keys
/** Extra spell damage, in percent, a unit takes from a spell its elementVulnerability lists (the default of the ability's percent). */
export const SPELL_VULNERABILITY_PERCENT = 100; // brief: docs/mechanics/battle-spells.md#configts-keys
/** A melee blow reflects fire damage (fire shield, damageReflect) only when the damage taken is at least this much. */
export const DAMAGE_REFLECT_MIN_DAMAGE_TAKEN = 4; // brief: docs/mechanics/battle-spells-fire.md#configts-keys
/** Sacrifice's raising part counts as a spell of this level: a stack immune to it is not raised (reference edition). */
export const SACRIFICE_RAISE_SPELL_LEVEL = 4; // brief: docs/mechanics/battle-spells.md#edge-cases

// --- Heroes in battle (docs/mechanics/battle-heroes.md) --------------------------------
/**
 * Columns of the tactics strip by the tactics advantage d = own Tactics level − enemy Tactics level
 * (0…3; a side without a hero counts 0): d = 1, 2, 3 give 3, 5, 7 columns, d ≤ 0 none.
 */
export const TACTICS_COLUMNS_BY_LEVEL: readonly [number, number, number, number] = [0, 3, 5, 7]; // docs/mechanics/battle-heroes.md#what-we-adopt

// --- Retreat and surrender (docs/mechanics/retreat-surrender.md) ---------------------
/** The share, in percent, of the surviving creatures' gold cost a hero pays to surrender. */
export const SURRENDER_COST_PERCENT = 50; // docs/mechanics/retreat-surrender.md#configts-keys
/** The largest total reduction of the surrender price, in percent (the price never turns negative). Our value. */
export const SURRENDER_REDUCTION_MAX_PERCENT = 100; // docs/mechanics/retreat-surrender.md#configts-keys

// --- War machines in battle (docs/mechanics/war-machines.md) -------------------------
/** The ballista's base damage range per point of (hero attack + BALLISTA_ATTACK_OFFSET). */
export const BALLISTA_DAMAGE: readonly [number, number] = [2, 3]; // docs/mechanics/war-machines.md#configts-keys
/** The "+ 1" added to the hero's attack before the ballista's damage range scales it. */
export const BALLISTA_ATTACK_OFFSET = 1; // docs/mechanics/war-machines.md#configts-keys
/** Ballista shots per turn by Artillery level none, basic, advanced, expert. */
export const BALLISTA_SHOTS_PER_TURN: readonly [number, number, number, number] = [1, 1, 2, 2]; // docs/mechanics/war-machines.md#configts-keys
/** Chance in percent that a ballista shot doubles its base damage, by Artillery level (none: no double). */
export const ARTILLERY_DOUBLE_CHANCE_PERCENT: readonly [number, number, number, number] = [0, 50, 75, 100]; // docs/mechanics/war-machines.md#configts-keys
/** The first aid tent restores a roll in [TENT_HEAL_MIN, TENT_HEAL_MAX[First Aid level]] hit points to a top creature. */
export const TENT_HEAL_MIN = 1; // docs/mechanics/war-machines.md#configts-keys
export const TENT_HEAL_MAX: readonly [number, number, number, number] = [25, 50, 75, 100]; // docs/mechanics/war-machines.md#configts-keys
/** The row of each machine on its side's edge column (column 0 for the attacker, the last column for the defender). Our value. */
export const WAR_MACHINE_ROWS: Readonly<Record<"ammoCart" | "ballista" | "catapult" | "firstAidTent", number>> = {
  ammoCart: 1,
  ballista: 3,
  catapult: 7,
  firstAidTent: 9,
}; // docs/mechanics/war-machines.md#configts-keys

// --- Siege (docs/mechanics/siege.md) ---------------------------------------------------
/** Hit points of each wall segment by fort level 1 (fort), 2 (citadel), 3 (castle). */
export const WALL_SEGMENT_HP: Readonly<Record<1 | 2 | 3, number>> = { 1: 2, 2: 2, 3: 3 }; // docs/mechanics/siege.md#configts-keys
/** Hit points of the gate and of an arrow tower. */
export const GATE_HP = 2; // docs/mechanics/siege.md#configts-keys
export const TOWER_HP = 2; // docs/mechanics/siege.md#configts-keys
/** An arrow tower's shot: a roll in TOWER_BASE_DAMAGE plus the town's structures × a roll in TOWER_DAMAGE_PER_STRUCTURE. */
export const TOWER_BASE_DAMAGE: readonly [number, number] = [10, 20]; // docs/mechanics/siege.md#configts-keys
export const TOWER_DAMAGE_PER_STRUCTURE: readonly [number, number] = [2, 4]; // docs/mechanics/siege.md#configts-keys
/** Tower target weights in percent by the target's class A (can hit a defender this turn), B (next turn), C (later). */
export const TOWER_TARGET_CLASS_PERCENT: readonly [number, number, number] = [100, 50, 33]; // docs/mechanics/siege.md#configts-keys
/** Catapult shots per turn by Ballistics level none, basic, advanced, expert. */
export const CATAPULT_SHOTS: readonly [number, number, number, number] = [1, 1, 2, 2]; // docs/mechanics/siege.md#configts-keys
/** Catapult hit chance in percent by target kind and Ballistics level (`keep` the main tower, `tower` a smaller one). */
export const CATAPULT_HIT_PERCENT: Readonly<Record<"wall" | "gate" | "keep" | "tower", readonly [number, number, number, number]>> = {
  wall: [50, 60, 60, 75],
  gate: [25, 30, 30, 40],
  keep: [5, 7, 7, 10],
  tower: [10, 15, 15, 20],
}; // docs/mechanics/siege.md#configts-keys
/** Chances in percent of 0, 1 and 2 points of damage per catapult shot, by Ballistics level. */
export const CATAPULT_DAMAGE_PERCENT: readonly (readonly [number, number, number])[] = [
  [10, 60, 30],
  [0, 50, 50],
  [0, 50, 50],
  [0, 0, 100],
]; // docs/mechanics/siege.md#configts-keys
/** The Ballistics level a wall-breaker creature's throw uses. */
export const WALL_BREAKER_BALLISTICS_LEVEL = 1; // docs/mechanics/siege.md#configts-keys
/** A shot from outside the walls at a unit inside, while the wall part of the target's row stands, deals this share. */
export const SIEGE_WALL_SHOT_FACTOR = 0.5; // docs/mechanics/siege.md#configts-keys
/** Extra experience for the hero who captures a town in battle. */
export const EXP_FOR_CAPTURED_TOWN = 500; // docs/mechanics/siege.md#what-we-adopt
/** The generator's neutral town gets these fortifications. Our value. */
export const NEUTRAL_TOWN_FORT_BUILDINGS: readonly string[] = ["fort", "citadel"]; // docs/mechanics/siege.md#configts-keys
/** The generator's neutral town's garrison: the faction's basic creature of each tier, its weekly growth × weeks. Our value. */
export const NEUTRAL_TOWN_GARRISON_TIERS: readonly (1 | 2 | 3)[] = [1, 2, 3]; // docs/mechanics/siege.md#configts-keys
export const NEUTRAL_TOWN_GARRISON_WEEKS = 1; // docs/mechanics/siege.md#configts-keys

// Battle AI (T-54): every value is our own, with its reason in the brief.
/** A computer side leaves (surrender or retreat) when its army strength is below this percent of the enemy's. */
export const AI_RETREAT_STRENGTH_PERCENT = 25; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** The computer surrenders only when the price is at most this percent of its player's gold; else it retreats. */
export const AI_SURRENDER_MAX_GOLD_PERCENT = 50; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** The least value (AI value) a hero spell must be worth for the computer to cast it. */
export const AI_CAST_MIN_VALUE = 100; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** A cast must also be worth this much AI value per point of mana it costs. */
export const AI_CAST_VALUE_PER_MANA = 10; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** Rounds a timed bonus is valued over at most. */
export const AI_SPELL_HORIZON_ROUNDS = 3; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** A timed bonus is worth this percent of each affected stack's AI value per round. */
export const AI_BUFF_VALUE_PERCENT = 10; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** The same percent when a creature casts it: its spell costs the turn a hero's does not. */
export const AI_CREATURE_BUFF_VALUE_PERCENT = 3; // docs/mechanics/battle-ai.md#casts-of-creatures
/** A control effect is worth this percent of the target stack's AI value. */
export const AI_CONTROL_VALUE_PERCENT = 50; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** A summon is worth this percent of the summoned stack's AI value. */
export const AI_SUMMON_VALUE_PERCENT = 100; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** Damage that kills no whole creature counts this percent of the creature fraction it takes. */
export const AI_WOUND_VALUE_PERCENT = 25; // docs/mechanics/battle-ai.md#what-we-change-and-why
/** A hex from which a stack's zone closes the enemies' way to its shooters is worth this percent of those shooters' AI value. */
export const AI_COVER_VALUE_PERCENT = 30; // docs/mechanics/battle-ai.md#zones
/** A guard of auto-battle stands at most this many hexes from a shooter. */
export const AI_GUARD_RADIUS = 3; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** A closed way to the shooters, and every longer one, counts so many turns. */
export const AI_GUARD_CLOSED_TURNS = 9; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** So many rounds from the choice of the tactic the guards look for their formation anew; then they change places only for more turns. */
export const AI_GUARD_FORMING_ROUNDS = 2; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** An enemy that stands around the shooters and can be at one within so many turns comes, whatever its side does. */
export const AI_GUARD_NEAR_TURNS = 1; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** A battle not decided so many rounds after the choice of the tactic, or so near the cap, is one where both sides only wait: nobody guards any more. */
export const AI_GUARD_LAST_ROUND = 30; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** A stack hunts the enemy's shooters when it flies or makes at least so many steps … */
export const AI_HUNT_STEPS = 5; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** … and can be at one of them within so many turns. */
export const AI_HUNT_TURNS = 2; // docs/mechanics/battle-ai.md#tactics-of-auto-battle
/** A blow at the enemy bearer of the banner is worth this much more × the share of the bearer's remaining health it takes. */
export const AI_BANNER_VALUE = 250; // docs/mechanics/battle-banner.md#what-we-change-and-why

// --- Hero meeting and visitable map objects (docs/mechanics/hero-meeting.md, docs/mechanics/map-objects.md) ---
// Each object's own numbers (amounts, fees, bonus values) are per-object data in content/mapObjects.ts.

/** Movement points a meeting of two own heroes costs (the walk before it costs its steps). Our value. */
export const MEETING_MOVEMENT_COST = 0; // brief: docs/mechanics/hero-meeting.md#configts-keys
/** Skills a witch hut never teaches (leadership: the reference default; navigation: our value, no boats). Necromancy is allowed. */
export const WITCH_HUT_EXCLUDED_SKILLS: string[] = ["leadership", "navigation"]; // brief: docs/mechanics/map-objects.md#configts-keys
/** The spell levels a spell shrine may hold (the generator draws one per shrine). */
export const SPELL_SHRINE_LEVELS: (1 | 2 | 3)[] = [1, 2, 3]; // brief: docs/mechanics/map-objects.md#configts-keys
/** The experience a prisoner may bring (the generator draws one per prison). */
export const PRISON_HERO_EXPERIENCE = [0, 5000, 10000, 15000, 20000]; // brief: docs/mechanics/map-objects.md#configts-keys

// --- Map dwellings and artifacts on the map (docs/mechanics/creature-dwellings.md, docs/mechanics/map-artifacts.md) ---

/** Creatures a map dwelling's owner adds to the weekly growth of each of its towns that has the dwelling's creature, per dwelling. */
export const EXTERNAL_DWELLING_GROWTH = 1; // brief: docs/mechanics/creature-dwellings.md#configts-keys
/** Tier whose creatures a map dwelling gives away for nothing. */
export const DWELLING_FREE_TIER = 1; // brief: docs/mechanics/creature-dwellings.md#configts-keys
/** Tiers whose map dwellings carry a guard of their own kind. */
export const DWELLING_GUARD_TIERS: readonly number[] = [5, 6, 7]; // brief: docs/mechanics/creature-dwellings.md#configts-keys
/** A dwelling's guard: this many times the creature's weekly growth. */
export const DWELLING_GUARD_GROWTH_FACTOR = 3; // brief: docs/mechanics/creature-dwellings.md#configts-keys

/**
 * Generator guard rule by protection index 1…5: [m1, c1, m2, c2], the guards' total AI value =
 * max(0, value − m1) × c1 + max(0, value − m2) × c2.
 */
export const GUARD_PROTECTION: readonly (readonly [number, number, number, number])[] = [
  [2500, 0.5, 7500, 0.5],
  [1500, 0.75, 7500, 0.75],
  [1000, 1, 7500, 1],
  [500, 1.5, 5000, 1],
  [0, 1.5, 5000, 1.5],
]; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** The protection index every game uses (normal map strength 3 in an average zone). Our value. */
export const GUARD_PROTECTION_INDEX = 3; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** A guard total below this value places no guard. */
export const GUARD_MIN_TOTAL = 2000; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** A guard creature's average count must be at least this. Our value. */
export const GUARD_MIN_AVERAGE_COUNT = 4; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** A guard creature's average count must be below this. */
export const GUARD_MAX_AVERAGE_COUNT = 100; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** From this average count on, a guard's count is spread. */
export const GUARD_SPREAD_FROM = 4; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** The spread's two draws each go from 0 to the average divided by this. */
export const GUARD_SPREAD_DIVISOR = 4; // brief: docs/mechanics/map-artifacts.md#configts-keys

/** What a chest holds when made, with the chance weights (out of 100 together with CHEST_ARTIFACT_WEIGHT): gold or experience, the player's choice. */
export const CHEST_CONTENTS: readonly { weight: number; gold: number; exp: number }[] = [
  { weight: 32, gold: 1000, exp: 500 },
  { weight: 32, gold: 1500, exp: 1000 },
  { weight: 31, gold: 2000, exp: 1500 },
]; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** The chance weight of a chest holding an artifact. */
export const CHEST_ARTIFACT_WEIGHT = 5; // brief: docs/mechanics/map-artifacts.md#configts-keys
/** The value class of a chest's artifact. */
export const CHEST_ARTIFACT_CLASS = "treasure"; // brief: docs/mechanics/map-artifacts.md#configts-keys

// --- Map generator (docs/mechanics/map-generator.md) ---

/** Map side in tiles by size (fixed by the user). */
export const MAP_SIZE_TILES: Record<MapSize, number> = { S: 36, M: 72, L: 108 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** Intermediate (neutral-town) zones beyond max(factions, 2), by size. Our value. */
export const NEUTRAL_TOWN_ZONES_EXTRA: Record<MapSize, number> = { S: 0, M: 1, L: 2 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** Radius of the ring of start and intermediate zone sites, as a share of the map side. Our value. */
export const ZONE_RING_RADIUS = 0.36; // brief: docs/mechanics/map-generator.md#configts-keys
/** Amplitude of the noise that bends zone borders, as a share of the map side. Our value. */
export const ZONE_BORDER_NOISE = 0.12; // brief: docs/mechanics/map-generator.md#configts-keys
/** A zone kind's monster strength, added to GUARD_PROTECTION_INDEX for the guards of its objects (weak −1, average 0, strong +1). */
export const ZONE_MONSTER_STRENGTH: Record<"start" | "intermediate" | "centre", number> = { start: -1, intermediate: 0, centre: 1 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** A zone kind's treasure ranges: [min value, max value, frequency]. */
export const ZONE_TREASURE_BANDS: Record<"start" | "intermediate" | "centre", readonly (readonly [number, number, number])[]> = {
  start: [
    [500, 3000, 9],
    [3000, 6000, 6],
    [10000, 15000, 1],
  ],
  intermediate: [
    [3000, 6000, 9],
    [6000, 10000, 6],
    [15000, 20000, 1],
  ],
  centre: [
    [10000, 15000, 9],
    [15000, 20000, 6],
    [20000, 30000, 1],
  ],
}; // brief: docs/mechanics/map-generator.md#configts-keys
/** The value of a zone connection, by the higher of the two zones it joins. Our value. */
export const ZONE_CONNECTION_VALUE: Record<"start" | "intermediate" | "centre", number> = { start: 6000, intermediate: 10000, centre: 20000 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** The creature tiers a zone kind's guards are first drawn from. Our value. */
export const ZONE_GUARD_TIERS: Record<"start" | "intermediate" | "centre", readonly Tier[]> = {
  start: [1, 2, 3],
  intermediate: [2, 3, 4, 5],
  centre: [4, 5, 6, 7],
}; // brief: docs/mechanics/map-generator.md#configts-keys
/** One treasure group per this many land tiles of a zone. Our value. */
export const ZONE_TILES_PER_TREASURE_GROUP = 64; // brief: docs/mechanics/map-generator.md#configts-keys
/**
 * What each level of the density of a map gives: `treasure` times the treasure groups of a zone, `weeklyPacks` new
 * wandering stacks at the start of every week but the first, none while the map holds `maxPacks` stacks (the guards
 * counted). Our values: docs/mechanics/map-generator.md#density-of-the-map, docs/mechanics/neutral-creatures.md#new-packs
 */
export const MAP_DENSITY: Record<MapDensity, { treasure: number; weeklyPacks: Record<MapSize, number>; maxPacks: Record<MapSize, number> }> = {
  veryRare: { treasure: 0.5, weeklyPacks: { S: 8, M: 20, L: 36 }, maxPacks: { S: 40, M: 100, L: 185 } },
  rare: { treasure: 1, weeklyPacks: { S: 12, M: 30, L: 54 }, maxPacks: { S: 60, M: 150, L: 280 } },
  normal: { treasure: 2, weeklyPacks: { S: 16, M: 40, L: 72 }, maxPacks: { S: 80, M: 200, L: 370 } },
  often: { treasure: 3, weeklyPacks: { S: 20, M: 50, L: 90 }, maxPacks: { S: 100, M: 250, L: 460 } },
  veryOften: { treasure: 4, weeklyPacks: { S: 24, M: 60, L: 108 }, maxPacks: { S: 120, M: 300, L: 555 } },
};
/** The density of a game whose setup or save names none. */
export const DEFAULT_MAP_DENSITY: MapDensity = "normal"; // brief: docs/mechanics/map-generator.md#density-of-the-map
/** A treasure group's object is worth between the group's total divided by this and the total. */
export const GROUP_VALUE_DIVISOR = 4; // brief: docs/mechanics/map-generator.md#configts-keys
/** The home mines: every town, a player's or a neutral one, has one of each near its gate. */
export const HOME_MINES: readonly ResourceId[] = ["wood", "ore"]; // brief: docs/mechanics/map-generator.md#configts-keys
/** A home mine stands this many tiles (min, max) from its town. Our value. */
export const HOME_MINE_DISTANCE: readonly [number, number] = [4, 6]; // brief: docs/mechanics/map-generator.md#configts-keys
/** The most movement points the way from a town's gate to its home mine may cost: there, back and to the other mine fits into the slowest hero's day. Our value. */
export const HOME_MINE_MAX_COST = 430; // brief: docs/mechanics/map-generator.md#configts-keys
/** A home mine's way costs the map's target price give or take this, so players walk about equally. Our value. */
export const HOME_MINE_COST_SPREAD = 50; // brief: docs/mechanics/map-generator.md#configts-keys
/** No water within this many tiles of a town (the town's sight radius). Our value. */
export const TOWN_LAND_RADIUS = 7; // brief: docs/mechanics/map-generator.md#configts-keys
/** Rare-resource mines in each intermediate zone. Our value. */
export const INTERMEDIATE_ZONE_RARE_MINES = 2; // brief: docs/mechanics/map-generator.md#configts-keys
/** The mines of the centre zone. Our value. */
export const CENTRE_ZONE_MINES: readonly ResourceId[] = ["gold"]; // brief: docs/mechanics/map-generator.md#configts-keys
/** A mine's generator value, which sets its guard. */
export const MINE_VALUE: Record<ResourceId, number> = {
  gold: 3500,
  wood: 1500,
  ore: 1500,
  crystal: 3500,
  gems: 3500,
  sulfur: 3500,
  mercury: 3500,
}; // brief: docs/mechanics/map-generator.md#configts-keys
/**
 * The least guard total (AI value) of a mine by its zone kind: a mine always has a guard, also below GUARD_MIN_TOTAL;
 * the value rule decides where it gives more. Our value.
 */
export const MINE_GUARD_TOTAL: Record<"start" | "intermediate" | "centre", number> = { start: 900, intermediate: 2000, centre: 4000 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** The creature tiers of a home mine's guard: a mine whose guard total is not above MINE_GUARD_TOTAL.start. Our value. */
export const HOME_MINE_GUARD_TIERS: readonly Tier[] = [1, 2]; // brief: docs/mechanics/map-generator.md#configts-keys
/** A resource pile's generator value. */
export const RESOURCE_PILE_VALUE: Record<ResourceId, number> = {
  gold: 750,
  wood: 1400,
  ore: 1400,
  crystal: 2000,
  gems: 2000,
  sulfur: 2000,
  mercury: 2000,
}; // brief: docs/mechanics/map-generator.md#configts-keys
/** Frequency of each resource pile in a treasure group draw. */
export const RESOURCE_PILE_FREQUENCY = 300; // brief: docs/mechanics/map-generator.md#configts-keys
/** A resource pile's amount, [min, max]; gold is drawn in steps of RESOURCE_PILE_GOLD_STEP. Our value. */
export const RESOURCE_PILE_AMOUNT: Record<ResourceId, readonly [number, number]> = {
  gold: [500, 1000],
  wood: [5, 10],
  ore: [5, 10],
  crystal: [3, 6],
  gems: [3, 6],
  sulfur: [3, 6],
  mercury: [3, 6],
}; // brief: docs/mechanics/map-generator.md#configts-keys
export const RESOURCE_PILE_GOLD_STEP = 100; // brief: docs/mechanics/map-generator.md#configts-keys
/** A chest's generator value and frequency. */
export const CHEST_VALUE = 1500; // brief: docs/mechanics/map-generator.md#configts-keys
export const CHEST_FREQUENCY = 1000; // brief: docs/mechanics/map-generator.md#configts-keys
/** A campfire's generator value and frequency. */
export const CAMPFIRE_VALUE = 2000; // brief: docs/mechanics/map-generator.md#configts-keys
export const CAMPFIRE_FREQUENCY = 500; // brief: docs/mechanics/map-generator.md#configts-keys
/** A campfire's gold [min, max] (steps of RESOURCE_PILE_GOLD_STEP) and its other resource [min, max]. Our value. */
export const CAMPFIRE_GOLD: readonly [number, number] = [400, 600]; // brief: docs/mechanics/map-generator.md#configts-keys
export const CAMPFIRE_RESOURCE: readonly [number, number] = [4, 6]; // brief: docs/mechanics/map-generator.md#configts-keys
/** Frequency of a random artifact of each class in a treasure group draw. */
export const ARTIFACT_FREQUENCY = 150; // brief: docs/mechanics/map-generator.md#configts-keys
/** Frequency of a dwelling in a treasure group draw. */
export const DWELLING_FREQUENCY = 40; // brief: docs/mechanics/map-generator.md#configts-keys
/** Share of the dwelling kinds of dwellingPool() placed on a map, by size (L: every kind). Our value. */
export const DWELLING_SHARE: Record<MapSize, number> = { S: 0.25, M: 0.5, L: 1 }; // brief: docs/mechanics/map-generator.md#configts-keys
/** Chance that a neutral town other than the first gets its fort. Our value. */
export const NEUTRAL_TOWN_FORT_CHANCE_PERCENT = 50; // brief: docs/mechanics/map-generator.md#configts-keys

// --- Session: difficulty and the end of a game (docs/mechanics/difficulty.md, docs/mechanics/victory-loss.md) ---

/** The computer player's parameters on one difficulty level (docs/mechanics/difficulty.md#configts-keys). */
export interface AiDifficulty {
  /** The computer's daily income, in percent of the normal income, by resource class (common: wood, ore; rare: the other four). */
  incomePercent: { gold: number; common: number; rare: number };
  /** The computer orders a building in a town at most once in this many days. */
  buildEveryDays: number;
  /** The most heroes the computer keeps on the map. */
  maxHeroes: number;
  /** The computer hires no hero while this many heroes of all players stand on the map. */
  mapHeroLimit: number;
  /** Percent of an enemy hero's army strength the computer sees when it decides to attack (100 = exact). */
  enemyStrengthPercent: number;
  /** Whether the computer's heroes take wandering stacks that offer to join. */
  acceptsJoiners: boolean;
  /** The highest dwelling tier the computer builds. */
  topDwellingTier: number;
  /** Whether the computer builds no dwelling tier above the best one a human player has. */
  dwellingsCappedByHuman: boolean;
  /** Whether the computer's heroes pass armies to each other. */
  mergesArmies: boolean;
  /** Whether the computer's heroes keep away from tiles an enemy hero can reach. */
  avoidsEnemyHeroes: boolean;
  /** Chance in percent that a losing computer side considers leaving a battle (docs/mechanics/battle-ai.md). */
  retreatChancePercent: number;
}

/**
 * The computer player by difficulty: its income percentages and its behaviour switches, read by the day start
 * (income) and the adventure AI (the rest). Easy's maxHeroes and the enemyStrengthPercent below 100 are our values.
 * brief: docs/mechanics/difficulty.md#content-tables
 */
export const AI_DIFFICULTY: Record<Difficulty, AiDifficulty> = {
  0: {
    incomePercent: { gold: 75, common: 100, rare: 100 },
    buildEveryDays: 2,
    maxHeroes: 8,
    mapHeroLimit: 9,
    enemyStrengthPercent: 75,
    acceptsJoiners: false,
    topDwellingTier: 6,
    dwellingsCappedByHuman: true,
    mergesArmies: false,
    avoidsEnemyHeroes: false,
    retreatChancePercent: 0,
  },
  1: {
    incomePercent: { gold: 100, common: 100, rare: 100 },
    buildEveryDays: 2,
    maxHeroes: 3,
    mapHeroLimit: 12,
    enemyStrengthPercent: 75,
    acceptsJoiners: true,
    topDwellingTier: 7,
    dwellingsCappedByHuman: false,
    mergesArmies: true,
    avoidsEnemyHeroes: true,
    retreatChancePercent: 50,
  },
  2: {
    incomePercent: { gold: 100, common: 100, rare: 100 },
    buildEveryDays: 1,
    maxHeroes: 4,
    mapHeroLimit: 15,
    enemyStrengthPercent: 100,
    acceptsJoiners: true,
    topDwellingTier: 7,
    dwellingsCappedByHuman: false,
    mergesArmies: true,
    avoidsEnemyHeroes: true,
    retreatChancePercent: 100,
  },
  3: {
    incomePercent: { gold: 125, common: 139, rare: 114 },
    buildEveryDays: 1,
    maxHeroes: 5,
    mapHeroLimit: 18,
    enemyStrengthPercent: 100,
    acceptsJoiners: true,
    topDwellingTier: 7,
    dwellingsCappedByHuman: false,
    mergesArmies: true,
    avoidsEnemyHeroes: true,
    retreatChancePercent: 100,
  },
  4: {
    incomePercent: { gold: 150, common: 153, rare: 128 },
    buildEveryDays: 1,
    maxHeroes: 6,
    mapHeroLimit: 21,
    enemyStrengthPercent: 100,
    acceptsJoiners: true,
    topDwellingTier: 7,
    dwellingsCappedByHuman: false,
    mergesArmies: true,
    avoidsEnemyHeroes: true,
    retreatChancePercent: 100,
  },
};

/**
 * Day starts a player may spend without a town before it is defeated: fixed by the user, the
 * reference's seven days. brief: docs/mechanics/victory-loss.md#configts-keys
 */
export const TOWNLESS_DAYS = 7;
/** The time limit the new-game screen offers, in days by map size: fixed by the user. */
export const CHALLENGE_DAY_LIMITS: Record<MapSize, number> = { S: 56, M: 84, L: 112 }; // brief: docs/mechanics/challenges.md#configts-keys
/** The gold that wins a challenge of gold, by map size: fixed by the user. */
export const CHALLENGE_GOLD: Record<MapSize, number> = { S: 50_000, M: 100_000, L: 150_000 }; // brief: docs/mechanics/challenges.md#configts-keys
/** Day starts in a row with the majority of the towns that win a challenge of holding: fixed by the user. */
export const CHALLENGE_HOLD_DAYS = 7; // brief: docs/mechanics/challenges.md#configts-keys
/** Day starts in a row a hunted hero may be off the map before another is hunted: fixed by the user. */
export const CHALLENGE_HUNT_DAYS_OFF = 7; // brief: docs/mechanics/challenges.md#configts-keys
/** The days left of a time limit at whose day start the human is warned: fixed by the user. */
export const CHALLENGE_WARNING_DAYS: readonly number[] = [14, 7, 1]; // brief: docs/mechanics/challenges.md#configts-keys
/**
 * The score of a won game: (base − (days + days offset) ÷ (towns + towns offset) + the bonus when every opponent is
 * beaten) × the multiplier of the difficulty, rounded down. The reference's formula and multipliers.
 * brief: docs/mechanics/victory-loss.md#score
 */
export const SCORE_BASE = 200;
export const SCORE_DAYS_OFFSET = 10;
export const SCORE_TOWNS_OFFSET = 5;
export const SCORE_ALL_BEATEN_BONUS = 25;
export const SCORE_DIFFICULTY_MULTIPLIERS: Record<Difficulty, number> = { 0: 0.8, 1: 1, 2: 1.3, 3: 1.6, 4: 2 };
/** The least score of each medal: our values. brief: docs/mechanics/victory-loss.md#score */
export const MEDAL_SCORES = { bronze: 120, silver: 200, gold: 260 };

// --- The regions mode (docs/mechanics/war-of-lands.md): our own values ---

/** The regions stand in a pattern of this many columns and rows. */
export const LANDS_COLUMNS = 4; // brief: docs/mechanics/war-of-lands.md#configts-keys
export const LANDS_ROWS = 3; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** How many mirrored pairs of borders the seed closes, at least and at most; more would leave a region with one neighbour. */
export const LANDS_CLOSED_BORDERS = { min: 1, max: 2 }; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** The terrain of the upper and of the lower region of the player that starts on the left; the other's are the half turn of them. */
export const LANDS_START_TERRAINS: readonly [TerrainId, TerrainId] = ["grass", "dirt"]; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** The fortification of a player's starting region: a fort. */
export const LANDS_START_FORTIFICATION = 1; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** What the mines of a region's land give its owner each turn, by terrain. */
export const LANDS_MINE_SHARE: Partial<Record<TerrainId, Partial<Resources>>> = {
  grass: { wood: 4 },
  dirt: { ore: 4 },
  rough: { ore: 2, gems: 2 },
  swamp: { wood: 2, mercury: 2 },
  snow: { crystal: 3 },
  sand: { sulfur: 3 },
}; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** Where a neutral region lies: on the edge beside a starting region, on the edge away from them, in the middle. */
export type LandsZone = "nearStart" | "edge" | "middle";
/** The fortification (drawn from min to max) and the garrison (so many weeks of the base growth of these tiers) of a neutral region. */
export const LANDS_NEUTRALS: Record<LandsZone, { fortification: { min: 0 | 1 | 2 | 3; max: 0 | 1 | 2 | 3 }; weeks: number; tiers: readonly Tier[] }> = {
  nearStart: { fortification: { min: 0, max: 1 }, weeks: 1, tiers: [1, 2] },
  edge: { fortification: { min: 1, max: 2 }, weeks: 2, tiers: [1, 2, 3] },
  middle: { fortification: { min: 2, max: 3 }, weeks: 2, tiers: [1, 2, 3, 4, 5] },
}; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** Turn starts in a row with most of the regions that win the goal of holding in the regions mode: fixed by the user. */
export const LANDS_HOLD_TURNS = 2; // brief: docs/mechanics/war-of-lands.md#configts-keys
/** Tiles of the service map per region, along each side. */
export const LANDS_CELL_TILES = 5; // brief: docs/mechanics/war-of-lands.md#configts-keys

/** Seats of a new game: at least MIN, at most MAX players. */
export const MIN_PLAYERS = 2; // brief: docs/mechanics/map-generator.md#what-we-adopt
export const MAX_PLAYERS = 4; // brief: docs/mechanics/map-generator.md#what-we-adopt

// --- Adventure AI (docs/mechanics/adventure-ai.md): every value is our own (the reference gives no numbers) ---

/** The computer attacks an enemy hero or town only when its hero's army strength is at least this many times the other's (as seen). */
export const AI_ATTACK_RATIO = 1.5; // brief: docs/mechanics/adventure-ai.md#configts-keys
/** The computer fights a wandering stack or the guard of a mine, dwelling or artifact only when its hero is this many times stronger. */
export const AI_NEUTRAL_RATIO = 1.3; // brief: docs/mechanics/adventure-ai.md#configts-keys
/** An enemy hero that can reach an own town within this many days threatens it. */
export const AI_THREAT_DAYS = 1; // brief: docs/mechanics/adventure-ai.md#configts-keys
/** Goals further away than this many days are not considered. */
export const AI_MAX_GOAL_DAYS = 3; // brief: docs/mechanics/adventure-ai.md#configts-keys
/** A stack this close to the experience limit of its stage takes no recruits. A starting number. */
export const AI_CLOSE_EXP = 10; // brief: docs/mechanics/adventure-ai.md#growth-of-stacks
/** A hero does not leave a town to advance a stack while a stronger rival could reach the town within this many days. */
export const AI_LEAVE_DAYS = 2; // brief: docs/mechanics/adventure-ai.md#growth-of-stacks
/** The upgrade of a dwelling waits for a new dwelling that this many days of income would pay. */
export const AI_DWELLING_INCOME_DAYS = 3; // brief: docs/mechanics/adventure-ai.md#building
/** A melee stack of at most so many steps covers the shooters of its army. */
export const AI_COVER_STEPS = 4; // brief: docs/mechanics/adventure-ai.md#growth-of-stacks
/** The most levels a stack loses by being replenished in one turn. */
export const AI_REPLENISH_LEVELS = 2; // brief: docs/mechanics/adventure-ai.md#growth-of-stacks
/** Gold the computer keeps when it builds, recruits, hires or pays. */
export const AI_GOLD_RESERVE = 1000; // brief: docs/mechanics/adventure-ai.md#configts-keys
/** The computer buys back its own captive hero from this level up. */
export const AI_RANSOM_MIN_LEVEL = 4; // brief: docs/mechanics/captivity.md#configts-keys
/** Added to the captureTown goal's value for a town that holds a captive of AI_RANSOM_MIN_LEVEL or higher. */
export const AI_CAPTIVE_TOWN_VALUE = 100; // brief: docs/mechanics/captivity.md#configts-keys
/** A computer turn longer than this many commands is a defect: the driver ends the turn (runAiTurn throws in tests). */
export const AI_MAX_COMMANDS_PER_TURN = 500; // brief: docs/mechanics/adventure-ai.md#configts-keys

/** A kind of goal a computer hero walks to (docs/mechanics/adventure-ai.md#goals-of-a-hero). */
export type AiGoalKind =
  | "defendTown"
  | "captureTown"
  | "attackHero"
  | "captureMine"
  | "captureDwelling"
  | "pickArtifact"
  | "visitObject"
  | "collectChest"
  | "collectPile"
  | "fightStack"
  | "fightForExperience"
  | "explore"
  | "recruitInTown"
  | "learnSpells"
  | "takeErrand";

/**
 * The value of each goal; a hero takes the goal with the highest value ÷ (days to reach + 1). Lasting gains
 * come before one-time gains. `learnSpells` (an own guild town with spells the hero may learn) is our addition:
 * the brief's "learn spells by visiting an own guild town" needs a goal that brings the hero there. `takeErrand`
 * (an own town whose board has an errand for the hero) is worth little more than exploring. `fightForExperience` (a
 * wandering stack whose defeat teaches the hero's stacks) stays below every capture and the defence of a town even when
 * these are AI_MAX_GOAL_DAYS away and the stack is next to the hero.
 */
export const AI_GOAL_VALUES: Record<AiGoalKind, number> = {
  defendTown: 1000,
  captureTown: 800,
  attackHero: 600,
  captureMine: 400,
  captureDwelling: 350,
  pickArtifact: 300,
  visitObject: 200,
  collectChest: 150,
  collectPile: 100,
  fightStack: 50,
  fightForExperience: 80,
  explore: 20,
  recruitInTown: 250,
  learnSpells: 250,
  takeErrand: 25,
}; // brief: docs/mechanics/adventure-ai.md#goals-of-a-hero

/**
 * One step of the computer's building order: the buildings of a town's tree with this kind and, when given, this
 * hall/fort/guild level, dwelling tier and stage of its upgrade (0 for the dwelling itself) (several rows of a kind without level or tier match in
 * tree order). Kinds and levels, never building ids, so a faction added as data is built the same way.
 */
export interface AiBuildStep {
  kind: "hall" | "fort" | "tavern" | "marketplace" | "silo" | "blacksmith" | "mageGuild" | "dwelling" | "growth" | "special";
  level?: number;
  tier?: Tier;
  stage?: number;
}

const hall = (level: number): AiBuildStep => ({ kind: "hall", level });
const fortStep = (level: number): AiBuildStep => ({ kind: "fort", level });
const guild = (level: number): AiBuildStep => ({ kind: "mageGuild", level });
const dwelling = (tier: Tier): AiBuildStep => ({ kind: "dwelling", tier, stage: 0 });

/**
 * The computer's building order, first to last: village hall, town hall, fort, dwellings 1–2, tavern, dwelling 3,
 * mage guild 1, marketplace, dwelling 4, citadel, city hall, dwelling 5, mage guild 2, resource silo, dwelling 6, castle,
 * blacksmith, dwelling 7, mage guild 3, capitol, mage guilds 4–5, then the faction's growth and special buildings in tree
 * order. The upgrades of the dwellings are not in it: they are built for a stack that needs them (src/game/ai/town.ts).
 */
export const AI_BUILD_ORDER: readonly AiBuildStep[] = [
  hall(1),
  hall(2),
  fortStep(1),
  dwelling(1),
  dwelling(2),
  { kind: "tavern" },
  dwelling(3),
  guild(1),
  { kind: "marketplace" },
  dwelling(4),
  fortStep(2),
  hall(3),
  dwelling(5),
  guild(2),
  { kind: "silo" },
  dwelling(6),
  fortStep(3),
  { kind: "blacksmith" },
  dwelling(7),
  guild(3),
  hall(4),
  guild(4),
  guild(5),
  { kind: "growth" },
  { kind: "special" },
]; // brief: docs/mechanics/adventure-ai.md#building

/** The computer's skill choice at a level-up: the first offered skill in this list; a skill not listed ranks last. */
export const AI_SKILL_PRIORITY: readonly string[] = [
  "offense",
  "armorer",
  "archery",
  "leadership",
  "logistics",
  "wisdom",
  "earthMagic",
  "airMagic",
  "fireMagic",
  "waterMagic",
  "tactics",
  "resistance",
  "luck",
  "pathfinding",
  "estates",
  "intelligence",
  "sorcery",
  "mysticism",
  "ballistics",
  "artillery",
  "firstAid",
  "diplomacy",
  "necromancy",
  "scouting",
  "eagleEye",
  "learning",
  "scholar",
  "navigation",
]; // brief: docs/mechanics/adventure-ai.md#skills-and-spells
