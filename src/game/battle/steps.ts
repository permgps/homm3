// How far a stack walks or flies in one battle turn: its speed with every bonus, read through a table. The order of
// turns and the hero's daily movement go on reading the speed itself. docs/mechanics/battle-zones.md#formula
import type { BattleState, BattleUnit, GameState } from "../core";
import { total, unitBonuses } from "../bonus";
import { BATTLE_STEPS_BY_SPEED } from "../config";

/** The hexes a creature of this speed may walk in one battle turn («Ход»). The only reader of BATTLE_STEPS_BY_SPEED. */
export function stepsOfSpeed(speed: number): number {
  return BATTLE_STEPS_BY_SPEED[Math.min(Math.max(0, Math.floor(speed)), BATTLE_STEPS_BY_SPEED.length - 1)];
}

/** The hexes the unit may walk in one turn (points of movement: a swamp hex costs two), its speed with every bonus. */
export function battleSteps(state: GameState, b: BattleState, unit: BattleUnit): number {
  return stepsOfSpeed(total(unitBonuses(state, b, unit.id), "speed"));
}
