import { describe, expect, it } from "vitest";
import { DIRS8, type ArmySlot, type GameState, type MapObject, type MapSize, type MineObject, type Point, type Tier, type TownObject } from "../core";
import { findPath, stepCost } from "../adventure";
import { ARTIFACTS, CREATURES, FACTIONS, HEROES, RESOURCE_IDS, TERRAIN, stageForms } from "../content";
import { armyStrength } from "../hero";
import { createWorld, footprint, isExplored } from "../world";
import { artifactPlacementPool, dwellingPool, generateGame, guardPool, zoneLayout, type MapGenOptions, type PlayerSetup } from "./index";

// brief: docs/mechanics/map-generator.md#configts-keys — map sizes fixed by the user.
const SIZE_TILES: Record<MapSize, number> = { S: 36, M: 72, L: 108 };
const SIZES: MapSize[] = ["S", "M", "L"];
const PLAYER_COUNTS = [2, 3, 4]; // brief: docs/mechanics/map-generator.md#what-we-adopt — 2 to 4 players
const SEEDS = [1, 2, 3];
const FACTION_IDS = Object.keys(FACTIONS);
const COLORS = ["blue", "red", "green", "orange", "purple"];
const ARTIFACT_CLASSES = ["treasure", "minor", "major", "relic"];
const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** Seats of the two factions in turn, the first one human. */
function seats(n: number): PlayerSetup[] {
  return Array.from({ length: n }, (_, i) => ({ color: COLORS[i], faction: FACTION_IDS[i % FACTION_IDS.length], isHuman: i === 0 }));
}

function options(size: MapSize, players: number, seed: number): MapGenOptions {
  return { seed, size, players: seats(players), difficulty: 1 };
}

interface Generated {
  label: string;
  options: MapGenOptions;
  state: GameState;
}

const sweep: Generated[] = [];
for (const size of SIZES)
  for (const n of PLAYER_COUNTS)
    for (const seed of SEEDS) {
      const opts = options(size, n, seed);
      sweep.push({ label: `${size}/${n}p/seed ${seed}`, options: opts, state: generateGame(opts) });
    }

/** Every army standing on the map: wandering stacks, the guards of dwellings and artifacts. */
function guards(state: GameState): { at: MapObject; army: ArmySlot[] }[] {
  const out: { at: MapObject; army: ArmySlot[] }[] = [];
  for (const o of state.objects) {
    if (o.kind === "monster") out.push({ at: o, army: [{ creature: o.creature, count: o.count }] });
    else if ((o.kind === "dwelling" || o.kind === "artifact") && o.guard?.length) out.push({ at: o, army: o.guard });
  }
  return out;
}

/** Every creature id on the map: guards, dwellings, town garrisons and heroes' armies. */
function creaturesOnMap(state: GameState): string[] {
  const ids = guards(state).flatMap((g) => g.army.map((s) => s.creature));
  for (const o of state.objects) {
    if (o.kind === "dwelling") ids.push(o.creature);
    if (o.kind === "town") ids.push(...o.garrison.map((s) => s.creature));
  }
  for (const h of state.heroes) ids.push(...h.army.map((s) => s.creature));
  return ids;
}

/**
 * Tiles reachable from `from`: impassable terrain and object footprints block; a visit tile of an object (not a
 * wandering stack) is reached but not walked through; wandering stacks and guards are passable.
 */
function reachable(state: GameState, from: { x: number; y: number }): Uint8Array {
  const { width, height, tiles } = state.map;
  const blocked = new Uint8Array(width * height);
  const stops = new Uint8Array(width * height);
  tiles.forEach((t, i) => {
    if (!TERRAIN[t.terrain].passable) blocked[i] = 1;
  });
  for (const o of state.objects) {
    if (o.kind === "monster") continue;
    const fp = footprint(o);
    for (const p of fp.blocked) if (p.x >= 0 && p.y >= 0 && p.x < width && p.y < height) blocked[p.y * width + p.x] = 1;
    if (fp.visit) stops[fp.visit.y * width + fp.visit.x] = 1;
  }
  const seen = new Uint8Array(width * height);
  const queue = [from.y * width + from.x];
  seen[queue[0]] = 1;
  while (queue.length) {
    const cur = queue.pop()!;
    for (const d of DIRS8) {
      const nx = (cur % width) + d.x;
      const ny = Math.floor(cur / width) + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (seen[ni] || blocked[ni]) continue;
      seen[ni] = 1;
      if (!stops[ni]) queue.push(ni);
    }
  }
  return seen;
}

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe("zone map generator sweep (S/M/L × 2–4 seats × seeds 1–3)", () => {
  it("has the map size of its options, a town of its faction and one hero at it for every player", () => {
    for (const { label, options: opts, state } of sweep) {
      expect([state.map.width, state.map.height], label).toEqual([SIZE_TILES[opts.size], SIZE_TILES[opts.size]]);
      expect(state.players.map((p) => p.faction), label).toEqual(opts.players.map((p) => p.faction));
      for (const player of state.players) {
        const towns = state.objects.filter((o) => o.kind === "town" && o.owner === player.id);
        const heroes = state.heroes.filter((h) => h.owner === player.id);
        expect(towns, label).toHaveLength(1);
        expect(heroes, label).toHaveLength(1);
        const town = towns[0];
        if (town.kind !== "town") continue;
        expect(town.faction, label).toBe(player.faction);
        expect([...FACTIONS[player.faction].startingBuildings].every((b) => town.built.includes(b)), label).toBe(true);
        expect(HEROES[heroes[0].defId].faction, label).toBe(player.faction);
        expect([heroes[0].x, heroes[0].y], label).toEqual([town.x, town.y + 1]);
      }
    }
  });

  it("places mines of every resource", () => {
    for (const { label, state } of sweep) {
      const mined = new Set(state.objects.flatMap((o) => (o.kind === "mine" ? [o.resource] : [])));
      expect([...mined].sort(), label).toEqual([...RESOURCE_IDS].sort());
    }
  });

  it("starting army: each starting hero leads its definition's own tier 1–3 creatures within their ranges", () => {
    // brief: docs/mechanics/map-generator.md#what-we-adopt (Start zone) and tavern.md#what-we-adopt — tier 1 10–20 always, tier 2 4–7, tier 3 2–3.
    const RANGES: Record<number, [number, number]> = { 1: [10, 20], 2: [4, 7], 3: [2, 3] };
    for (const { label, state } of sweep)
      for (const hero of state.heroes) {
        const faction = state.players[hero.owner].faction;
        const rows = HEROES[hero.defId].startingArmy;
        expect(CREATURES[hero.army[0]?.creature]?.tier, `${label} ${hero.defId}: first stack`).toBe(1);
        for (const s of hero.army) {
          const where = `${label} ${hero.defId}: ${s.creature} ×${s.count}`;
          expect(CREATURES[s.creature].faction, where).toBe(faction);
          expect(rows.map((r) => r.creature), where).toContain(s.creature);
          const [min, max] = RANGES[CREATURES[s.creature].tier];
          expect(s.count, where).toBeGreaterThanOrEqual(min);
          expect(s.count, where).toBeLessThanOrEqual(max);
        }
      }
  });

  it("neutral towns: one of every faction, one with fort and citadel, and no summoned creature on the map", () => {
    for (const { label, state } of sweep) {
      const neutral = state.objects.filter((o) => o.kind === "town" && o.owner === null);
      for (const f of FACTION_IDS) expect(neutral.some((t) => t.kind === "town" && t.faction === f), `${label} ${f}`).toBe(true);
      expect(neutral.some((t) => t.kind === "town" && t.built.includes("fort") && t.built.includes("citadel")), label).toBe(true);
      expect(creaturesOnMap(state).filter((id) => CREATURES[id]?.summonOnly), label).toEqual([]);
    }
  });

  it("neutral town buildings: no tavern, no citadel but in the fortified town, the others' fort on a 50 % roll", () => {
    // brief: docs/mechanics/map-generator.md#what-we-adopt — "the faction's starting buildings without the tavern",
    // "each other neutral town has its fort with 50 % chance … and no citadel".
    const others: { label: string; fort: boolean }[] = [];
    for (const { label, state } of sweep)
      for (const t of state.objects) {
        if (t.kind !== "town" || t.owner !== null) continue;
        expect(t.built.includes("tavern"), `${label} ${t.name}: tavern`).toBe(false);
        if (!t.built.includes("citadel")) others.push({ label, fort: t.built.includes("fort") });
      }
    const forts = others.filter((o) => o.fort).length;
    expect(forts, `forts of ${others.length} other neutral towns`).toBeGreaterThan(0);
    expect(others.length - forts, `no fort of ${others.length} other neutral towns`).toBeGreaterThan(0);
    expect(Math.abs(forts / others.length - 0.5), `fort rate ${forts}/${others.length}`).toBeLessThanOrEqual(0.25);
  });

  it("every town, mine, dwelling, visitable object, map artifact and chest can be reached from every start", () => {
    const kinds = new Set(["town", "mine", "dwelling", "visitable", "artifact", "chest"]);
    for (const { label, state } of sweep) {
      const targets = state.objects.filter((o) => kinds.has(o.kind));
      for (const hero of state.heroes) {
        const seen = reachable(state, hero);
        const stuck = targets.filter((o) => !seen[o.y * state.map.width + o.x]).map((o) => `${o.kind}@${o.x},${o.y}`);
        expect(stuck, `${label} from player ${hero.owner}`).toEqual([]);
      }
    }
  });

  it("guards: the centre zones' average guard strength exceeds the start zones' on every map", () => {
    for (const { label, options: opts, state } of sweep) {
      const layout = zoneLayout(opts);
      const byKind: Record<string, number[]> = { start: [], intermediate: [], centre: [] };
      for (const g of guards(state)) {
        const zone = layout.zones[layout.tileZone[g.at.y * layout.width + g.at.x]];
        byKind[zone.kind].push(armyStrength(state, g.army, null));
      }
      expect(byKind.start.length, label).toBeGreaterThan(0);
      expect(byKind.centre.length, label).toBeGreaterThan(0);
      expect(average(byKind.centre), label).toBeGreaterThan(average(byKind.start));
    }
  });

  it("dwellings: on L over seeds 1–3 every tier of every faction and every neutral creature has one", () => {
    for (const n of PLAYER_COUNTS) {
      const housed = new Set(
        sweep.filter((g) => g.options.size === "L" && g.options.players.length === n).flatMap((g) => g.state.objects.flatMap((o) => (o.kind === "dwelling" ? [o.creature] : []))),
      );
      for (const f of FACTION_IDS)
        for (const tier of TIERS) {
          const base = FACTIONS[f].creatures[tier]?.base;
          expect(base && housed.has(base), `${n}p ${f} tier ${tier}`).toBe(true);
        }
      for (const id of Object.keys(CREATURES).filter((c) => CREATURES[c].faction === "neutral" && !CREATURES[c].summonOnly)) expect(housed.has(id), `${n}p ${id}`).toBe(true);
    }
  });

  it("is deterministic: the same options give the same state", () => {
    for (const size of SIZES) {
      const opts = options(size, 3, 2);
      expect(JSON.stringify(generateGame(opts))).toBe(JSON.stringify(generateGame(opts)));
    }
  });

  it("puts stalagmites only on sand, the ground of their colour, and as the rarest sand relief", () => {
    let stalagmites = 0;
    let sandRelief = 0;
    for (const { label, state } of sweep) {
      const { width, tiles } = state.map;
      for (const o of state.objects) {
        if (o.kind !== "obstacle" || !(o.w || o.h)) continue;
        const terrain = tiles[o.y * width + o.x].terrain;
        if (o.sprites[0] === "stalagmites") expect(terrain, `${label}: stalagmites at ${o.x},${o.y}`).toBe("sand");
        if (terrain !== "sand") continue;
        sandRelief++;
        if (o.sprites[0] === "stalagmites") stalagmites++;
      }
    }
    expect(sandRelief).toBeGreaterThan(0);
    expect(stalagmites / sandRelief, "share of stalagmites among sand relief").toBeLessThan(0.35);
  });

  it("generates an L map within 5 s", () => {
    const start = performance.now();
    generateGame(options("L", 4, 9));
    expect(performance.now() - start).toBeLessThan(5000); // brief: docs/mechanics/map-generator.md#tests
  });
});

describe("home mines: a sawmill and an ore pit near every town (S/M/L × 2–4 seats × seeds 1–15, on L 1–5)", () => {
  // brief: docs/mechanics/map-generator.md#tests — limits of the walk, the day's walk, the players' difference and the dry land.
  const MAX_WALK = 430;
  const DAY = 1300;
  const MAX_DIFFERENCE = 1.5;
  const DRY_RADIUS = 7;

  interface HomeTown {
    label: string;
    town: TownObject;
    mines: { resource: string; mine: MineObject | undefined; walk: number; guarded: boolean }[];
    /** Gate to one mine and on to the other, in the better order. */
    both: number;
  }
  interface HomeMap {
    label: string;
    state: GameState;
    options: MapGenOptions;
    towns: HomeTown[];
  }

  /** The stack beside a sawmill or an ore pit: its own guard. */
  const guardsHomeMine = (state: GameState, s: Point) =>
    state.objects.some((o) => o.kind === "mine" && (o.resource === "wood" || o.resource === "ore") && Math.max(Math.abs(s.x - o.x), Math.abs(s.y - o.y)) <= 1);

  /** The walk the game itself would plan between two tiles with every wandering stack in place but the beaten guards of the home mines. */
  function walker(state: GameState): (from: Point, to: Point) => { cost: number; guarded: boolean } {
    const free = structuredClone(state);
    free.heroes = []; // a hero at its gate would block the tile for others
    free.objects = free.objects.filter((o) => o.kind !== "monster" || !guardsHomeMine(state, o));
    const { occ } = createWorld(free);
    return (from, to) => {
      const path = findPath(state.map, occ, { ...state.heroes[0], x: from.x, y: from.y }, to);
      if (!path) return { cost: Infinity, guarded: false };
      let cost = 0;
      let prev = from;
      for (const step of path) {
        cost += stepCost(state.map, prev, step);
        prev = step;
      }
      return { cost, guarded: path.some((s) => occ.guard[s.y * state.map.width + s.x] !== -1) };
    };
  }

  function homeMap(opts: MapGenOptions): HomeMap {
    const label = `${opts.size}/${opts.players.length}p/seed ${opts.seed}`;
    const state = generateGame(opts);
    const { tileZone, width } = zoneLayout(opts);
    const zoneOf = (o: Point) => tileZone[o.y * width + o.x];
    const walk = walker(state);
    const towns = state.objects.filter((o): o is TownObject => o.kind === "town").map((town) => {
      const gate = { x: town.x, y: town.y + 1 };
      const mines = ["wood", "ore"].map((resource) => {
        const mine = state.objects.find((o): o is MineObject => o.kind === "mine" && o.resource === resource && zoneOf(o) === zoneOf(town));
        const { cost, guarded } = mine ? walk(gate, mine) : { cost: Infinity, guarded: false };
        return { resource, mine, walk: cost, guarded };
      });
      const [a, b] = mines;
      const both = a.mine && b.mine ? Math.min(a.walk + walk(a.mine, b.mine).cost, b.walk + walk(b.mine, a.mine).cost) : Infinity;
      return { label: `${label} ${town.name} (${town.owner === null ? "neutral" : `player ${town.owner}`})`, town, mines, both };
    });
    return { label, state, options: opts, towns };
  }

  const maps: HomeMap[] = [];
  for (const size of SIZES) for (const n of PLAYER_COUNTS) for (let seed = 1; seed <= (size === "L" ? 5 : 15); seed++) maps.push(homeMap(options(size, n, seed)));
  const towns = maps.flatMap((m) => m.towns);

  it("every town, owned or neutral, has both in its own zone, one of each; the centre has neither", () => {
    for (const { label, mines } of towns) for (const m of mines) expect(m.mine, `${label}: ${m.resource}`).toBeDefined();
    for (const { label, state, options: opts, towns: own } of maps) {
      const { zones, tileZone, width } = zoneLayout(opts);
      const home = state.objects.filter((o): o is MineObject => o.kind === "mine" && (o.resource === "wood" || o.resource === "ore"));
      expect(home, label).toHaveLength(own.length * 2);
      expect(home.filter((o) => zones[tileZone[o.y * width + o.x]].kind === "centre"), label).toEqual([]);
    }
  });

  it("each is a short walk from the gate, with no wandering stack in reach of the way", () => {
    for (const { label, mines } of towns)
      for (const m of mines) {
        expect(m.walk, `${label}: ${m.resource}`).toBeLessThanOrEqual(MAX_WALK);
        expect(m.guarded, `${label}: ${m.resource} way is guarded`).toBe(false);
      }
  });

  it("the slowest hero walks to both in one day", () => {
    for (const { label, both } of towns) expect(both, label).toBeLessThanOrEqual(DAY);
  });

  it("every player sees both on day 1", () => {
    for (const { state, towns: own } of maps)
      for (const { label, town, mines } of own) {
        if (town.owner === null) continue;
        for (const m of mines) expect(isExplored(state.map, state.players[town.owner], m.mine!.x, m.mine!.y), `${label}: ${m.resource}`).toBe(true);
      }
  });

  it("the players of a map walk about equally far", () => {
    for (const { label, towns: own } of maps) {
      const walks = own.filter((t) => t.town.owner !== null).map((t) => t.mines[0].walk + t.mines[1].walk);
      expect(Math.max(...walks) / Math.min(...walks), `${label}: ${walks.join(", ")}`).toBeLessThanOrEqual(MAX_DIFFERENCE);
    }
  });

  it("its own guard and no other wandering stack stands next to a home mine", () => {
    for (const { state, towns: own } of maps) {
      const stacks = state.objects.filter((o) => o.kind === "monster");
      for (const { label, mines } of own)
        for (const { resource, mine } of mines) {
          const beside = stacks.filter((s) => Math.max(Math.abs(s.x - mine!.x), Math.abs(s.y - mine!.y)) <= 1);
          expect(beside.map((s) => s.kind === "monster" && [s.disposition, s.neverFlees]), `${label}: ${resource}`).toEqual([["savage", true]]);
        }
    }
  });

  it("no water lies in a town's sight circle", () => {
    for (const { state, towns: own } of maps) {
      const { width, height, tiles } = state.map;
      for (const { label, town } of own) {
        let water = 0;
        for (let y = Math.max(0, town.y - DRY_RADIUS); y <= Math.min(height - 1, town.y + DRY_RADIUS); y++)
          for (let x = Math.max(0, town.x - DRY_RADIUS); x <= Math.min(width - 1, town.x + DRY_RADIUS); x++)
            if ((x - town.x) ** 2 + (y - town.y) ** 2 <= DRY_RADIUS ** 2 + DRY_RADIUS && tiles[y * width + x].terrain === "water") water++;
        expect(water, label).toBe(0);
      }
    }
  });

  it("the passages between zones keep their guards", () => {
    // Passage guards on these same maps before every town got home mines. Roads run a little differently since, so
    // one size and player count may lose a few; all the maps together may not.
    const before: Record<string, number> = { S2: 69, S3: 96, S4: 114, M2: 105, M3: 118, M4: 138, L2: 40, L3: 44, L4: 49 };
    const now: Record<string, number> = {};
    for (const { label, state, options: opts } of maps) {
      // Passage guards are placed before every mine, so their ids come first.
      const firstMine = Math.min(...state.objects.filter((o) => o.kind === "mine").map((o) => o.id));
      const passageGuards = state.objects.filter((o) => o.kind === "monster" && o.id < firstMine).length;
      const ring = zoneLayout(opts).zones.filter((z) => z.kind !== "centre").length;
      expect(passageGuards, label).toBeGreaterThanOrEqual(ring); // two connections per ring zone: at least half are guarded
      const group = `${opts.size}${opts.players.length}`;
      now[group] = (now[group] ?? 0) + passageGuards;
    }
    const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
    for (const group of Object.keys(before)) expect(now[group], group).toBeGreaterThanOrEqual(before[group] * 0.95);
    expect(sum(now)).toBeGreaterThanOrEqual(sum(before));
  });
});

describe("players of the generator options", () => {
  const base = options("S", 2, 1);
  it("rejects two humans, 1 or 5 players and a duplicate colour, and accepts zero humans", () => {
    expect(() => generateGame({ ...base, players: seats(2).map((p) => ({ ...p, isHuman: true })) })).toThrow(/human/);
    expect(() => generateGame({ ...base, players: seats(1) })).toThrow(/2 to 4 players/);
    expect(() => generateGame({ ...base, players: seats(5) })).toThrow(/2 to 4 players/);
    expect(() => generateGame({ ...base, players: seats(2).map((p) => ({ ...p, color: "blue" })) })).toThrow(/colour/);
    expect(() => generateGame({ ...base, players: seats(2).map((p) => ({ ...p, faction: "noSuchFaction" })) })).toThrow(/faction/);
    const ai = generateGame({ ...base, players: seats(3).map((p) => ({ ...p, isHuman: false })) });
    expect(ai.players.filter((p) => p.isHuman)).toHaveLength(0);
    expect(ai.heroes).toHaveLength(3);
  });

  it("rejects a starting hero of another faction and starts a player with the hero given", () => {
    const [first, second] = FACTION_IDS;
    const firstHeroes = Object.keys(HEROES).filter((id) => HEROES[id].faction === first);
    const secondHero = Object.keys(HEROES).find((id) => HEROES[id].faction === second)!;
    expect(() => generateGame({ ...base, players: [{ ...seats(2)[0], heroDefId: secondHero }, seats(2)[1]] })).toThrow(/not a hero of faction/);
    const chosen = firstHeroes[firstHeroes.length - 1];
    const state = generateGame({ ...base, players: [{ ...seats(2)[0], heroDefId: chosen }, { ...seats(2)[1], heroDefId: secondHero }] });
    expect(state.heroes.find((h) => h.owner === 0)!.defId).toBe(chosen);
    expect(state.heroes.find((h) => h.owner === 1)!.defId).toBe(secondHero);
    expect(state.heroPool.some((e) => e.defId === chosen || e.defId === secondHero)).toBe(false);
  });
});

describe("placement pools", () => {
  it("content reachable: the pools cover every artifact and every neutral creature with positive weights, no summoned creature", () => {
    const table = ARTIFACTS as Record<string, { class: string; parts?: string[] }>;
    const pooled = ARTIFACT_CLASSES.flatMap((cls) => artifactPlacementPool(cls));
    expect(pooled.every((e) => e.weight > 0)).toBe(true);
    // brief: docs/mechanics/map-artifacts.md#what-we-adopt — combinations are not placed whole, their parts are.
    const combinations = Object.keys(table).filter((id) => table[id].parts?.length);
    const expected = Object.keys(table).filter((id) => id !== "spellbook" && !combinations.includes(id));
    expect(pooled.map((e) => e.id).sort()).toEqual(expected.sort());
    for (const c of combinations) for (const part of table[c].parts!) expect(pooled.some((e) => e.id === part), part).toBe(true);
    const placed = new Set(
      sweep.flatMap(({ state }) => state.objects.flatMap((o) => (o.kind === "artifact" ? [o.artifact] : o.kind === "chest" && o.artifact ? [o.artifact] : []))),
    );
    for (const cls of ARTIFACT_CLASSES) expect([...placed].some((id) => table[id].class === cls), cls).toBe(true);

    const dwellings = dwellingPool();
    expect(dwellings.every((e) => e.weight > 0)).toBe(true);
    for (const id of Object.keys(CREATURES).filter((c) => CREATURES[c].faction === "neutral" && !CREATURES[c].summonOnly)) {
      expect(guardPool(CREATURES[id].tier as Tier).find((e) => e.id === id)?.weight ?? 0, id).toBeGreaterThan(0);
      expect(dwellings.find((e) => e.id === id)?.weight ?? 0, id).toBeGreaterThan(0);
    }
    const guardIds = TIERS.flatMap((t) => guardPool(t));
    expect(guardIds.every((e) => e.weight > 0)).toBe(true);
    expect([...guardIds, ...dwellings].filter((e) => CREATURES[e.id].summonOnly)).toEqual([]);
    // Every variant of an upgrade stands guard as often as its sibling; a map dwelling gives basic creatures alone.
    const variants = Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((line) => stageForms(line, 1)));
    expect(variants.map((id) => guardIds.find((e) => e.id === id)?.weight)).toEqual(variants.map(() => 1));
    expect(dwellings.filter((e) => variants.includes(e.id))).toEqual([]);
  });
});

it("the guild a faction starts with has its shelves filled in a new game", () => {
  // No faction starts with a guild; for this test the first one does. Five spells of the first level (docs/mechanics/mage-guild.md#formula).
  const start = FACTIONS[FACTION_IDS[0]].startingBuildings;
  start.push("mageGuild1");
  try {
    const town = generateGame(options("S", 2, 1)).objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0)!;
    expect(town.guild.map((level) => new Set(level).size)).toEqual([5]);
  } finally {
    start.pop();
  }
});
