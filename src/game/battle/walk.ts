// The battle AI's walk toward an enemy it cannot strike this turn: how far a hex is from the goals by the price of the
// hexes between, and how many turns are left from it. docs/mechanics/battle-ai.md#relief
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { hasAbility, CREATURES } from "../content";
import { total, unitBonuses } from "../bonus";
import { isShooter } from "./abilities";
import { hexIndex, hexNeighbors, hexesAdjacent, inField, occupiedHexes } from "./hex";
import { compareStanding, enterCosts, isHardGround, standing } from "./relief";
import { footprintAt } from "./rules";
import { siegeBlocks } from "./siege";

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
 * (they move): 0 beside a goal, Infinity without a way. What a turn has left is lost when the next hex costs more, and a
 * whole turn always enters one hex. One search backward from the goals answers for all hexes: counted from the end, the
 * points a turn cannot use are lost just the same, so the way back costs what the way there does.
 */
function turnsToGoals(b: BattleState, unit: BattleUnit, cost: (h: Hex) => number, speed: number, goals: Goal[]): number[] {
  const targets = goals.flatMap(hexesOf);
  const flying = !!CREATURES[unit.creature] && hasAbility(CREATURES[unit.creature], "flying");
  const free = (h: Hex) => inField(b, h.x, h.y) && !b.obstacles.includes(hexIndex(b, h.x, h.y)) && !siegeBlocks(b, hexIndex(b, h.x, h.y), unit);
  const heads: Hex[] = Array.from({ length: b.width * b.height }, (_, i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
  const stands = heads.map((head) => flying || footprintAt(unit, head).every(free));
  const beside = heads.filter((head) => hexesAdjacent(footprintAt(unit, head), targets));
  const points = spread(b, beside, (togo, entered, _from) => {
    // Whoever comes from `_from` enters `entered`: it has to stand there.
    if (!stands[hexIndex(b, entered.x, entered.y)]) return Infinity;
    const left = speed - (togo % speed);
    const price = Math.min(cost(entered), speed);
    return togo + (price <= left ? price : left + price);
  });
  return points.map((togo) => Math.ceil(togo / speed));
}

/**
 * The hex a unit walks to when it cannot strike: the reachable one nearest to a goal, or null when none is nearer than
 * where it stands. Of hexes equally near a shooter takes the better one to stand on. A melee stack on a field with hard
 * ground first counts the turns it would still need and ends on hard ground only when every other hex leaves more of
 * them. The last tie goes to the lower index.
 */
export function stepToward(state: GameState, b: BattleState, unit: BattleUnit, reach: Map<number, number>, goals: Goal[]): Hex | null {
  if (reach.size === 0) return null;
  const cost = enterCosts(b, unit);
  const way = wayToGoals(b, cost, goals);
  const shooter = isShooter(unit);
  const hard = !shooter && b.relief.some((r) => isHardGround(b, r));
  const speed = hard ? total(unitBonuses(state, b, unit.id), "speed") : 0;
  const turns = hard ? turnsToGoals(b, unit, cost, speed, goals) : null;
  const here = hexIndex(b, unit.x, unit.y);
  const places = [here, ...reach.keys()].map((index) => {
    const hex = { x: index % b.width, y: Math.floor(index / b.width) };
    return {
      hex,
      index,
      way: way[index],
      turns: turns ? turns[index] : 0,
      hard: hard && isHardGround(b, hex) ? 1 : 0,
      standing: shooter ? standing(b, hex, true) : [],
    };
  });
  const order = (p: (typeof places)[number], q: (typeof places)[number]): number => {
    // Both without a way: Infinity − Infinity is no number.
    if (p.turns !== q.turns) return p.turns - q.turns;
    if (p.hard !== q.hard) return p.hard - q.hard;
    if (p.way !== q.way) return p.way - q.way;
    // A hex as near as the present one is no step nearer.
    if (p.index === here || q.index === here) return p.index === here ? -1 : 1;
    return compareStanding(q.standing, p.standing) || p.index - q.index;
  };
  const best = places.reduce((m, p) => (order(p, m) < 0 ? p : m));
  return best.index === here ? null : best.hex;
}
