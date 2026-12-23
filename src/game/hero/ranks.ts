// The titles of a hero: which choice waits, and the choice itself. docs/mechanics/rank-titles.md#formula
import type { CommandOutcome, GameState, Hero } from "../core";
import { rankTitlesOf } from "../content";
import { RANK_LEVELS } from "../config";
import type { HeroEvent } from "./events";

/**
 * The title choice that waits for the hero, or null: the lowest level of RANK_LEVELS it has reached and holds no title
 * of, once no skill of that level or a lower one waits. Derived from the hero's own fields and stored nowhere, so a
 * loaded save, a computer player's worker and a replay see the same choice. Pure.
 */
export function pendingRank(hero: Pick<Hero, "level" | "classId" | "ranks" | "levelUps">): { level: number; titles: string[] } | null {
  for (const level of RANK_LEVELS) {
    if (hero.level < level || (hero.levelUps[0]?.level ?? Infinity) <= level) return null;
    const titles = rankTitlesOf(hero.classId, level);
    if (titles.length > 0 && !titles.some((id) => hero.ranks.includes(id))) return { level, titles };
  }
  return null;
}

/** Whether a choice of the hero's levels waits: the skill of a new level or a title. */
export const hasLevelChoice = (hero: Hero): boolean => hero.levelUps.length > 0 || pendingRank(hero) !== null;

/** Gives the hero on the map the title, one of those its waiting choice offers. Emits rankChosen. Mutates after validating. */
export function chooseRank(state: GameState, heroId: number, rank: string): CommandOutcome<HeroEvent> {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !pendingRank(hero)?.titles.includes(rank)) return { ok: false, reason: "invalid" };
  hero.ranks.push(rank);
  return { ok: true, events: [{ type: "rankChosen", heroId, rank }] };
}
