// The breath along a line of hexes: a strike of its own in one of six directions, from a standstill, that hits every stack
// on the line once and draws no answer. It reads the parameters of the ability lineBreath, never a creature.
// docs/mechanics/line-breath.md#formula
import type { BattleState, BattleUnit, GameState } from "../core";
import { abilityParam, hasAbility, stackDef, CREATURES } from "../content";
import { total, unitBonuses } from "../bonus";
import { attackAgainst, damageBounds } from "./damage";
import { elementFactor, immuneToElement, kindle, leaveEffect, wound } from "./breathEffects";
import type { BattleEvent } from "./events";
import { hexIndex, hexStep, inField, occupiedHexes } from "./hex";
import { rollDamage } from "./rng";
import { siegeBlocks } from "./siege";
import { blockedBySpell, freeOnAttack } from "./spells";

export interface LineBreath {
  element: string;
  length: number;
  percent: number;
  uses: number;
}

/** The six directions of hexStep. */
export const BREATH_DIRECTIONS: readonly number[] = [0, 1, 2, 3, 4, 5];

/** The breath of a stack by its ability, or null. */
export function breathOf(creature: string, path?: readonly string[]): LineBreath | null {
  const def = stackDef(creature, path);
  if (!def || !hasAbility(def, "lineBreath")) return null;
  const num = (key: string): number => {
    const v = abilityParam(def, "lineBreath", key);
    return typeof v === "number" ? v : 0;
  };
  return { element: String(abilityParam(def, "lineBreath", "element")), length: num("length"), percent: num("percent"), uses: num("uses") };
}

/** What a new unit is given: all its breaths, nothing when it has none. */
export function supplyOf(creature: string, path?: readonly string[]): Pick<BattleUnit, "breathsLeft"> {
  const breath = breathOf(creature, path);
  return breath ? { breathsLeft: breath.uses } : {};
}

/** The breaths the unit has left in this battle; a unit that says nothing has them all. */
export function breathsLeft(unit: BattleUnit): number {
  return unit.breathsLeft ?? breathOf(unit.creature, unit.path)?.uses ?? 0;
}

/**
 * The hexes (field indices, from the breather outward) that a breath of the unit in the direction reaches: from the first
 * hex outside its body on the way from its head, up to `length` of them, until the edge, an obstacle, a standing wall or
 * an intact gate. Stacks do not end it.
 */
export function breathLine(_state: GameState, b: BattleState, unit: BattleUnit, direction: number): number[] {
  const length = breathOf(unit.creature, unit.path)?.length ?? 0;
  const body = occupiedHexes(unit);
  const line: number[] = [];
  let hex = hexStep(unit, direction);
  while (body.some((h) => h.x === hex.x && h.y === hex.y)) hex = hexStep(hex, direction);
  for (; line.length < length; hex = hexStep(hex, direction)) {
    if (!inField(b, hex.x, hex.y)) break;
    const i = hexIndex(b, hex.x, hex.y);
    if (b.obstacles.includes(i) || blockedBySpell(b, hex.x, hex.y) || siegeBlocks(b, i)) break;
    line.push(i);
  }
  return line;
}

/** Every living stack with a hex on the line, once, friend or foe, in the order of the units. */
export function stacksOnLine(b: BattleState, unit: BattleUnit, line: readonly number[]): BattleUnit[] {
  return b.units.filter((u) => u !== unit && u.count > 0 && occupiedHexes(u).some((h) => line.includes(hexIndex(b, h.x, h.y))));
}

/**
 * The bounds of the breath's damage on one stack: the breath's percent of the ordinary damage by attack and defense,
 * with what changes those, the roll of the damage or all damage taken; nothing that belongs to a blow or a shot alone.
 * Zeros for a stack immune to the element.
 */
export function breathDamage(state: GameState, b: BattleState, unit: BattleUnit, target: BattleUnit): [number, number] {
  const breath = breathOf(unit.creature, unit.path);
  if (!breath || immuneToElement(target, breath.element)) return [0, 0];
  const { increase, reduce } = attackAgainst(state, b, unit, target);
  const taken = 1 - total(unitBonuses(state, b, target.id), "damageReductionPercent") / 100;
  const { minDamage, maxDamage } = CREATURES[unit.creature];
  return damageBounds(unitBonuses(state, b, unit.id), unit.count, [minDamage, maxDamage], (1 + increase) * (1 - reduce) * taken * (breath.percent / 100) * elementFactor(target, breath.element));
}

/** The unit breathes in the direction (the caller checked that it may): one use is spent, every stack on the line is hit. Mutates. */
export function breathe(state: GameState, b: BattleState, unit: BattleUnit, direction: number, events: BattleEvent[]): void {
  const breath = breathOf(unit.creature, unit.path);
  if (!breath) return;
  const { element } = breath;
  const line = breathLine(state, b, unit, direction);
  unit.breathsLeft = breathsLeft(unit) - 1;
  events.push({ type: "breathed", unitId: unit.id, element, direction, hexes: line });
  for (const target of stacksOnLine(b, unit, line)) {
    // Gone with an earlier one of the line: a copy whose original has just died.
    if (target.count <= 0) continue;
    const hit = { type: "breathHit" as const, attackerId: unit.id, targetId: target.id, element };
    if (immuneToElement(target, element)) {
      events.push({ ...hit, damage: 0, killed: 0, immune: true });
      continue;
    }
    const [lo, hi] = breathDamage(state, b, unit, target);
    const damage = rollDamage(b, lo, hi, unit, target);
    wound(state, b, target, damage, (killed) => ({ ...hit, damage, killed, immune: false }), events);
    // A blinded stack is freed by the damage, as by a blow (./spells); a dead one keeps what a raise would find.
    if (target.count <= 0) continue;
    freeOnAttack(b, target, events);
    leaveEffect(target, element, events);
  }
  kindle(b, unit, element, line, events);
}
