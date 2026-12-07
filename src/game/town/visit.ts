// Bonuses a hero takes by entering an own town. docs/mechanics/town-buildings.md (visitBonus rows)
import type { GameState } from "../core";
import { addEffect, type HeroEvent } from "../hero";
import { activeBuildings, buildingDef, getTown } from "./buildings";

/**
 * Gives the hero the visit bonus of each active building of the town: a
 * once-only bonus only to a hero not yet in TownObject.visitedBy (who is then
 * recorded), another on every visit. Forwards the hero events. Mutates.
 */
export function applyVisitBonuses(state: GameState, townId: number, heroId: number): HeroEvent[] {
  const town = getTown(state, townId);
  if (!town || !state.heroes.some((h) => h.id === heroId)) return [];
  const events: HeroEvent[] = [];
  const firstVisit = !town.visitedBy.includes(heroId);
  let tookOnce = false;
  for (const id of activeBuildings(state, townId)) {
    for (const effect of buildingDef(town, id)?.effects ?? []) {
      if (effect.kind !== "visitBonus") continue;
      if (effect.once && !firstVisit) continue;
      if (effect.once) tookOnce = true;
      events.push(...addEffect(state, heroId, effect.bonus, { kind: "building", id }));
    }
  }
  if (tookOnce) town.visitedBy.push(heroId);
  return events;
}
