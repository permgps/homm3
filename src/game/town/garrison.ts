// The two heroes of a town: the garrison hero (inside, off the map) and the
// visiting hero (at the entrance), and the command that exchanges them.
// docs/mechanics/garrison.md#what-we-adopt
import { addStack, type ArmySlot, type CommandOutcome, type GameState, type TownObject } from "../core";
import { MAX_HEROES_PER_PLAYER } from "../config";
import { getTown } from "./buildings";
import { garrisonHero, visitingHero } from "./defense";
import type { TownEvent } from "./events";

/** Whether the hero leads a town's garrison (it is then off the map). Pure. */
export function isGarrisonHero(state: GameState, heroId: number): boolean {
  return state.objects.some((o) => o.kind === "town" && o.garrisonHeroId === heroId);
}

/**
 * The player's heroes that count for MAX_HEROES_PER_PLAYER: every hero it owns except those leading a garrison,
 * and the ones away on a task (docs/mechanics/captivity.md#edge-cases). A captive counts for nobody. In the regions
 * mode those leading a garrison count too (docs/mechanics/war-of-lands.md#what-we-adopt). Pure.
 */
export function heroesOnMap(state: GameState, playerId: number): number {
  return state.heroes.filter((h) => h.owner === playerId && (state.lands !== null || !isGarrisonHero(state, h.id))).length + state.absences.filter((a) => a.owner === playerId).length;
}

/**
 * Whether the town's visiting place is taken: the visiting hero, or any other
 * hero standing on the entrance (the garrison hero keeps the entrance as its
 * coordinates but does not take the place). Pure.
 */
export function visitingPlaceTaken(state: GameState, town: TownObject): boolean {
  if (visitingHero(state, town)) return true;
  return state.heroes.some((h) => h.x === town.x && h.y === town.y && h.id !== town.garrisonHeroId);
}

/**
 * The army after merging `incoming` into `army`: a stack of a creature already
 * there adds to it (their experience becomes the average, core/army.ts), another one is appended in order. Null when the result
 * needs more than MAX_ARMY_SLOTS stacks. Pure.
 */
export function joinedArmy(army: ArmySlot[], incoming: ArmySlot[]): ArmySlot[] | null {
  const merged = army.map((s) => ({ ...s }));
  for (const stack of incoming) {
    if (!addStack(merged, stack)) return null;
  }
  return merged;
}

/**
 * Exchanges the town's garrison hero and visiting hero; either may be absent.
 * - visiting hero only: it moves into the garrison and takes the garrison's
 *   stacks into its army (same creatures merged, others appended); refused
 *   ("rule") when they do not fit in MAX_ARMY_SLOTS;
 * - garrison hero only: it steps out to the entrance with its whole army;
 *   refused ("rule") when the owner already has MAX_HEROES_PER_PLAYER heroes on
 *   the map (not asked in the regions mode, where all of them count) or another hero stands on the entrance;
 * - both: they change places, each with its own army.
 * Refused "invalid" for an unknown town, "rule" when the town has no hero.
 * Emits townHeroesSwapped. Mutates after validating.
 */
export function swapTownHeroes(state: GameState, cmd: { townId: number }): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town) return { ok: false, reason: "invalid" };
  const visitor = visitingHero(state, town);
  const inside = garrisonHero(state, town);
  if (!visitor && !inside) return { ok: false, reason: "rule" };

  if (visitor && !inside) {
    const merged = joinedArmy(visitor.army, town.garrison);
    if (!merged) return { ok: false, reason: "rule" };
    visitor.army = merged;
    visitor.path = [];
    town.garrison = [];
  } else if (inside && !visitor) {
    if (visitingPlaceTaken(state, town)) return { ok: false, reason: "rule" };
    // In the regions mode the garrison hero is counted already: stepping out adds nobody.
    if (!state.lands && heroesOnMap(state, inside.owner) >= MAX_HEROES_PER_PLAYER) return { ok: false, reason: "rule" };
    inside.x = town.x;
    inside.y = town.y;
  } else if (visitor) {
    visitor.path = [];
  }

  town.garrisonHeroId = visitor?.id ?? null;
  town.visitingHeroId = inside?.id ?? null;
  return { ok: true, events: [{ type: "townHeroesSwapped", townId: town.id, garrisonHeroId: town.garrisonHeroId, visitingHeroId: town.visitingHeroId }] };
}
