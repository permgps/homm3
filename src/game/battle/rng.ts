// The battle's own random numbers: the RNG state lives inside BattleState, so
// a battle replays exactly from its saved state.
import type { BattleState } from "../core";
import { rngStep } from "../core";

/** Next random number in [0, 1) from the battle's own RNG state. */
export function random(b: BattleState): number {
  const r = rngStep(b.rngState);
  b.rngState = r.state;
  return r.value;
}

/** A chance roll on the battle RNG (`chance` in [0, 1]); a chance of 0 draws nothing. */
export function roll(b: BattleState, chance: number): boolean {
  return chance > 0 && random(b) < chance;
}
