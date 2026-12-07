// Hiring creatures from a town's stock. docs/mechanics/creature-growth.md#formula
import type { ArmySlot, Command, CommandOutcome, GameState, Resources, Tier, TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS } from "../content";
import { MAX_ARMY_SLOTS } from "../config";
import { buildingDef, canAfford, getTown, payCost } from "./buildings";
import { garrisonRow, visitingHero } from "./defense";
import type { TownEvent } from "./events";

const TIERS: readonly number[] = [1, 2, 3, 4, 5, 6, 7];

/** Whether the town has built the dwelling of the tier for the basic (`upgraded` false) or the upgraded creature. */
export function hasDwelling(town: TownObject, tier: Tier, upgraded: boolean): boolean {
  return town.built.some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "dwelling" && e.tier === tier && e.upgraded === upgraded) ?? false);
}

/** `cost` of one creature times `count`, per resource (resources it does not need are left out). */
export function costTimes(cost: Partial<Resources>, count: number): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const r of RESOURCE_IDS) if (cost[r]) out[r] = cost[r]! * count;
  return out;
}

/** Whether `army` can take a stack of `creature`: a stack of it to merge into, or a free slot. */
function fits(army: ArmySlot[], creature: string): boolean {
  return army.some((s) => s.creature === creature) || army.length < MAX_ARMY_SLOTS;
}

/**
 * Hires `count` creatures of a tier into the garrison row or the visiting
 * hero's army: the faction's basic creature from the built basic dwelling, or
 * the upgraded one from the upgraded dwelling, from the tier's shared stock,
 * at the creature's cost × count. They merge into a stack of the same
 * creature or take the next free slot. Refused: "invalid" for an unknown
 * town, tier or count; "rule" without the dwelling, over the stock, without a
 * visiting hero or with no room; "resources" when the owner cannot pay.
 * Mutates after validating.
 */
export function recruit(state: GameState, cmd: Extract<Command, { type: "recruit" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town) return { ok: false, reason: "invalid" };
  if (!TIERS.includes(cmd.tier) || !Number.isInteger(cmd.count) || cmd.count < 1) return { ok: false, reason: "invalid" };
  if (typeof cmd.upgraded !== "boolean" || (cmd.to !== "garrison" && cmd.to !== "visiting")) return { ok: false, reason: "invalid" };
  const line = FACTIONS[town.faction]?.creatures[cmd.tier];
  const creature = line && (cmd.upgraded ? line.upgraded : line.base);
  if (!creature || !CREATURES[creature] || !hasDwelling(town, cmd.tier, cmd.upgraded)) return { ok: false, reason: "rule" };
  if (cmd.count > town.available[cmd.tier - 1]) return { ok: false, reason: "rule" };
  const hero = cmd.to === "visiting" ? visitingHero(state, town) : undefined;
  if (cmd.to === "visiting" && !hero) return { ok: false, reason: "rule" };
  const army = hero ? hero.army : garrisonRow(state, town);
  if (!fits(army, creature)) return { ok: false, reason: "rule" };
  const cost = costTimes(CREATURES[creature].cost, cmd.count);
  const owner = town.owner === null ? undefined : state.players[town.owner];
  if (!owner || !canAfford(owner.resources, cost)) return { ok: false, reason: "resources" };

  payCost(owner.resources, cost);
  town.available[cmd.tier - 1] -= cmd.count;
  const stack = army.find((s) => s.creature === creature);
  if (stack) stack.count += cmd.count;
  else army.push({ creature, count: cmd.count });
  return { ok: true, events: [{ type: "creaturesRecruited", townId: town.id, creature, count: cmd.count, to: cmd.to, cost }] };
}
