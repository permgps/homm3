// Spell power: the numbers of a spell's effects for a caster at a school
// level, before anything about the target. docs/mechanics/battle-spells.md#formula
import type { Bonus, GameState } from "../core";
import { HEROES, spellDef, type SpellEffectSpec } from "../content";
import { SPECIALTY_SPELL_PERCENT_PER_LEVEL, SPELL_DURATION_MIN_ROUNDS, SPELL_POWER_MIN } from "../config";
import { heroBonuses, total } from "../bonus";
import type { CasterRef } from "./types";

/** One effect's numbers: `amount` by its kind (see spellEffectValue), `rounds` its duration or null. */
export type SpellEffectValue = { kind: SpellEffectSpec["kind"]; amount: number; rounds: number | null };

/** The hero's spell power, at least SPELL_POWER_MIN. */
function heroPower(hb: Bonus[]): number {
  return Math.max(SPELL_POWER_MIN, total(hb, "spellPower"));
}

/**
 * Rounds of a timed effect: a power-scaled one lasts base + perPower × power
 * plus the hero's spellDuration total, at least SPELL_DURATION_MIN_ROUNDS; a
 * fixed one keeps its base (duration artifacts do not apply); neither: null
 * (the bonus's own duration, e.g. until the battle ends).
 */
function timedRounds(durationBase: number, durationPerPower: number, power: number, hb: Bonus[]): number | null {
  if (durationPerPower > 0) return Math.max(SPELL_DURATION_MIN_ROUNDS, durationBase + durationPerPower * power + total(hb, "spellDuration"));
  return durationBase !== 0 ? durationBase : null;
}

/**
 * Raises a damage amount by the hero's damage percent bonuses: the school orb
 * (the best over the spell's schools of the school-subtyped part, never
 * summed) and Sorcery (no subtype) multiply each other. Not rounded: the one
 * floor comes after the target's factors (battle/spells.ts).
 */
function raisedDamage(amount: number, schools: readonly string[], hb: Bonus[]): number {
  const sorcery = total(hb, "spellDamagePercent");
  const orb = Math.max(0, ...schools.map((s) => total(hb, "spellDamagePercent", s) - sorcery));
  return (((amount * (100 + orb)) / 100) * (100 + sorcery)) / 100;
}

/**
 * The numbers of each effect of `spell` at `schoolLevel`, in the order of
 * SPELLS[spell].effects[schoolLevel]. `amount`: damage, heal and resurrect —
 * base + perPower × power (damage then raised by the hero's damage percents);
 * summon — perPower × power creatures before rounding; bonus — its value;
 * every other kind 0 (its numbers are read from the spec). `rounds`: bonus
 * and control — see timedRounds; hexObstacle — its durationBase (null = no
 * round limit); every other kind null. Target-dependent factors (resistance,
 * protection, vulnerability, a specialty by target tier) are task 21's. Power
 * of a hero caster: its spellPower total, at least SPELL_POWER_MIN. Pure.
 */
export function spellEffectValue(state: GameState, caster: CasterRef, spell: string, schoolLevel: 0 | 1 | 2 | 3): SpellEffectValue[] {
  const def = spellDef(spell);
  if (!def) throw new Error(`Unknown spell ${spell}`);
  if (caster.kind === "creature") throw new Error("creature caster power not implemented");
  const hb = heroBonuses(state, caster.heroId);
  const power = heroPower(hb);
  return def.effects[schoolLevel].map((e): SpellEffectValue => {
    switch (e.kind) {
      case "damage":
        return { kind: e.kind, amount: raisedDamage(e.base + e.perPower * power, def.schools, hb), rounds: null };
      case "heal":
      case "resurrect":
        return { kind: e.kind, amount: e.base + e.perPower * power, rounds: null };
      case "summon":
        return { kind: e.kind, amount: e.perPower * power, rounds: null };
      case "bonus":
        return { kind: e.kind, amount: e.bonus.value, rounds: timedRounds(e.durationBase, e.durationPerPower, power, hb) };
      case "control":
        return { kind: e.kind, amount: 0, rounds: timedRounds(e.durationBase, e.durationPerPower, power, hb) };
      case "hexObstacle":
        return { kind: e.kind, amount: 0, rounds: e.durationBase };
      default:
        return { kind: e.kind, amount: 0, rounds: null };
    }
  });
}

/** The spell power of a hero caster: its spellPower total, at least SPELL_POWER_MIN. Pure. */
export function spellPower(state: GameState, caster: CasterRef): number {
  if (caster.kind === "creature") throw new Error("creature caster power not implemented");
  return heroPower(heroBonuses(state, caster.heroId));
}

/**
 * Rounds of an effect with its own duration numbers (a clone's lifetime): see
 * timedRounds — power-scaled with the hero's spellDuration total, a fixed base
 * kept, null when neither. Pure.
 */
export function spellRounds(state: GameState, caster: CasterRef, durationBase: number, durationPerPower: number): number | null {
  if (caster.kind === "creature") throw new Error("creature caster power not implemented");
  const hb = heroBonuses(state, caster.heroId);
  return timedRounds(durationBase, durationPerPower, heroPower(hb), hb);
}

/**
 * A spell's damage raised by the hero's school orb and Sorcery (they multiply),
 * not rounded: battle/spells.ts applies the specialty before it and the
 * target's factors after it, then floors once. docs/mechanics/battle-spells.md#damage
 */
export function raiseSpellDamage(state: GameState, heroId: number, spell: string, amount: number): number {
  const def = spellDef(spell);
  if (!def) throw new Error(`Unknown spell ${spell}`);
  return raisedDamage(amount, def.schools, heroBonuses(state, heroId));
}

/**
 * The hero's spell specialty percent for `spell` (before the division by the
 * target's tier): SPECIALTY_SPELL_PERCENT_PER_LEVEL × hero level when the
 * hero's specialty is that spell, else 0. docs/mechanics/specialties.md#formula
 */
export function spellSpecialtyPercent(state: GameState, heroId: number, spell: string): number {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return 0;
  const spec = Object.prototype.hasOwnProperty.call(HEROES, hero.defId) ? HEROES[hero.defId].specialty : undefined;
  return spec?.kind === "spell" && spec.spell === spell ? SPECIALTY_SPELL_PERCENT_PER_LEVEL * hero.level : 0;
}

/**
 * A spell effect raised by the specialty on a target of tier n:
 * floor(C × (100 + percent / n) / 100); C unchanged without the specialty.
 * docs/mechanics/specialties.md#formula
 */
export function specialtyEffect(amount: number, percent: number, tier: number): number {
  if (percent <= 0) return amount;
  return Math.floor((amount * (100 + percent / tier)) / 100 + 1e-9);
}
