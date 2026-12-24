// CSS cursors for the map and battle canvas: our painted pictures (32 px), hot spot at the tip.
import { CELL_MONSTER, CELL_VISIT, findPath, isExplored, movementModes, tileIndex, type Hero, type Point, type World } from "../game";
import { isTownBody, objectAt } from "./describe";

const BASE = import.meta.env.BASE_URL;

export const CURSORS = {
  default: "default",
  move: `url(${BASE}assets/ui/cursor-gauntlet.png) 1 0, pointer`,
  attack: `url(${BASE}assets/ui/cursor-sword.png) 3 0, crosshair`,
  visit: `url(${BASE}assets/ui/cursor-hand.png) 4 0, pointer`,
  shoot: "crosshair",
};

/** The pointer over a tile of the map, for the hero that would take the order (null: none does now). */
export function mapCursor(world: World, viewer: number, hero: Hero | null, tile: Point, pathfinding: number): string {
  const { state, occ } = world;
  const player = state.players[viewer];
  if (!hero || !isExplored(state.map, player, tile.x, tile.y)) return CURSORS.default;
  const i = tileIndex(state.map, tile.x, tile.y);
  if (occ.heroAt[i] !== -1) return CURSORS.visit;
  if (isTownBody(objectAt(world, i), tile)) return CURSORS.visit;
  if (!findPath(state.map, occ, hero, tile, pathfinding, [], movementModes(state, hero.id))) return CURSORS.default;
  if (occ.cell[i] === CELL_MONSTER || occ.guard[i] !== -1) return CURSORS.attack;
  if (occ.cell[i] === CELL_VISIT) return CURSORS.visit;
  return CURSORS.move;
}
