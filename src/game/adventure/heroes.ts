import type { GameState, Hero } from "../core";

export function getHero(state: GameState, heroId: number): Hero {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) throw new Error(`No hero ${heroId}`);
  return hero;
}

export function findHero(state: GameState, heroId: number): Hero | undefined {
  return state.heroes.find((h) => h.id === heroId);
}

/** Puts a hero to sleep or wakes it up. */
export function setAsleep(state: GameState, heroId: number, asleep: boolean): void {
  getHero(state, heroId).asleep = asleep;
}

/**
 * The hero after `currentId` (in list order, wrapping) that still can act: it
 * is awake and has movement left. Falls back to any awake hero, then to null.
 */
export function nextHeroId(state: GameState, currentId: number | null): number | null {
  const mine = state.heroes.filter((h) => h.owner === state.currentPlayer);
  if (!mine.length) return null;
  const start = mine.findIndex((h) => h.id === currentId);
  const order = mine.map((_, k) => mine[(start + 1 + k) % mine.length]);
  const ready = order.find((h) => !h.asleep && h.mp > 0);
  return (ready ?? order.find((h) => !h.asleep))?.id ?? null;
}
