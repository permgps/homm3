// New wandering stacks at a week's start: how many, where, how strong, of what, and the same for the same game.
// Oracle: docs/mechanics/neutral-creatures.md#new-packs.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DIRS8, inBounds, tileIndex, type GameState, type MapSize, type MineObject, type MonsterObject, type Point } from "../core";
import { CREATURES, FACTIONS, TERRAIN, linePaths, stackAiValue } from "../content";
import { newLandsGame } from "../lands";
import { generateGame } from "../mapgen";
import { addHero, addMonster, addTown, flatWorld, gameOptions, installStageFaction } from "../testing";
import { createWorld, creatureStage, footprint } from "../world";
import { battleSetup, startNewDay, weeklyPackStrength } from ".";
import { createBattle } from "../battle";

const SIZES: MapSize[] = ["S", "M", "L"];
const PER_WEEK = { S: 16, M: 40, L: 72 };
const LIMIT = { S: 80, M: 200, L: 370 };

const packs = (state: GameState): MonsterObject[] => state.objects.filter((o): o is MonsterObject => o.kind === "monster");
const far = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const toTown = (state: GameState, p: Point): number => Math.min(...state.objects.filter((o) => o.kind === "town").map((o) => far(o, p)));

/** The start of week `week` (1 is the first); the stacks that were not there before. */
function weekStart(state: GameState, week: number) {
  const before = new Set(packs(state).map((p) => p.id));
  state.day = (week - 1) * 7 - 1;
  const events = startNewDay(state);
  return { events, fresh: packs(state).filter((p) => !before.has(p.id)) };
}

/** Grass with one town in a corner; `size` is the map size the numbers go by. */
function open(size: MapSize, side = 40): GameState {
  const state = flatWorld(side, side);
  state.session.size = size;
  addTown(state, Object.keys(FACTIONS)[0], [], { x: 5, y: 5, owner: null });
  return state;
}

/** Tiles walked to from `from`, with every stack beaten on the way. */
function walked(state: GameState, from: Point): Uint8Array {
  const { map } = state;
  const shut = Uint8Array.from(map.tiles, (t) => (TERRAIN[t.terrain].passable ? 0 : 1));
  const ends = new Uint8Array(shut.length);
  for (const o of state.objects) {
    if (o.kind === "decor" || o.kind === "monster") continue;
    const { blocked, visit } = footprint(o);
    for (const p of blocked) if (inBounds(map, p.x, p.y)) shut[tileIndex(map, p.x, p.y)] = 1;
    if (visit) ends[tileIndex(map, visit.x, visit.y)] = 1;
  }
  const seen = new Uint8Array(shut.length);
  const queue = [tileIndex(map, from.x, from.y)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const cur = queue.pop()!;
    for (const d of DIRS8) {
      const p = { x: (cur % map.width) + d.x, y: Math.floor(cur / map.width) + d.y };
      const i = inBounds(map, p.x, p.y) ? tileIndex(map, p.x, p.y) : -1;
      if (i < 0 || seen[i] || shut[i]) continue;
      seen[i] = 1;
      if (!ends[i]) queue.push(i);
    }
  }
  return seen;
}

describe("the number of new stacks", () => {
  it.each(SIZES)("%s: its number every week but the first, none once the map holds its limit", (size) => {
    const state = open(size, 108);
    for (let day = 1; day < 7; day++) startNewDay(state);
    expect(packs(state)).toEqual([]);
    const { fresh, events } = weekStart(state, 2);
    expect(fresh).toHaveLength(PER_WEEK[size]);
    expect(events.filter((e) => e.type === "packsAppeared")).toEqual([{ type: "packsAppeared", count: PER_WEEK[size] }]);
    expect(events.some((e) => e.type === "objectsChanged")).toBe(true);

    // The free places up to the limit are filled and not one more; every stack of the map counts.
    for (let i = packs(state).length; i < LIMIT[size] - 1; i++) addMonster(state, { x: i % 100, y: 100 + Math.floor(i / 100), creature: "militia", count: 1 });
    expect(weekStart(state, 3).fresh).toHaveLength(1);
    const full = weekStart(state, 4);
    expect(full.fresh).toEqual([]);
    expect(full.events.some((e) => e.type === "packsAppeared")).toBe(false);
  });

  it("a game of another density has its own number and limit; one without a density those of «normal»", () => {
    const own = {
      veryRare: { S: [8, 40], M: [20, 100], L: [36, 185] },
      rare: { S: [12, 60], M: [30, 150], L: [54, 280] },
      normal: { S: [16, 80], M: [40, 200], L: [72, 370] },
      often: { S: [20, 100], M: [50, 250], L: [90, 460] },
      veryOften: { S: [24, 120], M: [60, 300], L: [108, 555] },
    } as const;
    for (const density of Object.keys(own) as (keyof typeof own)[])
      for (const size of SIZES) {
        const state = open(size, 108);
        state.session.density = density;
        const [perWeek, limit] = own[density][size];
        expect(weekStart(state, 2).fresh, `${density} ${size}`).toHaveLength(perWeek);
        for (let i = packs(state).length; i < limit - 1; i++) addMonster(state, { x: i % 100, y: 100 + Math.floor(i / 100), creature: "militia", count: 1 });
        expect(weekStart(state, 3).fresh, `${density} ${size}`).toHaveLength(1);
        expect(weekStart(state, 4).fresh, `${density} ${size}`).toEqual([]);
      }
  });

  it("fewer where fewer places fit, none on a map without a town", () => {
    // 11 × 11 with the town in the middle: only the two outermost rows and columns are 4 tiles from it, which is no room
    // for 72 stacks 4 tiles apart. On 8 × 8 with the town at (4, 4) one row and one column are left: at most three.
    const some = weekStart(open("L", 11), 2).fresh.length;
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(72);
    const small = flatWorld(8, 8);
    small.session.size = "L";
    addTown(small, Object.keys(FACTIONS)[0], [], { x: 4, y: 4, owner: null });
    expect(weekStart(small, 2).fresh.length).toBeLessThanOrEqual(3);
    // 7 × 7 with the town in the middle: no tile is 4 tiles from it.
    const none = flatWorld(7, 7);
    addTown(none, Object.keys(FACTIONS)[0], [], { x: 3, y: 3, owner: null });
    expect(weekStart(none, 2).fresh).toEqual([]);
    const empty = flatWorld(30, 30);
    expect(weekStart(empty, 2).fresh).toEqual([]);
  });
});

describe("the place of a new stack", () => {
  it("free reachable land, 4 tiles from towns and from each other, not beside a hero, an object or another stack; nobody is shut in", () => {
    let guards = 0;
    for (const size of SIZES)
      for (let seed = 1; seed <= 6; seed++) {
        const state = generateGame(gameOptions(seed, { size }));
        const label = `${size}/${seed}`;
        // A third of the mines has an owner and a third has lost its guard: land beside a mine is free there, and guards come back.
        const mines = state.objects.filter((o): o is MineObject => o.kind === "mine");
        mines.forEach((m, i) => (m.owner = i % 3 === 0 ? 0 : null));
        state.objects = state.objects.filter((o) => o.kind !== "monster" || !mines.some((m, i) => i % 3 !== 2 && far(m, o) === 1));
        const bare = mines.filter((m) => m.owner === null && !packs(state).some((p) => far(m, p) === 1));
        const before = structuredClone(state);
        const starts = [...state.heroes, ...state.objects.flatMap((o) => (o.kind === "town" ? [{ x: o.x, y: o.y + 1 }] : []))];
        const { fresh, events } = weekStart(state, 2);
        // A guard always fights, a new stack is hostile and may flee; the event of the week counts the new stacks alone.
        const guarding = fresh.filter((p) => p.neverFlees);
        const roaming = fresh.filter((p) => !p.neverFlees);
        expect(events.filter((e) => e.type === "packsAppeared"), label).toEqual([{ type: "packsAppeared", count: roaming.length }]);
        expect(roaming.length, label).toBeGreaterThan(0);
        expect(guarding.length, label).toBeLessThanOrEqual(bare.length);
        for (const p of guarding) expect(bare.some((m) => far(m, p) === 1), `${label}: a guard at ${p.x},${p.y}`).toBe(true);
        guards += guarding.length;
        for (const p of roaming) {
          const i = tileIndex(state.map, p.x, p.y);
          expect(TERRAIN[state.map.tiles[i].terrain].passable, label).toBe(true);
          expect(toTown(state, p), label).toBeGreaterThanOrEqual(4);
          for (const mine of mines) expect(far(p, mine), `${label}: a new stack beside the mine at ${mine.x},${mine.y}`).toBeGreaterThan(1);
          for (const other of roaming) if (other !== p) expect(far(p, other), label).toBeGreaterThanOrEqual(4);
          for (const hero of state.heroes) expect(far(p, hero), label).toBeGreaterThan(1);
          // Woods and rocks may stand beside it (a stack may hold a passage), nothing stands on its tile.
          const crowding = state.objects.filter((o) => {
            if (o.id === p.id) return false;
            const least = o.kind === "obstacle" || o.kind === "decor" ? 1 : 2;
            const tiles = o.kind === "decor" ? [{ x: o.x, y: o.y }] : [...footprint(o).blocked, { x: o.x, y: o.y }];
            return tiles.some((at) => far(p, at) < least);
          });
          expect(crowding.map((o) => `${o.kind} at ${o.x},${o.y}`), `${label}: ${p.x},${p.y}`).toEqual([]);
        }
        // Every way that was there is there still, through battles at most, and every new stack can be come to.
        for (const from of starts) {
          const now = walked(state, from);
          const then = walked(before, from);
          expect(now.every((v, i) => v === then[i]), label).toBe(true);
          expect(fresh.filter((p) => !now[tileIndex(state.map, p.x, p.y)]).map((p) => `${p.x},${p.y}`), label).toEqual([]);
        }
      }
    expect(guards).toBeGreaterThan(20);
  });

  it("not beside a mine a player owns, and not on land nobody can walk to", () => {
    const state = open("L", 24);
    const mine = { id: state.nextId++, kind: "mine" as const, x: 16, y: 16, resource: "ore" as const, owner: 0, guardTotal: 900 };
    state.objects.push(mine);
    // An island: the column of water at x = 20 parts the east from the town.
    for (let y = 0; y < 24; y++) state.map.tiles[y * 24 + 20].terrain = "water";
    for (let week = 2; week < 30; week++) {
      const { fresh } = weekStart(state, week);
      expect(fresh.length).toBeGreaterThan(0);
      for (const p of fresh) {
        expect(far(p, mine)).toBeGreaterThan(1);
        expect(p.x).toBeLessThan(20);
      }
      state.objects = state.objects.filter((o) => o.kind !== "monster");
    }
  });
});

describe("the strength and the creatures", () => {
  it("grows by the distance on the scale of the map, and by 1.35 for every week after the second", () => {
    // (800 + slope × (distance − 4)) × 1.35^(week − 2), slope 250, 125, 83.
    expect(weeklyPackStrength("S", 2, 4)).toBeCloseTo(800);
    expect(weeklyPackStrength("S", 3, 10)).toBeCloseTo(3105);
    expect(weeklyPackStrength("M", 4, 12)).toBeCloseTo(3280.5);
    expect(weeklyPackStrength("L", 2, 30)).toBeCloseTo(2958);
  });

  it("a stack holds that strength in one creature, hostile, of a base or stage I kind before week 5; a path pays with the number", () => {
    for (const size of SIZES)
      for (const week of [2, 3, 5, 8]) {
        const state = open(size);
        for (const p of weekStart(state, week).fresh) {
          const { summonOnly } = CREATURES[p.creature];
          const aiValue = stackAiValue(p.creature, p.path);
          const slope = { S: 250, M: 125, L: 83 }[size];
          const total = (800 + slope * (toTown(state, p) - 4)) * 1.35 ** (week - 2);
          const average = Math.floor(total / aiValue + 0.5);
          expect(average).toBeGreaterThanOrEqual(p.path ? 1 : 4);
          expect(average).toBeLessThan(100);
          // One more off for a path: the number is rounded once before and once after it.
          expect(Math.abs(p.count - average), `${p.creature} ${p.count} of ${total}`).toBeLessThanOrEqual(Math.floor(average / 4) + (p.path ? 1 : 0));
          expect([p.disposition, p.pendingReaction, summonOnly ?? false]).toEqual(["hostile", null, false]);
          if (week < 5) expect(creatureStage(p.creature)).toBeLessThanOrEqual(1);
        }
      }
  });

  it("the old stacks grow first, by a tenth: the new ones do not", () => {
    const state = open("S");
    const old = addMonster(state, { x: 30, y: 30, creature: "militia", count: 20 });
    const { fresh } = weekStart(state, 2);
    expect(old.count).toBe(22);
    expect(fresh).toHaveLength(PER_WEEK.S);
  });
});

describe("stacks of the later stages", () => {
  let remove = () => {};
  beforeEach(() => void (remove = installStageFaction()));
  afterEach(() => remove());

  /** The new stacks of many weeks `week` on an open map of size M: about half of its tiles are 20 from the town. */
  const many = (week: number) =>
    Array.from({ length: 12 }, (_, i) => {
      const state = open("M");
      state.rngState = (state.rngState + i * 7919) >>> 0;
      return weekStart(state, week).fresh.map((p) => ({ ...p, distance: toTown(state, p) }));
    }).flat();

  it("come from the fifth week on and only 20 tiles and more from a town, on a map of size M", () => {
    expect(many(4).filter((p) => creatureStage(p.creature) > 1)).toEqual([]);
    const fifth = many(5);
    const late = fifth.filter((p) => creatureStage(p.creature) > 1);
    expect(new Set(late.map((p) => creatureStage(p.creature)))).toEqual(new Set([2, 3]));
    for (const p of late) expect(p.distance, p.creature).toBeGreaterThanOrEqual(20);
    expect(fifth.some((p) => p.distance < 20)).toBe(true);
  });

  it("have a creature of their line for every stage from I to the one before their own; the others have no path", () => {
    for (const p of many(5)) {
      const { line, stage } = CREATURES[p.creature];
      expect((p.path ?? []).map((id) => [CREATURES[id].line, CREATURES[id].stage]), p.creature).toEqual(Array.from({ length: Math.max(0, stage - 1) }, (_, i) => [line, i + 1]));
      expect("path" in p).toBe(stage > 1);
    }
    // Both directions are drawn.
    const taken = new Set(many(5).flatMap((p) => (p.path ?? []).map((id) => CREATURES[id].direction)));
    expect(taken.size).toBe(2);
  });

  it("fight with the least experience of their stage and with their path", () => {
    const state = open("M");
    const late = many(5).filter((p) => p.path);
    const hero = addHero(state, { x: 20, y: 20, army: [{ creature: "militia", count: 5 }] });
    for (const stage of [2, 3]) {
      const { distance: _distance, ...pack } = late.find((p) => creatureStage(p.creature) === stage)!;
      state.objects.push({ ...pack, id: 9000 + stage, x: 21, y: 20 });
      createWorld(state);
      const units = createBattle(state, battleSetup(state, hero.id, { kind: "monster", id: 9000 + stage })).units.filter((u) => u.side === 1);
      expect(units.length).toBeGreaterThan(0);
      for (const u of units) expect([u.creature, u.exp, u.path]).toEqual([pack.creature, stage === 2 ? 80 : 150, pack.path]);
      state.objects.pop();
    }
  });
});

describe("the lines of the factions", () => {
  it("week 5 of a small map: creatures of stage II at least 10 tiles from the towns, each with a way of its line behind it", () => {
    const late: MonsterObject[] = [];
    // Generated maps, whose towns leave little land so far off, and an open one with one town.
    for (let seed = 1; seed <= 20; seed++) {
      const state = seed <= 10 ? generateGame(gameOptions(seed, { size: "S" })) : open("S");
      state.rngState = (state.rngState + seed * 7919) >>> 0;
      const { fresh } = weekStart(state, 5);
      for (const p of fresh.filter((o) => creatureStage(o.creature) >= 2)) {
        expect(toTown(state, p), `${seed}: ${p.creature}`).toBeGreaterThanOrEqual(10);
        late.push(p);
      }
    }
    expect(late.filter((p) => creatureStage(p.creature) === 2).length).toBeGreaterThan(3);
    for (const p of late) {
      const { faction, tier, stage } = CREATURES[p.creature];
      expect(linePaths(FACTIONS[faction].creatures[tier], stage)).toContainEqual({ creature: p.creature, path: p.path });
    }
  });
});

describe("the same game", () => {
  it("gives the same stacks for the same state, others for another stream", () => {
    const run = (state: GameState) => {
      for (let day = 0; day < 30; day++) startNewDay(state);
      return state;
    };
    const whole = run(generateGame(gameOptions(3)));
    expect(packs(whole).length).toBeGreaterThan(packs(generateGame(gameOptions(3))).length);
    expect(JSON.stringify(run(generateGame(gameOptions(3))))).toBe(JSON.stringify(whole));

    const other = open("S");
    const same = structuredClone(other);
    other.rngState ^= 0x5555;
    expect(packs(run(other)).map((p) => [p.x, p.y, p.creature])).not.toEqual(packs(run(same)).map((p) => [p.x, p.y, p.creature]));
  });

  it("draws after everything else of the day: the taverns and the errands of the week are what they were", () => {
    const [withPacks, without] = [generateGame(gameOptions(4)), generateGame(gameOptions(4))];
    // A map at its limit gets no new stack and draws nothing for it.
    for (const mine of without.objects) if (mine.kind === "mine") delete mine.guardTotal;
    for (let i = packs(without).length; i < LIMIT.S; i++) addMonster(without, { x: 0, y: 0, creature: "militia", count: 1 });
    expect(weekStart(withPacks, 2).fresh.length).toBeGreaterThan(0);
    expect(weekStart(without, 2).fresh).toEqual([]);
    expect(withPacks.players.map((p) => [p.tavern, p.errands])).toEqual(without.players.map((p) => [p.tavern, p.errands]));
  });

  it("the stacks stay where they stand and start no battle", () => {
    const state = open("S");
    addHero(state, { x: 20, y: 20 });
    const { fresh } = weekStart(state, 2);
    const places = fresh.map((p) => [p.id, p.x, p.y]);
    expect(places).toHaveLength(PER_WEEK.S);
    for (let day = 8; day < 14; day++) startNewDay(state);
    expect(packs(state).map((p) => [p.id, p.x, p.y])).toEqual(places);
    expect(state.battle).toBeNull();
  });
});

it("a game of regions gets no stack, no guard and no word of them", () => {
  const [first, second] = Object.keys(FACTIONS);
  const state = newLandsGame({ seed: 1, difficulty: 1, cheats: false, goal: "crownLands", players: [{ color: "blue", faction: first, isHuman: true }, { color: "red", faction: second, isHuman: false }] });
  const before = packs(state).length;
  for (let turn = 0; turn < 3; turn++) expect(startNewDay(state, 7).some((e) => e.type === "packsAppeared")).toBe(false);
  expect(packs(state)).toHaveLength(before);
});
