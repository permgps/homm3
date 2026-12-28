// Hero movement commands: planning a route and walking it one step at a time.
import { inBounds, tileIndex, type BattleTarget, type Point } from "../core";
import { CELL_BLOCKED, CELL_MONSTER, CELL_VISIT, mineGuard, reveal, type World } from "../world";
import { heroBonuses, total } from "../bonus";
import { scoutingRadius } from "../hero";
import type { AdventureEvent } from "./events";
import { isDefended } from "./battles";
import { guardBlocks } from "./dwellings";
import { findHero, getHero } from "./heroes";
import { crossable, findPath, movementModes, stepCost } from "./movement";
import * as encounter from "./encounter";
import { getObject, visitObject } from "./objects";
import { meetHeroes } from "./meeting";
import { visitRefused } from "./visitables";
import { isGarrisonHero, leaveTowns, type TownEvent } from "../town";
import type { HeroEvent } from "../hero";
import type { MagicEvent } from "../magic";

export type MoveRejection = "noPath" | "noMp" | "rule";

/**
 * Plans the hero's route to `target`; false if there is no way there. Another hero's tile may be the
 * target: an enemy's (the walk ends in a battle) or an own hero's (the walk ends in a meeting).
 */
export function planRoute(world: World, heroId: number, target: Point): boolean {
  const hero = getHero(world.state, heroId);
  const pathfinding = total(heroBonuses(world.state, heroId), "terrainPenaltyReduction");
  let occ = world.occ;
  const goal = inBounds(world.state.map, target.x, target.y) ? tileIndex(world.state.map, target.x, target.y) : -1;
  const there = goal >= 0 && occ.heroAt[goal] !== -1 ? findHero(world.state, occ.heroAt[goal]) : undefined;
  if (there && there.id !== hero.id) {
    // Only the last step reaches the other hero: the tile counts as free for the route's end.
    const heroAt = occ.heroAt.slice();
    heroAt[goal] = -1;
    occ = { ...occ, heroAt };
  }
  const path = findPath(world.state.map, occ, hero, target, pathfinding, [], movementModes(world.state, heroId));
  if (!path) return false;
  hero.path = path;
  return true;
}

/**
 * Walks one step of the hero's planned route. The route is cleared whenever
 * the hero must stop (visit, guard, attack, blocked), so callers keep going
 * while `hero.path` is not empty. A garrison hero does not move ("rule").
 */
export function stepHero(
  world: World,
  heroId: number,
): { ok: true; events: (AdventureEvent | HeroEvent | MagicEvent | TownEvent)[] } | { ok: false; reason: MoveRejection } {
  const { state, occ } = world;
  const hero = getHero(state, heroId);
  // A garrison hero is inside its town, off the map (docs/mechanics/garrison.md#what-we-adopt).
  if (isGarrisonHero(state, heroId)) return { ok: false, reason: "rule" };
  const next = hero.path[0];
  if (!next) return { ok: false, reason: "noPath" };

  // An own hero on the next tile: the two meet and nobody moves; the meeting costs MEETING_MOVEMENT_COST
  // and works with no points left (docs/mechanics/hero-meeting.md#what-we-adopt).
  const at = inBounds(state.map, next.x, next.y) ? tileIndex(state.map, next.x, next.y) : -1;
  const friend = at >= 0 && occ.heroAt[at] !== -1 ? findHero(state, occ.heroAt[at]) : undefined;
  if (friend && friend.id !== heroId && friend.owner === hero.owner) {
    const met = meetHeroes(state, heroId, friend.id);
    if (!met.ok) {
      hero.path = [];
      return { ok: true, events: [{ type: "routeBlocked", heroId }] };
    }
    return { ok: true, events: met.events };
  }
  // A prison when the player already leads the most heroes: the step is refused and the prisoner stays
  // (docs/mechanics/map-objects.md#edge-cases).
  if (at >= 0 && occ.cell[at] === CELL_VISIT && visitRefused(state, heroId, occ.objectAt[at])) return { ok: false, reason: "rule" };

  const pathfinding = total(heroBonuses(state, heroId), "terrainPenaltyReduction");
  const modes = movementModes(state, heroId);
  const cost = stepCost(state.map, hero, next, pathfinding, [], modes, occ);
  if (cost > hero.mp) return { ok: false, reason: "noMp" };

  const i = tileIndex(state.map, next.x, next.y);
  const passing = crossable(state.map, occ, i, modes);
  if (passing) {
    // Over water or an obstacle the hero never stops: the step is taken only when the rest of the
    // crossing to the next landing tile of the route fits in today's points (our value,
    // docs/mechanics/adventure-spells.md#what-we-change-and-why).
    let need = cost;
    let prev: Point = next;
    let k = 1;
    for (; k < hero.path.length && crossable(state.map, occ, tileIndex(state.map, prev.x, prev.y), modes); k++) {
      need += stepCost(state.map, prev, hero.path[k], pathfinding, [], modes, occ);
      prev = hero.path[k];
    }
    if (crossable(state.map, occ, tileIndex(state.map, prev.x, prev.y), modes)) {
      hero.path = [];
      return { ok: true, events: [{ type: "routeBlocked", heroId }] };
    }
    if (need > hero.mp) return { ok: false, reason: "noMp" };
  }
  // An enemy hero on the tile, or an enemy town with defenders at its entrance: the hero spends the
  // step, stays on its tile and the battle is offered (docs/mechanics/battle-heroes.md#entering-an-undefended-town:
  // an enemy town with nobody to defend it is entered and taken without a battle).
  const enemy = occ.heroAt[i] !== -1 ? findHero(state, occ.heroAt[i]) : undefined;
  const town = occ.cell[i] === CELL_VISIT ? getObject(state, occ.objectAt[i]) : undefined;
  // A dwelling or a map artifact with a guard standing is fought before the visit (target kind "guard").
  const target: BattleTarget | null =
    town?.kind === "town" && town.owner !== hero.owner && isDefended(state, town.id)
      ? { kind: "town", id: town.id }
      : town && guardBlocks(town, hero.owner)
        ? { kind: "guard", id: town.id }
        : enemy && enemy.owner !== hero.owner
          ? { kind: "hero", id: enemy.id }
          : null;
  if (target) {
    hero.mp -= cost;
    hero.path = [];
    return { ok: true, events: [{ type: "encounter", heroId, target, reaction: null }] };
  }
  if ((occ.cell[i] === CELL_BLOCKED && !passing) || occ.heroAt[i] !== -1) {
    hero.path = [];
    return { ok: true, events: [{ type: "routeBlocked", heroId }] };
  }

  // A mine that is not the player's own is held by the stack beside its entrance, from whatever side the hero comes
  // (docs/mechanics/map-generator.md#guards-of-mines).
  const mineHeldBy = town?.kind === "mine" && town.owner !== hero.owner ? mineGuard(state, town) : undefined;
  if (occ.cell[i] === CELL_MONSTER || mineHeldBy) {
    // Attacking a stack: the hero spends the step but stays on its tile.
    hero.mp -= cost;
    hero.path = [];
    const monsterId = mineHeldBy?.id ?? occ.objectAt[i];
    const reaction = encounter.rollNeutralReaction(state, heroId, monsterId);
    return { ok: true, events: [{ type: "encounter", heroId, target: { kind: "monster", id: monsterId }, reaction }] };
  }

  const from = { x: hero.x, y: hero.y };
  leaveTowns(state, heroId);
  hero.x = next.x;
  hero.y = next.y;
  hero.mp -= cost;
  hero.path.shift();

  const events: (AdventureEvent | HeroEvent | MagicEvent | TownEvent)[] = [{ type: "heroMoved", heroId, from, to: { x: hero.x, y: hero.y } }];
  const player = state.players[hero.owner];
  if (reveal(state.map, player, hero.x, hero.y, scoutingRadius(state, hero.id))) events.push({ type: "fogChanged" });

  if (occ.cell[i] === CELL_VISIT) {
    const obj = getObject(state, occ.objectAt[i]);
    if (obj) events.push(...visitObject(state, hero, obj));
    hero.path = [];
  }

  if (occ.guard[i] !== -1 && getObject(state, occ.guard[i])) {
    const monsterId = occ.guard[i];
    const reaction = encounter.rollNeutralReaction(state, heroId, monsterId);
    events.push({ type: "encounter", heroId, target: { kind: "monster", id: monsterId }, reaction });
    hero.path = [];
  }

  return { ok: true, events };
}
