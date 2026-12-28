// How far a stack walks or flies in one battle turn: its speed with every bonus, read through a table. The order of
// turns and the hero's daily movement go on reading the speed itself. docs/mechanics/battle-zones.md#formula
import type { BattleState, BattleUnit, GameState } from "../core";
import { total, unitBonuses } from "../bonus";
import { BATTLE_STEPS_BY_SPEED } from "../config";

/** The hexes the unit may walk in one turn (points of movement: a swamp hex costs two). The only reader of BATTLE_STEPS_BY_SPEED. */
export function battleSteps(state: GameState, b: BattleState, unit: BattleUnit): number {
  const speed = Math.max(0, Math.floor(total(unitBonuses(state, b, unit.id), "speed")));
  return BATTLE_STEPS_BY_SPEED[Math.min(speed, BATTLE_STEPS_BY_SPEED.length - 1)];
}
