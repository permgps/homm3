// Calendar, income and the end of a day.
import type { GameState, Resources } from "../core";
import { RESOURCE_IDS, emptyResources } from "../content";
import { DAYS_PER_WEEK, MINE_INCOME, NEUTRAL_MAX_COUNT, NEUTRAL_WEEKLY_GROWTH, TOWN_INCOME, WEEKS_PER_MONTH } from "../config";
import { expire, heroBonuses, total } from "../bonus";
import { heroMovementPoints, regenerateMana } from "../hero";
import type { AdventureEvent } from "./events";

export function calendar(day: number): { month: number; week: number; dayOfWeek: number } {
  return {
    month: Math.floor(day / (DAYS_PER_WEEK * WEEKS_PER_MONTH)) + 1,
    week: (Math.floor(day / DAYS_PER_WEEK) % WEEKS_PER_MONTH) + 1,
    dayOfWeek: (day % DAYS_PER_WEEK) + 1,
  };
}

/**
 * Resources the player receives each day: towns, mines, and each hero's
 * goldPerDay total (Estates) and resourcePerDay total per resource
 * (docs/mechanics/secondary-skills.md#what-reads-each-bonus). Pure.
 */
export function dailyIncome(state: GameState, playerId: number): Resources {
  const income = emptyResources();
  for (const obj of state.objects) {
    if (obj.kind === "town" && obj.owner === playerId) income.gold += TOWN_INCOME;
    if (obj.kind === "mine" && obj.owner === playerId) income[obj.resource] += MINE_INCOME[obj.resource];
  }
  for (const hero of state.heroes) {
    if (hero.owner !== playerId) continue;
    const hb = heroBonuses(state, hero.id);
    income.gold += total(hb, "goldPerDay");
    for (const r of RESOURCE_IDS) income[r] += total(hb, "resourcePerDay", r);
  }
  return income;
}

/**
 * Resources the player receives at the start of each week from its heroes'
 * armies: each hero's resourcePerWeek total per resource (creatures carrying
 * the ability). Pure.
 * docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows
 */
export function weeklyIncome(state: GameState, playerId: number): Resources {
  const income = emptyResources();
  for (const hero of state.heroes) {
    if (hero.owner !== playerId) continue;
    const hb = heroBonuses(state, hero.id);
    for (const r of RESOURCE_IDS) income[r] += total(hb, "resourcePerWeek", r);
  }
  return income;
}

/** Ends the current player's day. Single-player prototype: the next day starts at once. */
export function endTurn(state: GameState): AdventureEvent[] {
  const events: AdventureEvent[] = [];
  state.day++;
  events.push({ type: "newDay", day: state.day });

  const newWeek = state.day % DAYS_PER_WEEK === 0;
  // Timed hero effects that end with the day, and with the week on a new week
  // (docs/mechanics/bonus-system.md#durations).
  for (const hero of state.heroes) {
    expire(hero.effects, "dayEnd");
    if (newWeek) expire(hero.effects, "weekEnd");
  }

  if (newWeek) {
    // Neutral stacks grow by a share, rounded down, up to a cap; a stack
    // marked noGrowth keeps its size (docs/mechanics/neutral-creatures.md#weekly-growth).
    for (const obj of state.objects) {
      if (obj.kind === "monster" && !obj.noGrowth && obj.count < NEUTRAL_MAX_COUNT) {
        obj.count = Math.min(NEUTRAL_MAX_COUNT, Math.floor(obj.count * (1 + NEUTRAL_WEEKLY_GROWTH) + 1e-9));
      }
    }
    events.push({ type: "newWeek", week: Math.floor(state.day / DAYS_PER_WEEK) + 1 });
  }

  // Spell points come back with the new day (docs/mechanics/mana-and-experience.md#daily-spell-points).
  for (const player of state.players) regenerateMana(state, player.id);

  for (const player of state.players) {
    const income = dailyIncome(state, player.id);
    // The weekly resources of creature abilities come with the first day of a week.
    if (newWeek) {
      const weekly = weeklyIncome(state, player.id);
      for (const r of RESOURCE_IDS) income[r] += weekly[r];
    }
    for (const r of RESOURCE_IDS) player.resources[r] += income[r];
    if (player.isHuman) events.push({ type: "income", resources: income });
  }

  // A new day: movement points from the army's slowest creature.
  for (const hero of state.heroes) hero.maxMp = heroMovementPoints(state, hero);
  for (const hero of state.heroes) hero.mp = hero.maxMp;
  return events;
}
