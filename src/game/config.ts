// Scalar rule and balance numbers. Our own values: they follow genre
// conventions but are not copied tables. Tweak freely. Definition tables
// (creatures, terrain, relief, resources) are in content/.
import type { ResourceId, Resources } from "./core";

// --- Adventure map ---------------------------------------------------------------

/** Straight step on a road, regardless of terrain. */
export const ROAD_COST = 50;
/** Diagonal steps cost √2 times more. */
export const DIAGONAL_FACTOR = Math.SQRT2;

export const STARTING_RESOURCES: Resources = {
  gold: 7500,
  wood: 20,
  ore: 20,
  crystal: 5,
  gems: 5,
  sulfur: 5,
  mercury: 5,
};

/** Daily income of an owned mine. */
export const MINE_INCOME: Record<ResourceId, number> = {
  gold: 1000,
  wood: 2,
  ore: 2,
  crystal: 1,
  gems: 1,
  sulfur: 1,
  mercury: 1,
};

/** Daily gold income of an owned town (prototype: no buildings yet). */
export const TOWN_INCOME = 1000;

/**
 * Fog of war. Off while the game is in development: every new or loaded game
 * starts with the whole map explored. Set to true to bring the fog back.
 */
export const FOG_OF_WAR = false;

export const SCOUT_RADIUS_HERO = 5;
export const SCOUT_RADIUS_TOWN = 7;

export const DAYS_PER_WEEK = 7;
export const WEEKS_PER_MONTH = 4;

/** Weekly growth of neutral stacks. */
export const NEUTRAL_WEEKLY_GROWTH = 0.1;

/** Experience needed to reach level N+1 is LEVEL_EXP[N]. */
export const LEVEL_EXP = [0, 0, 1000, 2200, 3600, 5300, 7300, 9700, 12500, 15800, 19600];

/**
 * Lower bounds of the stack-size tiers shown on hover instead of exact counts
 * (words for each tier are in i18n).
 */
export const STACK_SIZE_TIERS = [1, 5, 10, 20, 50, 100];

// --- Battle -----------------------------------------------------------------------

/** Battlefield size in hexes. */
export const BATTLE_WIDTH = 15;
export const BATTLE_HEIGHT = 11;
/** Damage multiplier per point of attack over defense (and its inverse below). */
export const ATTACK_STEP = 1.05;
export const DAMAGE_MULT_MIN = 0.3;
export const DAMAGE_MULT_MAX = 3;
/** A shooter fighting hand to hand, or shooting further than this, deals half damage. */
export const SHOOTER_MELEE_FACTOR = 0.5;
export const LONG_SHOT_DISTANCE = 10;
export const LONG_SHOT_FACTOR = 0.5;
/** Defend: defense grows by this share (rounded up) until the stack's next turn. */
export const DEFEND_BONUS = 0.3;
/** A neutral stack splits into one battle stack per this many creatures (max 5). */
export const NEUTRAL_SPLIT = 10;
export const MAX_NEUTRAL_STACKS = 5;
/** Experience for a victory = sum of defeated creatures' power × this. */
export const EXP_PER_POWER = 5;
/** Safety net: an unfinished battle after this many rounds goes to the defender. */
export const MAX_BATTLE_ROUNDS = 100;
