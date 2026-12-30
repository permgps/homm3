// Hiring creatures from a town's stock. docs/mechanics/creature-growth.md#formula
import { addStack, type Command, type CommandOutcome, type GameState, type Resources, type Tier, type TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS, freshStack } from "../content";
import { armyWithHired, leadArmy } from "../hero";
import { buildingDef, canAfford, getTown, payCost } from "./buildings";
import { garrisonHero, garrisonRow, visitingHero } from "./defense";
import type { TownEvent } from "./events";

/** Whether the town has built the dwelling of the tier. */
export function hasDwelling(town: TownObject, tier: Tier): boolean {
  return town.built.some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "dwelling" && e.tier === tier) ?? false);
}

/** The creature of a tier the town hires: the base one of its line, null without its dwelling. A later stage is only advanced into (./advance). */
export function hiredCreature(town: TownObject, tier: Tier): string | null {
  return hasDwelling(town, tier) ? (FACTIONS[town.faction]?.creatures[tier]?.base ?? null) : null;
}

/** `cost` of one creature times `count`, per resource (resources it does not need are left out). */
export function costTimes(cost: Partial<Resources>, count: number): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const r of RESOURCE_IDS) if (cost[r]) out[r] = cost[r]! * count;
  return out;
}

/**
 * Hires `count` of a creature into the garrison row or the visiting hero's
 * army: the faction's base creature of a tier from the built dwelling, from the tier's
 * stock, at the creature's cost × count. They merge into a stack of the
 * same creature or take the next free slot; with `toSlot` they join the stack
 * there or become a stack of their own in that free slot, by the check of
 * Authority every army asks (base creatures weigh nothing). Refused: "invalid" for an unknown
 * town, creature, count or slot; "rule" for a creature the town does not breed,
 * without the dwelling, over the stock, without a visiting hero, with no
 * room or for the slot of another creature; "resources" when the owner cannot pay. Mutates after validating.
 */
export function recruit(state: GameState, cmd: Extract<Command, { type: "recruit" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town) return { ok: false, reason: "invalid" };
  const { creature } = cmd;
  if (!CREATURES[creature] || !Number.isInteger(cmd.count) || cmd.count < 1) return { ok: false, reason: "invalid" };
  if (cmd.to !== "garrison" && cmd.to !== "visiting") return { ok: false, reason: "invalid" };
  const { toSlot } = cmd;
  const { tier } = CREATURES[creature];
  if (hiredCreature(town, tier) !== creature) return { ok: false, reason: "rule" };
  if (cmd.count > town.available[tier - 1]) return { ok: false, reason: "rule" };
  const hero = cmd.to === "visiting" ? visitingHero(state, town) : undefined;
  if (cmd.to === "visiting" && !hero) return { ok: false, reason: "rule" };
  const army = hero ? hero.army : garrisonRow(state, town);
  const leader = cmd.to === "visiting" ? hero : garrisonHero(state, town);
  const placed = armyWithHired(army, freshStack(creature, cmd.count), toSlot, leader?.level);
  if (typeof placed === "string") return { ok: false, reason: placed };
  const cost = costTimes(CREATURES[creature].cost, cmd.count);
  const owner = town.owner === null ? undefined : state.players[town.owner];
  if (!owner || !canAfford(owner.resources, cost)) return { ok: false, reason: "resources" };

  payCost(owner.resources, cost);
  town.available[tier - 1] -= cmd.count;
  if (toSlot === undefined) addStack(army, freshStack(creature, cmd.count));
  else if (leader) leadArmy(leader, placed);
  else town.garrison = placed;
  return { ok: true, events: [{ type: "creaturesRecruited", townId: town.id, creature, count: cmd.count, to: cmd.to, cost }] };
}
