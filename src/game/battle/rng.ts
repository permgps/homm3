// The battle's own random numbers: the RNG state lives inside BattleState, so
// a battle replays exactly from its saved state.
import type { BattleState, BattleUnit } from "../core";
import { rngStep } from "../core";

/**
 * A copy of a battle on which a strike is tried out for its forecast (./rehearsal.ts): no chance comes true on it, and
 * whoever tries the strike says what each blow deals. It never reads the numbers the battle will draw, and it is never
 * stored.
 */
export interface Rehearsal extends BattleState {
  dealt: (lo: number, hi: number, attacker: BattleUnit, target: BattleUnit, by: DamageBy) => number;
}

/** The bounds of the same blow dealt by another number of creatures of the attacker. */
export type DamageBy = (count: number) => [number, number];

const isRehearsal = (b: BattleState): b is Rehearsal => "dealt" in b;

/** On a rehearsal: above every chance but a certain one. */
const NEVER = 1 - Number.EPSILON;

/** Next random number in [0, 1) from the battle's own RNG state. */
export function random(b: BattleState): number {
  if (isRehearsal(b)) return NEVER;
  const r = rngStep(b.rngState);
  b.rngState = r.state;
  return r.value;
}

/** A chance roll on the battle RNG (`chance` in [0, 1]); a chance of 0 draws nothing. */
export function roll(b: BattleState, chance: number): boolean {
  return chance > 0 && random(b) < chance;
}

/** The damage of one blow: a whole number from `lo` to `hi`, each equally likely. Only a rehearsal asks for `by`. */
export function rollDamage(b: BattleState, lo: number, hi: number, attacker: BattleUnit, target: BattleUnit, by: DamageBy = () => [lo, hi]): number {
  return isRehearsal(b) ? b.dealt(lo, hi, attacker, target, by) : lo + Math.floor(random(b) * (hi - lo + 1));
}
