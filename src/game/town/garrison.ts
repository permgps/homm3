// The two heroes of a town: the garrison hero (inside, off the map) and the
// visiting hero (at the entrance), and the command that exchanges them.
// docs/mechanics/garrison.md#what-we-adopt
import type { ArmySlot, CommandOutcome, GameState, Hero, TownObject } from "../core";
import { MAX_HEROES_PER_PLAYER } from "../config";
import { leadArmy, takeStacks } from "../hero";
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

/** How many creatures the stacks hold. Pure. */
const heads = (stacks: readonly ArmySlot[]): number => stacks.reduce((sum, s) => sum + s.count, 0);

/**
 * The hero, which has left its former place, goes into the town's garrison and leads it: it takes the stacks there as far as its places and its
 * Authority allow (takeStacks), the rest stays in TownObject.garrison. Returns how many creatures stay. Mutates.
 */
export function enterGarrison(town: TownObject, hero: Hero): number {
  const { army, left } = takeStacks(hero.army, town.garrison, hero.level);
  leadArmy(hero, army);
  town.garrison = left;
  town.garrisonHeroId = hero.id;
  return heads(left);
}

/**
 * Exchanges the town's garrison hero and visiting hero; either may be absent.
 * - visiting hero only: it moves into the garrison and takes the garrison's
 *   stacks into its army (equal ones merged, others appended) as far as its places and its Authority allow; the
 *   rest stays in the garrison, `stayed` creatures;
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

  let stayed = 0;
  if (visitor && !inside) {
    visitor.path = [];
    stayed = enterGarrison(town, visitor);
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
  return { ok: true, events: [{ type: "townHeroesSwapped", townId: town.id, garrisonHeroId: town.garrisonHeroId, visitingHeroId: town.visitingHeroId, ...(stayed > 0 && { stayed }) }] };
}
