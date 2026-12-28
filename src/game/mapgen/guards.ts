// The guards a generated map places: a wandering stack on a tile of the builder. What the stack is made of is
// world/packs.ts, shared with the stacks that appear later (docs/mechanics/map-generator.md#formula).
import { pick, type ArmySlot, type GameState, type MineObject, type MonsterObject, type ObstacleObject, type Point, type Rng } from "../core";
import { GUARDS_A_MINE, buildOccupancy, drawDisposition, mineGuardSpots, mineGuardStack, tilesApart, townsStayJoined } from "../world";
import type { Builder } from "./scenery";

export { guardArmy, guardPool, guardTotal, weightedPick, zoneProtectionIndex, type PoolEntry } from "../world";

/**
 * A wandering stack at `at` holding `army` (one stack), with a disposition drawn by the generator's weights and no
 * stored reaction; its surroundings are kept clear so it stays visible and reachable.
 */
export function placeMonster(gen: Builder, rng: Rng, at: Point, army: ArmySlot[]): void {
  if (army.length === 0) return;
  const disposition = drawDisposition(rng);
  gen.add({ kind: "monster", x: at.x, y: at.y, creature: army[0].creature, count: army[0].count, disposition, pendingReaction: null });
  for (const d of [-1, 0, 1]) for (const e of [-1, 0, 1]) if (d !== 0 || e !== 0) gen.take(at.x + d, at.y + e, 2);
}

/** Single trees and rocks around the mine, and the bushes there: what makes room for its guard. */
function sceneryAround(state: GameState, mine: Point): Set<unknown> {
  const small = (o: ObstacleObject) => (o.w ?? 1) === 1 && (o.h ?? 1) === 1;
  return new Set(state.objects.filter((o) => tilesApart(o, mine) === 1 && (o.kind === "decor" || (o.kind === "obstacle" && small(o)))));
}

/**
 * The guards of the finished map's mines (docs/mechanics/map-generator.md#guards-of-mines): a stack that stands beside
 * a mine already becomes its guard, moved to another tile beside it when it closes the way of a town; a mine without
 * one gets it. Where no tile fits, the trees around the mine make room. Mutates.
 */
export function placeMineGuards(state: GameState, rng: Rng): void {
  const mines = state.objects.filter((o): o is MineObject => o.kind === "mine");
  /** The map as it is without this stack, to ask where a guard may stand. */
  const without = (guard?: MonsterObject): GameState => (guard ? { ...state, objects: state.objects.filter((o) => o !== guard) } : state);
  const spotsOf = (mine: MineObject, guard?: MonsterObject): Point[] => mineGuardSpots(without(guard), buildOccupancy(without(guard)), mine);
  const clearDecor = (at: Point) => {
    state.objects = state.objects.filter((o) => o.kind !== "decor" || o.x !== at.x || o.y !== at.y);
  };
  for (const mine of mines) {
    const beside = state.objects.filter((o): o is MonsterObject => o.kind === "monster" && tilesApart(o, mine) === 1);
    for (const guard of beside) {
      Object.assign(guard, GUARDS_A_MINE);
      if (townsStayJoined(without(guard), buildOccupancy(without(guard)), mine)(guard)) continue;
      const spots = spotsOf(mine, guard);
      if (spots.length === 0) continue;
      Object.assign(guard, pick(rng, spots));
      clearDecor(guard);
    }
    if (beside.length > 0) continue;
    let spots = spotsOf(mine);
    if (spots.length === 0) {
      const scenery = sceneryAround(state, mine);
      state.objects = state.objects.filter((o) => !scenery.has(o));
      spots = spotsOf(mine);
    }
    if (spots.length === 0) continue;
    const at = pick(rng, spots);
    clearDecor(at);
    state.objects.push({ ...mineGuardStack(rng, mine.guardTotal!), id: state.nextId++, ...at });
  }
}
