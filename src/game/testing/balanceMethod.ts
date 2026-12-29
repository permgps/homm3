// The creature value method and the rules that turn the reference rows into
// the balance numbers, exactly as docs/mechanics/creature-balance.md#formula
// states them. Test-only: the balance test recomputes the config from here.
import type { Tier } from "../core";
import type { Corridor } from "../config";
import type { ReferenceCreature } from "./referenceCreatures";

/** The stats the value method reads (a CreatureDef or a reference row). */
export interface ValueInput {
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  speed: number;
  shots: number;
}

interface ValueCoefficients {
  C0: number;
  DMG: number;
  HP: number;
  ATT: number;
  DEF: number;
  SPD: number;
}

/** Fitted coefficients (docs/mechanics/creature-balance.md#weighted-value-method). */
const AI_COEFFICIENTS: ValueCoefficients = { C0: 2.0363, DMG: 0.396, HP: 0.5955, ATT: 0.0308, DEF: 0.0057, SPD: 0.4844 };
const FIGHT_COEFFICIENTS: ValueCoefficients = { C0: 2.4841, DMG: 0.339, HP: 0.6431, ATT: 0.0329, DEF: 0.0065, SPD: 0.177 };

/**
 * Ability reference table (docs/mechanics/creature-balance.md#ability-reference-table):
 * the weight each ability adds to the log-value. The first three are fitted on the
 * reference rows, the last two are ours, from the duels of the bench. A shooter is a
 * creature with shots > 0 or the `shooter` ability (the two agree for our creatures);
 * every other ability id adds 0.
 */
export const ABILITY_WEIGHTS: Record<"flying" | "shooter" | "noRetaliation" | "doubleStrike" | "doubleShot", { ai: number; fight: number }> = {
  flying: { ai: 0.0154, fight: -0.0461 },
  shooter: { ai: 0.2068, fight: -0.0236 },
  noRetaliation: { ai: 0.2343, fight: 0.2065 },
  doubleStrike: { ai: 0.2, fight: 0.2 },
  doubleShot: { ai: 0.32, fight: 0.32 },
};

function logValue(def: ValueInput, k: ValueCoefficients): number {
  const avgDamage = (def.minDamage + def.maxDamage) / 2;
  return k.C0 + k.DMG * Math.log(avgDamage) + k.HP * Math.log(def.hp) + k.ATT * def.attack + k.DEF * def.defense + k.SPD * Math.log(def.speed);
}

/**
 * AI value and fight value of a creature by the weighted method: its stats and
 * the ability ids it has (the balance test reads them through hasAbility; a
 * reference row passes its abilities by hand).
 */
export function weightedValue(def: ValueInput, abilities: readonly string[] = []): { aiValue: number; fightValue: number } {
  let ai = logValue(def, AI_COEFFICIENTS);
  let fight = logValue(def, FIGHT_COEFFICIENTS);
  if (def.shots > 0 || abilities.includes("shooter")) {
    ai += ABILITY_WEIGHTS.shooter.ai;
    fight += ABILITY_WEIGHTS.shooter.fight;
  }
  for (const id of ["flying", "noRetaliation", "doubleStrike", "doubleShot"] as const) {
    if (!abilities.includes(id)) continue;
    ai += ABILITY_WEIGHTS[id].ai;
    fight += ABILITY_WEIGHTS[id].fight;
  }
  return { aiValue: Math.floor(Math.exp(ai) + 0.5), fightValue: Math.floor(Math.exp(fight) + 0.5) };
}

/** Median: the middle value, or the unrounded mean of the two middle values. */
export function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Rounds to 4 decimal places, half away from zero. */
export function round4(x: number): number {
  return (Math.sign(x) * Math.round(Math.abs(x) * 10_000)) / 10_000;
}

export const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

const CORRIDOR_KEYS = ["attack", "defense", "hp", "minDamage", "maxDamage", "speed", "cost", "growth", "fightValue", "aiValue"] as const;

/** min / median / max of each characteristic over a row set. */
export function corridorOf(rows: readonly ReferenceCreature[]): Corridor {
  const out = {} as Corridor;
  for (const key of CORRIDOR_KEYS) {
    const v = rows.map((r) => r[key]);
    out[key] = { min: Math.min(...v), median: median(v), max: Math.max(...v) };
  }
  return out;
}

/** The corridor of every tier and group (docs/mechanics/creature-balance.md#corridor-rule). */
export function corridors(rows: readonly ReferenceCreature[]): Record<Tier, { base: Corridor; upgraded: Corridor }> {
  const out = {} as Record<Tier, { base: Corridor; upgraded: Corridor }>;
  for (const t of TIERS) {
    out[t] = {
      base: corridorOf(rows.filter((r) => r.tier === t && !r.upgraded)),
      upgraded: corridorOf(rows.filter((r) => r.tier === t && r.upgraded)),
    };
  }
  return out;
}

/** Median base growth of the town rows (towns 1–9, neutrals excluded), a .5 rounded up (docs/mechanics/creature-balance.md#tier-growth-rule). */
export function tierGrowth(rows: readonly ReferenceCreature[]): Record<Tier, number> {
  const out = {} as Record<Tier, number>;
  for (const t of TIERS) {
    out[t] = Math.floor(median(rows.filter((r) => r.tier === t && !r.upgraded && r.town >= 1 && r.town <= 9).map((r) => r.growth)) + 0.5);
  }
  return out;
}

/** Median gold per AI value of all rows of each tier, rounded to 4 places (docs/mechanics/creature-balance.md#cost-ratio-rule). */
export function costPerAiValue(rows: readonly ReferenceCreature[]): Record<Tier, number> {
  const out = {} as Record<Tier, number>;
  for (const t of TIERS) out[t] = round4(median(rows.filter((r) => r.tier === t).map((r) => r.cost / r.aiValue)));
  return out;
}

/** Faction strength: Σ aiValue × growth over the base rows and over the upgraded rows (docs/mechanics/creature-balance.md#faction-strength-rule). */
export function factionStrength(rows: readonly { upgraded: boolean; aiValue: number; growth: number }[]): { base: number; upgraded: number } {
  let base = 0;
  let upgraded = 0;
  for (const r of rows) {
    if (r.upgraded) upgraded += r.aiValue * r.growth;
    else base += r.aiValue * r.growth;
  }
  return { base, upgraded };
}
