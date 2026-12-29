// The three parts of the combination on a map of its challenge, and every other map as it was.
// docs/mechanics/challenges.md
import { describe, expect, it } from "vitest";
import { DIRS8, createRng, inBounds, tileIndex, type ArtifactObject, type GameState, type MapSize, type Point } from "../core";
import { ARTIFACTS, CHALLENGES, TERRAIN, goalParts, randomArtifacts } from "../content";
import { gameOptions } from "../testing";
import { footprint } from "../world";
import { artifactPlacementPool, generateGame, zoneLayout, type MapGenOptions } from ".";
import type { Placement } from "./objects";
import { ensureGoalParts } from "./parts";
import { Builder } from "./scenery";

const PARTS = ["starRobe", "sageHood", "mossCloak"];
const SIZES: MapSize[] = ["S", "M", "L"];
const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

const seats = (n: number): MapGenOptions["players"] => (["blue", "red", "green", "orange"] as const).slice(0, n).map((color, i) => ({ color, faction: i % 2 === 0 ? "order" : "forest", isHuman: i === 0 }));

/** The tiles a hero can come to from (x, y) by the walking rules: a visit tile ends the way, wandering stacks can be beaten. */
function walked(state: GameState, x: number, y: number): Uint8Array {
  const { map } = state;
  const open = Uint8Array.from(map.tiles, (t) => (TERRAIN[t.terrain].passable ? 1 : 0));
  const ends = new Uint8Array(open.length);
  for (const o of state.objects) {
    if (o.kind === "decor" || o.kind === "monster") continue;
    const { blocked, visit } = footprint(o);
    for (const p of blocked) if (inBounds(map, p.x, p.y)) open[tileIndex(map, p.x, p.y)] = 0;
    if (visit && inBounds(map, visit.x, visit.y)) ends[tileIndex(map, visit.x, visit.y)] = 1;
  }
  const seen = new Uint8Array(open.length);
  const queue = [{ x, y }];
  seen[tileIndex(map, x, y)] = 1;
  for (let at = queue.pop(); at; at = queue.pop()) {
    for (const d of DIRS8) {
      const p = { x: at.x + d.x, y: at.y + d.y };
      if (!inBounds(map, p.x, p.y)) continue;
      const i = tileIndex(map, p.x, p.y);
      if (seen[i] || !open[i]) continue;
      seen[i] = 1;
      if (!ends[i]) queue.push(p);
    }
  }
  return seen;
}

/** Everything of the map that holds one of the parts, with where it is. */
function holders(state: GameState): string[] {
  const out: string[] = [];
  for (const o of state.objects) {
    if ((o.kind === "artifact" || o.kind === "chest") && o.artifact !== undefined && PARTS.includes(o.artifact)) out.push(`${o.kind}:${o.artifact}`);
  }
  for (const h of state.heroes) for (const a of [...Object.values(h.artifacts.equipped), ...h.artifacts.backpack]) if (a && PARTS.includes(a)) out.push(`hero:${a}`);
  return out.sort();
}

describe("a map of the challenge of the combination", () => {
  for (const size of SIZES) {
    it(`${size}: on 100 seeds the three parts lie guarded and reachable outside the starting zones, and nowhere else`, { timeout: 300_000 }, () => {
      const wrong: string[] = [];
      for (const seed of SEEDS) {
        const options: MapGenOptions = { ...gameOptions(seed), size, players: seats(2 + (seed % 3)), challenge: "collector" };
        const state = generateGame(options);
        const { zones, tileZone } = zoneLayout(options);
        const parts = state.objects.filter((o): o is ArtifactObject => o.kind === "artifact" && PARTS.includes(o.artifact));
        const reached = state.heroes.map((h) => walked(state, h.x, h.y));
        const found = holders(state);
        if (JSON.stringify(found) !== JSON.stringify(PARTS.map((p) => `artifact:${p}`).sort())) wrong.push(`seed ${seed}: ${found.join(", ")}`);
        for (const part of parts) {
          const at = tileIndex(state.map, part.x, part.y);
          if (!part.guard?.some((s) => s.count > 0)) wrong.push(`seed ${seed}: ${part.artifact} has no guard`);
          if (zones[tileZone[at]].kind === "start") wrong.push(`seed ${seed}: ${part.artifact} in a starting zone`);
          if (reached.some((seen) => !seen[at])) wrong.push(`seed ${seed}: ${part.artifact} out of a player's reach`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }

  it("the parts lie in three zones, one of them the centre, on most maps", () => {
    let three = 0;
    for (const seed of SEEDS) {
      const options: MapGenOptions = { ...gameOptions(seed), challenge: "collector" };
      const { zones, tileZone } = zoneLayout(options);
      const state = generateGame(options);
      const kinds = new Map(state.objects.filter((o) => o.kind === "artifact" && PARTS.includes(o.artifact)).map((o) => [tileZone[tileIndex(state.map, o.x, o.y)], 0]));
      if (kinds.size === 3 && [...kinds.keys()].some((z) => zones[z].kind === "centre")) three++;
    }
    expect(three).toBeGreaterThanOrEqual(90);
  });

  it("the same options give the same map; the draw knows the parts only in this challenge", () => {
    const options: MapGenOptions = { ...gameOptions(4), challenge: "collector" };
    expect(generateGame(options)).toEqual(generateGame(options));
    expect(goalParts("collector")).toEqual(PARTS);
    for (const id of Object.keys(CHALLENGES)) if (id !== "collector") expect(goalParts(id)).toEqual([]);
    const drawn = (cls: string, except?: readonly string[]) => artifactPlacementPool(cls, except).map((e) => e.id);
    expect(drawn("minor")).toEqual(expect.arrayContaining(PARTS));
    expect(drawn("minor", PARTS)).toEqual(drawn("minor").filter((id) => !PARTS.includes(id)));
    for (const cls of ["treasure", "minor", "major", "relic"]) expect(randomArtifacts(cls, PARTS).length).toBeGreaterThan(0);
    expect(PARTS.every((id) => id in ARTIFACTS)).toBe(true);
  });

  it("an unknown challenge makes no game", () => {
    expect(() => generateGame({ ...gameOptions(1), challenge: "nobody" })).toThrow(/challenge/);
  });
});

describe("the check of the finished map", () => {
  /** A 12 × 6 meadow: the left half is a start zone, the right half the centre. */
  function meadow(): { p: Placement; start: { x: number; y: number } } {
    const [width, height] = [12, 6];
    const map = { width, height, tiles: Array.from({ length: width * height }, () => ({ terrain: "grass" as const, road: null, variant: 0 })) };
    const tileZone = map.tiles.map((_, i) => (i % width < 6 ? 0 : 1));
    const zones = [{ id: 0, kind: "start" as const, owner: 0 }, { id: 1, kind: "centre" as const, owner: null }];
    const rng = createRng(1);
    const plan = { width, height, zones, tileZone, sites: [{ x: 1, y: 1 }, { x: 9, y: 3 }], connections: [] };
    return { p: { gen: new Builder(map, rng, tileZone), rng, plan, zoneTown: [null, null], placed: [0, 0], parts: ["starRobe"] }, start: { x: 1, y: 1 } };
  }
  const found = (p: Placement) => p.gen.objects.filter((o): o is ArtifactObject => o.kind === "artifact");

  it("puts a part that is missing or walled in on a tile that can be walked to, guarded, outside the starting zones", () => {
    for (const walled of [true, false]) {
      const { p, start } = meadow();
      if (walled) {
        p.gen.add({ kind: "artifact", x: 10, y: 1, artifact: "starRobe" });
        for (const d of DIRS8) p.gen.add({ kind: "obstacle", x: 10 + d.x, y: 1 + d.y, sprites: ["oak"] });
      }
      ensureGoalParts(p, start);
      const [part, ...more] = found(p);
      expect([part.artifact, more.length, (part.guard?.length ?? 0) > 0, p.gen.zoneAt(part.x, part.y)]).toEqual(["starRobe", 0, true, 1]);
      expect(p.gen.walkable(start)[tileIndex(p.gen.map, part.x, part.y)]).toBe(1);
    }
  });

  it("leaves a part that can be reached where it is, and throws when there is no tile for one", () => {
    const { p, start } = meadow();
    p.gen.add({ kind: "artifact", x: 10, y: 1, artifact: "starRobe" });
    ensureGoalParts(p, start);
    expect(found(p).map((o) => [o.x, o.y])).toEqual([[10, 1]]);

    const full = meadow();
    for (let x = 6; x < 12; x++) for (let y = 0; y < 6; y++) full.p.gen.take(x, y);
    expect(() => ensureGoalParts(full.p, full.start)).toThrow(/no place/);
  });
});

/** FNV-1a over a text: a short fingerprint of a whole state. */
function fingerprint(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

describe("the map of every other game", () => {
  // Recorded from the generator as it was before the mines had guards of their own: the whole state of gameOptions(seed)
  // at the density that keeps those maps, but for what stands guard, whose kind and number a new creature changes, and
  // for the places beside the mines.
  const SEED = [1, 2, 3, 7, 1234567];
  const BEFORE: Record<MapSize, number[]> = {
    S: [989683659, 657298098, 354015932, 3644234383, 1220467363],
    M: [2500799712, 2684690114, 3392076107, 2385071241, 1113772764],
    L: [1968022035, 1933688881, 1896486199, 2432311049, 887985411],
  };

  /**
   * The state with every guard's creature and count blanked out (the wandering stacks and the guards of objects), and
   * without what the guards of the mines changed: the stacks beside mines, the trees and bushes that made room for
   * them, the guard totals and the next free id.
   */
  const withoutGuards = ({ nextId: _next, objects, ...state }: Pick<GameState, "nextId" | "objects"> & Record<string, unknown>): string => {
    const mines = objects.filter((o) => o.kind === "mine");
    const byMine = (o: Point) => mines.some((m) => Math.max(Math.abs(m.x - o.x), Math.abs(m.y - o.y)) === 1);
    const kept = objects
      .filter((o) => !(o.kind === "monster" || o.kind === "decor" || o.kind === "obstacle") || !byMine(o))
      .map((o) => (o.kind === "mine" ? { ...o, guardTotal: undefined } : o));
    return JSON.stringify({ ...state, objects: kept }, (key, v) => (key === "guard" && Array.isArray(v) ? v.length : v?.kind === "monster" ? { ...v, creature: "", count: 0 } : v));
  };

  it("is as before but for the guards, whatever its goal", { timeout: 60_000 }, () => {
    for (const size of SIZES) {
      for (const [i, seed] of SEED.entries()) {
        for (const challenge of size === "S" ? [undefined, "lastRuler", "crownLands", "treasury", "huntRuler"] : [undefined]) {
          const state = generateGame({ ...gameOptions(seed), size, density: "rare", ...(challenge ? { challenge } : {}) });
          const { challenge: _challenge, outcome: _outcome, density: _density, ...session } = state.session;
          // A field of a later mode, null in every game made here; the version of the save is the one of the record.
          const { lands, ...rest } = state;
          expect(lands).toBeNull();
          expect(fingerprint(withoutGuards({ ...rest, version: 11, session })), `${size} ${seed} ${challenge}`).toBe(BEFORE[size][i]);
        }
      }
    }
  });
});
