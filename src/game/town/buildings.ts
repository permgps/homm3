// The building tree of a town: what may be built, what is active, and the
// `build` command. docs/mechanics/town-buildings.md#formula,
// docs/mechanics/town-hall-fort.md#formula (the single capitol).
import type { CommandOutcome, GameState, Resources, Tier, TownObject } from "../core";
import { CREATURES, FACTIONS, RESOURCE_IDS, TOWN_BUILDINGS, buildingChain, isBuildingId, type BuildingDef } from "../content";
import { MAX_CAPITOLS_PER_PLAYER } from "../config";
import { learnGuildSpells, type MagicEvent } from "../magic";
import { garrisonHero, visitingHero } from "./defense";
import type { TownEvent } from "./events";
import { guildLevelsOf, openGuildLevels, rollGuildLevel } from "./guild";

/** Whether a building can be ordered now, or why not (checked in this order). */
export type BuildCheck = "ok" | "built" | "requirements" | "resources" | "builtToday" | "capitolTaken" | "notInFaction";

/** The town with this object id, or undefined. */
export function getTown(state: GameState, townId: number): TownObject | undefined {
  const obj = state.objects.find((o) => o.id === townId);
  return obj?.kind === "town" ? obj : undefined;
}

/** The row of a building of the town's tree, or undefined. */
export function buildingDef(town: Pick<TownObject, "faction">, building: string): BuildingDef | undefined {
  return isBuildingId(town.faction, building) ? TOWN_BUILDINGS[town.faction][building] : undefined;
}

/** The town's built buildings that no other built building replaces, in built order. */
function activeOf(town: TownObject): string[] {
  const replaced = new Set(town.built.map((id) => buildingDef(town, id)?.replaces).filter((id): id is string => id !== undefined));
  return town.built.filter((id) => !replaced.has(id));
}

/** The active buildings of a town (built and not replaced), in built order; [] for an unknown town. Pure. */
export function activeBuildings(state: GameState, townId: number): string[] {
  const town = getTown(state, townId);
  return town ? activeOf(town) : [];
}

/** The buildings a town is seen by: of its active ones the highest step of every chain, in built order; [] for an unknown town. Pure. */
export function shownBuildings(state: GameState, townId: number): string[] {
  const town = getTown(state, townId);
  if (!town) return [];
  const top = new Map<string, { id: string; step: number }>();
  for (const id of activeOf(town)) {
    const { key, step } = buildingChain(town.faction, id);
    const other = top.get(key);
    if (!other || other.step < step) top.set(key, { id, step });
  }
  return [...top.values()].map((b) => b.id);
}

/** The town's fortification: the highest walls effect among its active buildings (fort 1, citadel 2, castle 3), 0 without. Pure. */
export function fortLevel(state: GameState, townId: number): 0 | 1 | 2 | 3 {
  const town = getTown(state, townId);
  const levels = activeBuildings(state, townId).flatMap((id) => (buildingDef(town!, id)?.effects ?? []).flatMap((e) => (e.kind === "walls" ? [e.level] : [])));
  return Math.min(3, Math.max(0, ...levels)) as 0 | 1 | 2 | 3;
}

/** Whether the row is the top step of its faction's hall chain (the capitol). */
function isTopHall(faction: string, def: BuildingDef | undefined): boolean {
  if (def?.kind !== "hall") return false;
  const levels = Object.values(TOWN_BUILDINGS[faction] ?? {}).filter((d) => d.kind === "hall").map((d) => d.level ?? 0);
  return (def.level ?? 0) === Math.max(...levels);
}

/** Whether the town has an active top hall (a capitol). */
export function hasCapitol(town: TownObject): boolean {
  return activeOf(town).some((id) => isTopHall(town.faction, buildingDef(town, id)));
}

/** The player's towns other than `exceptTownId` that hold a capitol. */
function capitolsOf(state: GameState, playerId: number, exceptTownId: number): number {
  return state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId && o.id !== exceptTownId && hasCapitol(o)).length;
}

/** Whether `have` covers `cost` in every resource. */
export function canAfford(have: Resources, cost: Partial<Resources>): boolean {
  return RESOURCE_IDS.every((r) => have[r] >= (cost[r] ?? 0));
}

/** Takes `cost` from `have`. */
export function payCost(have: Resources, cost: Partial<Resources>): void {
  for (const r of RESOURCE_IDS) have[r] -= cost[r] ?? 0;
}

/**
 * Whether the building can be ordered in the town now: not in the faction's
 * tree, already built, a building already ordered today, a missing
 * requirement, a second capitol of the owner, too few resources — in this
 * order. Pure.
 */
export function canBuild(state: GameState, townId: number, building: string): BuildCheck {
  const town = getTown(state, townId);
  const def = town && buildingDef(town, building);
  if (!town || !def) return "notInFaction";
  if (town.built.includes(building)) return "built";
  if (town.builtToday) return "builtToday";
  if (def.requires.some((id) => !town.built.includes(id))) return "requirements";
  if (town.owner !== null && isTopHall(town.faction, def) && capitolsOf(state, town.owner, town.id) >= MAX_CAPITOLS_PER_PLAYER) return "capitolTaken";
  const owner = town.owner === null ? undefined : state.players[town.owner];
  if (!owner || !canAfford(owner.resources, def.cost)) return "resources";
  return "ok";
}

/** The basic weekly growth of the faction's basic creature of a tier (0 when the faction has none). */
export function basicGrowth(faction: string, tier: Tier): number {
  const line = FACTIONS[faction]?.creatures[tier];
  return line ? (CREATURES[line.base]?.growth ?? 0) : 0;
}

/**
 * Orders a building: pays its cost, adds it to the built list and marks the
 * town as having built today. A new basic dwelling puts its tier's basic
 * growth in stock at once (docs/mechanics/creature-growth.md#what-we-adopt);
 * an upgrade of a dwelling adds nothing (one stock per tier); a guild level gives
 * the town a spell list for that level, rolled at once, and the town's heroes
 * learn the new spells they may learn (docs/mechanics/mage-guild.md#what-we-adopt). Refused with
 * "invalid" for an unknown town or building id, "resources" when the owner
 * cannot pay, "rule" otherwise. Mutates after validating.
 */
export function build(state: GameState, townId: number, building: string): CommandOutcome<TownEvent | MagicEvent> {
  const town = getTown(state, townId);
  const def = town && buildingDef(town, building);
  if (!town || !def) return { ok: false, reason: "invalid" };
  const check = canBuild(state, townId, building);
  if (check !== "ok") return { ok: false, reason: check === "resources" ? "resources" : "rule" };

  payCost(state.players[town.owner!].resources, def.cost);
  town.built.push(building);
  town.builtToday = true;
  for (const effect of def.effects) {
    if (effect.kind === "dwelling") town.available[effect.tier - 1] += basicGrowth(town.faction, effect.tier);
  }
  openGuildLevels(town);
  const events: (TownEvent | MagicEvent)[] = [{ type: "buildingBuilt", townId, building }];
  const levels = guildLevelsOf(town, building);
  for (const level of levels) events.push(...rollGuildLevel(state, townId, level));
  if (levels.length > 0) {
    for (const hero of [visitingHero(state, town), garrisonHero(state, town)]) if (hero) events.push(...learnGuildSpells(state, hero.id, townId));
  }
  return { ok: true, events };
}
