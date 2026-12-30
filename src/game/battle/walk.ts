// The battle AI's walk toward an enemy it cannot strike this turn: how far a hex is from the goals by the price of the
// hexes between, and how many turns are left from it with the stops in enemy zones. docs/mechanics/battle-ai.md#zones
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { hasAbility, stackDef } from "../content";
import { isShooter } from "./abilities";
import { linedUp } from "./aiBreath";
import { hexIndex, hexNeighbors, inField, occupiedHexes } from "./hex";
import { compareStanding, enterCosts, isHardGround, standing } from "./relief";
import { footprintAt } from "./rules";
import { siegeBlocks } from "./siege";
import { battleSteps } from "./steps";
import { enemyZone } from "./zones";

/** A goal of a walk: a hex, or a stack with every hex it occupies. */
type Goal = Hex | BattleUnit;

const hexesOf = (goal: Goal): Hex[] => ("facing" in goal ? occupiedHexes(goal) : [goal]);

/**
 * Relaxes prices over the field from the starting hexes: the lowest price of every hex, Infinity where no way leads.
 * `next` gives the price of a neighbour from the price of the hex before it.
 */
function spread(b: BattleState, starts: Hex[], next: (price: number, from: Hex, to: Hex) => number): number[] {
  const price = new Array<number>(b.width * b.height).fill(Infinity);
  const byPrice: Hex[][] = [starts.map((h) => ({ x: h.x, y: h.y }))];
  for (const h of starts) price[hexIndex(b, h.x, h.y)] = 0;
  for (let p = 0; p < byPrice.length; p++) {
    for (const h of byPrice[p] ?? []) {
      if (price[hexIndex(b, h.x, h.y)] !== p) continue;
      for (const n of hexNeighbors(b, h)) {
        const q = next(p, h, n);
        if (q >= price[hexIndex(b, n.x, n.y)]) continue;
        price[hexIndex(b, n.x, n.y)] = q;
        (byPrice[q] ??= []).push(n);
      }
    }
  }
  return price;
}

/**
 * The points from every hex to the nearest goal by the cheapest straight way, obstacles and stacks not counted; the
 * step onto the goal itself is one point. Without relief it is the distance in hexes.
 */
function wayToGoals(b: BattleState, cost: (h: Hex) => number, goals: Goal[]): number[] {
  // Backward from the goals: whoever comes from `to` enters `from`.
  return spread(b, goals, (price, from, _to) => price + (price === 0 ? 1 : cost(from)));
}

/** What the count of turns needs to know of a unit, by field index: it stays the same whoever moves beside it. */
export interface Walker {
  /** Field size. */
  hexes: number;
  /** The neighbours of every hex. */
  near: readonly (readonly number[])[];
  /** The points to enter each hex; a flyer pays one everywhere. */
  price: number[];
  /** Obstacles and standing walls: nobody of its kind stands there. */
  closed: boolean[];
  /** The second hex of a large unit with its head on each hex: -1 outside the field; null for a unit of one hex. */
  tail: number[] | null;
  flying: boolean;
  steps: number;
  /** Work space of `countTurns`: a formation asks for thousands of counts of one walker. */
  work: { near: Int16Array; stands: Uint8Array; held: Uint8Array; start: Uint8Array; togo: Int16Array; bucket: Int16Array; filled: Int16Array };
}

/** No hex has more neighbours. */
const SIDES = 6;

export function walkerOf(state: GameState, b: BattleState, unit: BattleUnit, cost = enterCosts(b, unit)): Walker {
  const heads: Hex[] = Array.from({ length: b.width * b.height }, (_, i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
  const def = stackDef(unit.creature, unit.path);
  const size = heads.length;
  const near = heads.map((h) => hexNeighbors(b, h).map((n) => hexIndex(b, n.x, n.y)));
  const steps = battleSteps(state, b, unit);
  const flat = new Int16Array(size * SIDES).fill(-1);
  for (const [i, list] of near.entries()) flat.set(list, i * SIDES);
  return {
    hexes: size,
    near,
    price: heads.map(cost),
    closed: heads.map((_, i) => b.obstacles.includes(i) || siegeBlocks(b, i, unit)),
    tail: unit.size === 1 ? null : heads.map((h) => footprintAt(unit, h)[1]).map((t) => (inField(b, t.x, t.y) ? hexIndex(b, t.x, t.y) : -1)),
    flying: !!def && hasAbility(def, "flying"),
    steps,
    work: { near: flat, stands: new Uint8Array(size), held: new Uint8Array(size), start: new Uint8Array(size), togo: new Int16Array(size), bucket: new Int16Array(size * (steps + 1)), filled: new Int16Array(steps + 1) },
  };
}

/** Whether a unit of the kind can stand with its head on each hex, `walls` being hexes of stacks that stand fast. */
const standsAt = (w: Walker, walls?: ArrayLike<boolean | number>): boolean[] =>
  Array.from({ length: w.hexes }, (_, i) => {
    const t = w.tail ? w.tail[i] : i;
    return t >= 0 && !w.closed[i] && !w.closed[t] && !walls?.[i] && !walls?.[t];
  });

/**
 * The points of the cheapest way between the hex and every other, the walls and nothing else in the way: from the hex to
 * the others, or with `back` from the others to it. Infinity without a way. A flyer crosses everything.
 */
export function wayPoints(w: Walker, hex: number, walls: ArrayLike<boolean | number>, back = false): number[] {
  const stands = standsAt(w, walls);
  const points = new Array<number>(w.hexes).fill(Infinity);
  points[hex] = 0;
  const byPoints: number[][] = [[hex]];
  for (let p = 0; p < byPoints.length; p++) {
    for (const i of byPoints[p] ?? []) {
      if (points[i] !== p) continue;
      for (const n of w.near[i]) {
        if (!w.flying && !stands[n]) continue;
        const all = p + w.price[back ? i : n];
        if (all >= points[n]) continue;
        points[n] = all;
        (byPoints[all] ??= []).push(n);
      }
    }
  }
  return points;
}

/** The field as a count of turns finds it, by field index. */
export interface WalkField {
  /** Stacks that stand fast: nobody enters their hexes. */
  walls?: ArrayLike<boolean | number>;
  /** The hexes in the zones that stop the unit. */
  zone: ArrayLike<boolean | number>;
  /** The hexes beside a goal. */
  beside: ArrayLike<boolean | number>;
}

/**
 * The turns a unit still needs from every hex until it can strike a goal, around obstacles and walls but through stacks
 * (they move): 0 beside a goal, Infinity without a way. The zones of the enemies where they stand now count: a turn ends
 * where it enters one, and from inside one it is a single step. Searched backward from the goals, one turn after the
 * other: every hex from which one turn leads to a hex of the turn before. `starts` are the hexes where units stand now;
 * with `only` the count ends when all of them are known, or when one of them needs fewer turns than `least`.
 */
export function countTurns(w: Walker, field: WalkField, starts: readonly number[], only = false, least = 0): ArrayLike<number> {
  const { hexes, price, closed, tail, flying, steps } = w;
  const { near, stands, held, start, togo, bucket, filled } = w.work;
  const { walls, zone, beside } = field;
  const turns = new Float64Array(hexes).fill(Infinity);
  start.fill(0);
  for (const i of starts) start[i] = 1;
  let ends: number[] = [];
  let unknown = 0;
  for (let i = 0; i < hexes; i++) {
    const t = tail ? tail[i] : i;
    stands[i] = t >= 0 && !closed[i] && !closed[t] && !walls?.[i] && !walls?.[t] ? 1 : 0;
    held[i] = zone[i] || zone[t] ? 1 : 0;
    if (!beside[i] && !beside[t]) continue;
    turns[i] = 0;
    if (stands[i] || start[i]) ends.push(i);
  }
  if (only) for (const i of starts) if (turns[i] === Infinity) unknown++;
  // The points of a turn's way from a hex to its end, the price of that hex itself not among them: `togo`, and the hexes
  // by their points in `bucket`. A hex stands in a bucket once at the most, for its points only fall.
  for (let turn = 1; steps > 0 && ends.length > 0 && !(only && unknown === 0); turn++) {
    const next: number[] = [];
    togo.fill(NO_WAY);
    filled.fill(0);
    for (const i of ends) {
      togo[i] = 0;
      bucket[filled[0]++] = i;
    }
    for (let points = 0; points <= steps; points++) {
      // On foot a hex between start and end is one the unit can stand on outside every zone; in the air it is any hex.
      const isEnd = points === 0;
      for (let k = 0; k < filled[points]; k++) {
        const i = bucket[points * hexes + k];
        if (togo[i] !== points) continue;
        if (!isEnd && !flying && (held[i] || !stands[i])) continue;
        const all = points + price[i];
        for (let n = i * SIDES; n < (i + 1) * SIDES; n++) {
          const from = near[n];
          if (from < 0) break;
          if (turns[from] === Infinity && (isEnd || (!held[from] && all <= steps))) {
            turns[from] = turn;
            if (stands[from]) next.push(from);
            if (only && start[from]) {
              if (turn < least) return turns;
              unknown--;
            }
          }
          if (all > steps || all >= togo[from]) continue;
          togo[from] = all;
          bucket[all * hexes + filled[all]++] = from;
        }
      }
    }
    ends = next;
  }
  return turns;
}

/** More points than any way of one turn has. */
const NO_WAY = 0x7fff;

/** The turns of `countTurns` toward the goals, the zones of the enemies where they stand now counted. */
function turnsToGoals(state: GameState, b: BattleState, unit: BattleUnit, cost: (h: Hex) => number, goals: Goal[]): ArrayLike<number> {
  const mark = (at: Iterable<number>): boolean[] => {
    const out = new Array<boolean>(b.width * b.height).fill(false);
    for (const i of at) out[i] = true;
    return out;
  };
  const beside = goals.flatMap(hexesOf).flatMap((h) => hexNeighbors(b, h)).map((h) => hexIndex(b, h.x, h.y));
  return countTurns(walkerOf(state, b, unit, cost), { zone: mark(enemyZone(b, unit)), beside: mark(beside) }, [hexIndex(b, unit.x, unit.y)]);
}

/** The turns the unit needs from where it stands until it can strike one of the goals; every stack is taken as movable. */
export function turnsLeft(state: GameState, b: BattleState, unit: BattleUnit, goals: Goal[]): number {
  return turnsToGoals(state, b, unit, enterCosts(b, unit), goals)[hexIndex(b, unit.x, unit.y)];
}

/**
 * The hex a unit walks to when it cannot strike: the reachable one from which it needs the fewest turns more, of those
 * the nearest to a goal, or null when none is better than where it stands. A melee stack ends on hard ground only when
 * every other hex leaves more turns; of hexes equally near a shooter takes the better one to stand on, then the one off
 * the `shared` lines of enemy breathers is taken. The last tie goes to the lower index.
 */
export function stepToward(state: GameState, b: BattleState, unit: BattleUnit, reach: Map<number, number>, goals: Goal[], shared: ReadonlySet<number> = new Set()): Hex | null {
  if (reach.size === 0) return null;
  const cost = enterCosts(b, unit);
  const way = wayToGoals(b, cost, goals);
  const shooter = isShooter(unit);
  const hard = !shooter && b.relief.some((r) => isHardGround(b, r));
  const turns = turnsToGoals(state, b, unit, cost, goals);
  const here = hexIndex(b, unit.x, unit.y);
  const places = [here, ...reach.keys()].map((index) => {
    const hex = { x: index % b.width, y: Math.floor(index / b.width) };
    return {
      hex,
      index,
      way: way[index],
      turns: turns[index],
      hard: hard && isHardGround(b, hex) ? 1 : 0,
      standing: shooter ? standing(b, hex, true) : [],
      lined: linedUp(b, unit, hex, shared),
    };
  });
  const order = (p: (typeof places)[number], q: (typeof places)[number]): number => {
    // Both without a way: Infinity − Infinity is no number.
    if (p.turns !== q.turns) return p.turns - q.turns;
    if (p.hard !== q.hard) return p.hard - q.hard;
    if (p.way !== q.way) return p.way - q.way;
    // A hex as near as the present one is no step nearer.
    if (p.index === here || q.index === here) return p.index === here ? -1 : 1;
    return compareStanding(q.standing, p.standing) || p.lined - q.lined || p.index - q.index;
  };
  const best = places.reduce((m, p) => (order(p, m) < 0 ? p : m));
  return best.index === here ? null : best.hex;
}
