// A town's daily income: its active hall's gold and its active resource
// buildings. docs/mechanics/town-hall-fort.md#formula
import type { GameState, Resources, TownObject } from "../core";
import { emptyResources } from "../content";
import { MAX_CAPITOLS_PER_PLAYER } from "../config";
import { activeBuildings, buildingDef, getTown, hasCapitol } from "./buildings";

/** What the town pays its owner every day (townYield). A town without an owner pays nothing. Pure. */
export function townIncome(state: GameState, townId: number): Resources {
  return (getTown(state, townId)?.owner ?? null) === null ? emptyResources() : townYield(state, townId);
}

/**
 * What the town gives a day, whether it has an owner or not: the `income` gold
 * of its active buildings (only the top hall pays) and every active
 * `resourcePerDay` effect. Pure.
 */
export function townYield(state: GameState, townId: number): Resources {
  const income = emptyResources();
  const town = getTown(state, townId);
  if (!town) return income;
  for (const id of activeBuildings(state, townId)) {
    for (const effect of buildingDef(town, id)?.effects ?? []) {
      if (effect.kind === "income") income.gold += effect.gold;
      if (effect.kind === "resourcePerDay") income[effect.resource] += effect.amount;
    }
  }
  return income;
}

/**
 * A town changes owner: when the new owner already holds as many capitols as
 * allowed, the captured town loses its capitol and the hall below it becomes
 * active again (docs/mechanics/town-hall-fort.md#edge-cases). Call before
 * the owner changes. Mutates.
 */
export function dropCapitolOnCapture(state: GameState, town: TownObject, newOwner: number): void {
  if (!hasCapitol(town)) return;
  const held = state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === newOwner && o.id !== town.id && hasCapitol(o)).length;
  if (held < MAX_CAPITOLS_PER_PLAYER) return;
  const replaced = new Set(town.built.map((id) => buildingDef(town, id)?.replaces));
  // The capitol is the active hall no other hall replaces: remove the active hall that is not replaced.
  const top = town.built.find((id) => buildingDef(town, id)?.kind === "hall" && !replaced.has(id));
  if (top !== undefined) town.built = town.built.filter((id) => id !== top);
}
