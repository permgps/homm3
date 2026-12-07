// Learning secondary skills. docs/mechanics/secondary-skills.md#learning-a-skill
import type { GameState } from "../core";
import type { SkillId } from "../content";
import { MAX_SECONDARY_SKILLS } from "../config";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";

/**
 * Sets an owned skill to `level`, or appends a new skill at `level` (the list
 * keeps the order of learning). A new skill beyond MAX_SECONDARY_SKILLS is
 * refused: nothing changes and no event is returned. The only writer of
 * hero.skills besides createHero. Mutates.
 */
export function learnSkill(state: GameState, heroId: number, skill: SkillId, level: 1 | 2 | 3): HeroEvent[] {
  const hero = heroById(state, heroId);
  const owned = hero.skills.find((s) => s.id === skill);
  if (owned) owned.level = level;
  else if (hero.skills.length < MAX_SECONDARY_SKILLS) hero.skills.push({ id: skill, level });
  else return [];
  return [{ type: "skillLearned", heroId, skill, level }];
}
