// Weekly creature growth of town dwellings. docs/mechanics/creature-growth.md#formula
import type { GameState, Tier, TownObject } from "../core";
import { FACTIONS } from "../content";
import { EXTERNAL_DWELLING_GROWTH } from "../config";
import { activeBuildings, basicGrowth, buildingDef, getTown } from "./buildings";
import type { TownEvent } from "./events";

/** A week's effect on growth: the extension point for special weeks (none exist). */
export type WeekEffect = { multiplier: number };

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * The current week's effect on growth. Always null: special weeks are kept
 * only as an extension point, with no random event (docs/mechanics/creature-growth.md#what-we-adopt).
 * Draws no random number. Pure.
 */
export function weekEffect(_state: GameState): WeekEffect | null {
  return null;
}

/** Whether a dwelling of the tier or an upgrade of it stands in the town. */
function anyDwelling(town: TownObject, tier: Tier): boolean {
  return town.built.some((id) => buildingDef(town, id)?.effects.some((e) => (e.kind === "dwelling" || e.kind === "advancement") && e.tier === tier) ?? false);
}

/**
 * The creatures a town's tier gains at a week start: 0 without a dwelling of
 * that tier; otherwise the basic creature's growth, plus the active fort
 * share of that basic growth (rounded down), plus the active growth
 * buildings of that tier, times the week effect's multiplier (1 without one).
 * Each map dwelling its owner holds whose creature is that basic creature adds
 * EXTERNAL_DWELLING_GROWTH more (docs/mechanics/creature-dwellings.md#what-we-adopt). Pure.
 */
export function weeklyGrowth(state: GameState, townId: number, tier: Tier): number {
  const town = getTown(state, townId);
  if (!town || !anyDwelling(town, tier)) return 0;
  const base = basicGrowth(town.faction, tier);
  let percent = 0;
  let flat = 0;
  for (const id of activeBuildings(state, townId)) {
    for (const effect of buildingDef(town, id)?.effects ?? []) {
      if (effect.kind === "growthPercent") percent += effect.percent;
      if (effect.kind === "growthFlat" && effect.tier === tier) flat += effect.amount;
    }
  }
  const basic = FACTIONS[town.faction]?.creatures[tier]?.base;
  const external = state.objects.filter((o) => o.kind === "dwelling" && o.owner !== null && o.owner === town.owner && o.creature === basic).length;
  const growth = base + Math.floor((base * percent) / 100) + flat + EXTERNAL_DWELLING_GROWTH * external;
  const effect = weekEffect(state);
  return effect ? Math.floor(growth * effect.multiplier) : growth;
}

/**
 * Adds every town's weekly growth to its stock (called at the start of each
 * week from week 2 on). One townGrowth event per town that gained creatures.
 * Mutates.
 */
export function applyWeeklyGrowth(state: GameState): TownEvent[] {
  const events: TownEvent[] = [];
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    const added = TIERS.map((tier) => weeklyGrowth(state, obj.id, tier));
    if (added.every((n) => n === 0)) continue;
    added.forEach((n, i) => (obj.available[i] += n));
    events.push({ type: "townGrowth", townId: obj.id, added });
  }
  return events;
}

/**
 * The stock of a new town of the faction with these buildings: each basic
 * dwelling starts with its tier's basic growth, as if built that day
 * (docs/mechanics/creature-growth.md#edge-cases); 0 for an unknown faction. Pure.
 */
export function initialStock(faction: string, built: string[]): number[] {
  const stock = TIERS.map(() => 0);
  if (!FACTIONS[faction]) return stock;
  for (const id of built) {
    for (const effect of buildingDef({ faction }, id)?.effects ?? []) {
      if (effect.kind === "dwelling") stock[effect.tier - 1] += basicGrowth(faction, effect.tier);
    }
  }
  return stock;
}
