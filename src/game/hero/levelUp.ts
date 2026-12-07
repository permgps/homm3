// Level-up rolls. docs/mechanics/primary-skills.md#level-up-primary-roll
import { rollState, type GameState, type Hero, type PrimarySkills } from "../core";
import { HERO_CLASSES } from "../content";
import { PRIMARY_CHANCE_HIGH_FROM_LEVEL } from "../config";

/** The order the roll walks the cumulative chances in. */
const ROLL_ORDER: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];

/**
 * The primary skill a level-up raises, drawn once from the game RNG with the
 * class's chances for the hero's new level (hero.level, already raised by the
 * caller): the low band below PRIMARY_CHANCE_HIGH_FROM_LEVEL, the high band
 * from it on. Neither reads nor changes the hero's primary skills.
 */
export function rollPrimary(state: GameState, hero: Hero): keyof PrimarySkills {
  const { low, high } = HERO_CLASSES[hero.classId].primaryChances;
  const band = hero.level >= PRIMARY_CHANCE_HIGH_FROM_LEVEL ? high : low;
  const r = Math.floor(rollState(state) * 100);
  let acc = 0;
  for (const skill of ROLL_ORDER) {
    acc += band[skill];
    if (r < acc) return skill;
  }
  return ROLL_ORDER[ROLL_ORDER.length - 1];
}
