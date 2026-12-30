// Creature dwellings outside towns: the weekly stock, capture by a visit, the
// guard of the strong tiers and hiring by the visiting hero. One generic
// object kind for every creature: the rules read the object's data and the
// creature's tier, never a content id. docs/mechanics/creature-dwellings.md#formula
import { newStack, type ArmySlot, type CommandOutcome, type DwellingObject, type GameState, type Hero, type MapObject } from "../core";
import { CREATURES, freshStack } from "../content";
import { DWELLING_FREE_TIER, DWELLING_GUARD_GROWTH_FACTOR, DWELLING_GUARD_TIERS } from "../config";
import { armyWithHired, leadArmy } from "../hero";
import { canAfford, costTimes, payCost } from "../town";
import type { AdventureEvent } from "./events";
import { findHero } from "./heroes";

/** The dwelling with this map object id, if there is one. */
export function getDwelling(state: GameState, objectId: number): DwellingObject | undefined {
  const obj = state.objects.find((o) => o.id === objectId);
  return obj?.kind === "dwelling" ? obj : undefined;
}

/** The creatures a dwelling's or a map artifact's guard still holds. */
export function guardStrength(obj: MapObject): number {
  return obj.kind === "dwelling" || obj.kind === "artifact" ? (obj.guard ?? []).reduce((n, s) => n + s.count, 0) : 0;
}

/**
 * Whether the object's guard stands in the hero's way: a dwelling or a map
 * artifact whose guard holds creatures. The owner of a dwelling is not
 * stopped by it (docs/mechanics/creature-dwellings.md#edge-cases). Pure.
 */
export function guardBlocks(obj: MapObject | undefined, owner: number): boolean {
  if (obj?.kind !== "dwelling" && obj?.kind !== "artifact") return false;
  if (obj.kind === "dwelling" && obj.owner === owner) return false;
  return guardStrength(obj) > 0;
}

/** The guard a dwelling of the creature starts each week with: its tier's rule, [] for a tier without a guard. Pure. */
export function dwellingGuard(creature: string): ArmySlot[] {
  const def = CREATURES[creature];
  if (!def || !DWELLING_GUARD_TIERS.includes(def.tier)) return [];
  return [newStack(creature, DWELLING_GUARD_GROWTH_FACTOR * def.growth)];
}

/**
 * Week start: every dwelling's stock is set to its creature's weekly growth
 * (no accumulation), and the guard of a strong tier stands in full again.
 * docs/mechanics/creature-dwellings.md#formula. Mutates.
 */
export function refreshDwellings(state: GameState): void {
  for (const obj of state.objects) {
    if (obj.kind !== "dwelling") continue;
    obj.available = CREATURES[obj.creature]?.growth ?? 0;
    const guard = dwellingGuard(obj.creature);
    if (guard.length > 0) obj.guard = guard;
  }
}

/**
 * The hero visits a dwelling. One of another player's (or nobody's), with no
 * guard standing, is flagged for the hero's player: dwellingCaptured, then
 * objectsChanged. The owner's own visit changes nothing (the shell opens the
 * hire dialog). A dwelling whose guard still stands is not taken ([]).
 * docs/mechanics/creature-dwellings.md#what-we-adopt. Mutates.
 */
export function visitDwelling(hero: Hero, dwelling: DwellingObject): AdventureEvent[] {
  if (dwelling.owner === hero.owner || guardStrength(dwelling) > 0) return [];
  dwelling.owner = hero.owner;
  return [{ type: "dwellingCaptured", heroId: hero.id, objectId: dwelling.id }, { type: "objectsChanged" }];
}

/**
 * Hires `count` creatures of the dwelling the hero stands at into the hero's
 * army, into the stack of the creature or a free slot, with `toSlot` into the
 * place named (armyWithHired): "invalid" for a missing hero or dwelling, a hero
 * not standing at it or what is no place, "rule" for a dwelling of another
 * player, a count outside 1…available, no room in the army or the place of
 * another creature, "authority" past what the hero may lead, "resources" when
 * the player cannot pay (the creature's cost per creature; none for tier
 * DWELLING_FREE_TIER) — refused before any change. Emits dwellingRecruited.
 * docs/mechanics/creature-dwellings.md#formula
 */
export function recruitAtDwelling(state: GameState, heroId: number, objectId: number, count: number, toSlot?: number): CommandOutcome<AdventureEvent> {
  const hero = findHero(state, heroId);
  const dwelling = getDwelling(state, objectId);
  if (!hero || !dwelling || hero.x !== dwelling.x || hero.y !== dwelling.y) return { ok: false, reason: "invalid" };
  const def = CREATURES[dwelling.creature];
  if (!def || dwelling.owner !== hero.owner) return { ok: false, reason: "rule" };
  if (!Number.isInteger(count) || count < 1 || count > dwelling.available) return { ok: false, reason: "rule" };
  const army = armyWithHired(hero.army, freshStack(dwelling.creature, count), toSlot, hero.level);
  if (typeof army === "string") return { ok: false, reason: army };
  const cost = def.tier === DWELLING_FREE_TIER ? {} : costTimes(def.cost, count);
  const have = state.players[hero.owner].resources;
  if (!canAfford(have, cost)) return { ok: false, reason: "resources" };

  payCost(have, cost);
  dwelling.available -= count;
  leadArmy(hero, army);
  return { ok: true, events: [{ type: "dwellingRecruited", heroId, objectId, creature: dwelling.creature, count, cost }] };
}
