// Where the heroes of a game are: the check that a hero is in one place at a time
// (docs/mechanics/captivity.md#edge-cases). Test-only.
import type { GameState } from "../core";
import { HEROES } from "../content";

/**
 * Every place that holds the hero of this definition, by name: on the map or in a garrison, a prison of the
 * map, the pool (a tavern shows a hero of the pool, it is no place of its own), held by a player, away on a
 * task. A dismissed hero is nowhere.
 */
export function heroPlaces(state: GameState, defId: string): string[] {
  return [
    ...state.heroes.filter((h) => h.defId === defId).map((h) => `heroes:${h.id}`),
    ...state.objects.filter((o) => o.kind === "visitable" && o.prisonHero === defId).map((o) => `prison:${o.id}`),
    ...state.heroPool.filter((e) => e.defId === defId).map(() => "pool"),
    ...state.captives.filter((c) => c.hero.defId === defId).map((c) => `captives:${c.holder}`),
    ...state.absences.filter((a) => a.hero.defId === defId).map((a) => `absences:${a.owner}`),
  ];
}

/** The heroes in two places or more, each with its places; and every tavern offer that is in play (it must wait in the pool or be out of the game). */
export function misplacedHeroes(state: GameState): string[] {
  const out = Object.keys(HEROES)
    .map((defId) => ({ defId, places: heroPlaces(state, defId) }))
    .filter(({ places }) => places.length > 1)
    .map(({ defId, places }) => `${defId}: ${places.join(", ")}`);
  const offered: string[] = [];
  for (const player of state.players) {
    for (const defId of player.tavern) {
      if (defId === null) continue;
      const places = heroPlaces(state, defId).filter((p) => p !== "pool");
      if (places.length > 0) out.push(`${defId}: offered to ${player.id}, ${places.join(", ")}`);
      if (offered.includes(defId)) out.push(`${defId}: offered twice`);
      offered.push(defId);
    }
  }
  return out;
}
