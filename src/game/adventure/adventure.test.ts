import { describe, expect, it } from "vitest";
import { createBattle, autoResolve } from "../battle";
import type { GameState, Hero, MapObject, RoadKind } from "../core";
import { CREATURES, FACTIONS, HEROES, RELIEF, type CreatureDef } from "../content";
import { heroMovementPoints } from "../hero";
import { generateGame } from "../mapgen";
import { addHero, addMonster, flatWorld, gameOptions, versusMonster } from "../testing";
import { buildOccupancy, CELL_MONSTER, createWorld, footprint, refreshWorld } from "../world";
import {
  aiIncome,
  dailyIncome,
  startNewDay,
  finishBattle,
  findPath,
  nextHeroId,
  penaltyFreeTerrains,
  planTurns,
  quickBattle,
  resolveChest,
  setAsleep,
  stepCost,
  stepHero,
  weeklyIncome,
} from ".";

function flatMap(state: GameState): GameState {
  // A tiny hand-made world for precise rule tests.
  const width = 10;
  const height = 10;
  return {
    ...state,
    map: {
      width,
      height,
      tiles: Array.from({ length: width * height }, () => ({ terrain: "grass" as const, road: null, variant: 0 })),
    },
    objects: [],
    heroes: [{ ...state.heroes[0], x: 1, y: 1, mp: 1000, maxMp: 1000, path: [] }],
    players: [{ ...state.players[0], explored: new Array(width * height).fill(0) }],
  };
}

/** Walks the hero's route step by step, like the shell does, until it stops. */
function walk(state: GameState, hero: Hero) {
  const world = createWorld(state);
  const results = [];
  for (let guard = 0; guard < 100; guard++) {
    const r = stepHero(world, hero.id);
    refreshWorld(world);
    results.push(r);
    if (!r.ok || hero.path.length === 0) break;
  }
  return results;
}

const hasEncounter = (r: ReturnType<typeof stepHero>) => r.ok && r.events.some((e) => e.type === "encounter");

describe("map generation", () => {
  it("is deterministic for a seed", () => {
    const a = generateGame(gameOptions(42));
    const b = generateGame(gameOptions(42));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = generateGame(gameOptions(43));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it.each([1, 7, 42, 1234, 99999])("every important object is reachable (seed %i)", (seed) => {
    const state = generateGame(gameOptions(seed, { size: "M" }));
    const occ = buildOccupancy(state);
    const hero = state.heroes[0];
    const important = state.objects.filter((o: MapObject) =>
      ["town", "mine", "pile", "chest", "campfire", "monster"].includes(o.kind),
    );
    expect(important.length).toBeGreaterThan(40);
    const unreachable = important.filter((o) => {
      // Monsters guard their neighbours, so only check they can be attacked at all.
      if (o.kind === "monster") return occ.cell[o.y * state.map.width + o.x] !== CELL_MONSTER;
      if (o.x === hero.x && o.y === hero.y) return false;
      return findPathIgnoringGuards(state, hero, o) === null;
    });
    expect(unreachable).toEqual([]);
  });

  it("places big relief (mountains, hills, craters) on its own terrain", () => {
    const state = generateGame(gameOptions(4242, { size: "M" }));
    const relief = state.objects.filter((o) => o.kind === "obstacle" && o.w);
    expect(relief.length).toBeGreaterThan(10);
    for (const o of relief) {
      if (o.kind !== "obstacle") continue;
      expect([o.w, o.h]).toEqual([RELIEF[o.sprites[0]].w, RELIEF[o.sprites[0]].h]);
      const terrains = new Set(footprint(o).blocked.map((p) => state.map.tiles[p.y * state.map.width + p.x].terrain));
      expect(terrains.size).toBe(1);
    }
  });

  it("generates the volcanic and cavern terrains", () => {
    const seen = new Set<string>();
    for (const seed of [1, 7, 42, 4242]) for (const t of generateGame(gameOptions(seed)).map.tiles) seen.add(t.terrain);
    expect(seen.has("lava")).toBe(true);
    expect(seen.has("subterranean")).toBe(true);
  });

  it("produces a town per player, the home one owned by the player, and unowned towns", () => {
    const state = generateGame(gameOptions(5));
    const towns = state.objects.filter((o) => o.kind === "town");
    expect(towns.filter((t) => t.kind === "town" && t.owner === null).length).toBeGreaterThanOrEqual(2);
    expect(towns.filter((t) => t.kind === "town" && t.owner === 0)).toHaveLength(1);
  });
});

/** Reachability check that walks through zones of control (they do not block, they only stop). */
function findPathIgnoringGuards(state: GameState, hero: Hero, target: MapObject) {
  const occ = buildOccupancy(state);
  occ.guard.fill(-1);
  for (let i = 0; i < occ.cell.length; i++) if (occ.cell[i] === 2 && i !== target.y * state.map.width + target.x) occ.cell[i] = 0;
  return findPath(state.map, occ, hero, target);
}

describe("movement", () => {
  const base = flatMap(generateGame(gameOptions(1)));

  it("charges straight, diagonal, terrain and road costs", () => {
    const s = structuredClone(base);
    expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(100);
    expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 2 })).toBe(141);
    s.map.tiles[1 * 10 + 1].terrain = "swamp";
    expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(175);
    s.map.tiles[1 * 10 + 1].road = "cobblestone";
    s.map.tiles[1 * 10 + 2].road = "cobblestone";
    expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(50);
  });

  it("finds the cheapest path and splits it into days", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    const path = findPath(s.map, buildOccupancy(s), hero, { x: 8, y: 1 })!;
    expect(path).toHaveLength(7);
    const plan = planTurns(s.map, hero, path);
    expect(plan.filter((p) => p.turn === 0)).toHaveLength(7);
    hero.mp = 250;
    const plan2 = planTurns(s.map, hero, path);
    expect(plan2.map((p) => p.turn)).toEqual([0, 0, 1, 1, 1, 1, 1]);
  });

  it("goes around obstacles and never through them", () => {
    const s = structuredClone(base);
    for (let y = 0; y < 9; y++) s.objects.push({ id: 100 + y, kind: "obstacle", x: 4, y, sprites: [] });
    const path = findPath(s.map, buildOccupancy(s), s.heroes[0], { x: 7, y: 1 })!;
    expect(path.some((p) => p.x === 4 && p.y < 9)).toBe(false);
    expect(path.some((p) => p.x === 4 && p.y === 9)).toBe(true);
  });

  it("a mountain blocks its whole footprint", () => {
    const s = structuredClone(base);
    // 3×2 range with its bottom-left tile at (3, 2): blocks x 3..5, y 1..2.
    s.objects.push({ id: 200, kind: "obstacle", x: 3, y: 2, sprites: ["mountain"], w: 3, h: 2 });
    const occ = buildOccupancy(s);
    const blocked = [];
    for (let y = 0; y < 4; y++) for (let x = 2; x < 7; x++) if (occ.cell[y * 10 + x] === 1) blocked.push(`${x},${y}`);
    expect(blocked.sort()).toEqual(["3,1", "3,2", "4,1", "4,2", "5,1", "5,2"]);
    const path = findPath(s.map, occ, s.heroes[0], { x: 7, y: 1 })!;
    expect(path.some((p) => p.x >= 3 && p.x <= 5 && p.y >= 1 && p.y <= 2)).toBe(false);
  });

  it("stops when movement points run out", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    hero.mp = 250;
    hero.path = findPath(s.map, buildOccupancy(s), hero, { x: 8, y: 1 })!;
    const results = walk(s, hero);
    expect(results.at(-1)).toEqual({ ok: false, reason: "noMp" });
    expect(hero.x).toBe(3);
    expect(hero.mp).toBe(50);
  });

  it("cannot pass through a visitable object, only end on it", () => {
    const s = structuredClone(base);
    s.objects.push({ id: 50, kind: "pile", x: 3, y: 1, resource: "wood", amount: 5 });
    for (let y = 0; y < 10; y++) if (y !== 1) s.objects.push({ id: 60 + y, kind: "obstacle", x: 3, y, sprites: [] });
    const path = findPath(s.map, buildOccupancy(s), s.heroes[0], { x: 6, y: 1 });
    expect(path).toBeNull();
  });
});

describe("hero selection", () => {
  it("next hero skips sleeping heroes and those without movement", () => {
    const s = generateGame(gameOptions(3));
    const [a, b] = s.heroes;
    b.owner = a.owner;
    const c = { ...structuredClone(b), id: 99, name: "Третий" };
    s.heroes.push(c);
    expect(nextHeroId(s, a.id)).toBe(b.id);
    setAsleep(s, b.id, true);
    expect(nextHeroId(s, a.id)).toBe(c.id);
    c.mp = 0;
    expect(nextHeroId(s, a.id)).toBe(a.id);
    setAsleep(s, a.id, true);
    // Nobody is ready: an awake hero is still chosen; all asleep → none.
    expect(nextHeroId(s, a.id)).toBe(c.id);
    setAsleep(s, c.id, true);
    expect(nextHeroId(s, a.id)).toBeNull();
  });
});

describe("visiting and fighting", () => {
  const base = flatMap(generateGame(gameOptions(1)));

  it("picks up a resource pile", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    const before = s.players[0].resources.wood;
    s.objects.push({ id: 50, kind: "pile", x: 3, y: 1, resource: "wood", amount: 7 });
    hero.path = findPath(s.map, buildOccupancy(s), hero, { x: 3, y: 1 })!;
    const results = walk(s, hero);
    expect(results.at(-1)?.ok).toBe(true);
    expect(s.players[0].resources.wood).toBe(before + 7);
    expect(s.objects.find((o) => o.id === 50)).toBeUndefined();
  });

  it("captures a mine and earns its income", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    s.objects.push({ id: 50, kind: "mine", x: 2, y: 1, resource: "ore", owner: null });
    hero.path = findPath(s.map, buildOccupancy(s), hero, { x: 2, y: 1 })!;
    walk(s, hero);
    expect(dailyIncome(s, 0).ore).toBe(2);
    const ore = s.players[0].resources.ore;
    startNewDay(s);
    expect(s.players[0].resources.ore).toBe(ore + 2);
    expect(hero.mp).toBe(hero.maxMp);
  });

  it("a guard stops the hero next to it and the stack can be defeated", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    s.objects.push({ id: 70, kind: "monster", x: 5, y: 1, creature: "bandit", count: 10, disposition: "aggressive", pendingReaction: null });
    hero.path = findPath(s.map, buildOccupancy(s), hero, { x: 8, y: 1 }) ?? [];
    // The route must not cross the guarded zone silently: it either detours or stops in it.
    const results = walk(s, hero);
    if (hasEncounter(results.at(-1)!)) {
      const r = quickBattle(s, hero.id, { kind: "monster", id: 70 });
      expect(r.ok && r.events.some((e) => e.type === "battleWon")).toBe(true);
      expect(hero.exp).toBeGreaterThan(0);
      expect(s.objects.find((o) => o.id === 70)).toBeUndefined();
    } else {
      expect(hero.x).toBe(8);
    }
  });

  it("attacking a monster tile does not move the hero onto it", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    s.objects.push({ id: 70, kind: "monster", x: 2, y: 2, creature: "bandit", count: 10, disposition: "aggressive", pendingReaction: null });
    hero.path = findPath(s.map, buildOccupancy(s), hero, { x: 2, y: 2 })!;
    expect(hero.path).toEqual([{ x: 2, y: 2 }]);
    const r = stepHero(createWorld(s), hero.id);
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["encounter"]);
    expect(hero.x).toBe(1);
  });

  it("a monster can be attacked from afar through its own zone of control", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    s.objects.push({ id: 70, kind: "monster", x: 6, y: 1, creature: "bandit", count: 10, disposition: "aggressive", pendingReaction: null });
    const path = findPath(s.map, buildOccupancy(s), hero, { x: 6, y: 1 })!;
    expect(path).not.toBeNull();
    expect(path.at(-1)).toEqual({ x: 6, y: 1 });
    hero.path = path;
    const last = walk(s, hero).at(-1)!;
    // Entering the guard zone triggers the fight before the final attack step.
    expect(last.ok && last.events[0].type).toBe("heroMoved");
    expect(hasEncounter(last)).toBe(true);
    expect(hero.x).toBe(5);
  });

  it("a guarded object can be targeted; the guard stops the hero on the way", () => {
    const s = structuredClone(base);
    const hero = s.heroes[0];
    // Corridor at y=1: wall of obstacles above and below, mine at the end, guard beside it.
    for (let x = 0; x < 10; x++) {
      s.objects.push({ id: 200 + x, kind: "obstacle", x, y: 0, sprites: [] });
      s.objects.push({ id: 300 + x, kind: "obstacle", x, y: 2, sprites: [] });
    }
    s.objects.push({ id: 90, kind: "mine", x: 8, y: 1, resource: "gold", owner: null });
    // The guard stands in the wall, so the whole corridor passes through its zone.
    s.objects = s.objects.filter((o) => o.id !== 306);
    s.objects.push({ id: 91, kind: "monster", x: 6, y: 2, creature: "bandit", count: 5, disposition: "aggressive", pendingReaction: null });
    const path = findPath(s.map, buildOccupancy(s), hero, { x: 8, y: 1 });
    expect(path?.at(-1)).toEqual({ x: 8, y: 1 });
    hero.path = path!;
    expect(hasEncounter(walk(s, hero).at(-1)!)).toBe(true);
    expect(hero.x).toBe(5);
  });

  it("routes prefer to go around a zone of control", () => {
    const s = structuredClone(base);
    s.objects.push({ id: 92, kind: "monster", x: 4, y: 1, creature: "bandit", count: 5, disposition: "aggressive", pendingReaction: null });
    const path = findPath(s.map, buildOccupancy(s), s.heroes[0], { x: 8, y: 1 })!;
    const occ = buildOccupancy(s);
    expect(path.some((p) => occ.guard[p.y * 10 + p.x] !== -1)).toBe(false);
  });

  it("chest gives gold or experience", () => {
    const s = structuredClone(base);
    s.objects.push({ id: 80, kind: "chest", x: 2, y: 1, gold: 1500, exp: 1000 });
    const gold = s.players[0].resources.gold;
    // The chest's choice waits as the hero's pending visit (PD-4).
    s.heroes[0].pendingVisit = { objectId: 80, options: 2, declinable: false };
    expect(resolveChest(s, s.heroes[0].id, 80, "gold").ok).toBe(true);
    expect(s.players[0].resources.gold).toBe(gold + 1500);
    expect(s.heroes[0].pendingVisit).toBeNull();

    s.objects.push({ id: 81, kind: "chest", x: 2, y: 1, gold: 1500, exp: 1000 });
    const before = JSON.stringify(s);
    expect(resolveChest(s, s.heroes[0].id, 81, "exp")).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(s)).toBe(before);
    s.heroes[0].pendingVisit = { objectId: 81, options: 2, declinable: false };
    const r = resolveChest(s, s.heroes[0].id, 81, "exp");
    expect(r.ok && r.events.some((e) => e.type === "levelUp")).toBe(true);
  });

  it("neutral stacks grow every week", () => {
    const s = structuredClone(base);
    s.objects.push({ id: 70, kind: "monster", x: 5, y: 5, creature: "bandit", count: 10, disposition: "aggressive", pendingReaction: null });
    for (let i = 0; i < 7; i++) startNewDay(s);
    const m = s.objects.find((o) => o.id === 70);
    expect(m?.kind === "monster" && m.count).toBe(11);
  });
});

function battleSetup(creature: string, count: number, army = [{ creature: "militia", count: 30 }]): GameState {
  const s = generateGame(gameOptions(5));
  const hero = s.heroes[0];
  hero.army = army;
  s.objects.push({ id: 99000, kind: "monster", x: hero.x + 1, y: hero.y, creature, count, disposition: "aggressive", pendingReaction: null });
  return s;
}

describe("battle results on the map", () => {
  it("victory removes the stack and gives experience; defeat removes the hero", () => {
    const win = battleSetup("bandit", 5);
    const b1 = createBattle(win, versusMonster(1, 99000));
    autoResolve(win, b1);
    expect(b1.winner).toBe(0);
    const ev = finishBattle(win, b1);
    expect(ev.map((e) => e.type).slice(0, 2)).toEqual(["battleFinished", "battleWon"]);
    expect(win.objects.find((o) => o.id === 99000)).toBeUndefined();
    expect(win.heroes[0].exp).toBeGreaterThan(0);

    const lose = battleSetup("sentinel", 60, [{ creature: "militia", count: 5 }]);
    const b2 = createBattle(lose, versusMonster(1, 99000));
    autoResolve(lose, b2);
    expect(b2.winner).toBe(1);
    expect(finishBattle(lose, b2).map((e) => e.type)).toContain("heroDefeated");
    expect(lose.heroes.find((h) => h.id === 1)).toBeUndefined();
    const m = lose.objects.find((o) => o.id === 99000);
    expect(m?.kind === "monster" && m.count > 0 && m.count <= 60).toBe(true);
  });

  it("loot that completes a combination assembles it on the winner (artifactAssembled after heroDefeated)", () => {
    // brief: docs/mechanics/artifacts.md — a caller that may have put on a last part runs assembleCompleted and passes on its events
    const s = flatWorld(8, 8);
    const p0 = s.players[0];
    s.players.push({ ...p0, id: p0.id + 1, color: "red", isHuman: false, explored: [...p0.explored] });
    const winner = addHero(s, { x: 2, y: 2 });
    const loser = addHero(s, { x: 3, y: 2, owner: p0.id + 1 });
    winner.artifacts.equipped = { torso: "starRobe", shoulders: "mossCloak" };
    loser.artifacts.equipped = { head: "sageHood" };
    const b = createBattle(s, { attacker: { heroId: winner.id }, defender: { kind: "hero", heroId: loser.id } });
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const types = finishBattle(s, b).map((e) => (e.type === "artifactAssembled" ? `${e.type}:${e.artifact}:${e.slot}` : e.type));
    expect(types.filter((t) => t.startsWith("artifactAssembled"))).toEqual(["artifactAssembled:stargazerRegalia:torso"]);
    expect(types.indexOf("artifactAssembled:stargazerRegalia:torso")).toBe(types.indexOf("heroDefeated") + 1);
    expect(winner.artifacts.equipped).toEqual({ torso: "stargazerRegalia" });
    expect([...winner.artifacts.locked].sort()).toEqual(["head", "shoulders"]);
    expect(winner.artifacts.backpack).toEqual([]);
  });
});

describe("step costs", () => {
  /** A 4 × 4 map: tile (1, 1) of `terrain` with `from` road, its neighbours with `to` road. */
  const map = (terrain: "grass" | "swamp" | "rough" | "sand", from: RoadKind | null, to: RoadKind | null) => {
    const s = flatWorld(4, 4);
    for (const t of s.map.tiles) t.road = to;
    s.map.tiles[1 * 4 + 1] = { terrain, road: from, variant: 0 };
    return s.map;
  };
  const straight = { x: 2, y: 1 };
  const diagonal = { x: 2, y: 2 };
  const from = { x: 1, y: 1 };

  it.each([
    // brief: docs/mechanics/core-numbers.md#tests
    ["cobblestone", 50, 70],
    ["gravel", 65, 91],
    ["dirt", 75, 106],
  ] as const)("a %s road on both tiles costs %i straight and %i diagonal", (kind, s, d) => {
    expect(stepCost(map("swamp", kind, kind), from, straight)).toBe(s);
    expect(stepCost(map("swamp", kind, kind), from, diagonal)).toBe(d);
  });

  it.each([
    // brief: docs/mechanics/core-numbers.md#tests
    ["grass", 100, 141],
    ["rough", 125, 176],
    ["sand", 150, 212],
    ["swamp", 175, 247],
  ] as const)("plain %s costs %i straight and %i diagonal", (terrain, s, d) => {
    expect(stepCost(map(terrain, null, null), from, straight)).toBe(s);
    expect(stepCost(map(terrain, null, null), from, diagonal)).toBe(d);
  });

  it("between two road kinds the road left sets the price", () => {
    // brief: docs/mechanics/core-numbers.md#tests
    expect(stepCost(map("grass", "cobblestone", "dirt"), from, straight)).toBe(50);
    expect(stepCost(map("grass", "dirt", "cobblestone"), from, straight)).toBe(75);
  });

  it("a road on one tile only charges the terrain left", () => {
    // brief: docs/mechanics/core-numbers.md#tests
    expect(stepCost(map("swamp", "cobblestone", null), from, straight)).toBe(175);
    expect(stepCost(map("swamp", null, "cobblestone"), from, straight)).toBe(175);
  });
});

describe("hero movement points", () => {
  const pointsFor = (army: { creature: string; count: number }[]) => {
    const s = flatWorld(4, 4);
    return heroMovementPoints(s, addHero(s, { x: 1, y: 1, army }));
  };

  it.each([
    // brief: docs/mechanics/core-numbers.md#tests — slowest speed → points
    ["sentinel", 3, 1500],
    ["militia", 4, 1560],
    ["swordsman", 5, 1630],
    ["bandit", 6, 1700],
    ["marauder", 7, 1760],
  ] as const)("the slowest creature %s (speed %i) gives %i", (creature, _speed, points) => {
    expect(pointsFor([{ creature: "marauder", count: 5 }, { creature, count: 3 }])).toBe(points);
  });

  it("stacks with no creatures do not count; no creature at all gives the empty-army value", () => {
    // brief: docs/mechanics/core-numbers.md#tests
    expect(pointsFor([{ creature: "marauder", count: 5 }, { creature: "sentinel", count: 0 }])).toBe(1760);
    expect(pointsFor([])).toBe(2000);
  });

  it("startNewDay sets the day's points from the army", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1, army: [{ creature: "sentinel", count: 4 }], mp: 0, maxMp: 1700 });
    startNewDay(s);
    // brief: docs/mechanics/core-numbers.md#tests
    expect(hero.maxMp).toBe(1500);
    expect(hero.mp).toBe(1500);
  });
});

describe("computer income by difficulty", () => {
  // brief: docs/mechanics/difficulty.md#tests — 2 wood a day over a week.
  const wood = (n: number) => ({ gold: 0, wood: n, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 });
  const week = (difficulty: 0 | 1 | 2 | 3 | 4) => [1, 2, 3, 4, 5, 6, 7].reduce((sum, day) => sum + aiIncome(wood(2), difficulty, day).wood, 0);

  it("a level-4 computer gets 21 wood a week from 2 a day, a level-1 computer 14", () => {
    expect(week(4)).toBe(21);
    expect(week(1)).toBe(14);
  });

  it("startNewDay pays a level-4 computer the raised income and the human the plain one", () => {
    const state = flatWorld(12, 12);
    state.session.difficulty = 4;
    const human = state.players[0];
    human.isHuman = true;
    const computer = { ...structuredClone(human), id: 1, color: "red" as const, isHuman: false };
    state.players.push(computer);
    state.objects.push(
      { id: state.nextId++, kind: "mine", x: 1, y: 1, resource: "wood", owner: 0 },
      { id: state.nextId++, kind: "mine", x: 3, y: 1, resource: "wood", owner: 1 },
    );
    const start = { human: human.resources.wood, computer: computer.resources.wood };
    for (let i = 0; i < 7; i++) startNewDay(state);
    const perDay = dailyIncome(state, 0).wood;
    expect(human.resources.wood - start.human).toBe(perDay * 7);
    expect(computer.resources.wood - start.computer).toBe(Math.floor((perDay * 7 * 153) / 100));
  });
});

describe("neutral growth", () => {
  it("stacks grow by 10 % rounded down on the first day of a week, up to 9999", () => {
    const s = flatWorld(10, 10);
    const counts = [10, 15, 19, 5, 9500, 9999];
    const stacks = counts.map((count, i) => addMonster(s, { x: i, y: 5, creature: "bandit", count }));
    for (let day = 0; day < 6; day++) startNewDay(s);
    expect(stacks.map((m) => m.count)).toEqual(counts);
    startNewDay(s);
    // brief: docs/mechanics/core-numbers.md#tests
    expect(stacks.map((m) => m.count)).toEqual([11, 16, 20, 5, 9999, 9999]);
  });
});

describe("ability readers", () => {
  // Adventure abilities reach the map rules only as hero bonus totals
  // (docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows).
  const table = CREATURES as Record<string, CreatureDef>;
  const withCreature = (id: string, abilities: CreatureDef["abilities"], body: () => void) => {
    table[id] = { ...CREATURES.militia, abilities };
    try {
      body();
    } finally {
      delete table[id];
    }
  };

  it("terrainPenaltyRemoval: a step off that terrain costs as a terrain without penalty", () => {
    withCreature("testDuneWalker", [{ id: "terrainPenaltyRemoval", params: { terrain: "sand" } }], () => {
      const s = flatWorld(4, 4);
      for (const t of s.map.tiles) t.terrain = "sand";
      const hero = addHero(s, { x: 1, y: 1, army: [{ creature: "testDuneWalker", count: 3 }] });
      const free = penaltyFreeTerrains(s, hero.id);
      expect(free).toEqual(["sand"]);
      // brief: docs/mechanics/creature-abilities.md#tests — a step on sand costs as a step on terrain without penalty
      // (brief: docs/mechanics/core-numbers.md#tests — grass 100 / 141, sand 150 / 212)
      expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 1 }, 0, free)).toBe(100);
      expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 2 }, 0, free)).toBe(141);
      expect(stepCost(s.map, { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(150);
      expect(planTurns(s.map, hero, [{ x: 2, y: 1 }], 0, free)[0].cost).toBe(100);
    });
  });

  it("resourcePerWeek: the owner receives the resource on the first day of a week", () => {
    // The brief's amount is Stopped: 2 crystal is an `example`.
    withCreature("testMiner", [{ id: "resourcePerWeek", params: { resource: "crystal", amount: 2 } }], () => {
      const s = flatWorld(4, 4);
      addHero(s, { x: 1, y: 1, army: [{ creature: "testMiner", count: 3 }] });
      const player = s.players[0];
      expect(weeklyIncome(s, player.id).crystal).toBe(2);
      const start = player.resources.crystal;
      for (let day = 0; day < 6; day++) startNewDay(s);
      expect(player.resources.crystal).toBe(start);
      startNewDay(s);
      expect(player.resources.crystal).toBe(start + 2);
    });
  });
});

describe("generator: towns, players and the hero pool (stage 3)", () => {
  it("gives every town a faction and its starting buildings, every player a faction and a filled tavern, and pools the other heroes", () => {
    const factions = FACTIONS;
    const heroes = HEROES;
    for (const seed of [1, 7, 42]) {
      const state = generateGame(gameOptions(seed));
      const towns = state.objects.filter((o) => o.kind === "town");
      expect(towns.length).toBeGreaterThan(0);
      for (const town of towns) {
        if (town.kind !== "town") continue;
        expect(Object.keys(factions), `seed ${seed} town ${town.id}`).toContain(town.faction);
        // A neutral town has a garrison (docs/mechanics/siege.md#what-we-adopt; siege.test.ts), no tavern, and its fort
        // only by the generator's roll (docs/mechanics/map-generator.md#what-we-adopt).
        if (town.owner !== null) {
          expect(town.built).toEqual(factions[town.faction].startingBuildings);
          expect(town.garrison).toEqual([]);
        } else {
          expect(town.built).not.toContain("tavern");
          expect(town.built).toEqual(expect.arrayContaining(factions[town.faction].startingBuildings.filter((b) => b !== "tavern" && b !== "fort")));
        }
        expect(town).toMatchObject({ builtToday: false, garrisonHeroId: null, visitingHeroId: null, guild: [], visitedBy: [] });
        expect(town.available).toHaveLength(7);
      }
      for (const player of state.players) {
        expect(Object.keys(factions)).toContain(player.faction);
        // The taverns are drawn at creation (docs/mechanics/tavern.md#what-we-adopt; the draw itself is tested in town/tavern.test.ts).
        expect(player.tavern).toHaveLength(2);
        for (const id of player.tavern) if (id !== null) expect(Object.keys(heroes)).toContain(id);
        const own = towns.filter((t) => t.kind === "town" && t.owner === player.id);
        for (const t of own) expect(t.kind === "town" && t.faction).toBe(player.faction);
      }
      // A prison's hero (stage 7) is held out of the pool until it is freed.
      const placed = [...state.heroes.map((h) => h.defId), ...state.objects.flatMap((o) => (o.kind === "visitable" && o.prisonHero ? [o.prisonHero] : []))];
      expect(state.heroPool.map((e) => e.defId).sort()).toEqual(Object.keys(heroes).filter((id) => !placed.includes(id)).sort());
      expect(state.heroPool.every((e) => e.saved === undefined)).toBe(true);
    }
  });
});
