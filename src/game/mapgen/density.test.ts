// How much is met on a map: what the five levels change, what they leave alone, and that a map is sound at each of them.
// Oracle: docs/mechanics/map-generator.md#density-of-the-map.
import { describe, expect, it } from "vitest";
import { DIRS8, inBounds, tileIndex, type GameState, type MapDensity, type MapObject, type MapSize, type MonsterObject, type Point, type TownObject } from "../core";
import { FACTIONS, MAP_OBJECTS, TERRAIN } from "../content";
import { createWorld, footprint } from "../world";
import { generateGame, type MapGenOptions } from "./index";

const LEVELS: MapDensity[] = ["veryRare", "rare", "normal", "often", "veryOften"];
/** Maps of each size; the numbers of players 2, 3 and 4 take turns. */
const MAPS: Record<MapSize, number> = { S: 12, M: 6, L: 3 };
const SIZES: MapSize[] = ["S", "M", "L"];
const COLORS = ["blue", "red", "green", "orange"];
/** What the density covers. */
const THINGS = ["pile", "chest", "campfire", "artifact", "visitable", "dwelling"];

function options(size: MapSize, players: number, seed: number, density?: MapDensity): MapGenOptions {
  const factions = Object.keys(FACTIONS);
  return { seed, size, players: Array.from({ length: players }, (_, i) => ({ color: COLORS[i], faction: factions[i % factions.length], isHuman: i === 0 })), difficulty: 1, ...(density !== undefined ? { density } : {}) };
}

interface Swept {
  label: string;
  size: MapSize;
  levels: Record<MapDensity, GameState>;
}

const sweep: Swept[] = SIZES.flatMap((size) =>
  Array.from({ length: MAPS[size] }, (_, k) => {
    const levels = Object.fromEntries(LEVELS.map((density) => [density, generateGame(options(size, 2 + (k % 3), k + 1, density))])) as Record<MapDensity, GameState>;
    return { label: `${size}/${2 + (k % 3)}p/seed ${k + 1}`, size, levels };
  }),
);

const things = (state: GameState) => state.objects.filter((o) => THINGS.includes(o.kind));
const stacks = (state: GameState) => state.objects.filter((o): o is MonsterObject => o.kind === "monster");
const apart = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const gates = (state: GameState) => state.objects.filter((o): o is TownObject => o.kind === "town").map((o) => ({ x: o.x, y: o.y + 1 }));

/** The tiles walked to from `from`: things end the way; `shut` tiles are not entered. */
function walked(state: GameState, from: Point, shut: (i: number) => boolean = () => false): Uint8Array {
  const { map } = state;
  const closed = Uint8Array.from(map.tiles, (t) => (TERRAIN[t.terrain].passable ? 0 : 1));
  const ends = new Uint8Array(closed.length);
  for (const o of state.objects) {
    if (o.kind === "decor" || o.kind === "monster") continue;
    const { blocked, visit } = footprint(o);
    for (const p of blocked) if (inBounds(map, p.x, p.y)) closed[tileIndex(map, p.x, p.y)] = 1;
    if (visit) ends[tileIndex(map, visit.x, visit.y)] = 1;
  }
  const seen = new Uint8Array(closed.length);
  const queue = [tileIndex(map, from.x, from.y)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const cur = queue.pop()!;
    for (const d of DIRS8) {
      const p = { x: (cur % map.width) + d.x, y: Math.floor(cur / map.width) + d.y };
      const i = inBounds(map, p.x, p.y) ? tileIndex(map, p.x, p.y) : -1;
      if (i < 0 || seen[i] || closed[i] || shut(i)) continue;
      seen[i] = 1;
      if (!ends[i]) queue.push(i);
    }
  }
  return seen;
}

/** The same without a battle: no tile a stack stands on or holds. */
function walkedFree(state: GameState, from: Point): Uint8Array {
  const { occ } = createWorld({ ...state, heroes: [] });
  const held = new Set(stacks(state).map((o) => tileIndex(state.map, o.x, o.y)));
  return walked(state, from, (i) => occ.guard[i] !== -1 || held.has(i));
}

describe("the levels of density", () => {
  it("each holds more than the one before on every size, and the default adds about as many groups as «rare» has", () => {
    for (const size of SIZES) {
      const sums = LEVELS.map((level) => sweep.filter((m) => m.size === size).reduce((sum, m) => sum + things(m.levels[level]).length, 0));
      for (let i = 1; i < sums.length; i++) expect(sums[i], `${size}: ${LEVELS[i]} of ${sums.join(", ")}`).toBeGreaterThan(sums[i - 1] * 1.1);
      // One group per 64 land tiles more; «very rare» lacks half of them.
      const land = sweep.filter((m) => m.size === size).reduce((sum, m) => sum + m.levels.rare.map.tiles.filter((t) => TERRAIN[t.terrain].passable).length, 0);
      const added = `${size}: ${sums.join(", ")}, one group per 64 tiles: ${Math.round(land / 64)}`;
      expect(sums[2] - sums[1], added).toBeGreaterThan((land / 64) * 0.9);
      expect(sums[1] - sums[0], added).toBeGreaterThan((land / 64) * 0.35);
    }
  });

  it("the richer levels bring more guards too, and more of every kind", () => {
    for (const kind of ["monster", ...THINGS]) {
      const sums = LEVELS.map((level) => sweep.reduce((sum, m) => sum + m.levels[level].objects.filter((o) => o.kind === kind).length, 0));
      for (let i = 1; i < sums.length; i++) expect(sums[i], `${kind}: ${sums.join(", ")}`).toBeGreaterThan(sums[i - 1]);
    }
  });

  it("no level is the default, an unknown one is refused, and the game keeps its level", () => {
    const unnamed = generateGame(options("S", 2, 5));
    expect(unnamed.session.density).toBeUndefined();
    expect(generateGame(options("S", 2, 5, "normal"))).toEqual({ ...unnamed, session: { ...unnamed.session, density: "normal" } });
    expect(generateGame(options("S", 2, 5, "often")).session.density).toBe("often");
    for (const bad of ["", "dense", "toString"]) expect(() => generateGame(options("S", 2, 5, bad as MapDensity)), bad).toThrow(/density/);
  });

  it("the same setup gives the same map", () => {
    for (const level of LEVELS) expect(JSON.stringify(generateGame(options("S", 3, 1, level))), level).toBe(JSON.stringify(generateGame(options("S", 3, 1, level))));
  });

  it("«rare» gives the maps of before the setting", async () => {
    // The whole states but for the version and the level (and `lands`, a field gone since), recorded from the generator that had no levels. A deliberate
    // change of what a seed gives records them anew.
    const recorded: [MapSize, number, number, string][] = [
      ["S", 2, 1, "ec83039621d62934bf47665f88fda30d14ed2ef944cbe9b2038754d03028d430"],
      ["S", 3, 14, "418487c24ac6966020b11b3954b433dff5c55dad1ec568374146d9dbceb2a672"],
      ["S", 4, 77, "fa64116f8ef2449db8bdf2e00e7abc19124bc3f7b4ba65808bfb3917f8255d48"],
      ["M", 2, 3, "cc86e9279d41f4b2ed68794c03bbf3b837472934c03e1ee862dd115620cabb80"],
      ["M", 4, 8, "04e44dc66bba0d9863895ebc180b6aefdec713fff23e1733e554c026c7d77916"],
      ["L", 3, 5, "759234a22c63801edcb40d431039009cc6c832cbf1d23692515aa1691c06baae"],
    ];
    for (const [size, players, seed, hash] of recorded) {
      const { version: _version, session, commandCount, ...rest } = generateGame(options(size, players, seed, "rare"));
      const { density: _density, ...kept } = session;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ ...rest, lands: null, commandCount, session: kept })));
      expect([...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join(""), `${size}/${players}p/seed ${seed}`).toBe(hash);
    }
  });
});

describe("what the density leaves alone", () => {
  it("towns, mines, the guards of mines, the ground, the roads, the heroes and the taverns are those of «rare»", () => {
    const fixed = (state: GameState) => {
      const mines = state.objects.filter((o) => o.kind === "mine");
      return JSON.stringify({
        map: state.map,
        towns: state.objects.filter((o) => o.kind === "town"),
        mines,
        guards: stacks(state).filter((s) => mines.some((m) => apart(m, s) === 1)),
        woods: state.objects.filter((o) => o.kind === "obstacle"),
        heroes: state.heroes,
        players: state.players,
      });
    };
    for (const { label, levels } of sweep) for (const level of LEVELS) expect(fixed(levels[level]) === fixed(levels.rare), `${label} ${level}`).toBe(true);
  });

  it("the promised things stay: one of every type to visit and a chest with an artifact on the sparsest map too", () => {
    for (const { label, levels } of sweep) {
      const types = new Set(levels.veryRare.objects.flatMap((o) => (o.kind === "visitable" ? [o.type] : [])));
      expect([...types].sort(), label).toEqual(Object.keys(MAP_OBJECTS).sort());
      expect(levels.veryRare.objects.some((o) => o.kind === "chest" && o.artifact !== undefined), label).toBe(true);
    }
  });

  it("the denser levels hold every object of «rare», the sparsest nothing that «rare» has not", () => {
    for (const { label, levels } of sweep) {
      const lying = (state: GameState) => new Set(state.objects.filter((o) => o.kind !== "decor").map((o) => JSON.stringify(o)));
      const rare = lying(levels.rare);
      for (const level of ["normal", "often", "veryOften"] as const) {
        const there = lying(levels[level]);
        expect([...rare].filter((o) => !there.has(o)), `${label} ${level}`).toEqual([]);
      }
      expect([...lying(levels.veryRare)].filter((o) => !rare.has(o)), label).toEqual([]);
    }
  });
});

describe("a map is sound at every level", () => {
  const each = (check: (state: GameState, label: string, levels: Record<MapDensity, GameState>) => void) => {
    for (const { label, levels } of sweep) for (const level of LEVELS) check(levels[level], `${label} ${level}`, levels);
  };

  it("everything can be reached from every town", () => {
    each((state, label) => {
      for (const gate of gates(state)) {
        const seen = walked(state, gate);
        const stuck = state.objects.filter((o: MapObject) => o.kind !== "obstacle" && o.kind !== "decor" && !seen[tileIndex(state.map, o.x, o.y)]);
        expect(stuck.map((o) => `${o.kind}@${o.x},${o.y}`), label).toEqual([]);
      }
    });
  });

  it("no thing stands on a road, on another thing's tile or beside a town's gate", () => {
    each((state, label) => {
      const own = [...things(state), ...stacks(state)];
      expect(new Set(own.map((o) => tileIndex(state.map, o.x, o.y))).size, label).toBe(own.length);
      for (const o of things(state)) {
        expect(state.map.tiles[tileIndex(state.map, o.x, o.y)].road, `${label}: ${o.kind}@${o.x},${o.y}`).toBeNull();
        for (const gate of gates(state)) expect(apart(o, gate), `${label}: ${o.kind}@${o.x},${o.y}`).toBeGreaterThan(1);
      }
    });
  });

  it("a hero leaves its town on day 1 without a battle, by every way that is free of battles on «rare»", () => {
    each((state, label, levels) => {
      for (const hero of state.heroes) {
        const now = walkedFree(state, hero);
        const then = walkedFree(levels.rare, hero);
        const { occ } = createWorld({ ...state, heroes: [] });
        const things = new Set(state.objects.map((o) => tileIndex(state.map, o.x, o.y)));
        // Tiles a new guard holds or a new thing stands on are taken; nothing behind them is closed.
        const lost = [...then.keys()].filter((i) => then[i] && !now[i] && (state.map.tiles[i].road || (occ.guard[i] === -1 && !things.has(i))));
        expect(lost, `${label} player ${hero.owner}`).toEqual([]);
        const farthest = Math.max(...[...now.keys()].filter((i) => now[i]).map((i) => apart(hero, { x: i % state.map.width, y: Math.floor(i / state.map.width) })));
        expect(farthest, `${label} player ${hero.owner}`).toBeGreaterThanOrEqual(6);
      }
    });
  });
});
