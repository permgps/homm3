// Whether the player has just chosen a tactic of auto-battle: another one, or the same one again.
import type { Settings } from "../settings";

/**
 * A change of the settings that chooses a tactic. The same one chosen again leaves settings alike in everything; a change
 * of something else (the pace, the sound) shows in what it changed and chooses none.
 */
export function tacticChosen(now: Settings, was: Settings): boolean {
  if (now === was) return false;
  return now.battleTactic !== was.battleTactic || sameSettings(now, was);
}

export const sameSettings = (a: Settings, b: Settings): boolean => (Object.keys(a) as (keyof Settings)[]).every((key) => a[key] === b[key]);
