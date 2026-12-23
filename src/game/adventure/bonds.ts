// The bonds of two heroes on the map: the scene of a pair that stands against each other in battle, and what a pair
// gains by being together in one town at a day start. docs/mechanics/hero-bonds.md#formula
import type { BattleState, GameState, Hero } from "../core";
import { HERO_BONDS } from "../content";
import { BOND_FRIEND_MORALE, BOND_KIN_KNOWLEDGE, BOND_PUPIL_EXP } from "../config";
import { addEffect, addExperience, addPrimary, bondBetween, type HeroEvent } from "../hero";
import { garrisonHero, visitingHero } from "../town";
import type { AdventureEvent, BondOccasion } from "./events";
import { findHero } from "./heroes";

/** The two heroes in the order of the bond's table row, when they are a bonded pair. */
function pair(a: Hero, b: Hero): { id: string; heroes: [Hero, Hero] } | null {
  const bond = bondBetween(a.defId, b.defId);
  return bond && { id: bond.id, heroes: HERO_BONDS[bond.id].heroes[0] === a.defId ? [a, b] : [b, a] };
}

/** The pair's scene of the occasion: once a game, and only when one of the heroes is a human's. Mutates scenesShown. */
function scene(state: GameState, id: string, occasion: BondOccasion, heroes: [Hero, Hero]): AdventureEvent[] {
  const key = `${id}:${occasion}`;
  if (state.scenesShown.includes(key) || !heroes.some((h) => state.players[h.owner]?.isHuman)) return [];
  state.scenesShown.push(key);
  return [{ type: "bondScene", bond: id, occasion, heroIds: [heroes[0].id, heroes[1].id] }];
}

/** The scene of the two heroes who lead the sides of a battle that starts, if they are bonded. Mutates scenesShown. */
export function battleScene(state: GameState, b: BattleState): AdventureEvent[] {
  const [a, d] = b.sides.map((side) => (side.heroId === null ? undefined : findHero(state, side.heroId)));
  const found = a && d && pair(a, d);
  return found ? scene(state, found.id, "battle", found.heroes) : [];
}

/** What the pair's first meeting in a town gives, once a game; rivals gain nothing. */
function meet(state: GameState, id: string, townId: number, [first, second]: [Hero, Hero]): (AdventureEvent | HeroEvent)[] {
  const { kind } = HERO_BONDS[id];
  if (kind === "rivals" || state.bondsMet.includes(id)) return [];
  state.bondsMet.push(id);
  const events: (AdventureEvent | HeroEvent)[] = [{ type: "bondMet", bond: id, townId, heroIds: [first.id, second.id] }];
  if (kind === "mentor") return [...events, ...addExperience(state, second.id, BOND_PUPIL_EXP)];
  for (const hero of [first, second]) {
    if (kind === "kin") events.push(...addPrimary(state, hero.id, "knowledge", BOND_KIN_KNOWLEDGE));
    else events.push(...addEffect(state, hero.id, { type: "morale", value: BOND_FRIEND_MORALE, mode: "add", duration: { kind: "untilNextBattle" } }, { kind: "bond", id }));
  }
  return events;
}

/**
 * The meetings of the day start, towns by id: a town whose visiting and garrison heroes are a bonded pair of one player
 * gives the pair its scene (when the player is a human) and then its effect. Mutates.
 */
export function bondMeetings(state: GameState): (AdventureEvent | HeroEvent)[] {
  const events: (AdventureEvent | HeroEvent)[] = [];
  for (const town of state.objects.filter((o) => o.kind === "town").sort((a, b) => a.id - b.id)) {
    const visitor = visitingHero(state, town);
    const inside = garrisonHero(state, town);
    const found = visitor && inside && visitor.owner === inside.owner ? pair(visitor, inside) : null;
    if (found) events.push(...scene(state, found.id, "town", found.heroes), ...meet(state, found.id, town.id, found.heroes));
  }
  return events;
}
