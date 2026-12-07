// Calendar, income and the end of a day.
import type { Difficulty, GameState, Resources } from "../core";
import { RESOURCE_IDS, emptyResources } from "../content";
import { AI_DIFFICULTY, DAYS_PER_WEEK, MINE_INCOME, NEUTRAL_MAX_COUNT, NEUTRAL_WEEKLY_GROWTH, WEEKS_PER_MONTH } from "../config";
import { expire, heroBonuses, total } from "../bonus";
import { heroMovementPoints, regenerateMana, restoreMana, type HeroEvent } from "../hero";
import { applyWeeklyGrowth, garrisonHero, hasMageGuild, refreshTavern, townIncome, visitingHero, type TownEvent } from "../town";
import { refreshDwellings } from "./dwellings";
import type { AdventureEvent } from "./events";

export function calendar(day: number): { month: number; week: number; dayOfWeek: number } {
  return {
    month: Math.floor(day / (DAYS_PER_WEEK * WEEKS_PER_MONTH)) + 1,
    week: (Math.floor(day / DAYS_PER_WEEK) % WEEKS_PER_MONTH) + 1,
    dayOfWeek: (day % DAYS_PER_WEEK) + 1,
  };
}

/**
 * Resources the player receives each day: towns (their halls and resource
 * buildings, town/income.ts), mines, and each hero's
 * goldPerDay total (Estates) and resourcePerDay total per resource
 * (docs/mechanics/secondary-skills.md#what-reads-each-bonus). Pure.
 */
export function dailyIncome(state: GameState, playerId: number): Resources {
  const income = emptyResources();
  for (const obj of state.objects) {
    if (obj.kind === "town" && obj.owner === playerId) {
      const town = townIncome(state, obj.id);
      for (const r of RESOURCE_IDS) income[r] += town[r];
    }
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

/**
 * A computer player's income of one day after its difficulty percentage
 * (docs/mechanics/difficulty.md#formula): per resource class, the running total
 * of the week rounded down, so a week pays the rounded weekly bonus. Pure.
 */
export function aiIncome(income: Resources, difficulty: Difficulty, dayOfWeek: number): Resources {
  const percent = AI_DIFFICULTY[difficulty].incomePercent;
  const out = emptyResources();
  for (const r of RESOURCE_IDS) {
    const p = r === "gold" ? percent.gold : r === "wood" || r === "ore" ? percent.common : percent.rare;
    out[r] = Math.floor((income[r] * p * dayOfWeek) / 100) - Math.floor((income[r] * p * (dayOfWeek - 1)) / 100);
  }
  return out;
}

/**
 * Starts a new day for every player at once (docs/mechanics/victory-loss.md#what-we-adopt): the day number,
 * the weekly processing on a new week, income, spell points, movement points. Called by the session's end of
 * turn when the turn order wraps (and by module tests).
 */
export function startNewDay(state: GameState): (AdventureEvent | TownEvent | HeroEvent)[] {
  const events: (AdventureEvent | TownEvent | HeroEvent)[] = [];
  state.day++;
  events.push({ type: "newDay", day: state.day });
  // Every town may order a building again (docs/mechanics/town-buildings.md#what-we-adopt).
  for (const obj of state.objects) if (obj.kind === "town") obj.builtToday = false;

  const newWeek = state.day % DAYS_PER_WEEK === 0;
  // Timed hero effects that end with the day, and with the week on a new week
  // (docs/mechanics/bonus-system.md#durations).
  for (const hero of state.heroes) {
    expire(hero.effects, "dayEnd");
    // Daily spell limits start again (docs/mechanics/spell-book.md#what-we-adopt).
    hero.spellUsesToday = {};
    if (newWeek) expire(hero.effects, "weekEnd");
  }
  // Adventure-spell reveals past their last day end (docs/mechanics/adventure-spells.md#formula): what
  // they showed beyond the fog is hidden again.
  let revealsEnded = false;
  for (const player of state.players) {
    const kept = player.revealed.filter((r) => r.until >= state.day);
    if (kept.length !== player.revealed.length) {
      player.revealed = kept;
      revealsEnded = true;
    }
  }
  if (revealsEnded) events.push({ type: "objectsChanged" }, { type: "fogChanged" });

  if (newWeek) {
    // Neutral stacks grow by a share, rounded down, up to a cap; a stack
    // marked noGrowth keeps its size (docs/mechanics/neutral-creatures.md#weekly-growth).
    for (const obj of state.objects) {
      if (obj.kind === "monster" && !obj.noGrowth && obj.count < NEUTRAL_MAX_COUNT) {
        obj.count = Math.min(NEUTRAL_MAX_COUNT, Math.floor(obj.count * (1 + NEUTRAL_WEEKLY_GROWTH) + 1e-9));
      }
    }
    events.push({ type: "newWeek", week: Math.floor(state.day / DAYS_PER_WEEK) + 1 });
    // Town dwellings grow at the start of each week (docs/mechanics/creature-growth.md#what-we-adopt).
    events.push(...applyWeeklyGrowth(state));
    // Map dwellings: the stock is a week's growth again and the strong tiers' guards stand in full (docs/mechanics/creature-dwellings.md#formula).
    refreshDwellings(state);
    // Every player's tavern offers two new heroes, players in order (docs/mechanics/tavern.md#what-we-adopt).
    for (const player of state.players) events.push(...refreshTavern(state, player.id));
  }

  // Spell points come back with the new day (docs/mechanics/mana-and-experience.md#daily-spell-points).
  for (const player of state.players) regenerateMana(state, player.id);
  // A hero starting the day in an own guild town, at its entrance or in its garrison, has its mana restored in full
  // (docs/mechanics/mage-guild.md#what-we-adopt).
  for (const obj of state.objects) {
    if (obj.kind !== "town" || obj.owner === null || !hasMageGuild(state, obj.id)) continue;
    for (const hero of [visitingHero(state, obj), garrisonHero(state, obj)]) {
      if (hero && hero.owner === obj.owner) events.push(...restoreMana(state, hero.id, "full"));
    }
  }

  for (const player of state.players) {
    let income = dailyIncome(state, player.id);
    // The weekly resources of creature abilities come with the first day of a week.
    if (newWeek) {
      const weekly = weeklyIncome(state, player.id);
      for (const r of RESOURCE_IDS) income[r] += weekly[r];
    }
    // A computer player's income follows its difficulty (docs/mechanics/difficulty.md#what-we-adopt).
    if (!player.isHuman) income = aiIncome(income, state.session.difficulty, calendar(state.day).dayOfWeek);
    for (const r of RESOURCE_IDS) player.resources[r] += income[r];
    if (player.isHuman) events.push({ type: "income", resources: income });
  }

  // A new day: movement points from the army's slowest creature.
  for (const hero of state.heroes) hero.maxMp = heroMovementPoints(state, hero);
  for (const hero of state.heroes) hero.mp = hero.maxMp;
  return events;
}
