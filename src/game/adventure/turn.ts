// Calendar, income and the end of a day.
import type { GameState, Resources } from "../core";
import { RESOURCE_IDS, emptyResources } from "../content";
import { DAYS_PER_WEEK, MINE_INCOME, NEUTRAL_WEEKLY_GROWTH, TOWN_INCOME, WEEKS_PER_MONTH } from "../config";
import type { AdventureEvent } from "./events";

export function calendar(day: number): { month: number; week: number; dayOfWeek: number } {
  return {
    month: Math.floor(day / (DAYS_PER_WEEK * WEEKS_PER_MONTH)) + 1,
    week: (Math.floor(day / DAYS_PER_WEEK) % WEEKS_PER_MONTH) + 1,
    dayOfWeek: (day % DAYS_PER_WEEK) + 1,
  };
}

/** Resources the player receives each day. */
export function dailyIncome(state: GameState, playerId: number): Resources {
  const income = emptyResources();
  for (const obj of state.objects) {
    if (obj.kind === "town" && obj.owner === playerId) income.gold += TOWN_INCOME;
    if (obj.kind === "mine" && obj.owner === playerId) income[obj.resource] += MINE_INCOME[obj.resource];
  }
  return income;
}

/** Ends the current player's day. Single-player prototype: the next day starts at once. */
export function endTurn(state: GameState): AdventureEvent[] {
  const events: AdventureEvent[] = [];
  state.day++;
  events.push({ type: "newDay", day: state.day });

  if (state.day % DAYS_PER_WEEK === 0) {
    for (const obj of state.objects) {
      if (obj.kind === "monster") obj.count = Math.ceil(obj.count * (1 + NEUTRAL_WEEKLY_GROWTH));
    }
    events.push({ type: "newWeek", week: Math.floor(state.day / DAYS_PER_WEEK) + 1 });
  }

  for (const player of state.players) {
    const income = dailyIncome(state, player.id);
    for (const r of RESOURCE_IDS) player.resources[r] += income[r];
    if (player.isHuman) events.push({ type: "income", resources: income });
  }

  for (const hero of state.heroes) hero.mp = hero.maxMp;
  return events;
}
