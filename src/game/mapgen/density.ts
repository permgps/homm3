// How much is met on a map: the finished map of the density that is drawn from the seed's stream, thinned out or filled
// up to the chosen one by a stream of its own. Towns, mines, roads, ground, woods and the promised objects stay as they
// are at every level. docs/mechanics/map-generator.md#density-of-the-map
import { DIRS8, createRng, inBounds, shuffle, tileIndex, type GameState, type MapDensity, type Point, type Rng } from "../core";
import { MAP_DENSITY, ZONE_TILES_PER_TREASURE_GROUP } from "../config";
import { footprint, tilesApart, townGates } from "../world";
import { candidates, drawTreasure, type Placement, type TreasureGroup } from "./objects";
import { Builder } from "./scenery";

/** Mixed into the seed: the stream of the density is not the map's. */
const DENSITY_STREAM = 0x6d2b79f5;
/** An added thing takes the best of this many random places; with more of them a dense map becomes an even grid. */
const PLACES_TRIED = 4;
/** The tiles right around a square of nine, from its middle. */
const RING_OF_NINE: readonly Point[] = Array.from({ length: 25 }, (_, i) => ({ x: (i % 5) - 2, y: Math.floor(i / 5) - 2 })).filter((d) => Math.max(Math.abs(d.x), Math.abs(d.y)) === 2);
/** Tiles kept free of added things around the map's edge. */
const EDGE = 2;

/** Treasure groups of a zone with this much land, at `factor` times the number of the map drawn first. */
const groupsOf = (land: number, factor: number): number => Math.round((land / ZONE_TILES_PER_TREASURE_GROUP) * factor);

/** The builder that goes on with a finished map: it adds things only where they close nothing. */
class Filler extends Builder {
  private readonly fillRng: Rng;
  /** Tiles a hero walks through: reached from the start, no thing on them. */
  private readonly walk: Uint8Array;
  /** Of these the ones no stack stands on or holds: walked through without a battle. */
  private readonly free: Uint8Array;
  /** Tiles with a thing, a town, a mine or a stack. */
  private readonly things: Uint8Array;
  /** Tiles nothing may be put on, whatever is beside them. */
  private readonly shut: Uint8Array;
  /** Tiles no added stack may hold: roads and gates of towns. */
  private readonly quiet: Uint8Array;

  constructor(gen: Builder, state: GameState, start: Point, rng: Rng) {
    super(state.map, rng, gen.tileZone);
    this.fillRng = rng;
    this.objects = state.objects;
    this.nextId = state.nextId;
    this.continueFrom(gen, state.objects);
    this.walk = this.walkable(start);
    this.free = Uint8Array.from(this.walk);
    this.things = new Uint8Array(this.walk.length);
    this.shut = new Uint8Array(this.walk.length);
    this.quiet = Uint8Array.from(state.map.tiles, (t) => (t.road ? 1 : 0));
    for (const gate of townGates(state)) this.quiet[tileIndex(state.map, gate.x, gate.y)] = 1;
    for (const o of state.objects) {
      if (o.kind === "decor") this.shut[tileIndex(this.map, o.x, o.y)] = 1;
      if (o.kind === "decor" || o.kind === "obstacle") continue;
      const { blocked } = footprint(o);
      for (const p of [...blocked, { x: o.x, y: o.y }]) if (inBounds(this.map, p.x, p.y)) this.settle(p, o.kind === "monster");
    }
  }

  /** Something stands here from now on: a way ends at a thing; a stack is beaten, but holds the tiles around it. */
  private settle(p: Point, stack: boolean): void {
    const i = tileIndex(this.map, p.x, p.y);
    this.things[i] = 1;
    this.free[i] = 0;
    if (!stack) this.walk[i] = 0;
    else for (const n of this.around(p)) this.free[n] = 0;
  }

  override add<T extends Parameters<Builder["add"]>[0]>(obj: T): T & { id: number } {
    const full = super.add(obj) as T & { id: number };
    this.settle(obj, obj.kind === "monster");
    return full;
  }

  private around(p: Point): number[] {
    return DIRS8.flatMap((d) => (inBounds(this.map, p.x + d.x, p.y + d.y) ? [tileIndex(this.map, p.x + d.x, p.y + d.y)] : []));
  }

  /**
   * Whether no way of `ways` is closed when the square of `reach` tiles around `p` is no longer walked through: the
   * tiles right around the square stay joined to each other along it.
   */
  private closesNothing(p: Point, reach: 0 | 1, ways: Uint8Array): boolean {
    const ring = (reach ? RING_OF_NINE : DIRS8).filter((d) => inBounds(this.map, p.x + d.x, p.y + d.y) && ways[tileIndex(this.map, p.x + d.x, p.y + d.y)]);
    const joined = ring.slice(0, 1);
    const left = new Set(ring.slice(1));
    for (const at of joined) {
      for (const d of left) {
        if (tilesApart(at, d) > 1) continue;
        left.delete(d);
        joined.push(d);
      }
    }
    return left.size === 0;
  }

  /** Free land a hero can walk to, with nothing on it that is to stay clear. */
  private isOpen(i: number): boolean {
    return this.walk[i] === 1 && this.things[i] === 0 && this.shut[i] === 0 && this.isUntouched(i);
  }

  /** Where the guard of a thing on `target` may stand: beside nothing else, its nine tiles off the roads and the gates, no way without a battle closed by them. */
  private guardPlaces(target: Point): Point[] {
    const own = tileIndex(this.map, target.x, target.y);
    return DIRS8.map((d) => ({ x: target.x + d.x, y: target.y + d.y })).filter((p) => {
      if (!inBounds(this.map, p.x, p.y)) return false;
      const i = tileIndex(this.map, p.x, p.y);
      if (!this.isOpen(i) || this.quiet[i]) return false;
      return this.around(p).every((n) => this.quiet[n] === 0 && (n === own || this.things[n] === 0)) && this.closesNothing(p, 1, this.free);
    });
  }

  private fits(i: number, guarded: boolean): boolean {
    if (!this.isOpen(i) || this.quiet[i]) return false;
    const { width, height } = this.map;
    const p = { x: i % width, y: Math.floor(i / width) };
    if (p.x < EDGE || p.y < EDGE || p.x >= width - EDGE || p.y >= height - EDGE) return false;
    if (!this.around(p).every((n) => this.things[n] === 0) || !this.closesNothing(p, 0, this.walk)) return false;
    return guarded ? this.guardPlaces(p).length > 0 : this.closesNothing(p, 0, this.free);
  }

  /** A place for a thing in the zone, with room for its guard when it is to have one; null in a full zone. */
  findPlace(zone: number, guarded: boolean): Point | null {
    return this.farthest(zone, this.tilesOf(zone).filter((i) => this.fits(i, guarded)), PLACES_TRIED);
  }

  override findBeside(target: Point): Point | null {
    const places = this.guardPlaces(target);
    return places.length > 0 ? places[Math.floor(this.fillRng() * places.length)] : null;
  }
}

/** Takes treasure groups away, each with the guard it brought, until `factor` times the drawn number of each zone is left. */
function thin(state: GameState, groups: readonly TreasureGroup[], factor: number, rng: Rng): void {
  const mines = state.objects.filter((o) => o.kind === "mine");
  const gone = new Set<number>();
  for (const zone of new Set(groups.map((g) => g.zone))) {
    const own = shuffle(rng, groups.filter((g) => g.zone === zone));
    for (const group of own.slice(Math.round(own.length * factor))) for (const id of group.ids) gone.add(id);
  }
  // The guard of a mine stays, and the last chest with an artifact does.
  for (const o of state.objects) if (o.kind === "monster" && mines.some((m) => tilesApart(m, o) === 1)) gone.delete(o.id);
  const prizes = state.objects.filter((o) => o.kind === "chest" && o.artifact !== undefined);
  if (prizes.every((o) => gone.has(o.id))) gone.delete(prizes[0]?.id);
  state.objects = state.objects.filter((o) => !gone.has(o.id));
}

/** Adds the groups each zone lacks, zone by zone in turn; the rest of a full zone is left out. */
function fill(state: GameState, p: Placement, start: Point, factor: number, rng: Rng): void {
  const gen = new Filler(p.gen, state, start, rng);
  const filled: Placement = { ...p, gen, rng };
  /** Zones without a place left, by whether the thing needs room for a guard. */
  const full = new Set<string>();
  const open = p.plan.zones.map((z) => {
    const land = gen.landTiles(z.id);
    return { zone: z.id, missing: groupsOf(land, factor) - groupsOf(land, 1), all: candidates(filled, z.id) };
  });
  while (open.some((z) => z.missing > 0)) {
    for (const z of open) {
      if (z.missing-- <= 0) continue;
      const draw = drawTreasure(filled, z.zone, z.all);
      if (!draw) continue;
      const kind = `${z.zone}/${draw.guarded}`;
      const at = full.has(kind) ? null : gen.findPlace(z.zone, draw.guarded);
      if (at) draw.place(z.zone, at);
      else full.add(kind);
    }
  }
  state.objects = gen.objects;
  state.nextId = gen.nextId;
}

/**
 * Brings the finished map of a new game to its density. `p` is the placement the map was made with, `groups` its
 * treasure groups, `start` the gate everything is reached from. Mutates.
 */
export function applyDensity(state: GameState, p: Placement, groups: readonly TreasureGroup[], start: Point, density: MapDensity): void {
  const factor = MAP_DENSITY[density].treasure;
  if (factor === 1) return;
  const rng = createRng((state.seed ^ DENSITY_STREAM) >>> 0);
  if (factor < 1) thin(state, groups, factor, rng);
  else fill(state, p, start, factor, rng);
}
