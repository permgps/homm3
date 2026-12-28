// Upgrading a stack in a town to one of the variants its upgraded dwelling
// opens, for the price difference. docs/mechanics/upgrade.md#formula,
// docs/mechanics/upgrade-variants.md#formula
import { replaceStack, type ArmyRef, type ArmySlot, type Command, type CommandOutcome, type GameState, type Rejection, type Resources, type TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS, freshStack, stageForms } from "../content";
import { canAfford, getTown, payCost } from "./buildings";
import { garrisonHero, garrisonRow, visitingHero } from "./defense";
import type { TownEvent } from "./events";
import { hasDwelling, lineOf } from "./recruit";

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

/** (upgraded cost − basic cost) × count, per resource. */
function upgradeCost(from: string, to: string, count: number): Resources {
  const diff = (r: keyof Resources) => ((CREATURES[to].cost[r] ?? 0) - (CREATURES[from].cost[r] ?? 0)) * count;
  return Object.fromEntries(RESOURCE_IDS.map((r) => [r, diff(r)])) as Record<keyof Resources, number>;
}

/**
 * Every variant the stack in `slot` of the army can become where it stands, in
 * the order of the faction's table, each with its price for the whole stack
 * and why it is refused now (null: it is allowed). Empty when there is nothing
 * to choose from: the army is not a garrison or a visiting or garrison hero of
 * a town, the slot is empty, or the creature is not a basic one of the town's
 * faction (a variant becomes nothing else). Refusals: "rule" while the town
 * lacks the upgraded dwelling of the tier; "resources" when the owner cannot
 * pay. Pure.
 */
export function upgradeCheck(state: GameState, ref: ArmyRef, slot: number): { to: string; cost: Resources; refusal: Rejection | null }[] {
  const at = locate(state, ref);
  const stack = at && Number.isInteger(slot) && slot >= 0 ? at.army[slot] : undefined;
  if (!at || !stack) return [];
  const { town } = at;
  const line = lineOf(town.faction, stack.creature);
  if (!line || line.stage > 0) return [];
  const built = hasDwelling(town, line.tier, true);
  const owner = town.owner === null ? undefined : state.players[town.owner];
  return stageForms(FACTIONS[town.faction].creatures[line.tier], 1).map((to) => {
    const cost = upgradeCost(stack.creature, to, stack.count);
    return { to, cost, refusal: !built ? "rule" : !owner || !canAfford(owner.resources, cost) ? "resources" : null };
  });
}

/**
 * Upgrades the whole stack in `slot` to the variant `to` (`count` must be its
 * size: a part is split off first, docs/mechanics/upgrade.md#what-we-adopt).
 * The stack keeps its slot and count and begins with the least experience of
 * its stage. Refused: "invalid" for an
 * unknown town or creature, an empty slot or a count outside 1…size; "rule"
 * when the army is not in this town, for a part of a stack, when `to` is no
 * variant of the stack's creature, and without the upgraded dwelling;
 * "resources" when the owner cannot pay. Mutates after validating.
 */
export function upgradeStack(state: GameState, cmd: Extract<Command, { type: "upgradeStack" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town || !CREATURES[cmd.to]) return { ok: false, reason: "invalid" };
  const at = locate(state, cmd.ref);
  if (!at || at.town !== town) return { ok: false, reason: "rule" };
  const stack = Number.isInteger(cmd.slot) && cmd.slot >= 0 ? at.army[cmd.slot] : undefined;
  if (!stack || !Number.isInteger(cmd.count) || cmd.count < 1 || cmd.count > stack.count) return { ok: false, reason: "invalid" };
  if (cmd.count !== stack.count) return { ok: false, reason: "rule" };
  const variant = upgradeCheck(state, cmd.ref, cmd.slot).find((v) => v.to === cmd.to);
  if (!variant) return { ok: false, reason: "rule" };
  if (variant.refusal) return { ok: false, reason: variant.refusal };

  payCost(state.players[town.owner!].resources, variant.cost);
  const from = stack.creature;
  const { count } = stack;
  replaceStack(at.army, cmd.slot, freshStack(variant.to, count));
  // The event names only the resources that were paid.
  const cost = Object.fromEntries(Object.entries(variant.cost).filter(([, n]) => n !== 0)) as Partial<Resources>;
  return { ok: true, events: [{ type: "stackUpgraded", townId: town.id, ref: cmd.ref, slot: cmd.slot, from, to: variant.to, count, cost }] };
}
