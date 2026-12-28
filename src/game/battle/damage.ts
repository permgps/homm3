// The parts of the damage formula that a blow, a shot and a breath along a line share: attack against defense, the roll
// of the stack, and the loss of health. docs/mechanics/core-numbers.md#damage-formula
import type { BattleState, BattleUnit, Bonus, BonusType, GameState } from "../core";
import { total, unitBonuses } from "../bonus";
import { ATTACK_BONUS_CAP, ATTACK_BONUS_PER_POINT, DEFEND_BONUS, DEFENSE_REDUCTION_CAP, DEFENSE_REDUCTION_PER_POINT } from "../config";

/** Absorbs floating-point noise before rounding down (damage is a product of small decimals). */
export const EPSILON = 1e-9;

/** A unit's effective attack, defense, speed or hit points: the total of the bonuses acting on it. */
export function stat(state: GameState, b: BattleState, unit: BattleUnit, type: BonusType): number {
  return total(unitBonuses(state, b, unit.id), type);
}

/** Defense of a stack, with the Defend bonus (rounded down) while it is defending. */
function effectiveDefense(state: GameState, b: BattleState, unit: BattleUnit): number {
  const d = stat(state, b, unit, "defense");
  return unit.defending ? d + Math.floor(d * DEFEND_BONUS + EPSILON) : d;
}

/**
 * What the attack of one unit makes against the defense of another: a share more or a share less. `only` names the
 * bonus that adds to the attack in this kind of strike alone; `used` is what of the defense counts. A frenzied unit
 * turns its defense into attack and defends with 0; a defense below zero counts as 0.
 * docs/mechanics/battle-spells.md#bonus-types-proposed-by-the-spell-briefs
 */
export function attackAgainst(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  only: "meleeAttack" | "rangedAttack" | null = null,
  used: (defense: number) => number = (defense) => defense,
): { increase: number; reduce: number } {
  const ab = unitBonuses(state, b, attacker.id);
  let attack = total(ab, "attack") + (only === null ? 0 : total(ab, only));
  const frenzy = total(ab, "defenseToAttackPercent");
  if (frenzy > 0) attack += Math.floor((Math.max(0, effectiveDefense(state, b, attacker)) * frenzy) / 100 + EPSILON);
  const defense = total(unitBonuses(state, b, target.id), "defenseToAttackPercent") > 0 ? 0 : Math.max(0, effectiveDefense(state, b, target));
  const diff = attack - used(defense);
  return {
    increase: diff >= 0 ? Math.min(ATTACK_BONUS_CAP, diff * ATTACK_BONUS_PER_POINT) : 0,
    reduce: diff < 0 ? Math.min(DEFENSE_REDUCTION_CAP, -diff * DEFENSE_REDUCTION_PER_POINT) : 0,
  };
}

/**
 * The bounds of the damage of `count` creatures of base damage `lo` to `hi` times `mult`, rounded down, at least 1. A
 * fixed damage roll among the bonuses (curse-like at the low end, bless-like at the high end), never below 1 per
 * creature, makes them one number.
 */
export function damageBounds(bonuses: Bonus[], count: number, [min, max]: [number, number], mult: number): [number, number] {
  const fixed = bonuses.find((x) => x.type === "damageRoll" && (x.subtype === "min" || x.subtype === "max"));
  if (fixed) {
    const perCreature = Math.max(1, (fixed.subtype === "min" ? min : max) + total(bonuses, "damageRoll", fixed.subtype));
    const d = Math.max(1, Math.floor(count * perCreature * mult + EPSILON));
    return [d, d];
  }
  const lo = Math.max(1, Math.floor(count * min * mult + EPSILON));
  return [lo, Math.max(lo, Math.floor(count * max * mult + EPSILON))];
}

/** Takes `damage` from the health of the stack (mutates); returns how many of its creatures died. */
export function loseHealth(state: GameState, b: BattleState, unit: BattleUnit, damage: number): number {
  const hp = stat(state, b, unit, "hp");
  const before = unit.count;
  const left = Math.max(0, (unit.count - 1) * hp + unit.hp - damage);
  unit.count = Math.ceil(left / hp);
  unit.hp = unit.count > 0 ? left - (unit.count - 1) * hp : 0;
  return before - unit.count;
}
