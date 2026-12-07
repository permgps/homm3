// Raising a hero's own primary skills outside a level-up (map objects).
// docs/mechanics/map-objects.md#formula
import type { GameState, PrimarySkills } from "../core";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";

/**
 * Adds `amount` to the hero's own primary skill `skill` (the totals the rules
 * read come through the bonus system on top of it). One of the three writers
 * of the hero's own primary skills, with createHero and addExperience. Emits
 * primaryChanged.
 * Mutates.
 */
export function addPrimary(state: GameState, heroId: number, skill: keyof PrimarySkills, amount: number): HeroEvent[] {
  const hero = heroById(state, heroId);
  hero.primary[skill] += amount;
  return [{ type: "primaryChanged", heroId, skill, amount }];
}
