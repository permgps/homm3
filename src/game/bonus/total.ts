// Totals of bonuses: limiters, stacking, then base → percent → add.
// docs/mechanics/bonus-system.md#formula
import type { Bonus, BonusLimiter, BonusSource, BonusType, TerrainId, Tier } from "../core";

/** What a bonus is evaluated against (the traits of a unit). Not persisted. */
export interface BonusContext {
  side?: "own" | "enemy";
  tier?: Tier;
  creature?: string;
  faction?: string;
  terrain?: TerrainId;
  ranged?: boolean;
}

/** Types whose sources never collapse: two copies of one income source both pay. */
const ALWAYS_STACKING_TYPES: ReadonlySet<BonusType> = new Set<BonusType>(["goldPerDay", "resourcePerDay"]);
/** Types where the best source counts instead of the sum (a school level, a morale floor). */
const HIGHEST_TYPES: ReadonlySet<BonusType> = new Set<BonusType>(["schoolLevel", "moraleMinimum"]);

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

/**
 * Does the limiter admit the context? Every field the limiter sets must be
 * matched by the context; a field the context lacks is not matched.
 * The living and siege-defender fields are not checked yet.
 */
function admits(limiter: BonusLimiter | undefined, ctx: BonusContext): boolean {
  if (!limiter) return true;
  if (limiter.side !== undefined && limiter.side !== ctx.side) return false;
  if (limiter.tier && (ctx.tier === undefined || !limiter.tier.includes(ctx.tier))) return false;
  if (limiter.creature && (ctx.creature === undefined || !limiter.creature.includes(ctx.creature))) return false;
  if (limiter.faction && (ctx.faction === undefined || !limiter.faction.includes(ctx.faction))) return false;
  if (limiter.terrain && (ctx.terrain === undefined || !limiter.terrain.includes(ctx.terrain))) return false;
  if (limiter.ranged !== undefined && limiter.ranged !== ctx.ranged) return false;
  return true;
}

/**
 * The bonuses of one type that count, after the stacking rule: bonuses with the
 * same source, type and subtype do not stack, and the last one in the list
 * counts (a recast spell replaces the earlier cast). Keeps list order.
 */
function stacked(bonuses: Bonus[], type: BonusType, subtype?: string, ctx?: BonusContext): Bonus[] {
  const live = bonuses.filter(
    (b) =>
      b.type === type &&
      (subtype === undefined ? b.subtype === undefined : b.subtype === undefined || b.subtype === subtype) &&
      (ctx === undefined || admits(b.limiter, ctx)),
  );
  if (ALWAYS_STACKING_TYPES.has(type)) return live;
  const key = (b: Bonus) => `${b.subtype ?? ""}|${b.source.kind}|${b.source.id}`;
  const last = new Map<string, Bonus>();
  for (const b of live) last.set(key(b), b);
  return live.filter((b) => last.get(key(b)) === b);
}

/**
 * The total of one bonus type. With a subtype, bonuses without a subtype also
 * count (they apply to every subtype); without one, only those without. With a
 * context, bonuses whose limiter does not admit it are dropped; without one, no
 * limiter is checked. Base values add up, percent bonuses scale the base, the
 * result is rounded down once, then flat additions follow. May be negative:
 * callers clamp. Pure.
 */
export function total(bonuses: Bonus[], type: BonusType, subtype?: string, ctx?: BonusContext): number {
  const live = stacked(bonuses, type, subtype, ctx);
  if (HIGHEST_TYPES.has(type)) return Math.max(0, ...live.map((b) => b.value));
  let base = 0;
  let percent = 0;
  let add = 0;
  for (const b of live) {
    if (b.mode === "base") base += b.value;
    else if (b.mode === "percent") percent += b.value;
    else add += b.value;
  }
  return Math.floor((base * (100 + percent)) / 100 + EPSILON) + add;
}

/**
 * One row per contributing source after the stacking rule, in list order, with
 * the value it adds to the total (a percent bonus as its share of the base).
 * Bonuses without a subtype only; no limiter is checked. Pure.
 */
export function breakdown(bonuses: Bonus[], type: BonusType): { source: BonusSource; value: number }[] {
  const live = stacked(bonuses, type);
  const base = live.filter((b) => b.mode === "base").reduce((s, b) => s + b.value, 0);
  return live.map((b) => ({ source: b.source, value: b.mode === "percent" ? (base * b.value) / 100 : b.value }));
}
