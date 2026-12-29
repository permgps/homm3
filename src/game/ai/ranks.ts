// Which title the computer player takes: the table's weight of each title for the hero as it stands.
// docs/mechanics/rank-titles.md#formula
import type { GameState, Hero } from "../core";
import { CREATURES, rankTitle, spellDef, stackAiValue, type RankCondition } from "../content";
import { armyStrength } from "../hero";

/** The part (0…1) of the army's AI value that its shooters (or all others) make up; 0 for an army of nobody. */
function armyShare(hero: Hero, of: "melee" | "shooters"): number {
  let all = 0;
  let part = 0;
  for (const { creature, count, path } of hero.army) {
    const def = CREATURES[creature];
    if (!def) continue;
    const value = stackAiValue(creature, path) * count;
    all += value;
    if (def.shots > 0 === (of === "shooters")) part += value;
  }
  return all > 0 ? part / all : 0;
}

/** Whether no other hero of the owner, on the map or away on an errand, has a stronger army. */
function isStrongest(state: GameState, hero: Hero): boolean {
  const own = armyStrength(state, hero.army, hero.id);
  const others = [...state.heroes, ...state.absences.map((a) => a.hero)].filter((h) => h.owner === hero.owner && h.id !== hero.id);
  return others.every((h) => armyStrength(state, h.army, h.id) <= own);
}

/** How far the condition holds for the hero: 0 or 1, or the part of the army it speaks of. */
function holds(state: GameState, hero: Hero, when: RankCondition): number {
  switch (when.kind) {
    case "skill":
      return hero.skills.some((s) => (when.anyOf as readonly string[]).includes(s.id)) ? 1 : 0;
    case "armyShare":
      return armyShare(hero, when.of);
    case "strongest":
      return isStrongest(state, hero) === when.is ? 1 : 0;
    case "spells":
      return hero.spells.length >= (when.atLeast ?? 0) && hero.spells.length < (when.below ?? Infinity) ? 1 : 0;
    case "damagingSpell":
      return hero.spells.some((id) => spellDef(id)?.kind === "battle" && spellDef(id)?.tags.includes("damage")) ? 1 : 0;
  }
}

/** The weight of the title for the hero: its base plus the additions that suit the hero; 0 for an unknown title. Pure. */
export function rankWeight(state: GameState, hero: Hero, title: string): number {
  const weight = rankTitle(title)?.weight;
  if (!weight) return 0;
  return weight.more.reduce((sum, { add, when }) => sum + add * holds(state, hero, when), weight.base);
}

/** The title of the greatest weight, the first of them on a tie. Draws nothing. Pure. */
export function bestRank(state: GameState, hero: Hero, titles: readonly string[]): string {
  const weights = titles.map((id) => rankWeight(state, hero, id));
  return titles[weights.indexOf(Math.max(...weights))];
}
