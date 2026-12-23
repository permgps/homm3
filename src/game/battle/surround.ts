// Surround: a melee strike deals more damage for every other living creature stack that fights for the attacker's
// side beside the target. Read off the field at the moment of the strike; nothing is stored.
// docs/mechanics/surround.md
import type { BattleState, BattleUnit } from "../core";
import { SURROUND_DAMAGE_STEP, SURROUND_MAX_ALLIES } from "../config";
import { hexesAdjacent, occupiedHexes } from "./hex";

/**
 * Every stack that helps the attacker's strike on the target, also beyond the
 * counted most. Nobody helps a shot, a retaliation, a war machine or a strike on
 * the attacker's own side. A two-hex stack flanks, and is flanked, with either hex.
 */
export function surroundingUnits(b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, retaliation = false): BattleUnit[] {
  if (ranged || retaliation || attacker.machine !== null || attacker.side === target.side) return [];
  const around = occupiedHexes(target);
  // `side` is the side a stack fights for now: a subjugated one helps its new side.
  return b.units.filter((u) => u.id !== attacker.id && u.count > 0 && u.machine === null && u.side === attacker.side && hexesAdjacent(occupiedHexes(u), around));
}

/** How many stacks the bonus of this strike counts, 0 to SURROUND_MAX_ALLIES. */
export function surroundCount(b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, retaliation = false): number {
  return Math.min(SURROUND_MAX_ALLIES, surroundingUnits(b, attacker, target, ranged, retaliation).length);
}

/** The whole percent added to the sum of increases for `count` counted stacks. */
export function surroundPercent(count: number): number {
  return Math.round(SURROUND_DAMAGE_STEP * 100) * count;
}
