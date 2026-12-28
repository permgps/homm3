// Hiring creatures from a town's stock. docs/mechanics/creature-growth.md#formula
import { addStack, stackFits, type Command, type CommandOutcome, type GameState, type Resources, type Tier, type TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS, freshStack, stageForms } from "../content";
import { buildingDef, canAfford, getTown, payCost } from "./buildings";
import { garrisonRow, visitingHero } from "./defense";
import type { TownEvent } from "./events";

const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** Whether the town has built the dwelling of the tier for the basic creature (`upgraded` false) or for the variants of its upgrade. */
export function hasDwelling(town: TownObject, tier: Tier, upgraded: boolean): boolean {
  return town.built.some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "dwelling" && e.tier === tier && e.upgraded === upgraded) ?? false);
}

/** The place of a creature in a faction's line-up: its tier, and its stage there; null for every other creature. */
export function lineOf(faction: string, creature: string): { tier: Tier; stage: number } | null {
  for (const tier of TIERS) {
    const line = FACTIONS[faction]?.creatures[tier];
    if (!line) continue;
    const stage = [line.base, ...line.stages].findIndex((_, i) => stageForms(line, i).includes(creature));
    if (stage >= 0) return { tier, stage };
  }
  return null;
}

/** The creatures of a tier the town can hire now: the basic one with its dwelling, those of stage I with the upgraded one. */
export function hireableForms(town: TownObject, tier: Tier): string[] {
  const line = FACTIONS[town.faction]?.creatures[tier];
  if (!line) return [];
  return [...(hasDwelling(town, tier, false) ? [line.base] : []), ...(hasDwelling(town, tier, true) ? stageForms(line, 1) : [])];
}

/** `cost` of one creature times `count`, per resource (resources it does not need are left out). */
export function costTimes(cost: Partial<Resources>, count: number): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const r of RESOURCE_IDS) if (cost[r]) out[r] = cost[r]! * count;
  return out;
}

/**
 * Hires `count` of a creature into the garrison row or the visiting hero's
 * army: the faction's basic creature of a tier from the built basic dwelling,
 * or any of its creatures of stage I from the upgraded dwelling, from the tier's
 * shared stock, at the creature's cost × count. They merge into a stack of the
 * same creature or take the next free slot. Refused: "invalid" for an unknown
 * town, creature or count; "rule" for a creature the town does not breed,
 * without the dwelling, over the stock, without a visiting hero or with no
 * room; "resources" when the owner cannot pay. Mutates after validating.
 */
export function recruit(state: GameState, cmd: Extract<Command, { type: "recruit" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town) return { ok: false, reason: "invalid" };
  const { creature } = cmd;
  if (!CREATURES[creature] || !Number.isInteger(cmd.count) || cmd.count < 1) return { ok: false, reason: "invalid" };
  if (cmd.to !== "garrison" && cmd.to !== "visiting") return { ok: false, reason: "invalid" };
  const line = lineOf(town.faction, creature);
  if (!line || !hireableForms(town, line.tier).includes(creature)) return { ok: false, reason: "rule" };
  if (cmd.count > town.available[line.tier - 1]) return { ok: false, reason: "rule" };
  const hero = cmd.to === "visiting" ? visitingHero(state, town) : undefined;
  if (cmd.to === "visiting" && !hero) return { ok: false, reason: "rule" };
  const army = hero ? hero.army : garrisonRow(state, town);
  if (!stackFits(army, { creature })) return { ok: false, reason: "rule" };
  const cost = costTimes(CREATURES[creature].cost, cmd.count);
  const owner = town.owner === null ? undefined : state.players[town.owner];
  if (!owner || !canAfford(owner.resources, cost)) return { ok: false, reason: "resources" };

  payCost(owner.resources, cost);
  town.available[line.tier - 1] -= cmd.count;
  addStack(army, freshStack(creature, cmd.count));
  return { ok: true, events: [{ type: "creaturesRecruited", townId: town.id, creature, count: cmd.count, to: cmd.to, cost }] };
}
