// Adventure-map movement: step costs, A* route search, splitting a route into days.
import { DIRS8, inBounds, isDiagonal, tileAt, tileIndex, type GameMap, type GameState, type Hero, type Point } from "../core";
import { CREATURES, TERRAIN } from "../content";
import { DIAGONAL_FACTOR, MOVEMENT_POINTS_BY_SPEED, MOVEMENT_POINTS_NO_ARMY, ROAD_COST } from "../config";
import { CELL_BLOCKED, CELL_MONSTER, CELL_VISIT, type Occupancy } from "../world";

/**
 * Movement points for one step. The terrain being LEFT sets the price; a road
 * on both tiles overrides it with the cost of the road kind LEFT. Diagonals
 * cost √2 more (rounded down). docs/mechanics/core-numbers.md#step-cost-formula
 */
export function stepCost(map: GameMap, from: Point, to: Point): number {
  const a = tileAt(map, from.x, from.y);
  const b = tileAt(map, to.x, to.y);
  const base = a.road && b.road ? ROAD_COST[a.road] : TERRAIN[a.terrain].moveCost;
  return isDiagonal(from, to) ? Math.floor(base * DIAGONAL_FACTOR) : base;
}

/** The cheapest straight step there is (a road of the cheapest kind): keeps the A* estimate admissible. */
const CHEAPEST_STEP = Math.min(...Object.values(ROAD_COST));

/**
 * Movement points a hero gets at the start of a day: looked up by the speed of
 * the slowest creature among the hero's non-empty stacks.
 * docs/mechanics/core-numbers.md#movement-points-formula
 */
export function heroMovementPoints(_state: GameState, hero: Hero): number {
  const speeds = hero.army.filter((s) => s.count > 0 && CREATURES[s.creature]).map((s) => CREATURES[s.creature].speed);
  if (speeds.length === 0) return MOVEMENT_POINTS_NO_ARMY;
  const slowest = Math.min(...speeds);
  return MOVEMENT_POINTS_BY_SPEED[Math.min(slowest, MOVEMENT_POINTS_BY_SPEED.length - 1)];
}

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
 */
export function findPath(map: GameMap, occ: Occupancy, hero: Hero, target: Point): Point[] | null {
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
      if (cell === CELL_BLOCKED) continue;
      if (cell === CELL_MONSTER && ni !== goal) continue;
      if (occ.heroAt[ni] !== -1) continue;

      const penalty = occ.guard[ni] !== -1 && ni !== goal ? GUARD_PENALTY : 0;
      const cost = g[cur] + stepCost(map, { x: cx, y: cy }, { x: nx, y: ny }) + penalty;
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

/** Annotates each step of a route with its cost and the day it will be walked. */
export function planTurns(map: GameMap, hero: Hero, path: Point[]): PlannedStep[] {
  const result: PlannedStep[] = [];
  let mp = hero.mp;
  let turn = 0;
  let prev: Point = hero;
  for (const p of path) {
    const cost = stepCost(map, prev, p);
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
