// Hero movement commands: planning a route and walking it one step at a time.
import { tileIndex, type Point } from "../core";
import { CELL_BLOCKED, CELL_MONSTER, CELL_VISIT, reveal, type World } from "../world";
import { heroBonuses, total } from "../bonus";
import { scoutingRadius } from "../hero";
import type { AdventureEvent } from "./events";
import { getHero } from "./heroes";
import { findPath, stepCost } from "./movement";
import * as encounter from "./encounter";
import { getObject, leaveTowns, visitObject } from "./objects";
import { isGarrisonHero } from "../town";
import type { HeroEvent } from "../hero";
import type { MagicEvent } from "../magic";

export type MoveRejection = "noPath" | "noMp" | "rule";

/** Plans the hero's route to `target`; false if there is no way there. */
export function planRoute(world: World, heroId: number, target: Point): boolean {
  const hero = getHero(world.state, heroId);
  const path = findPath(world.state.map, world.occ, hero, target, total(heroBonuses(world.state, heroId), "terrainPenaltyReduction"));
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
): { ok: true; events: (AdventureEvent | HeroEvent | MagicEvent)[] } | { ok: false; reason: MoveRejection } {
  const { state, occ } = world;
  const hero = getHero(state, heroId);
  // A garrison hero is inside its town, off the map (docs/mechanics/garrison.md#what-we-adopt).
  if (isGarrisonHero(state, heroId)) return { ok: false, reason: "rule" };
  const next = hero.path[0];
  if (!next) return { ok: false, reason: "noPath" };

  const cost = stepCost(state.map, hero, next, total(heroBonuses(state, heroId), "terrainPenaltyReduction"));
  if (cost > hero.mp) return { ok: false, reason: "noMp" };

  const i = tileIndex(state.map, next.x, next.y);
  if (occ.cell[i] === CELL_BLOCKED || occ.heroAt[i] !== -1) {
    hero.path = [];
    return { ok: true, events: [{ type: "routeBlocked", heroId }] };
  }

  if (occ.cell[i] === CELL_MONSTER) {
    // Attacking a stack: the hero spends the step but stays on its tile.
    hero.mp -= cost;
    hero.path = [];
    const monsterId = occ.objectAt[i];
    return { ok: true, events: [{ type: "encounter", heroId, monsterId, reaction: encounter.rollNeutralReaction(state, heroId, monsterId) }] };
  }

  const from = { x: hero.x, y: hero.y };
  leaveTowns(state, heroId);
  hero.x = next.x;
  hero.y = next.y;
  hero.mp -= cost;
  hero.path.shift();

  const events: (AdventureEvent | HeroEvent | MagicEvent)[] = [{ type: "heroMoved", heroId, from, to: { x: hero.x, y: hero.y } }];
  const player = state.players[hero.owner];
  if (reveal(state.map, player, hero.x, hero.y, scoutingRadius(state, hero.id))) events.push({ type: "fogChanged" });

  if (occ.cell[i] === CELL_VISIT) {
    const obj = getObject(state, occ.objectAt[i]);
    if (obj) events.push(...visitObject(state, hero, obj));
    hero.path = [];
  }

  if (occ.guard[i] !== -1 && getObject(state, occ.guard[i])) {
    const monsterId = occ.guard[i];
    events.push({ type: "encounter", heroId, monsterId, reaction: encounter.rollNeutralReaction(state, heroId, monsterId) });
    hero.path = [];
  }

  return { ok: true, events };
}
