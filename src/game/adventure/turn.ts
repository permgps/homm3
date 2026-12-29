// Calendar, income and the end of a day.
import { regionOf, type Difficulty, type GameState, type Resources, type TerrainId } from "../core";
import { RESOURCE_IDS, emptyResources } from "../content";
import { AI_DIFFICULTY, DAYS_PER_WEEK, LANDS_MINE_SHARE, MINE_INCOME, NEUTRAL_MAX_COUNT, NEUTRAL_WEEKLY_GROWTH, WEEKS_PER_MONTH } from "../config";
import { expire, heroBonuses, tickDays, total } from "../bonus";
import { buildOccupancy, type World } from "../world";
import { heroMovementPoints, regenerateMana, restoreMana, type HeroEvent } from "../hero";
import { activeBuildings, applyWeeklyGrowth, buildingDef, captivesDayStart, errandsDayStart, garrisonHero, hasMageGuild, refreshErrands, refreshTavern, townIncome, visitingHero, type TownEvent } from "../town";
import { bondMeetings } from "./bonds";
import { refreshDwellings } from "./dwellings";
import type { AdventureEvent } from "./events";
import { dropGoalParts } from "./regalia";
import { renewMineGuards, spawnWeeklyPacks } from "./weeklyPacks";

export function calendar(day: number): { month: number; week: number; dayOfWeek: number } {
  return {
    month: Math.floor(day / (DAYS_PER_WEEK * WEEKS_PER_MONTH)) + 1,
    week: (Math.floor(day / DAYS_PER_WEEK) % WEEKS_PER_MONTH) + 1,
    dayOfWeek: (day % DAYS_PER_WEEK) + 1,
  };
}

const NOBODY: ReadonlySet<number> = new Set();

/** The daily income of one player by source; `total` is the per-resource sum of the four parts. */
export interface KingdomIncome {
  /** The towns' halls and other buildings without the silos. */
  towns: Resources;
  /** The player's mines (MINE_INCOME per mine). */
  mines: Resources;
  /** The resource silos' share of the towns' income. */
  silos: Resources;
  /** Heroes' daily gold and resources: specialties, secondary skills, artifacts. */
  specialties: Resources;
  total: Resources;
}

/**
 * Resources the player receives each day, by source: towns (their halls and resource buildings,
 * town/income.ts, the resource silos apart), mines, and each hero's goldPerDay total (Estates) and
 * resourcePerDay total per resource (docs/mechanics/secondary-skills.md#what-reads-each-bonus). The one
 * place the per-source rule lives; `dailyIncome` is its total. `away`: ids of heroes that give nothing, because they
 * were not on the map that day. Pure.
 */
export function kingdomIncome(state: GameState, playerId: number, away: ReadonlySet<number> = NOBODY): KingdomIncome {
  const towns = emptyResources();
  const mines = emptyResources();
  const silos = emptyResources();
  const specialties = emptyResources();
  for (const obj of state.objects) {
    if (obj.kind === "town" && obj.owner === playerId) {
      const town = townIncome(state, obj.id);
      for (const r of RESOURCE_IDS) towns[r] += town[r];
      // The silo's share is read from the same building effects townIncome sums, and moved to its own column.
      for (const id of activeBuildings(state, obj.id)) {
        const def = buildingDef(obj, id);
        if (def?.kind !== "silo") continue;
        for (const effect of def.effects) {
          if (effect.kind !== "resourcePerDay") continue;
          silos[effect.resource] += effect.amount;
          towns[effect.resource] -= effect.amount;
        }
      }
    }
    if (obj.kind === "mine" && obj.owner === playerId) mines[obj.resource] += MINE_INCOME[obj.resource];
  }
  for (const hero of state.heroes) {
    if (hero.owner !== playerId || away.has(hero.id)) continue;
    const hb = heroBonuses(state, hero.id);
    specialties.gold += total(hb, "goldPerDay");
    for (const r of RESOURCE_IDS) specialties[r] += total(hb, "resourcePerDay", r);
  }
  const sum = emptyResources();
  for (const r of RESOURCE_IDS) sum[r] = towns[r] + mines[r] + silos[r] + specialties[r];
  return { towns, mines, silos, specialties, total: sum };
}

/** Resources the player receives each day: the total of `kingdomIncome`, without the heroes in `away`. Pure. */
export function dailyIncome(state: GameState, playerId: number, away: ReadonlySet<number> = NOBODY): Resources {
  return kingdomIncome(state, playerId, away).total;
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

/** What the mines of a region of this terrain give its owner in a turn. Pure. */
export function mineShare(terrain: TerrainId): Resources {
  return { ...emptyResources(), ...LANDS_MINE_SHARE[terrain] };
}

/** What the mines of the player's regions give in a turn, by the regions' terrain (docs/mechanics/war-of-lands.md#formula); nothing in an ordinary game. Pure. */
export function regionMines(state: GameState, playerId: number): Resources {
  const income = emptyResources();
  for (const obj of state.objects) {
    const region = obj.kind === "town" && obj.owner === playerId ? regionOf(state, obj.id) : undefined;
    if (!region) continue;
    const share = mineShare(region.terrain);
    for (const r of RESOURCE_IDS) income[r] += share[r];
  }
  return income;
}

/** The days a turn order passes at its end: a week in the regions mode, else one. Pure. */
export function turnDays(state: GameState): number {
  return state.lands ? DAYS_PER_WEEK : 1;
}

/**
 * Starts a new day for every player at once (docs/mechanics/victory-loss.md#what-we-adopt): the day number,
 * the weekly processing on a new week, the captives' escapes, the returns from errands and the new errand boards,
 * the meetings of bonded heroes in towns, the week's guards of mines and new wandering stacks,
 * spell points, income, movement points. Called by the session's end of
 * turn when the turn order wraps (and by module tests).
 *
 * `days`: how many days pass in this one step (1; a week, 7, in the regions mode,
 * docs/mechanics/war-of-lands.md#formula). What is given or counted by the day — income, spell points, effects in
 * days — is given for each of them, everything else happens once, on the last day. So a hero back from an errand is
 * back on the last day, and that one day is all it is paid for.
 */
export function startNewDay(state: GameState, days = 1): (AdventureEvent | TownEvent | HeroEvent)[] {
  const events: (AdventureEvent | TownEvent | HeroEvent)[] = [];
  const passed = Array.from({ length: days }, (_, i) => state.day + 1 + i);
  state.day += days;
  events.push({ type: "newDay", day: state.day });
  // Every town may order a building again (docs/mechanics/town-buildings.md#what-we-adopt).
  for (const obj of state.objects) if (obj.kind === "town") obj.builtToday = false;
  for (const player of state.players) delete player.replenished;

  const newWeek = passed.some((day) => day % DAYS_PER_WEEK === 0);
  // Timed hero effects that end with the day, and with the week on a new week
  // (docs/mechanics/bonus-system.md#durations).
  // A hero away on a task has its effects too; a captive has none, but its spells may be cast again. A hero saved in
  // the pool only counts its effects in days (docs/mechanics/errands.md#edge-cases).
  for (const entry of state.heroPool) if (entry.saved) for (const _ of passed) tickDays(entry.saved.effects);
  for (const hero of [...state.heroes, ...state.absences.map((a) => a.hero), ...state.captives.map((c) => c.hero)]) {
    expire(hero.effects, "dayEnd");
    for (const _ of passed) tickDays(hero.effects);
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

  // Captives escape, after the taverns' redraw so that they keep their place (docs/mechanics/captivity.md#formula).
  events.push(...captivesDayStart(state, days));
  // Then heroes come back from errands, and a new week brings new boards, players in order (docs/mechanics/errands.md#formula).
  const away = new Set(state.absences.map((a) => a.hero.id));
  const returns = errandsDayStart(state);
  events.push(...returns);
  // A hero back to no town is saved in the pool: the parts of the challenge's combination it carried return to the map.
  for (const e of returns) {
    const saved = e.type === "heroReturned" && e.outcome === "noTown" ? state.heroPool.find((p) => p.defId === e.defId)?.saved : undefined;
    if (saved) events.push(...dropGoalParts(state, [saved]));
  }
  if (newWeek) for (const player of state.players) events.push(...refreshErrands(state, player.id));
  // Bonded heroes together in a town meet, those just back included (docs/mechanics/hero-bonds.md#formula).
  events.push(...bondMeetings(state));
  // Last of all that is drawn on the day: the guards of ownerless mines come back, then new stacks appear, on the map as
  // the heroes stand on it now (docs/mechanics/neutral-creatures.md#new-packs).
  if (newWeek && !state.lands) {
    const world: World = { state, occ: buildOccupancy(state) };
    events.push(...renewMineGuards(state, world), ...spawnWeeklyPacks(state, world));
  }

  // Heroes that were away until the last day: the days before it gave them no spell points and their player none of their income.
  const absentOn = (day: number): ReadonlySet<number> => (day === state.day ? NOBODY : away);
  // Spell points come back with the new day (docs/mechanics/mana-and-experience.md#daily-spell-points).
  for (const player of state.players) for (const day of passed) regenerateMana(state, player.id, absentOn(day));
  // A hero starting the day in an own guild town, at its entrance or in its garrison, has its mana restored in full
  // (docs/mechanics/mage-guild.md#what-we-adopt).
  for (const obj of state.objects) {
    if (obj.kind !== "town" || obj.owner === null || !hasMageGuild(state, obj.id)) continue;
    for (const hero of [visitingHero(state, obj), garrisonHero(state, obj)]) {
      if (hero && hero.owner === obj.owner) events.push(...restoreMana(state, hero.id, "full"));
    }
  }

  for (const player of state.players) {
    const income = emptyResources();
    for (const day of passed) {
      let paid = dailyIncome(state, player.id, absentOn(day));
      // The weekly resources of creature abilities come with the first day of a week, and so does the mines' share of regions.
      if (day % DAYS_PER_WEEK === 0) {
        for (const weekly of [weeklyIncome(state, player.id), regionMines(state, player.id)]) for (const r of RESOURCE_IDS) paid[r] += weekly[r];
      }
      // A computer player's income follows its difficulty (docs/mechanics/difficulty.md#what-we-adopt).
      if (!player.isHuman) paid = aiIncome(paid, state.session.difficulty, calendar(day).dayOfWeek);
      for (const r of RESOURCE_IDS) income[r] += paid[r];
    }
    for (const r of RESOURCE_IDS) player.resources[r] += income[r];
    if (player.isHuman) events.push({ type: "income", resources: income });
  }

  // A new day: movement points from the army's slowest creature.
  for (const hero of state.heroes) hero.maxMp = heroMovementPoints(state, hero);
  for (const hero of state.heroes) hero.mp = hero.maxMp;
  return events;
}
