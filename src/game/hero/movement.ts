// Hero movement points and sight on the adventure map.
import type { GameState, Hero } from "../core";
import { CREATURES } from "../content";
import { MOVEMENT_POINTS_BY_SPEED, MOVEMENT_POINTS_NO_ARMY, SCOUT_RADIUS_HERO } from "../config";
import { creatureBonuses, heroBonuses, total } from "../bonus";

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

/**
 * Movement points a hero gets at the start of a day: looked up by the base
 * speed of the slowest creature among the hero's non-empty stacks
 * (docs/mechanics/core-numbers.md#movement-points-formula), then raised by the
 * movementLandPercent total and the movementLand total
 * (docs/mechanics/secondary-skills.md#what-reads-each-bonus). Pure.
 */
export function heroMovementPoints(state: GameState, hero: Hero): number {
  const speeds = hero.army.filter((s) => s.count > 0 && CREATURES[s.creature]).map((s) => total(creatureBonuses(s.creature), "speed"));
  const base =
    speeds.length === 0
      ? MOVEMENT_POINTS_NO_ARMY
      : MOVEMENT_POINTS_BY_SPEED[Math.min(Math.max(0, Math.min(...speeds)), MOVEMENT_POINTS_BY_SPEED.length - 1)];
  const hb = heroBonuses(state, hero.id);
  return Math.floor((base * (100 + total(hb, "movementLandPercent"))) / 100 + EPSILON) + total(hb, "movementLand");
}

/** Tiles of sight around the hero. Pure. */
export function scoutingRadius(state: GameState, heroId: number): number {
  return SCOUT_RADIUS_HERO + total(heroBonuses(state, heroId), "scoutingRadius");
}
