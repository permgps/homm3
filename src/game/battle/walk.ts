// The battle AI's walk toward an enemy it cannot strike this turn: how far a hex is from the goals by the price of the
// hexes between, and how many turns are left from it with the stops in enemy zones. docs/mechanics/battle-ai.md#zones
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { hasAbility, stackDef } from "../content";
import { isShooter } from "./abilities";
import { linedUp } from "./aiBreath";
import { hexIndex, hexNeighbors, hexesAdjacent, inField, occupiedHexes } from "./hex";
import { compareStanding, enterCosts, isHardGround, standing } from "./relief";
import { footprintAt } from "./rules";
import { siegeBlocks } from "./siege";
import { battleSteps } from "./steps";
import { enemyZone, inZone } from "./zones";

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

/**
 * The turns a unit still needs from every hex until it can strike a goal, around obstacles and walls but through stacks
 * (they move): 0 beside a goal, Infinity without a way. The zones of the enemies where they stand now count: a turn ends
 * where it enters one, and from inside one it is a single step. Searched backward from the goals, one turn after the
 * other: every hex from which one turn leads to a hex of the turn before.
 */
function turnsToGoals(b: BattleState, unit: BattleUnit, cost: (h: Hex) => number, steps: number, goals: Goal[]): number[] {
  const targets = goals.flatMap(hexesOf);
  const def = stackDef(unit.creature, unit.path);
  const flying = !!def && hasAbility(def, "flying");
  const zone = enemyZone(b, unit);
  const heads: Hex[] = Array.from({ length: b.width * b.height }, (_, i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
  const closed = heads.map((_, i) => b.obstacles.includes(i) || siegeBlocks(b, i, unit));
  const stands = heads.map((head) => footprintAt(unit, head).every((h) => inField(b, h.x, h.y) && !closed[hexIndex(b, h.x, h.y)]));
  const held = heads.map((head) => inZone(b, unit, head, zone));
  const turns = heads.map((head) => (hexesAdjacent(footprintAt(unit, head), targets) ? 0 : Infinity));
  const start = hexIndex(b, unit.x, unit.y);
  let ends = turns.flatMap((t, i) => (t === 0 && (stands[i] || i === start) ? [i] : []));
  for (let turn = 1; steps > 0 && ends.length > 0; turn++) {
    const next: number[] = [];
    const seen = new Set<number>(ends);
    const reached = (i: number) => {
      if (turns[i] === Infinity) {
        turns[i] = turn;
        if (stands[i]) next.push(i);
      }
    };
    // The points of a turn's way from a hex to its end, the price of that hex itself not among them.
    const togo = new Map<number, number>(ends.map((i) => [i, 0]));
    const byPoints: number[][] = [ends];
    for (let points = 0; points <= steps; points++) {
      for (const i of byPoints[points] ?? []) {
        if (togo.get(i) !== points) continue;
        // On foot a hex between start and end is one the unit can stand on outside every zone; in the air it is any hex.
        const last = seen.has(i);
        if (!last && !flying && (held[i] || !stands[i])) continue;
        const price = flying ? 1 : cost(heads[i]);
        for (const n of hexNeighbors(b, heads[i])) {
          const from = hexIndex(b, n.x, n.y);
          const all = points + price;
          if (last || (!held[from] && all <= steps)) reached(from);
          if (all > steps || all >= (togo.get(from) ?? Infinity)) continue;
          togo.set(from, all);
          (byPoints[all] ??= []).push(from);
        }
      }
    }
    ends = next;
  }
  return turns;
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
  const turns = turnsToGoals(b, unit, cost, battleSteps(state, b, unit), goals);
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
