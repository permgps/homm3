import type { GameState, Hero } from "../core";
import { LEVEL_EXP } from "../config";
import type { AdventureEvent } from "./events";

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

export function addExp(hero: Hero, amount: number): AdventureEvent[] {
  const events: AdventureEvent[] = [{ type: "expGained", heroId: hero.id, amount }];
  hero.exp += amount;
  while (hero.level + 1 < LEVEL_EXP.length && hero.exp >= LEVEL_EXP[hero.level + 1]) {
    hero.level++;
    events.push({ type: "levelUp", heroId: hero.id, level: hero.level });
  }
  return events;
}
