// The guards of mines: every mine of 200 maps has one, it closes no town, and an ownerless mine gets it back at a
// week's start. The battles for them are in ../monsters.test.ts. Oracle: docs/mechanics/map-generator.md#guards-of-mines.
import { describe, expect, it } from "vitest";
import { DIRS8, inBounds, tileIndex, type GameState, type MapSize, type MineObject, type MonsterObject, type Point } from "../core";
import { CREATURES, FACTIONS, TERRAIN } from "../content";
import { predictNeutralReaction, startNewDay } from "../adventure";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { footprint } from "../world";
import { generateGame, zoneLayout, type MapGenOptions } from ".";

const FACTION_IDS = Object.keys(FACTIONS);
const COLORS = ["blue", "red", "green", "orange"];
const LEAST = { start: 900, intermediate: 2000, centre: 4000 };

const options = (size: MapSize, players: number, seed: number): MapGenOptions => ({
  seed,
  size,
  players: Array.from({ length: players }, (_, i) => ({ color: COLORS[i], faction: FACTION_IDS[i % FACTION_IDS.length], isHuman: i === 0 })),
  difficulty: 1,
});

/** 200 maps: 90 of S, 70 of M, 40 of L, with two, three and four players in turn. */
const MAPS = (["S", "M", "L"] as const).flatMap((size) => Array.from({ length: { S: 90, M: 70, L: 40 }[size] }, (_, i) => options(size, 2 + (i % 3), i + 1)));

const far = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const mines = (state: GameState): MineObject[] => state.objects.filter((o): o is MineObject => o.kind === "mine");
const packs = (state: GameState): MonsterObject[] => state.objects.filter((o): o is MonsterObject => o.kind === "monster");
const gates = (state: GameState): Point[] => state.objects.flatMap((o) => (o.kind === "town" ? [{ x: o.x, y: o.y + 1 }] : []));

/** Tiles a hero walks to from `from`; an object ends the way, stacks can be beaten, `closed` tiles are not entered. */
function walked(state: GameState, from: Point, closed: ReadonlySet<number> = new Set()): Uint8Array {
  const { map } = state;
  const open = Uint8Array.from(map.tiles, (t, i) => (TERRAIN[t.terrain].passable && !closed.has(i) ? 1 : 0));
  const ends = new Uint8Array(open.length);
  for (const o of state.objects) {
    if (o.kind === "decor" || o.kind === "monster") continue;
    const { blocked, visit } = footprint(o);
    for (const p of blocked) if (inBounds(map, p.x, p.y)) open[tileIndex(map, p.x, p.y)] = 0;
    if (visit) ends[tileIndex(map, visit.x, visit.y)] = 1;
  }
  const seen = new Uint8Array(open.length);
  const queue = [tileIndex(map, from.x, from.y)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const cur = queue.pop()!;
    for (const d of DIRS8) {
      const p = { x: (cur % map.width) + d.x, y: Math.floor(cur / map.width) + d.y };
      if (!inBounds(map, p.x, p.y)) continue;
      const i = tileIndex(map, p.x, p.y);
      if (seen[i] || !open[i]) continue;
      seen[i] = 1;
      if (!ends[i]) queue.push(i);
    }
  }
  return seen;
}

const around = (state: GameState, p: Point): number[] =>
  [{ x: 0, y: 0 }, ...DIRS8].flatMap((d) => (inBounds(state.map, p.x + d.x, p.y + d.y) ? [tileIndex(state.map, p.x + d.x, p.y + d.y)] : []));

describe("200 maps of S, M and L", () => {
  const maps = MAPS.map((opts) => ({ label: `${opts.size}/${opts.players.length}p/seed ${opts.seed}`, opts, state: generateGame(opts) }));

  it("every mine has a guard beside its entrance", () => {
    expect(maps).toHaveLength(200);
    const bare = maps.flatMap(({ label, state }) => mines(state).filter((m) => !packs(state).some((p) => far(p, m) === 1)).map((m) => `${label} ${m.resource} ${m.x},${m.y}`));
    expect(bare).toEqual([]);
  });

  it("everything can be reached from every start, the guards among it", () => {
    for (const { label, state } of maps)
      for (const hero of state.heroes) {
        const seen = walked(state, hero);
        const stuck = state.objects.filter((o) => o.kind !== "decor" && o.kind !== "obstacle" && !seen[tileIndex(state.map, o.x, o.y)]);
        expect(stuck.map((o) => `${o.kind} ${o.x},${o.y}`), `${label} player ${hero.owner}`).toEqual([]);
      }
  });

  it("no guard of a mine stands on or beside the only way between a town and the rest of the map", () => {
    for (const { label, state } of maps) {
      const towns = gates(state);
      for (const mine of mines(state))
        for (const guard of packs(state).filter((p) => far(p, mine) === 1)) {
          const zone = new Set(around(state, guard));
          expect(towns.filter((g) => zone.has(tileIndex(state.map, g.x, g.y))), `${label}: a gate in reach of ${guard.x},${guard.y}`).toEqual([]);
          const seen = walked(state, towns[0], zone);
          expect(towns.filter((g) => !seen[tileIndex(state.map, g.x, g.y)]), `${label}: towns cut off by ${guard.x},${guard.y}`).toEqual([]);
        }
      // Nor do they close it together, a hero passing by all of them.
      const guards = packs(state).filter((p) => mines(state).some((m) => far(p, m) === 1));
      const seen = walked(state, towns[0], new Set(guards.flatMap((p) => around(state, p))));
      expect(towns.filter((g) => !seen[tileIndex(state.map, g.x, g.y)]), `${label}: towns cut off by the guards together`).toEqual([]);
    }
  });

  it("the total of a mine is the least of its zone, or what its value gives where that is more", () => {
    // The value rule: a rare mine gives 2500 in an intermediate zone, a gold mine 4500 in the centre (docs/mechanics/map-generator.md#what-we-adopt).
    for (const { label, opts, state } of maps) {
      const { zones, tileZone, width } = zoneLayout(opts);
      for (const mine of mines(state)) {
        const { kind } = zones[tileZone[mine.y * width + mine.x]];
        const where = `${label} ${mine.resource} in ${kind}`;
        expect(mine.guardTotal, where).toBeGreaterThanOrEqual(LEAST[kind]);
        if (mine.resource === "wood" || mine.resource === "ore") expect(mine.guardTotal, where).toBe(LEAST[kind]);
        if (kind === "intermediate" && mine.resource !== "wood" && mine.resource !== "ore" && mine.resource !== "gold") expect(mine.guardTotal, where).toBe(2500);
        if (kind === "centre" && mine.resource === "gold") expect(mine.guardTotal, where).toBe(4500);
      }
    }
  });

  it("a home guard is of creature levels 1 and 2 and holds about 900; every guard fights, whoever comes", () => {
    for (const { label, state } of maps)
      for (const mine of mines(state))
        for (const guard of packs(state).filter((p) => far(p, mine) === 1)) {
          const def = CREATURES[guard.creature];
          if (mine.guardTotal === 900) {
            expect(def.tier, label).toBeLessThanOrEqual(2);
            expect(Math.abs(guard.count * def.aiValue - 900), `${label} ${guard.creature} ${guard.count}`).toBeLessThanOrEqual(900 * 0.25 + def.aiValue);
          }
          const strong = { ...state.heroes[0], army: [{ creature: guard.creature, count: guard.count * 50 }] };
          expect(predictNeutralReaction({ ...state, heroes: [strong] }, strong.id, guard.id), label).toEqual([{ reaction: { kind: "fight" }, chance: 1 }]);
        }
  });
});

describe("a mine and its guard", () => {
  /** Grass 20 × 20 with a neutral town, an ownerless ore pit at (10, 10) with this total and a hero far from both. */
  function mineWorld(guardTotal = 900) {
    const state = flatWorld(20, 20);
    addTown(state, FACTION_IDS[0], [], { x: 3, y: 3, owner: null });
    const mine: MineObject = { id: state.nextId++, kind: "mine", x: 10, y: 10, resource: "ore", owner: null, guardTotal };
    state.objects.push(mine);
    const hero = addHero(state, { x: 12, y: 10, army: [{ creature: "militia", count: 500 }] });
    return { state, mine, hero };
  }
  const beside = (state: GameState, mine: Point) => packs(state).filter((p) => far(p, mine) === 1);
  /** The start of week `week` (1 is the first). */
  const weekStart = (state: GameState, week: number) => {
    state.day = (week - 1) * 7 - 1;
    return startNewDay(state);
  };

  it("an ownerless mine gets its guard back at a week's start, by its total and the weeks since the start", () => {
    // 900 × 1.1 at the start of week 2, 900 × 1.1^5 = 1449.459 at the start of week 6.
    for (const [week, total] of [[2, 990], [6, 1449.459]] as const) {
      const { state, mine } = mineWorld();
      weekStart(state, week);
      const [guard, ...more] = beside(state, mine);
      expect(more).toEqual([]);
      const def = CREATURES[guard.creature];
      expect(def.tier).toBeLessThanOrEqual(2);
      const average = Math.floor(total / def.aiValue + 0.5);
      expect(Math.abs(guard.count - average)).toBeLessThanOrEqual(Math.floor(average / 4));
      expect([guard.disposition, guard.neverFlees]).toEqual(["savage", true]);
    }
  });

  it("the levels of a guard hold at every week of a very long game, and so does its total", () => {
    // A home mine: levels 1 and 2; an intermediate one: 2 to 5; the centre: 4 to 7. 900 × 1.1^34 = 22992.9 at the start of
    // week 35 takes a hundred of the strongest creature of levels 1 and 2, worth 225, and more; 900 × 1.1^59 = 249121.
    const levels = { 900: [1, 2], 2000: [2, 5], 2500: [2, 5], 4500: [4, 7] };
    for (const [guardTotal, [least, most]] of Object.entries(levels))
      for (let week = 2; week <= 160; week++) {
        const { state, mine } = mineWorld(Number(guardTotal));
        weekStart(state, week);
        const [guard, ...more] = beside(state, mine);
        expect(more).toEqual([]);
        const where = `${guardTotal}, week ${week}: ${guard.count} ${guard.creature}`;
        expect(CREATURES[guard.creature].tier, where).toBeGreaterThanOrEqual(least);
        expect(CREATURES[guard.creature].tier, where).toBeLessThanOrEqual(most);
        expect(guard.count, where).toBeLessThanOrEqual(9999);
        expect([guard.disposition, guard.neverFlees]).toEqual(["savage", true]);
      }
    for (const [week, total] of [[34, 20902.6], [35, 22992.9], [60, 249121]] as const) {
      const { state, mine } = mineWorld();
      weekStart(state, week);
      const [guard] = beside(state, mine);
      const { aiValue } = CREATURES[guard.creature];
      expect(Math.abs(guard.count * aiValue - total), `week ${week}: ${guard.count} ${guard.creature}`).toBeLessThanOrEqual(total * 0.25 + aiValue);
    }
  });

  it("does not come back beside a mine that has an owner: where no other tile fits, not at all", () => {
    const { state, mine } = mineWorld();
    // The other mine is two tiles east; the tiles between the two are the only free ones beside the first.
    const other: MineObject = { id: state.nextId++, kind: "mine", x: 12, y: 10, resource: "wood", owner: 0 };
    state.objects.push(other);
    const rocks = DIRS8.filter((d) => d.x < 1).map((d) => ({ id: state.nextId++, kind: "obstacle" as const, x: 10 + d.x, y: 10 + d.y, sprites: ["boulder"] }));
    state.objects.push(...rocks);
    state.heroes = [];
    for (const owner of [0, 1]) {
      other.owner = owner;
      for (let week = 2; week < 12; week++) weekStart(state, week);
      expect(beside(state, mine), `player ${owner}`).toEqual([]);
      expect(beside(state, other), `player ${owner}`).toEqual([]);
    }

    // One tile away from the owned mine is enough, whatever else it costs.
    state.objects = state.objects.filter((o) => o.id !== rocks.find((r) => r.x === 9 && r.y === 10)!.id);
    weekStart(state, 12);
    expect(beside(state, mine).map((p) => [p.x, p.y])).toEqual([[9, 10]]);

    // Nobody's again, the other mine is no hindrance, and one stack holds both.
    state.objects = state.objects.filter((o) => o.kind !== "monster");
    state.objects.push({ id: state.nextId++, kind: "obstacle", x: 9, y: 10, sprites: ["boulder"] });
    other.owner = null;
    weekStart(state, 13);
    expect(beside(state, mine)).toHaveLength(1);
    expect(beside(state, other)).toHaveLength(1);
  });

  it("comes back where only bushes grow, and not on top of one", () => {
    const { state, mine } = mineWorld();
    for (const d of DIRS8) state.objects.push({ id: state.nextId++, kind: "decor", x: 10 + d.x, y: 10 + d.y, sprite: "bush" });
    weekStart(state, 2);
    const guards = beside(state, mine);
    expect(guards).toHaveLength(1);
    const bushes = state.objects.filter((o) => o.kind === "decor");
    expect(bushes.filter((b) => far(b, guards[0]) === 0)).toEqual([]);
    expect(bushes).toHaveLength(7);
  });

  it("on generated maps, half of the mines owned: at every bare mine a place for a first guard or none, never beside an owned one or on a bush", { timeout: 120_000 }, () => {
    for (const opts of MAPS.filter((_, i) => i % 10 === 0)) {
      const start = generateGame(opts);
      start.objects = start.objects.filter((o) => o.kind !== "monster" || !mines(start).some((m) => far(m, o) === 1));
      mines(start).forEach((m, i) => (m.owner = i % 2 ? 0 : null));
      for (const week of [2, 40]) {
        const state = structuredClone(start);
        const old = new Set(packs(state).map((p) => p.id));
        weekStart(state, week);
        const label = `${opts.size}/seed ${opts.seed}/week ${week}`;
        const guards = packs(state).filter((p) => !old.has(p.id) && p.neverFlees);
        expect(guards.length, label).toBeGreaterThan(0);
        const towns = gates(state);
        for (const guard of guards) {
          const at = `${label}: ${guard.x},${guard.y}`;
          const held = mines(state).filter((m) => far(m, guard) === 1);
          expect(held.length, at).toBeGreaterThan(0);
          expect(held.filter((m) => m.owner !== null), at).toEqual([]);
          expect(state.objects.filter((o) => o.id !== guard.id && o.kind !== "obstacle" && far(o, guard) === 0).map((o) => o.kind), at).toEqual([]);
          if (held.some((m) => m.guardTotal === 900) && held.length === 1) expect(CREATURES[guard.creature].tier, at).toBeLessThanOrEqual(2);
          const seen = walked(state, towns[0], new Set(around(state, guard)));
          expect(towns.filter((g) => !seen[tileIndex(state.map, g.x, g.y)]), at).toEqual([]);
        }
      }
    }
  });

  it("not on another day, not at a mine that has one, not at an owned one, not in a game that never had a total", () => {
    const { state, mine } = mineWorld();
    state.day = 7;
    startNewDay(state);
    expect(packs(state)).toEqual([]);

    const guarded = mineWorld();
    addMonster(guarded.state, { x: 11, y: 11, creature: "militia", count: 3 });
    weekStart(guarded.state, 2);
    expect(beside(guarded.state, guarded.mine)).toHaveLength(1);

    mine.owner = 0;
    for (let week = 2; week < 12; week++) weekStart(state, week);
    expect(beside(state, mine)).toEqual([]);
    expect(mine.owner).toBe(0);

    const bare = mineWorld();
    delete bare.mine.guardTotal;
    weekStart(bare.state, 2);
    expect(beside(bare.state, bare.mine)).toEqual([]);
  });

  it("heroes on every free tile beside the entrance put it off to the next week", () => {
    const { state, mine, hero } = mineWorld();
    // Rocks on all tiles but one, and the hero on that one.
    for (const d of DIRS8) if (d.x !== 1 || d.y !== 0) state.objects.push({ id: state.nextId++, kind: "obstacle", x: 10 + d.x, y: 10 + d.y, sprites: ["boulder"] });
    hero.x = 11;
    weekStart(state, 2);
    expect(beside(state, mine)).toEqual([]);
    hero.x = 15;
    weekStart(state, 3);
    expect(beside(state, mine).map((p) => [p.x, p.y])).toEqual([[11, 10]]);
  });

  it("does not come back where it would close the only way of a town", () => {
    const { state, mine } = mineWorld();
    // Another town, and a wall between the two whose one gap is three tiles from the entrance: every tile beside the
    // mine but those on its far side reaches the gap.
    addTown(state, FACTION_IDS[0], [], { x: 16, y: 16, owner: null });
    for (let y = 0; y < 20; y++) if (y !== 10) state.objects.push({ id: state.nextId++, kind: "obstacle", x: 8, y, sprites: ["boulder"] });
    for (let week = 2; week < 12; week++) {
      weekStart(state, week);
      const [guard] = beside(state, mine);
      expect(guard.x).toBeGreaterThanOrEqual(10);
      state.objects = state.objects.filter((o) => o.kind !== "monster");
    }
  });
});
