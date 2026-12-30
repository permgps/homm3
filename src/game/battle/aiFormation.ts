// The guard of the shooters: where the stacks that do not shoot stand so that the enemy needs the most turns to get at a
// shooter, counted with the walk of the battle AI itself. docs/mechanics/battle-ai.md#tactics-of-auto-battle
import type { BattleState, BattleUnit, GameState, Hex, Side } from "../core";
import { AI_GUARD_CLOSED_TURNS, AI_GUARD_RADIUS } from "../config";
import { aiValueOf } from "./aiScore";
import { insideWalls, onGate } from "./aiSiege";
import { hexAt } from "./aiZones";
import { hexDistance, hexIndex, hexNeighbors, hexesAt, inField, occupiedHexes } from "./hex";
import { compareStanding, standing } from "./relief";
import { reachable } from "./rules";
import { siegeBlocks } from "./siege";
import { ownerSide } from "./spells";
import { battleSteps } from "./steps";
import { countTurns, walkerOf, wayPoints, type Walker } from "./walk";
import { holdsZone } from "./zones";

/** Whom the guard is about: the shooters, the stacks that guard them and the enemies that have to come near. */
export interface Guard {
  shooters: BattleUnit[];
  guards: BattleUnit[];
  threats: BattleUnit[];
  /** Stacks of the side that go away: they close no way. */
  leaving: BattleUnit[];
  /** The defenders of a town stand only inside its walls or on the gate. */
  walled: boolean;
  /** The first rounds of the guard: the stacks also change places to leave fewer free hexes beside the shooters. */
  forming: boolean;
}

/** How well the shooters are guarded: the turns of every threat, the nearest first, then the free hexes beside the shooters. */
export interface GuardWorth {
  turns: number[];
  open: number;
}

/** With `depth`: the turns from every hex of the field together. It tells formations apart that hold the enemies as long as each other. */
interface Rated extends GuardWorth {
  depth: number;
}

/** Below 0 when the enemies need fewer turns by `p` than by `q`: at the first number that differs. */
export function compareTurns(p: GuardWorth, q: GuardWorth): number {
  const i = p.turns.findIndex((t, k) => t !== q.turns[k]);
  return i < 0 ? 0 : p.turns[i] - q.turns[i];
}

const compareWorth = (p: GuardWorth, q: GuardWorth): number => compareTurns(p, q) || q.open - p.open;

/** The head hexes of the guards by their id; one that is left out is off the field. */
type Places = ReadonlyMap<number, Hex>;

const standingNow = (guard: Guard): Places => new Map(guard.guards.map((u) => [u.id, { x: u.x, y: u.y }]));

/**
 * Rates formations of one moment of a battle: what does not depend on where the guards stand is worked out once, and a
 * formation asked for again is remembered, whichever of its stacks stands where. Null: an enemy needs fewer turns than
 * `least`, so the formation is worse than one whose nearest enemy needs as many. Without places: as the guards stand now.
 */
export type Rater = (places?: Places, least?: number) => Rated | null;

export function guardRater(state: GameState, b: BattleState, guard: Guard): Rater {
  const size = b.width * b.height;
  const index = (h: Hex) => hexIndex(b, h.x, h.y);
  const near = (hexes: Hex[]) => hexes.flatMap((h) => hexNeighbors(b, h)).map(index);
  const moves = (u: BattleUnit) => [guard.guards, guard.leaving].some((list) => list.some((m) => m.id === u.id));
  const rest = b.units.filter((u) => u.count > 0 && u.side === guard.shooters[0].side && !moves(u));
  const [walls, zone, beside] = [new Uint8Array(size), new Uint8Array(size), new Uint8Array(size)];
  for (const u of rest) {
    for (const h of occupiedHexes(u)) walls[index(h)] = 1;
    if (holdsZone(b, u)) for (const i of near(occupiedHexes(u))) zone[i] = 1;
  }
  for (const i of near(guard.shooters.flatMap(occupiedHexes))) beside[i] = 1;
  const free = Array.from(beside, (on, i) => (on && !walls[i] && !b.obstacles.includes(i) && !siegeBlocks(b, i) ? i : -1)).filter((i) => i >= 0);
  // Stacks that move alike share one count: it holds the turns from every hex.
  const kinds = new Map<string, { walker: Walker; starts: number[] }>();
  for (const t of guard.threats) {
    const key = `${t.creature} ${t.path ?? ""} ${battleSteps(state, b, t)} ${t.facing} ${ownerSide(t)}`;
    const kind = kinds.get(key) ?? { walker: walkerOf(state, b, t), starts: [] };
    kind.starts.push(index(t));
    kinds.set(key, kind);
  }
  // Every hex of a guard on each of its heads, worked out when it is first asked for.
  const known = new Map<string, { own: number[]; zone: number[]; key: string }>();
  const cover = (u: BattleUnit, head: Hex) => {
    const key = `${u.id} ${index(head)}`;
    let c = known.get(key);
    if (!c) {
      const hexes = hexesAt(u.size, u.facing, head);
      const own = hexes.map(index);
      const held = holdsZone(b, u) ? near(hexes) : [];
      known.set(key, (c = { own, zone: held, key: `${own}${held.length > 0 ? "z" : ""}` }));
    }
    return c;
  };
  const rated = new Map<string, Rated>();
  // Of a formation given up the turns its nearest enemy does not need.
  const under = new Map<string, number>();
  return (places = standingNow(guard), least = 0) => {
    const covers = guard.guards.flatMap((u) => (places.has(u.id) ? [cover(u, places.get(u.id)!)] : []));
    const key = covers.map((c) => c.key).sort().join(" ");
    const before = rated.get(key);
    if (before) return before;
    if (least >= (under.get(key) ?? Infinity)) return null;
    const [w, z] = [walls.slice(), zone.slice()];
    for (const c of covers) {
      for (const i of c.own) w[i] = 1;
      for (const i of c.zone) z[i] = 1;
    }
    const turns: number[] = [];
    let depth = 0;
    for (const { walker, starts } of kinds.values()) {
      const count = countTurns(walker, { walls: w, zone: z, beside }, starts, true, least);
      let last = 0;
      for (const i of starts) {
        if (count[i] < least) {
          under.set(key, least);
          return null;
        }
        turns.push(Math.min(AI_GUARD_CLOSED_TURNS, count[i]));
        last = Math.max(last, turns.at(-1)!);
      }
      // The count ends with the farthest of them: whatever is not known by then lies a turn behind.
      for (let i = 0; i < size; i++) depth += Math.min(last + 1, count[i]);
    }
    const found = { turns: turns.sort((p, q) => p - q), open: free.filter((i) => !w[i]).length, depth };
    rated.set(key, found);
    return found;
  };
}

/** Whether a stack with its head on the hex stands around the shooters, and for a town's defender behind its walls. */
export function besideShooters(b: BattleState, guard: Guard, unit: BattleUnit, head: Hex): boolean {
  if (guard.walled && !insideWalls(b, head) && !onGate(b, head)) return false;
  const hexes = hexesAt(unit.size, unit.facing, head);
  return guard.shooters.some((s) => occupiedHexes(s).some((h) => hexes.some((own) => hexDistance(own, h) <= AI_GUARD_RADIUS)));
}

/** The columns in which the stacks of the side begin a battle: the edge one, and the one before it for the head of two hexes. */
const inOwnColumns = (b: BattleState, side: Side, head: Hex): boolean => (side === 0 ? head.x : b.width - 1 - head.x) <= 1;

/**
 * Whether a guard with its head on the hex stands sheltered: around the shooters or in the columns its side began in; a
 * town's defender behind its walls or on the gate.
 */
const isSheltered = (b: BattleState, guard: Guard, unit: BattleUnit, head: Hex): boolean =>
  guard.walled ? insideWalls(b, head) || onGate(b, head) : besideShooters(b, guard, unit, head) || inOwnColumns(b, unit.side, head);

/** The hexes around the shooters that are free of everything but other guards, for a stack of the unit's size; its own one always. */
function room(b: BattleState, guard: Guard, unit: BattleUnit): Hex[] {
  const apart = new Set(guard.guards.map((u) => u.id));
  const taken = new Set(b.units.filter((u) => u.count > 0 && !apart.has(u.id)).flatMap(occupiedHexes).map((h) => hexIndex(b, h.x, h.y)));
  const free = (h: Hex) => {
    const i = hexIndex(b, h.x, h.y);
    return inField(b, h.x, h.y) && !taken.has(i) && !b.obstacles.includes(i) && !siegeBlocks(b, i, unit);
  };
  return Array.from({ length: b.width * b.height }, (_, i) => hexAt(b, i)).filter((h) => sameHex(h, unit) || (besideShooters(b, guard, unit, h) && hexesAt(unit.size, unit.facing, h).every(free)));
}

const sameHex = (p: Hex, q: Hex): boolean => p.x === q.x && p.y === q.y;

/** The hexes of the stacks that stand fast, by field index. */
function bodies(b: BattleState, units: BattleUnit[]): Uint8Array {
  const out = new Uint8Array(b.width * b.height);
  for (const u of units) for (const h of occupiedHexes(u)) out[hexIndex(b, h.x, h.y)] = 1;
  return out;
}

/**
 * Whether the guard is on the hex before the enemy is at a shooter, which takes the enemy `turns` turns: by its real
 * reach when it has one turn for it, by the points of the way when it has several. The other guards move out of its way.
 * A guard that has acted this round while an enemy has not has a turn less.
 */
function inTime(state: GameState, b: BattleState, guard: Guard, unit: BattleUnit, turns: number): (hex: Hex) => boolean {
  const toAct = (u: BattleUnit) => b.activeId === u.id || b.queue.includes(u.id) || b.waitQueue.includes(u.id);
  const own = toAct(unit) || !guard.threats.some(toAct) ? turns : turns - 1;
  if (own <= 0) return (hex) => sameHex(unit, hex);
  const guards = new Set(guard.guards.map((u) => u.id));
  const rest = b.units.filter((u) => u.count > 0 && (u.id === unit.id || !guards.has(u.id)));
  if (own === 1) {
    const reach = reachable(state, { ...b, units: rest }, unit);
    return (hex) => sameHex(unit, hex) || reach.has(hexIndex(b, hex.x, hex.y));
  }
  const walker = walkerOf(state, b, unit);
  const way = wayPoints(walker, hexIndex(b, unit.x, unit.y), bodies(b, rest.filter((u) => u.id !== unit.id && !guard.leaving.includes(u))));
  return (hex) => way[hexIndex(b, hex.x, hex.y)] <= walker.steps * own;
}

/**
 * The way of a guard to its place. `goal`: where its turn ends, the hex of `reach` with the fewest points left, the guards
 * that stand in their places already in the way; its own hex when none is nearer. It does not stop in the open when a
 * sheltered hex brings it nearer, and a defender behind its walls never leaves them. `left`: the points from every hex;
 * `ends`: whether a turn on the way may end there.
 */
export function wayToPlace(state: GameState, b: BattleState, guard: Guard, unit: BattleUnit, places: Places, reach: ReadonlyMap<number, number>): { goal: Hex; left: number[]; ends: (index: number) => boolean } {
  const place = places.get(unit.id)!;
  const here = hexIndex(b, unit.x, unit.y);
  const walker = walkerOf(state, b, unit);
  const to = hexIndex(b, place.x, place.y);
  const fast = b.units.filter((u) => u.count > 0 && u.side === unit.side && u.id !== unit.id && !guard.leaving.includes(u) && (!places.has(u.id) || sameHex(places.get(u.id)!, u)));
  let left = wayPoints(walker, to, bodies(b, fast), true);
  // Shut in by its own side: it comes as near as it can.
  if (left[here] === Infinity) left = wayPoints(walker, to, new Uint8Array(walker.hexes), true);
  const sheltered = (i: number) => isSheltered(b, guard, unit, hexAt(b, i));
  const kept = (guard.walled && sheltered(here)) || [...reach.keys()].some((i) => left[i] < left[here] && sheltered(i));
  const ends = (i: number) => !kept || sheltered(i);
  let best = here;
  for (const i of reach.keys()) if (ends(i) && (left[i] < left[best] || (left[i] === left[best] && best !== here && i < best))) best = i;
  return { goal: hexAt(b, best), left, ends };
}

/** How many times the places are gone through again for a better one. */
const PASSES = 3;

/**
 * The formation the guards move to: the head hex of every guard. Where they stand now when no better one is found. The
 * guards take their places one after another, the most valuable first, each the best for the worth of all placed so far;
 * then each looks for a better one among the others, as long as one is found. Often no single stack makes the way longer,
 * but two together do. So a second search, from where they stand, moves a stack also where the turns from the whole field
 * grow (`depth`), and in the first rounds a third one places them all by that. The best of the formations counts. A stack
 * that is of no use for the count, or comes too late, still comes to the shooters. `among` picks the hexes allowed when
 * the way there does not count (the tactics phase).
 */
export function guardPlaces(state: GameState, b: BattleState, guard: Guard, rate = guardRater(state, b, guard), among?: (unit: BattleUnit, head: Hex) => boolean): Places {
  const now = standingNow(guard);
  if (guard.guards.length === 0) return now;
  const present = rate(now)!;
  const turns = Math.max(1, present.turns[0] ?? 1);
  const units = [...guard.guards].sort((p, q) => q.count * aiValueOf(q) - p.count * aiValueOf(p) || p.id - q.id);
  const rooms = new Map(units.map((u) => [u.id, room(b, guard, u)]));
  const comes = new Map(units.map((u) => [u.id, among ? (h: Hex) => sameHex(u, h) || among(u, h) : inTime(state, b, guard, u, turns)]));
  const may = (u: BattleUnit, h: Hex): boolean => comes.get(u.id)!(h);
  const covers = (unit: BattleUnit, head: Hex) => hexesAt(unit.size, unit.facing, head).map((h) => hexIndex(b, h.x, h.y));

  /** Who takes the hex so that the unit gets a place in time too: itself, or a stack of its size it changes places with; null: nobody. */
  const taker = (places: Map<number, Hex>, unit: BattleUnit, hex: Hex): BattleUnit | null => {
    if (may(unit, hex)) return unit;
    return units.find((v) => v.id !== unit.id && v.size === unit.size && places.has(v.id) && may(v, hex) && may(unit, places.get(v.id)!)) ?? null;
  };
  /** Puts the unit on its best hex beside the others' places; with `had`, the worth so far, it leaves its place only for a better one. */
  const settle = (places: Map<number, Hex>, unit: BattleUnit, had: Rated | null, deep: boolean): Rated => {
    const others = new Set(units.flatMap((u) => (u.id !== unit.id && places.has(u.id) ? covers(u, places.get(u.id)!) : [])));
    const from = places.get(unit.id);
    let best: { hex: Hex; worth: Rated; way: number } | null = had && from ? { hex: from, worth: had, way: -1 } : null;
    for (const hex of rooms.get(unit.id)!) {
      if (covers(unit, hex).some((i) => others.has(i)) || !taker(places, unit, hex)) continue;
      const worth = rate(new Map(places).set(unit.id, hex), best?.worth.turns[0] ?? 0);
      if (!worth) continue;
      const way = hexDistance(unit, hex);
      const order = best ? (deep ? compareTurns(worth, best.worth) || worth.depth - best.worth.depth : compareWorth(worth, best.worth)) || best.way - way || compareStanding(standing(b, hex, false), standing(b, best.hex, false)) : 1;
      if (order > 0) best = { hex, worth, way };
    }
    if (!best) return rate(places)!;
    const by = taker(places, unit, best.hex);
    if (by && by.id !== unit.id) {
      places.set(unit.id, places.get(by.id)!);
      places.set(by.id, best.hex);
    } else places.set(unit.id, best.hex);
    return best.worth;
  };
  const search = (from: Map<number, Hex> | null, deep: boolean): { places: Map<number, Hex>; worth: Rated } => {
    const places = new Map(from ?? []);
    let worth = present;
    if (!from) for (const u of units) worth = settle(places, u, null, deep);
    for (let pass = 0; pass < PASSES; pass++) {
      const before = [...places.values()];
      for (const u of units) worth = settle(places, u, worth, deep);
      if ([...places.values()].every((h, i) => sameHex(h, before[i]))) break;
    }
    return { places, worth };
  };
  const found = [search(null, false), search(new Map(now), true), ...(guard.forming ? [search(null, true)] : [])].filter((f) => f.places.size === units.length);
  const top = found.reduce((m, f) => (compareWorth(f.worth, m.worth) > 0 ? f : m));
  // Once formed, the stacks change places only for more turns: fewer free hexes alone would keep them moving about.
  const places = (among || guard.forming ? compareWorth : compareTurns)(top.worth, present) > 0 ? top.places : new Map(now);
  if (among) return places;
  // Two stacks of one size whose ways cross change places.
  for (const u of units) {
    for (const v of units) {
      const [p, q] = [places.get(u.id)!, places.get(v.id)!];
      if (u.id >= v.id || u.size !== v.size || !may(u, q) || !may(v, p)) continue;
      if (hexDistance(u, q) + hexDistance(v, p) >= hexDistance(u, p) + hexDistance(v, q)) continue;
      places.set(u.id, q).set(v.id, p);
    }
  }
  // Whoever is left aside comes to the shooters all the same.
  for (const u of units) {
    if (besideShooters(b, guard, u, places.get(u.id)!)) continue;
    const others = new Set(units.flatMap((v) => (v.id !== u.id ? covers(v, places.get(v.id)!) : [])));
    const near = rooms.get(u.id)!.filter((h) => !sameHex(h, u) && !covers(u, h).some((i) => others.has(i)));
    const hex = near.reduce<Hex | null>((m, h) => (m && hexDistance(u, m) <= hexDistance(u, h) ? m : h), null);
    if (hex) places.set(u.id, hex);
  }
  return places;
}
