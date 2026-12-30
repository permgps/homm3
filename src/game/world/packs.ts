// What a wandering stack is made of: the creatures of each level, the total an object's value gives at a
// protection index, the one stack that holds a total, and how it takes a hero. Used by the map generator for its
// guards and by the week start for what appears later.
// docs/mechanics/map-generator.md#formula, docs/mechanics/map-artifacts.md#formula, docs/mechanics/neutral-creatures.md#new-packs
import { NEUTRAL_DISPOSITIONS, newStack, pick, randInt, type ArmySlot, type NeutralDisposition, type Rng, type Tier } from "../core";
import { CREATURES, FACTIONS, stackAiValue, stageForms } from "../content";
import {
  GENERATED_DISPOSITION_WEIGHTS,
  GUARD_MAX_AVERAGE_COUNT,
  GUARD_MIN_AVERAGE_COUNT,
  GUARD_MIN_TOTAL,
  GUARD_PROTECTION,
  GUARD_PROTECTION_INDEX,
  GUARD_SPREAD_DIVISOR,
  GUARD_SPREAD_FROM,
  NEUTRAL_MAX_COUNT,
  ZONE_MONSTER_STRENGTH,
} from "../config";

/** An id of a content table with its draw weight. */
export interface PoolEntry {
  id: string;
  weight: number;
}

export const ALL_TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The stage of a creature, 0 for an unknown one. */
export function creatureStage(id: string): number {
  return CREATURES[id]?.stage ?? 0;
}

/** The highest stage of a guard nothing else allows more: all the generator draws. */
const GUARD_MAX_STAGE = 1;

/**
 * The creatures a guard of this tier may be: every creature of the tier up to stage `maxStage` that is not summoned
 * only, of every faction and the neutrals, weight 1 each (docs/mechanics/map-generator.md#content-tables).
 */
export function guardPool(tier: Tier, maxStage = GUARD_MAX_STAGE): PoolEntry[] {
  return Object.entries(CREATURES)
    .filter(([id, def]) => def.tier === tier && !def.summonOnly && creatureStage(id) <= maxStage)
    .map(([id]) => ({ id, weight: 1 }));
}

/** One id drawn with chance proportional to its weight (one draw from `rng`). */
export function weightedPick(rng: Rng, pool: readonly PoolEntry[]): string {
  const sum = pool.reduce((s, e) => s + e.weight, 0);
  let r = rng() * sum;
  for (const e of pool) {
    r -= e.weight;
    if (r < 0) return e.id;
  }
  return pool[pool.length - 1].id;
}

/** The protection index of a zone kind's objects: the map's index plus the zone's monster strength, within 1…5. */
export function zoneProtectionIndex(kind: keyof typeof ZONE_MONSTER_STRENGTH): number {
  return Math.min(GUARD_PROTECTION.length, Math.max(1, GUARD_PROTECTION_INDEX + ZONE_MONSTER_STRENGTH[kind]));
}

/** The guards' total AI value for an object or connection of this value at a protection index 1…5; 0 under GUARD_MIN_TOTAL. */
export function guardTotal(value: number, index: number): number {
  const [m1, c1, m2, c2] = GUARD_PROTECTION[Math.min(GUARD_PROTECTION.length, Math.max(1, index)) - 1];
  const total = Math.max(0, value - m1) * c1 + Math.max(0, value - m2) * c2;
  return total < GUARD_MIN_TOTAL ? 0 : total;
}

/** Average count of `creature` for a total, rounded half up. */
function averageCount(total: number, creature: string): number {
  return Math.floor(total / CREATURES[creature].aiValue + 0.5);
}

/**
 * The guard stack for a total: one creature drawn from the pools of the tiers (else of every tier) whose average
 * count lies in GUARD_MIN_AVERAGE_COUNT…GUARD_MAX_AVERAGE_COUNT − 1, its count the average spread by the
 * reference rule; when no creature fits, the strongest creature with its count clamped. [] for a total of 0.
 */
export function guardArmy(rng: Rng, total: number, tiers: readonly Tier[], maxStage = GUARD_MAX_STAGE): ArmySlot[] {
  if (total <= 0) return [];
  const fits = (pool: PoolEntry[]) =>
    pool.filter((e) => {
      const avg = averageCount(total, e.id);
      return avg >= GUARD_MIN_AVERAGE_COUNT && avg < GUARD_MAX_AVERAGE_COUNT;
    });
  let candidates = fits(tiers.flatMap((t) => guardPool(t, maxStage)));
  if (candidates.length === 0) candidates = fits(ALL_TIERS.flatMap((t) => guardPool(t, maxStage)));
  if (candidates.length === 0) {
    const all = ALL_TIERS.flatMap((t) => guardPool(t, maxStage));
    const strongest = all.reduce((a, b) => (CREATURES[b.id].aiValue > CREATURES[a.id].aiValue ? b : a));
    const count = Math.min(GUARD_MAX_AVERAGE_COUNT - 1, Math.max(1, averageCount(total, strongest.id)));
    return [newStack(strongest.id, count)];
  }
  const creature = weightedPick(rng, candidates);
  return [spreadStack(rng, creature, averageCount(total, creature))];
}

/** A stack of about `average` creatures: the average spread by the reference rule, never above what a neutral stack grows to. */
function spreadStack(rng: Rng, creature: string, average: number): ArmySlot {
  if (average < GUARD_SPREAD_FROM) return newStack(creature, average);
  const quarter = Math.floor(average / GUARD_SPREAD_DIVISOR);
  return newStack(creature, Math.min(NEUTRAL_MAX_COUNT, average + randInt(rng, 0, quarter) - randInt(rng, 0, quarter)));
}

/**
 * The guard for a total that no creature of these tiers holds with fewer than GUARD_MAX_AVERAGE_COUNT any more: the
 * strongest of them, as many as the total takes, up to NEUTRAL_MAX_COUNT. Null while guardArmy finds one of the tiers.
 */
export function outgrownGuard(rng: Rng, total: number, tiers: readonly Tier[]): ArmySlot | null {
  const strongest = tiers.flatMap((t) => guardPool(t)).reduce((a, b) => (CREATURES[b.id].aiValue > CREATURES[a.id].aiValue ? b : a)).id;
  if (averageCount(total, strongest) < GUARD_MAX_AVERAGE_COUNT) return null;
  return spreadStack(rng, strongest, averageCount(total, strongest));
}

/**
 * The way a stack that appears came to its creature: for every stage between the base and its own one direction, drawn
 * among those the line has. Nothing is drawn, and the path is empty, for a creature of stage 0 or I.
 */
export function drawPath(rng: Rng, creature: string): string[] {
  const def = CREATURES[creature];
  const line = def && FACTIONS[def.faction]?.creatures[def.tier];
  if (!line) return [];
  return Array.from({ length: Math.max(0, def.stage - 1) }, (_, i) => pick(rng, stageForms(line, i + 1)));
}

/** How many creatures with this path are worth as much as `count` of them without one, at least one. */
export function countOnPath(creature: string, count: number, path: readonly string[]): number {
  return Math.max(1, Math.round((count * stackAiValue(creature)) / Math.max(1, stackAiValue(creature, path))));
}

/** One disposition drawn by the generator's weights (docs/mechanics/neutral-creatures.md#what-we-adopt). */
export function drawDisposition(rng: Rng): NeutralDisposition {
  const sum = NEUTRAL_DISPOSITIONS.reduce((s, d) => s + GENERATED_DISPOSITION_WEIGHTS[d], 0);
  let r = rng() * sum;
  for (const d of NEUTRAL_DISPOSITIONS) {
    r -= GENERATED_DISPOSITION_WEIGHTS[d];
    if (r < 0) return d;
  }
  return NEUTRAL_DISPOSITIONS.filter((d) => GENERATED_DISPOSITION_WEIGHTS[d] > 0).pop() ?? NEUTRAL_DISPOSITIONS[0];
}
