// Adventure-map movement: step costs, A* route search, splitting a route into days.
import { DIRS8, inBounds, isDiagonal, tileAt, tileIndex, type GameMap, type GameState, type Hero, type Point, type TerrainId } from "../core";
import { TERRAIN, TERRAIN_IDS } from "../content";
import { heroBonuses, total } from "../bonus";
import { DIAGONAL_FACTOR, NO_PENALTY_STEP_COST, PATHFINDING_MIN_STEP_COST, ROAD_COST } from "../config";
import { CELL_BLOCKED, CELL_MONSTER, CELL_VISIT, type Occupancy } from "../world";

/**
 * How a hero may move beyond walking (docs/mechanics/adventure-spells.md#what-we-adopt): `fly` crosses
 * water and every blocked tile, `waterWalk` crosses water; neither may end a route there. The percents
 * are the step price over such a tile in points of NO_PENALTY_STEP_COST (absent: 100, no penalty).
 */
export interface MovementModes {
  fly: boolean;
  waterWalk: boolean;
  flyPercent?: number;
  waterWalkPercent?: number;
}

/** Plain walking. */
const WALKING: MovementModes = { fly: false, waterWalk: false };

/**
 * The hero's movement modes from its bonuses: flight on while its flight total
 * is positive (the total is the step percent), water walking likewise. Pure.
 */
export function movementModes(state: GameState, heroId: number): MovementModes {
  const bonuses = heroBonuses(state, heroId);
  const fly = total(bonuses, "flight");
  const water = total(bonuses, "waterWalking");
  return { fly: fly > 0, waterWalk: water > 0, flyPercent: fly > 0 ? fly : 100, waterWalkPercent: water > 0 ? water : 100 };
}

/** The tile cannot be walked: impassable terrain, or (with the occupancy) an object's blocked tile. */
function isBlockedTile(map: GameMap, i: number, occ?: Occupancy): boolean {
  return !TERRAIN[map.tiles[i].terrain].passable || occ?.cell[i] === CELL_BLOCKED;
}

/**
 * The hero may pass over the tile without stopping on it: water under water
 * walking (when no object stands on it), any blocked tile under flight. Such a
 * tile never ends a route.
 */
export function crossable(map: GameMap, occ: Occupancy, i: number, modes: MovementModes = WALKING): boolean {
  if (occ.cell[i] !== CELL_BLOCKED) return false;
  if (modes.fly) return true;
  return modes.waterWalk && map.tiles[i].terrain === "water" && occ.objectAt[i] === -1;
}

/**
 * Movement points for one step. The terrain being LEFT sets the price; a road
 * on both tiles overrides it with the cost of the road kind LEFT. Diagonals
 * cost √2 more (rounded down). docs/mechanics/core-numbers.md#step-cost-formula
 *
 * `pathfinding` is the hero's terrainPenaltyReduction total: it lowers a
 * terrain price above PATHFINDING_MIN_STEP_COST, never below it; roads are
 * unchanged. docs/mechanics/secondary-skills.md#what-reads-each-bonus
 *
 * `noPenalty` lists the terrains whose penalty the hero's army ignores (its
 * terrainPenaltyRemoval bonuses, see penaltyFreeTerrains): a step off such a
 * terrain costs as a terrain without penalty.
 * docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows
 *
 * `modes` are the hero's flight and water walking (movementModes); `occ`, when
 * given, tells an object's blocked tile from open land (without it only the
 * terrain decides what is an obstacle).
 */
export function stepCost(
  map: GameMap,
  from: Point,
  to: Point,
  pathfinding = 0,
  noPenalty: readonly TerrainId[] = [],
  modes: MovementModes = WALKING,
  occ?: Occupancy,
): number {
  const a = tileAt(map, from.x, from.y);
  const b = tileAt(map, to.x, to.y);
  const listed = TERRAIN[a.terrain].moveCost;
  const terrain = noPenalty.includes(a.terrain) ? Math.min(listed, NO_PENALTY_STEP_COST) : listed;
  const reduced = terrain > PATHFINDING_MIN_STEP_COST ? Math.max(PATHFINDING_MIN_STEP_COST, terrain - pathfinding) : terrain;
  let base = a.road && b.road ? ROAD_COST[a.road] : reduced;
  // Flight and water walking (docs/mechanics/adventure-spells.md#formula): over water or an obstacle the
  // spell's price; over land flight takes the lower of the two prices.
  const flyPrice = Math.floor((NO_PENALTY_STEP_COST * (modes.flyPercent ?? 100)) / 100);
  const waterPrice = Math.floor((NO_PENALTY_STEP_COST * (modes.waterWalkPercent ?? 100)) / 100);
  const over = isBlockedTile(map, tileIndex(map, from.x, from.y), occ);
  if (over) {
    const prices: number[] = [];
    if (modes.fly) prices.push(flyPrice);
    if (modes.waterWalk && a.terrain === "water") prices.push(waterPrice);
    if (prices.length > 0) base = Math.min(...prices);
  } else if (modes.fly) {
    base = Math.min(base, flyPrice);
  }
  return isDiagonal(from, to) ? Math.floor(base * DIAGONAL_FACTOR) : base;
}

/**
 * The terrains whose movement penalty the hero's army ignores: every terrain
 * with a positive terrainPenaltyRemoval total among the hero's bonuses (the
 * creatures of its army carrying the ability). Pure.
 * docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows
 */
export function penaltyFreeTerrains(state: GameState, heroId: number): TerrainId[] {
  const bonuses = heroBonuses(state, heroId);
  return TERRAIN_IDS.filter((t) => total(bonuses, "terrainPenaltyRemoval", t) > 0);
}

/** The cheapest straight step there is (a road of the cheapest kind): keeps the A* estimate admissible. */
const CHEAPEST_STEP = Math.min(...Object.values(ROAD_COST));

/** Visitable objects and monsters end a route: it cannot continue past them. */
function isTerminal(occ: Occupancy, i: number): boolean {
  const c = occ.cell[i];
  return c === CELL_VISIT || c === CELL_MONSTER;
}

/**
 * Search-only surcharge for entering a guarded tile: routes avoid zones of
 * control when they can. When they cannot, the route goes in and the hero is
 * stopped there by the guard (see stepHero), exactly like walking into it.
 */
const GUARD_PENALTY = 10_000;

/**
 * Cheapest route from the hero to the target, or null if there is none.
 * The returned path excludes the hero's tile and ends at the target.
 *
 * Rules: blocked tiles and other heroes cannot be entered; visitable objects
 * can only be the last step; a monster tile can only be the target (the last
 * step is then an attack and the hero does not enter it); guarded tiles are
 * avoided when possible, and entering one stops the hero for a fight.
 * `pathfinding` is the hero's terrainPenaltyReduction total (see stepCost);
 * with `modes` (movementModes) the route may pass over water or blocked tiles
 * it may cross, but never ends on one.
 */
export function findPath(
  map: GameMap,
  occ: Occupancy,
  hero: Hero,
  target: Point,
  pathfinding = 0,
  noPenalty: readonly TerrainId[] = [],
  modes: MovementModes = WALKING,
): Point[] | null {
  if (!inBounds(map, target.x, target.y)) return null;
  if (target.x === hero.x && target.y === hero.y) return null;
  const w = map.width;
  const n = w * map.height;
  const start = tileIndex(map, hero.x, hero.y);
  const goal = tileIndex(map, target.x, target.y);

  const goalCell = occ.cell[goal];
  if (goalCell === CELL_BLOCKED) return null;
  if (occ.heroAt[goal] !== -1) return null;

  const g = new Float64Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new MinHeap();

  const h = (i: number) => {
    const dx = Math.abs((i % w) - target.x);
    const dy = Math.abs(Math.floor(i / w) - target.y);
    const diag = Math.min(dx, dy);
    return (Math.max(dx, dy) - diag) * CHEAPEST_STEP + diag * Math.floor(CHEAPEST_STEP * DIAGONAL_FACTOR);
  };

  g[start] = 0;
  heap.push(start, h(start));

  while (heap.size > 0) {
    const cur = heap.pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur !== start && isTerminal(occ, cur)) continue;

    const cx = cur % w;
    const cy = Math.floor(cur / w);
    for (const d of DIRS8) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (!inBounds(map, nx, ny)) continue;
      const ni = ny * w + nx;
      if (closed[ni]) continue;
      const cell = occ.cell[ni];
      // A blocked tile is entered only to pass over it (flight, water walking); never as the target.
      if (cell === CELL_BLOCKED && (ni === goal || !crossable(map, occ, ni, modes))) continue;
      if (cell === CELL_MONSTER && ni !== goal) continue;
      if (occ.heroAt[ni] !== -1) continue;

      const penalty = occ.guard[ni] !== -1 && ni !== goal ? GUARD_PENALTY : 0;
      const cost = g[cur] + stepCost(map, { x: cx, y: cy }, { x: nx, y: ny }, pathfinding, noPenalty, modes, occ) + penalty;
      if (cost < g[ni]) {
        g[ni] = cost;
        came[ni] = cur;
        heap.push(ni, cost + h(ni));
      }
    }
  }

  if (came[goal] === -1) return null;
  const path: Point[] = [];
  for (let i = goal; i !== start; i = came[i]) path.push({ x: i % w, y: Math.floor(i / w) });
  return path.reverse();
}

export interface PlannedStep extends Point {
  cost: number;
  /** 0 = reachable today, 1 = tomorrow, ... */
  turn: number;
}

/**
 * Annotates each step of a route with its cost and the day it will be walked.
 * `pathfinding` is the hero's terrainPenaltyReduction total, `noPenalty`
 * its penalty-free terrains, `modes` and `occ` its flight and water walking
 * (see stepCost).
 */
export function planTurns(
  map: GameMap,
  hero: Hero,
  path: Point[],
  pathfinding = 0,
  noPenalty: readonly TerrainId[] = [],
  modes: MovementModes = WALKING,
  occ?: Occupancy,
): PlannedStep[] {
  const result: PlannedStep[] = [];
  let mp = hero.mp;
  let turn = 0;
  let prev: Point = hero;
  for (const p of path) {
    const cost = stepCost(map, prev, p, pathfinding, noPenalty, modes, occ);
    if (cost > mp) {
      turn++;
      mp = hero.maxMp;
    }
    mp = Math.max(0, mp - cost);
    result.push({ x: p.x, y: p.y, cost, turn });
    prev = p;
  }
  return result;
}

/** Binary min-heap of tile indices keyed by priority. */
class MinHeap {
  private items: number[] = [];
  private prio: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, priority: number): void {
    this.items.push(item);
    this.prio.push(priority);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.prio[p] <= this.prio[i]) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): number {
    const top = this.items[0];
    const lastItem = this.items.pop()!;
    const lastPrio = this.prio.pop()!;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.prio[0] = lastPrio;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.prio[l] < this.prio[m]) m = l;
        if (r < this.items.length && this.prio[r] < this.prio[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.prio[a], this.prio[b]] = [this.prio[b], this.prio[a]];
  }
}
