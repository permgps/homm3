// Upgrading a stack in a town to the upgraded creature of its dwelling, for
// the price difference. docs/mechanics/upgrade.md#formula
import type { ArmyRef, ArmySlot, Command, CommandOutcome, GameState, Rejection, Resources, Tier, TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS } from "../content";
import { canAfford, getTown, payCost } from "./buildings";
import { garrisonHero, garrisonRow, visitingHero } from "./defense";
import type { TownEvent } from "./events";
import { hasDwelling } from "./recruit";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/**
 * The town an army reference is in, with that army: a garrison reference names
 * its town's garrison row; a hero reference names the town whose visiting hero
 * (standing at its entrance) or garrison hero the hero is.
 */
function locate(state: GameState, ref: ArmyRef): { town: TownObject; army: ArmySlot[] } | undefined {
  if (ref?.kind === "garrison") {
    const town = getTown(state, ref.townId);
    return town && { town, army: garrisonRow(state, town) };
  }
  if (ref?.kind !== "hero") return undefined;
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    const hero = [visitingHero(state, obj), garrisonHero(state, obj)].find((h) => h?.id === ref.heroId);
    if (hero) return { town: obj, army: hero.army };
  }
  return undefined;
}

/** (upgraded cost − basic cost) × count, per resource; resources whose difference is 0 are left out. */
function upgradeCost(from: string, to: string, count: number): Partial<Resources> {
  const cost: Partial<Resources> = {};
  for (const r of RESOURCE_IDS) {
    const diff = (CREATURES[to].cost[r] ?? 0) - (CREATURES[from].cost[r] ?? 0);
    if (diff !== 0) cost[r] = diff * count;
  }
  return cost;
}

/**
 * Whether the stack in `slot` of the army can be upgraded where it stands, to
 * what and for how much (the whole stack). Refused with "rule" when the army is
 * not a garrison or a visiting or garrison hero of a town, the creature is not
 * of the town's faction or has no upgrade, or the town lacks the upgraded
 * dwelling of its tier; "invalid" for an empty slot; "resources" when the
 * owner cannot pay. Pure.
 */
export function upgradeCheck(
  state: GameState,
  ref: ArmyRef,
  slot: number,
): { ok: true; to: string; cost: Partial<Resources> } | { ok: false; reason: Rejection } {
  const at = locate(state, ref);
  if (!at) return { ok: false, reason: "rule" };
  const { town, army } = at;
  const stack = Number.isInteger(slot) && slot >= 0 ? army[slot] : undefined;
  if (!stack) return { ok: false, reason: "invalid" };
  const def = CREATURES[stack.creature];
  if (!def || def.faction !== town.faction) return { ok: false, reason: "rule" };
  const tier = TIERS.find((t) => FACTIONS[town.faction]?.creatures[t].base === stack.creature);
  if (tier === undefined) return { ok: false, reason: "rule" };
  const to = FACTIONS[town.faction].creatures[tier].upgraded;
  if (!CREATURES[to] || !hasDwelling(town, tier, true)) return { ok: false, reason: "rule" };
  const cost = upgradeCost(stack.creature, to, stack.count);
  const owner = town.owner === null ? undefined : state.players[town.owner];
  if (!owner || !canAfford(owner.resources, cost)) return { ok: false, reason: "resources" };
  return { ok: true, to, cost };
}

/**
 * Upgrades the whole stack in `slot` (`count` must be its size: a part is
 * split off first, docs/mechanics/upgrade.md#what-we-adopt). The stack keeps
 * its slot and count. Refused: "invalid" for an unknown town, an empty slot or
 * a count outside 1…size; "rule" when the army is not in this town, for a
 * part of a stack, and for upgradeCheck's rule refusals; "resources" when the
 * owner cannot pay. Mutates after validating.
 */
export function upgradeStack(state: GameState, cmd: Extract<Command, { type: "upgradeStack" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town) return { ok: false, reason: "invalid" };
  const at = locate(state, cmd.ref);
  if (!at || at.town !== town) return { ok: false, reason: "rule" };
  const stack = Number.isInteger(cmd.slot) && cmd.slot >= 0 ? at.army[cmd.slot] : undefined;
  if (!stack || !Number.isInteger(cmd.count) || cmd.count < 1 || cmd.count > stack.count) return { ok: false, reason: "invalid" };
  if (cmd.count !== stack.count) return { ok: false, reason: "rule" };
  const check = upgradeCheck(state, cmd.ref, cmd.slot);
  if (!check.ok) return check;

  payCost(state.players[town.owner!].resources, check.cost);
  const from = stack.creature;
  stack.creature = check.to;
  return { ok: true, events: [{ type: "stackUpgraded", townId: town.id, ref: cmd.ref, slot: cmd.slot, from, to: check.to, count: stack.count, cost: check.cost }] };
}
