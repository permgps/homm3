// The formation of the guard against every other one around the shooters: on small fields all placements are tried, and
// the turns the enemy needs are counted by the rules of the battle (`reachable`), not by the count the formation is made
// with. Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { describe, expect, it } from "vitest";
import { AI_GUARD_CLOSED_TURNS, AI_GUARD_RADIUS } from "../config";
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { battleOf, flatWorld } from "../testing";
import { hexAt } from "./aiZones";
import { guardPlaces, type Guard } from "./aiFormation";
import { hexDistance, hexIndex, hexesAt, inField, occupiedHexes } from "./hex";
import { attackHexes, reachable } from "./rules";

type Spec = Parameters<typeof battleOf>[0][number];

/** The turns in which the enemy can strike a shooter, nobody else moving: from every hex it can end a turn on, the next. */
function turnsByRules(state: GameState, b: BattleState, enemy: BattleUnit, shooters: BattleUnit[]): number {
  const seen = new Set([hexIndex(b, enemy.x, enemy.y)]);
  let front = [...seen];
  for (let turn = 1; turn < AI_GUARD_CLOSED_TURNS && front.length > 0; turn++) {
    const next: number[] = [];
    for (const i of front) {
      const there = { ...enemy, ...hexAt(b, i) };
      const field = { ...b, units: b.units.map((u) => (u.id === enemy.id ? there : u)) };
      const reach = reachable(state, field, there);
      if (shooters.some((s) => attackHexes(state, field, there, s, reach).length > 0)) return turn;
      for (const n of reach.keys()) if (!seen.has(n)) (seen.add(n), next.push(n));
    }
    front = next;
  }
  return AI_GUARD_CLOSED_TURNS;
}

/** The turns of all enemies with the guards on the hexes, the nearest first. */
function worth(state: GameState, b: BattleState, guard: Guard, places: Hex[]): number[] {
  const units = b.units.map((u) => {
    const k = guard.guards.findIndex((g) => g.id === u.id);
    return k < 0 ? u : { ...u, ...places[k] };
  });
  const field = { ...b, units };
  const shooters = units.filter((u) => guard.shooters.some((s) => s.id === u.id));
  return guard.threats.map((t) => turnsByRules(state, field, units.find((u) => u.id === t.id)!, shooters)).sort((p, q) => p - q);
}

/** Whether the first list of turns is the better one: the first number that differs is greater. */
function beats(p: number[], q: number[]): boolean {
  const i = p.findIndex((t, k) => t !== q[k]);
  return i >= 0 && p[i] > q[i];
}

/** Every way to put the guards around the shooters where they fit beside everybody else; a guard may also stay where it is. */
function everyPlacement(b: BattleState, { guards, shooters }: Guard): Hex[][] {
  const apart = new Set(guards.map((g) => g.id));
  const taken = new Set([...b.obstacles, ...b.units.filter((u) => !apart.has(u.id)).flatMap(occupiedHexes).map((h) => hexIndex(b, h.x, h.y))]);
  const place = (k: number, used: Set<number>): Hex[][] => {
    if (k === guards.length) return [[]];
    const out: Hex[][] = [];
    for (let i = 0; i < b.width * b.height; i++) {
      const head = hexAt(b, i);
      const hexes = hexesAt(guards[k].size, guards[k].facing, head);
      const own = hexes.map((h) => hexIndex(b, h.x, h.y));
      const stays = head.x === guards[k].x && head.y === guards[k].y;
      if (!stays && !hexes.some((h) => shooters.some((s) => hexDistance(s, h) <= AI_GUARD_RADIUS))) continue;
      if (!hexes.every((h) => inField(b, h.x, h.y)) || own.some((n) => used.has(n))) continue;
      for (const rest of place(k + 1, new Set([...used, ...own]))) out.push([head, ...rest]);
    }
    return out;
  };
  return place(0, taken);
}

/** The formation of a field where side 0 has archers and guards and side 1 comes, against the best of all placements. */
function compare(units: Spec[], field: { width: number; height: number; obstacles?: number[] }) {
  const state = flatWorld(8, 8);
  const b = battleOf(units, field);
  b.terrain = "sand";
  state.battle = b;
  const own = b.units.filter((u) => u.side === 0);
  const guard: Guard = {
    shooters: own.filter((u) => u.creature === "archer"),
    guards: own.filter((u) => u.creature !== "archer"),
    threats: b.units.filter((u) => u.side === 1),
    leaving: [],
    walled: false,
    forming: true,
  };
  const all = everyPlacement(b, guard);
  let best = worth(state, b, guard, all[0]);
  // Guards of one kind close the same ways whichever of them stands where: such placements are counted once.
  const alike = guard.guards.length > 2 && new Set(guard.guards.map((g) => g.creature)).size === 1;
  const seen = new Set<string>();
  for (const p of all) {
    const key = p.map((h) => hexIndex(b, h.x, h.y)).sort((m, n) => m - n).join(" ");
    if (alike && seen.has(key)) continue;
    seen.add(key);
    const w = worth(state, b, guard, p);
    if (beats(w, best)) best = w;
  }
  const places = guardPlaces(state, b, guard);
  // The way there is the business of the turns; here every hex is near enough.
  const found = worth(state, b, guard, guard.guards.map((g) => places.get(g.id)!));
  return { found, best, tried: all.length };
}

const own = (creature: string, x: number, y: number): Spec => ({ side: 0, creature, count: 10, x, y });
const foe = (creature: string, x: number, y: number): Spec => ({ side: 1, creature, count: 10, x, y });

describe("the formation of the guard is the best there is", () => {
  it.each<[string, Spec[], { width: number; height: number; obstacles?: number[] }]>([
    ["an archer in the corner and two guards against a walker", [own("archer", 0, 0), own("militia", 2, 2), own("militia", 2, 3), foe("swordsman", 7, 2)], { width: 8, height: 5 }],
    ["an archer at the edge and two guards against a walker", [own("archer", 0, 2), own("militia", 1, 1), own("militia", 1, 4), foe("swordsman", 7, 2)], { width: 8, height: 5 }],
    ["two guards against a flyer", [own("archer", 0, 0), own("militia", 2, 2), own("militia", 2, 3), foe("hornetSwarm", 7, 2)], { width: 8, height: 5 }],
    ["obstacles that leave one way in", [own("archer", 0, 0), own("militia", 2, 2), foe("swordsman", 7, 2)], { width: 8, height: 5, obstacles: [1, 17] }],
    ["two guards that only together make the way longer", [own("archer", 0, 2), own("militia", 1, 0), own("militia", 1, 4), foe("swordsman", 9, 2)], { width: 10, height: 5 }],
    ["a guard of two hexes", [own("archer", 0, 0), own("wolfhound", 3, 2), own("militia", 2, 3), foe("swordsman", 7, 2)], { width: 8, height: 5 }],
    ["two archers side by side", [own("archer", 0, 0), own("archer", 0, 1), own("militia", 2, 2), own("militia", 2, 3), foe("swordsman", 7, 2)], { width: 8, height: 5 }],
    ["two enemies, one of them on wings", [own("archer", 0, 0), own("militia", 2, 2), own("militia", 2, 3), foe("swordsman", 7, 2), foe("hornetSwarm", 7, 4)], { width: 8, height: 5 }],
    ["four guards and two archers apart", [own("archer", 0, 0), own("archer", 0, 3), own("militia", 1, 1), own("militia", 2, 0), own("militia", 2, 2), own("militia", 2, 3), foe("swordsman", 9, 1)], { width: 10, height: 5 }],
    ["four guards and two archers against a walker and a flyer", [own("archer", 0, 1), own("archer", 0, 2), own("militia", 2, 0), own("militia", 2, 1), own("militia", 2, 2), own("militia", 2, 3), foe("swordsman", 9, 1), foe("hornetSwarm", 9, 3)], { width: 10, height: 5 }],
  ])("%s", (_, units, field) => {
    const { found, best, tried } = compare(units, field);
    expect(tried).toBeGreaterThan(1);
    expect(found).toEqual(best);
  }, 60_000);
});
