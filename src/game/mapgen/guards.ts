// Guards of a generated map: the creature pool of each tier, the guard total
// an object's value gives at a protection index, and the one stack that holds
// it (docs/mechanics/map-generator.md#formula, docs/mechanics/map-artifacts.md#formula).
import { NEUTRAL_DISPOSITIONS, newStack, randInt, type ArmySlot, type Point, type Rng, type Tier } from "../core";
import { CREATURES } from "../content";
import {
  GENERATED_DISPOSITION_WEIGHTS,
  GUARD_MAX_AVERAGE_COUNT,
  GUARD_MIN_AVERAGE_COUNT,
  GUARD_MIN_TOTAL,
  GUARD_PROTECTION,
  GUARD_PROTECTION_INDEX,
  GUARD_SPREAD_DIVISOR,
  GUARD_SPREAD_FROM,
  ZONE_MONSTER_STRENGTH,
} from "../config";
import type { Builder } from "./scenery";
import type { ZoneKind } from "./zones";

/** An id of a content table with its draw weight. */
export interface PoolEntry {
  id: string;
  weight: number;
}

const ALL_TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * The creatures a guard of this tier may be: every creature of the tier that is not summoned only — basic and
 * upgraded, of every faction and the neutrals — weight 1 each (docs/mechanics/map-generator.md#content-tables).
 */
export function guardPool(tier: Tier): PoolEntry[] {
  return Object.entries(CREATURES)
    .filter(([, def]) => def.tier === tier && !def.summonOnly)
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
export function zoneProtectionIndex(kind: ZoneKind): number {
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
export function guardArmy(rng: Rng, total: number, tiers: readonly Tier[]): ArmySlot[] {
  if (total <= 0) return [];
  const fits = (pool: PoolEntry[]) =>
    pool.filter((e) => {
      const avg = averageCount(total, e.id);
      return avg >= GUARD_MIN_AVERAGE_COUNT && avg < GUARD_MAX_AVERAGE_COUNT;
    });
  let candidates = fits(tiers.flatMap((t) => guardPool(t)));
  if (candidates.length === 0) candidates = fits(ALL_TIERS.flatMap((t) => guardPool(t)));
  if (candidates.length === 0) {
    const all = ALL_TIERS.flatMap((t) => guardPool(t));
    const strongest = all.reduce((a, b) => (CREATURES[b.id].aiValue > CREATURES[a.id].aiValue ? b : a));
    const count = Math.min(GUARD_MAX_AVERAGE_COUNT - 1, Math.max(1, averageCount(total, strongest.id)));
    return [newStack(strongest.id, count)];
  }
  const creature = weightedPick(rng, candidates);
  const avg = averageCount(total, creature);
  if (avg < GUARD_SPREAD_FROM) return [newStack(creature, avg)];
  const quarter = Math.floor(avg / GUARD_SPREAD_DIVISOR);
  return [newStack(creature, avg + randInt(rng, 0, quarter) - randInt(rng, 0, quarter))];
}

/** One disposition drawn by the generator's weights (docs/mechanics/neutral-creatures.md#what-we-adopt). */
function drawDisposition(rng: Rng) {
  const sum = NEUTRAL_DISPOSITIONS.reduce((s, d) => s + GENERATED_DISPOSITION_WEIGHTS[d], 0);
  let r = rng() * sum;
  for (const d of NEUTRAL_DISPOSITIONS) {
    r -= GENERATED_DISPOSITION_WEIGHTS[d];
    if (r < 0) return d;
  }
  return NEUTRAL_DISPOSITIONS.filter((d) => GENERATED_DISPOSITION_WEIGHTS[d] > 0).pop() ?? NEUTRAL_DISPOSITIONS[0];
}

/**
 * A wandering stack at `at` holding `army` (one stack), with a disposition drawn by the generator's weights and no
 * stored reaction; its surroundings are kept clear so it stays visible and reachable.
 */
export function placeMonster(gen: Builder, rng: Rng, at: Point, army: ArmySlot[]): void {
  if (army.length === 0) return;
  const disposition = drawDisposition(rng);
  gen.add({ kind: "monster", x: at.x, y: at.y, creature: army[0].creature, count: army[0].count, disposition, pendingReaction: null });
  for (const d of [-1, 0, 1]) for (const e of [-1, 0, 1]) if (d !== 0 || e !== 0) gen.take(at.x + d, at.y + e, 2);
}
