// Experience and level-ups. docs/mechanics/mana-and-experience.md#experience-gain-and-level-ups
import type { GameState } from "../core";
import { LEVEL_EXP } from "../config";
import { heroBonuses, total } from "../bonus";
import type { HeroEvent } from "./events";
import { rollPrimary, rollSkillOffers } from "./levelUp";
import { heroById } from "./lookup";

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

/**
 * Adds `amount` experience, raised by the experiencePercent total and rounded
 * down, then takes every level threshold crossed (LEVEL_EXP; its last index is
 * the highest level): each level raises one primary skill by the class's roll
 * and queues a pending level-up with its skill offers in hero.levelUps. Only
 * the oldest pending level-up keeps the offers drawn here; a later one is drawn
 * again when the one before it is resolved (resolveLevelUp), so the guarantee
 * counters see only offers the player is shown. Emits expGained, then one
 * levelUp per level in order. With `exact` the experience bonus is not
 * applied. Mutates.
 */
export function addExperience(state: GameState, heroId: number, amount: number, exact = false): HeroEvent[] {
  const hero = heroById(state, heroId);
  // `exact`: the amount is added as it is (a level bought at a tree of knowledge, docs/mechanics/map-objects.md#formula).
  const percent = exact ? 0 : total(heroBonuses(state, heroId), "experiencePercent");
  const gained = Math.floor((amount * (100 + percent)) / 100 + EPSILON);
  hero.exp += gained;
  const events: HeroEvent[] = [{ type: "expGained", heroId, amount: gained }];
  while (hero.level + 1 < LEVEL_EXP.length && hero.exp >= LEVEL_EXP[hero.level + 1]) {
    hero.level++;
    const primary = rollPrimary(state, hero);
    hero.primary[primary] += 1;
    const shown = hero.levelUps.length === 0;
    const counters = { wisdom: hero.lastWisdomOffer, school: hero.lastSchoolOffer };
    const skills = rollSkillOffers(state, hero);
    if (!shown) {
      // Provisional offers: the guarantees count only offers that are shown.
      hero.lastWisdomOffer = counters.wisdom;
      hero.lastSchoolOffer = counters.school;
    }
    hero.levelUps.push({ level: hero.level, primary, skills });
    events.push({ type: "levelUp", heroId, level: hero.level, primary, skills: skills.map((o) => ({ ...o })) });
  }
  return events;
}
