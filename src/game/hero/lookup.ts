// Module-private helper of hero/: not re-exported by index.ts (the public
// lookup is adventure's getHero).
import type { GameState, Hero } from "../core";

/** The hero with this id; throws when there is none (callers validate first). */
export function heroById(state: GameState, heroId: number): Hero {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) throw new Error(`No hero ${heroId}`);
  return hero;
}
