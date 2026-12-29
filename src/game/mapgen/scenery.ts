// The map builder that keeps track of what is taken while objects are placed,
// and the scenery it lays: roads by zone (cobblestone near towns, gravel on
// zone connections, dirt elsewhere), obstacles, decor, and the pass that cuts
// through obstacles until everything is reachable from every start.
// docs/mechanics/map-generator.md#what-we-adopt
import { DIRS8, fractalNoise, hash2, inBounds, pick, randInt, tileIndex, type GameMap, type MapObject, type Point, type RoadKind, type Rng, type TerrainId, type Tile } from "../core";
import { TERRAIN } from "../content";
import { DIAGONAL_FACTOR, ROAD_COST, TOWN_LAND_RADIUS, TOWN_ROAD_RADIUS } from "../config";
import { footprint, inSightCircle } from "../world";

type NewObject = MapObject extends infer O ? (O extends MapObject ? Omit<O, "id"> : never) : never;

/** Which roads a laid road is: a zone connection's (gravel away from towns) or a local one (dirt away from towns). */
export type RoadUse = "connection" | "local";

/** A way from a town's gate to a mine: its road tiles from the gate on, and the movement points the walk costs. */
export interface GateWay {
  tiles: number[];
  price: number;
}

/** Price of a straight and of a diagonal step on a road near a town, as the movement rule counts them. */
const TOWN_ROAD_STEP = ROAD_COST.cobblestone;
const TOWN_ROAD_DIAGONAL = Math.floor(ROAD_COST.cobblestone * DIAGONAL_FACTOR);

/** How far beyond TOWN_LAND_RADIUS the noise may push a lake's shore. */
const SHORE_BEND = 2.5;

const OBSTACLE_SPRITES: Record<TerrainId, string[][]> = {
  grass: [
    ["oak", "oak", "oak"],
    ["oak", "fir", "oak"],
    ["fir", "oak", "oak"],
    ["oak", "oak"],
    ["oak", "blossom", "oak"],
    ["fir", "fir", "oak"],
  ],
  dirt: [["autumn", "autumn", "oak"], ["boulder"], ["autumn", "oak", "autumn"], ["autumn", "autumn"]],
  sand: [["boulderSand"], ["cragSand"], ["boulderSand", "stonesSand"]],
  rough: [["crag"], ["boulder"], ["crag", "stones"], ["boulder", "stones"]],
  snow: [["firSnow", "firSnow", "firSnow"], ["firSnow", "firSnow"], ["boulderSnow"]],
  swamp: [["willow", "bush", "willow"], ["willow", "willow"], ["bush", "willow", "bush"]],
  water: [],
  lava: [["boulderLava"], ["boulderLava", "stonesLava"], ["stonesLava", "boulderLava"]],
  subterranean: [["boulderCave"], ["boulderCave", "stonesCave"], ["stonesCave", "stonesCave"]],
};

const DECOR_SPRITES: Record<TerrainId, string[]> = {
  grass: ["bush", "bush", "stump", "stones"],
  dirt: ["stump", "log", "stones", "bush"],
  sand: ["stonesSand", "stonesSand"],
  rough: ["stones", "stones", "stump"],
  snow: ["stones", "stump"],
  swamp: ["bush", "bush", "log"],
  water: [],
  lava: ["stonesLava"],
  subterranean: ["stonesCave", "stonesCave"],
};

/** Road kinds from the plainest to the best; a tile keeps the best kind laid on it. */
const ROAD_RANK: Record<RoadKind, number> = { dirt: 1, gravel: 2, cobblestone: 3 };

/** Object kinds that must be reachable from every start. */
const REACHABLE_KINDS = new Set<MapObject["kind"]>(["town", "mine", "pile", "chest", "campfire", "monster", "visitable", "dwelling", "artifact"]);

/** A binary min-heap of tile indices by cost (roads on big maps need it). */
class TileHeap {
  private items: number[] = [];
  private costs: number[] = [];
  get size(): number {
    return this.items.length;
  }
  push(item: number, cost: number): void {
    const items = this.items;
    const costs = this.costs;
    let i = items.length;
    items.push(item);
    costs.push(cost);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (costs[p] <= costs[i]) break;
      [items[p], items[i]] = [items[i], items[p]];
      [costs[p], costs[i]] = [costs[i], costs[p]];
      i = p;
    }
  }
  pop(): number {
    const items = this.items;
    const costs = this.costs;
    const top = items[0];
    const lastItem = items.pop()!;
    const lastCost = costs.pop()!;
    if (items.length > 0) {
      items[0] = lastItem;
      costs[0] = lastCost;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && costs[l] < costs[m]) m = l;
        if (r < items.length && costs[r] < costs[m]) m = r;
        if (m === i) break;
        [items[m], items[i]] = [items[i], items[m]];
        [costs[m], costs[i]] = [costs[i], costs[m]];
        i = m;
      }
    }
    return top;
  }
}

export class Builder {
  objects: MapObject[] = [];
  nextId = 1;
  readonly map: GameMap;
  /** Zone id of every tile (zones.ts). */
  readonly tileZone: readonly number[];
  /** Tiles of each zone, by zone id. */
  private zoneTiles: number[][] = [];
  /** Places of the objects placed in each zone (not scenery), by zone id: placement keeps away from them. */
  private zoneAnchors: Point[][] = [];
  /** Tiles that objects occupy (1) or that should stay clear (2). */
  private taken: Uint8Array;
  /** Tiles of the ways to home mines (1): no wandering stack stands on them or beside them. */
  private open: Uint8Array;
  /** Tiles reachable from the first start over passable terrain. */
  private reach: Uint8Array | null = null;
  private rng: Rng;

  constructor(map: GameMap, rng: Rng, tileZone: readonly number[]) {
    this.map = map;
    this.rng = rng;
    this.tileZone = tileZone;
    this.taken = new Uint8Array(map.width * map.height);
    this.open = new Uint8Array(map.width * map.height);
    tileZone.forEach((z, i) => {
      while (this.zoneTiles.length <= z) {
        this.zoneTiles.push([]);
        this.zoneAnchors.push([]);
      }
      this.zoneTiles[z].push(i);
    });
  }

  /** Goes on with the map another builder made: what it took and keeps clear, and the places of `objects` in the zones. */
  protected continueFrom(other: Builder, objects: readonly MapObject[]): void {
    this.taken = Uint8Array.from(other.taken);
    this.open = Uint8Array.from(other.open);
    for (const o of objects) if (o.kind !== "obstacle" && o.kind !== "decor") this.zoneAnchors[this.zoneAt(o.x, o.y)].push({ x: o.x, y: o.y });
  }

  /** Whether nothing was put on the tile and nothing asked to keep it clear. */
  protected isUntouched(i: number): boolean {
    return this.taken[i] === 0;
  }

  protected tilesOf(zone: number): readonly number[] {
    return this.zoneTiles[zone] ?? [];
  }

  /** The zone of a tile. */
  zoneAt(x: number, y: number): number {
    return this.tileZone[tileIndex(this.map, x, y)];
  }

  add<T extends NewObject>(obj: T): T & { id: number } {
    const full = { ...obj, id: this.nextId++ } as T & { id: number };
    this.objects.push(full as unknown as MapObject);
    const fp = footprint(full as unknown as MapObject);
    for (const p of [...fp.blocked, ...(fp.visit ? [fp.visit] : []), { x: full.x, y: full.y }]) this.take(p.x, p.y);
    if (obj.kind !== "obstacle" && obj.kind !== "decor" && inBounds(this.map, obj.x, obj.y)) this.zoneAnchors[this.zoneAt(obj.x, obj.y)].push({ x: obj.x, y: obj.y });
    return full;
  }

  /** Marks a tile taken (1) or to keep clear (2); a taken tile stays taken. */
  take(x: number, y: number, value = 1): void {
    if (inBounds(this.map, x, y)) {
      const i = tileIndex(this.map, x, y);
      if (this.taken[i] === 1 || value === 0) return;
      this.taken[i] = value;
    }
  }

  isLand(x: number, y: number): boolean {
    return inBounds(this.map, x, y) && TERRAIN[this.map.tiles[tileIndex(this.map, x, y)].terrain].passable;
  }

  isFree(x: number, y: number): boolean {
    if (!this.isLand(x, y)) return false;
    const i = tileIndex(this.map, x, y);
    if (this.taken[i] === 1) return false;
    if (this.reach && !this.reach[i]) return false;
    return true;
  }

  /** Free tile whose 8 neighbours hold no other object (keeps things readable). */
  private isRoomy(x: number, y: number, allowRoad: boolean): boolean {
    if (!this.isFree(x, y)) return false;
    const i = tileIndex(this.map, x, y);
    if (this.taken[i] !== 0) return false;
    if (!allowRoad && this.map.tiles[i].road) return false;
    if (x < 2 || y < 2 || x >= this.map.width - 2 || y >= this.map.height - 2) return false;
    for (const d of DIRS8) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (!inBounds(this.map, nx, ny)) return false;
      if (this.taken[tileIndex(this.map, nx, ny)] === 1) return false;
    }
    return true;
  }

  /** A good place for an object: roomy, with land below it (its approach). */
  private isSpot(x: number, y: number, allowRoad = false): boolean {
    return this.isRoomy(x, y, allowRoad) && this.isLand(x, y + 1);
  }

  /** A town site near `near` (within `maxR`) whose 5 × 5 block is land, else `near`. */
  findTownSpot(near: Point, maxR: number): Point {
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = near.x + dx;
          const y = near.y + dy;
          let ok = true;
          for (let yy = y - 2; yy <= y + 2 && ok; yy++) for (let xx = x - 2; xx <= x + 2 && ok; xx++) if (!this.isLand(xx, yy)) ok = false;
          if (ok) return { x, y };
        }
      }
    }
    return near; // prepareTownGround forces land anyway
  }

  /**
   * Dries the land within TOWN_LAND_RADIUS of a town: water becomes the commonest ground of the circle, and a
   * noise term bends the shore beyond it (docs/mechanics/map-generator.md#what-we-adopt).
   */
  private dryTownLand(at: Point, salt: number): void {
    const counts = new Map<TerrainId, number>();
    const water: Tile[] = [];
    const reach = Math.ceil(TOWN_LAND_RADIUS + SHORE_BEND);
    for (let y = at.y - reach; y <= at.y + reach; y++) {
      for (let x = at.x - reach; x <= at.x + reach; x++) {
        if (!inBounds(this.map, x, y)) continue;
        const tile = this.map.tiles[tileIndex(this.map, x, y)];
        const inside = inSightCircle(at, { x, y }, TOWN_LAND_RADIUS);
        if (tile.terrain !== "water") {
          if (inside) counts.set(tile.terrain, (counts.get(tile.terrain) ?? 0) + 1);
        } else if (inside || Math.hypot(x - at.x, y - at.y) <= TOWN_LAND_RADIUS + SHORE_BEND * fractalNoise(x, y, 3, salt + 37)) {
          water.push(tile);
        }
      }
    }
    let ground: TerrainId = "grass";
    let most = 0;
    for (const [terrain, n] of counts) if (n > most) [ground, most] = [terrain, n];
    for (const tile of water) tile.terrain = ground;
  }

  /** Dries the land around a town and flattens its own ground into grass, so it never sits in water or a swamp. */
  prepareTownGround(at: Point, salt: number): void {
    this.dryTownLand(at, salt);
    for (let y = at.y - 3; y <= at.y + 3; y++) {
      for (let x = at.x - 3; x <= at.x + 3; x++) {
        if (!inBounds(this.map, x, y)) continue;
        const t = this.map.tiles[tileIndex(this.map, x, y)];
        if (Math.abs(x - at.x) + Math.abs(y - at.y) <= 4) t.terrain = "grass";
        this.take(x, y, Math.abs(x - at.x) <= 2 && Math.abs(y - at.y) <= 2 ? 2 : 0);
      }
    }
  }

  /** A free spot at Chebyshev distance minR…maxR of `center`, drawn at random; only in `zone` when given. */
  findFreeNear(center: Point, minR: number, maxR: number, zone: number | null = null, allowRoad = false): Point | null {
    const candidates: Point[] = [];
    for (let y = center.y - maxR; y <= center.y + maxR; y++) {
      for (let x = center.x - maxR; x <= center.x + maxR; x++) {
        const d = Math.max(Math.abs(x - center.x), Math.abs(y - center.y));
        if (d < minR || d > maxR || !inBounds(this.map, x, y)) continue;
        if (zone !== null && this.zoneAt(x, y) !== zone) continue;
        if (this.isSpot(x, y, allowRoad)) candidates.push({ x, y });
      }
    }
    return candidates.length ? pick(this.rng, candidates) : null;
  }

  /**
   * A free spot of the zone as far as can be found from the objects already in it: the best of a few random
   * candidates by distance to the nearest of them (docs/mechanics/map-generator.md#what-we-adopt).
   */
  findFreeInZone(zone: number): Point | null {
    const width = this.map.width;
    return this.farthest(zone, this.tilesOf(zone).filter((i) => this.isSpot(i % width, Math.floor(i / width))), 24);
  }

  /** Of up to `tried` places drawn from `spots` the one farthest from the objects of the zone; null without a spot. */
  protected farthest(zone: number, spots: readonly number[], tried: number): Point | null {
    if (spots.length === 0) return null;
    const width = this.map.width;
    const anchors = this.zoneAnchors[zone];
    let best = -1;
    let bestD = -1;
    for (let k = 0; k < Math.min(tried, spots.length); k++) {
      const i = spots[Math.floor(this.rng() * spots.length)];
      const x = i % width;
      const y = Math.floor(i / width);
      let d = Infinity;
      for (const a of anchors) d = Math.min(d, Math.max(Math.abs(a.x - x), Math.abs(a.y - y)));
      if (d > bestD) [best, bestD] = [i, d];
    }
    return { x: best % width, y: Math.floor(best / width) };
  }

  /** A free spot next to `target` for its guard (8 neighbours, in random order), off the ways to home mines; or null. */
  findBeside(target: Point): Point | null {
    const dirs = [...DIRS8];
    for (let i = dirs.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
    }
    for (const d of dirs) {
      const p = { x: target.x + d.x, y: target.y + d.y };
      if (this.isFree(p.x, p.y) && !this.touchesOpenWay(p)) return p;
    }
    return null;
  }

  /** Whether a road may carry a guard on this tile: land, nothing on it, no town footprint next to it. */
  canGuardRoad(i: number): boolean {
    const x = i % this.map.width;
    const y = Math.floor(i / this.map.width);
    return this.isLand(x, y) && this.taken[i] === 0;
  }

  /** Land tiles of a zone that are passable. */
  landTiles(zone: number): number {
    let n = 0;
    const width = this.map.width;
    for (const i of this.zoneTiles[zone] ?? []) if (this.isLand(i % width, Math.floor(i / width))) n++;
    return n;
  }

  /**
   * Lays a road between two points (Dijkstra over terrain costs); water on the way becomes a causeway of dirt.
   * A tile within TOWN_ROAD_RADIUS of a town is cobblestone, else gravel on a connection road and dirt on a local
   * one; a tile keeps the best kind laid on it. Returns the path's tile indices from `a` to `b` ([] if none).
   */
  road(a: Point, b: Point, use: RoadUse): number[] {
    const { width, height, tiles } = this.map;
    const n = width * height;
    const cost = new Float64Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1);
    const start = tileIndex(this.map, a.x, a.y);
    const goal = tileIndex(this.map, b.x, b.y);
    const open = new TileHeap();
    cost[start] = 0;
    open.push(start, 0);
    while (open.size) {
      const cur = open.pop();
      if (cur === goal) break;
      const cx = cur % width;
      const cy = Math.floor(cur / width);
      for (const d of DIRS8) {
        const nx = cx + d.x;
        const ny = cy + d.y;
        if (!inBounds(this.map, nx, ny)) continue;
        const ni = ny * width + nx;
        if (this.taken[ni] === 1 && ni !== goal) continue;
        const t = tiles[ni];
        let c = t.road ? 30 : t.terrain === "water" ? 900 : TERRAIN[t.terrain].moveCost;
        if (d.x !== 0 && d.y !== 0) c *= 1.5; // prefer straight roads
        const next = cost[cur] + c;
        if (next < cost[ni]) {
          cost[ni] = next;
          came[ni] = cur;
          open.push(ni, next);
        }
      }
    }
    if (came[goal] === -1 && start !== goal) return [];
    const path: number[] = [];
    for (let i = goal; i !== -1; i = came[i]) {
      path.push(i);
      if (i === start) break;
    }
    path.reverse();
    this.layRoad(path, use);
    return path;
  }

  /** Lays a road on these tiles: water becomes dirt, a tile keeps the best kind laid on it. */
  private layRoad(path: readonly number[], use: RoadUse): void {
    const { width, tiles } = this.map;
    for (const i of path) {
      const t = tiles[i];
      if (t.terrain === "water") t.terrain = "dirt";
      const kind = this.roadKindAt(i % width, Math.floor(i / width), use);
      if (!t.road || ROAD_RANK[kind] > ROAD_RANK[t.road]) t.road = kind;
    }
  }

  /** Whether the tile is on a way to a home mine or beside one: a stack there would reach the way. */
  private touchesOpenWay(p: Point): boolean {
    if (this.open[tileIndex(this.map, p.x, p.y)]) return true;
    return DIRS8.some((d) => inBounds(this.map, p.x + d.x, p.y + d.y) && this.open[tileIndex(this.map, p.x + d.x, p.y + d.y)] === 1);
  }

  /**
   * Places for a home mine of `town` at Chebyshev distance minR…maxR, seen from it, each with the way that ends on
   * the tile below it: the way stays within TOWN_ROAD_RADIUS of the town on free land out of reach of every
   * wandering stack. Only places of `zone` when given. The price counts the way as a cobblestone road and the step
   * off it onto the mine at the ground's price, so it is what the walk costs at most once the road is laid
   * (docs/mechanics/map-generator.md#formula).
   */
  homeMineSpots(town: Point, minR: number, maxR: number, sight: number, zone: number | null): { at: Point; way: GateWay }[] {
    const { width, height, tiles } = this.map;
    const near = (x: number, y: number) => inBounds(this.map, x, y) && Math.max(Math.abs(x - town.x), Math.abs(y - town.y)) <= TOWN_ROAD_RADIUS;
    const stacks = new Uint8Array(width * height);
    for (const o of this.objects) {
      if (o.kind !== "monster") continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inBounds(this.map, o.x + dx, o.y + dy)) stacks[tileIndex(this.map, o.x + dx, o.y + dy)] = 1;
    }
    const n = width * height;
    const weight = new Float64Array(n).fill(Infinity);
    const price = new Float64Array(n);
    const came = new Int32Array(n).fill(-1);
    const gate = tileIndex(this.map, town.x, town.y + 1);
    const open = new TileHeap();
    weight[gate] = 0;
    open.push(gate, 0);
    while (open.size) {
      const cur = open.pop();
      for (const d of DIRS8) {
        const nx = (cur % width) + d.x;
        const ny = Math.floor(cur / width) + d.y;
        if (!near(nx, ny) || !this.isLand(nx, ny)) continue;
        const ni = ny * width + nx;
        if (this.taken[ni] === 1 || stacks[ni]) continue;
        const diagonal = d.x !== 0 && d.y !== 0;
        // Straight roads look better; a road already there is shared.
        const next = weight[cur] + (diagonal ? 1.5 : 1) * (tiles[ni].road ? 0.6 : 1);
        if (next >= weight[ni]) continue;
        weight[ni] = next;
        price[ni] = price[cur] + (diagonal ? TOWN_ROAD_DIAGONAL : TOWN_ROAD_STEP);
        came[ni] = cur;
        open.push(ni, next);
      }
    }
    const spots: { at: Point; way: GateWay }[] = [];
    for (let y = town.y - maxR; y <= town.y + maxR; y++) {
      for (let x = town.x - maxR; x <= town.x + maxR; x++) {
        if (Math.max(Math.abs(x - town.x), Math.abs(y - town.y)) < minR || !near(x, y + 1) || !inSightCircle(town, { x, y }, sight)) continue;
        if (!this.isSpot(x, y) || stacks[tileIndex(this.map, x, y)]) continue;
        if (zone !== null && this.zoneAt(x, y) !== zone) continue;
        const end = tileIndex(this.map, x, y + 1);
        if (weight[end] === Infinity) continue;
        const way: number[] = [];
        for (let i = end; i !== -1; i = came[i]) way.push(i);
        if (way.includes(tileIndex(this.map, x, y))) continue; // the road would run over the mine
        // The hero steps off the road onto the mine from whichever of its tiles is cheapest.
        let cheapest = Infinity;
        for (const i of way) {
          const dx = Math.abs((i % width) - x);
          const dy = Math.abs(Math.floor(i / width) - y);
          if (Math.max(dx, dy) !== 1) continue;
          const ground = TERRAIN[tiles[i].terrain].moveCost;
          cheapest = Math.min(cheapest, price[i] + (dx + dy === 2 ? Math.floor(ground * DIAGONAL_FACTOR) : ground));
        }
        spots.push({ at: { x, y }, way: { tiles: way.reverse(), price: cheapest } });
      }
    }
    return spots;
  }

  /** Lays the road to a home mine standing at `mine` and keeps it open: no stack in reach, other objects a tile away. */
  openWay(way: GateWay, mine: Point): void {
    const { width } = this.map;
    this.layRoad(way.tiles, "local");
    for (const i of [...way.tiles, tileIndex(this.map, mine.x, mine.y)]) {
      this.open[i] = 1;
      for (const d of DIRS8) this.take((i % width) + d.x, Math.floor(i / width) + d.y, 2);
    }
  }

  /** Cobblestone near a town; elsewhere gravel on a connection, dirt on a local road (docs/mechanics/map-generator.md#what-we-adopt). */
  private roadKindAt(x: number, y: number, use: RoadUse): RoadKind {
    const nearTown = this.objects.some((o) => o.kind === "town" && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) <= TOWN_ROAD_RADIUS);
    if (nearTown) return "cobblestone";
    return use === "connection" ? "gravel" : "dirt";
  }

  /** Marks the land reachable from `from` over passable terrain; objects are placed only there. */
  computeReach(from: Point): void {
    const { width, height } = this.map;
    const reach = new Uint8Array(width * height);
    const queue = [tileIndex(this.map, from.x, from.y)];
    reach[queue[0]] = 1;
    while (queue.length) {
      const cur = queue.pop()!;
      const cx = cur % width;
      const cy = Math.floor(cur / width);
      for (const d of DIRS8) {
        const nx = cx + d.x;
        const ny = cy + d.y;
        if (!this.isLand(nx, ny)) continue;
        const ni = ny * width + nx;
        if (reach[ni]) continue;
        reach[ni] = 1;
        queue.push(ni);
      }
    }
    this.reach = reach;
  }

  /** Footprint (bottom-left at x, y) on one terrain, plus a ring of free, roadless land. */
  fitsRelief(x: number, y: number, w: number, h: number, terrain: TerrainId): boolean {
    for (let dy = -1; dy <= h; dy++)
      for (let dx = -1; dx <= w; dx++) {
        const tx = x + dx;
        const ty = y - dy;
        if (!inBounds(this.map, tx, ty)) return false;
        const i = tileIndex(this.map, tx, ty);
        const t = this.map.tiles[i];
        const inside = dx >= 0 && dx < w && dy >= 0 && dy < h;
        if (this.taken[i] !== 0 || t.road) return false;
        if (inside && t.terrain !== terrain) return false;
      }
    return true;
  }

  /** A random integer in min…max from the builder's stream. */
  randInt(min: number, max: number): number {
    return randInt(this.rng, min, max);
  }

  placeObstacles(salt: number): void {
    const { width, height, tiles } = this.map;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const t = tiles[i];
        if (t.road || this.taken[i] !== 0 || !TERRAIN[t.terrain].passable) continue;
        const density = fractalNoise(x, y, 6, salt + 7);
        const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
        if (density < 0.6 && !(edge && density > 0.35)) continue;
        if (!this.reach?.[i] && !edge && density < 0.66) continue;
        const sets = OBSTACLE_SPRITES[t.terrain];
        if (!sets.length) continue;
        const sprites = sets[Math.floor(hash2(x, y, salt + 11) * sets.length)];
        this.add({ kind: "obstacle", x, y, sprites });
      }
    }
  }

  placeDecor(salt: number): void {
    const { width, height, tiles } = this.map;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const t = tiles[i];
        if (t.road || this.taken[i] !== 0 || hash2(x, y, salt + 13) > 0.06) continue;
        const options = DECOR_SPRITES[t.terrain];
        if (!options.length) continue;
        this.objects.push({
          id: this.nextId++,
          kind: "decor",
          x,
          y,
          sprite: options[Math.floor(hash2(x, y, salt + 17) * options.length)],
        });
      }
    }
  }

  /**
   * Obstacles are placed blindly, so they may wall something off. While an object a hero must reach cannot be
   * reached from `from` (wandering stacks count as passable), cut a path through the obstacles to it.
   */
  ensureReachable(from: Point): void {
    for (let pass = 0; pass < 50; pass++) {
      const reach = this.walkable(from);
      const stuck = this.objects.filter((o) => REACHABLE_KINDS.has(o.kind) && reach[tileIndex(this.map, o.x, o.y)] !== 1);
      if (stuck.length === 0) return;
      for (const o of stuck) this.carveTo(reach, o);
    }
  }

  /** Visit tiles of the objects a hero stops at (not wandering stacks): reached, never walked through. */
  private stopGrid(): Uint8Array {
    const stops = new Uint8Array(this.map.width * this.map.height);
    for (const o of this.objects) {
      if (o.kind === "monster") continue;
      const visit = footprint(o).visit;
      if (visit && inBounds(this.map, visit.x, visit.y)) stops[tileIndex(this.map, visit.x, visit.y)] = 1;
    }
    return stops;
  }

  /**
   * Tiles a hero could reach from `from`: impassable terrain and object footprints block, an object's visit tile
   * is reached but not walked through, wandering stacks do not block.
   */
  walkable(from: Point): Uint8Array {
    const { width } = this.map;
    const blocked = this.blockedGrid();
    const stops = this.stopGrid();
    const seen = new Uint8Array(blocked.length);
    const queue = [tileIndex(this.map, from.x, from.y)];
    seen[queue[0]] = 1;
    while (queue.length) {
      const cur = queue.pop()!;
      for (const d of DIRS8) {
        const nx = (cur % width) + d.x;
        const ny = Math.floor(cur / width) + d.y;
        if (!inBounds(this.map, nx, ny)) continue;
        const ni = ny * width + nx;
        if (seen[ni] || blocked[ni]) continue;
        seen[ni] = 1;
        if (!stops[ni]) queue.push(ni);
      }
    }
    return seen;
  }

  private blockedGrid(includeObstacles = true): Uint8Array {
    const { width, height } = this.map;
    const blocked = new Uint8Array(width * height);
    for (let i = 0; i < blocked.length; i++) if (!TERRAIN[this.map.tiles[i].terrain].passable) blocked[i] = 1;
    for (const o of this.objects) {
      if (o.kind === "decor" || o.kind === "monster" || (o.kind === "obstacle" && !includeObstacles)) continue;
      for (const p of footprint(o).blocked) if (inBounds(this.map, p.x, p.y)) blocked[tileIndex(this.map, p.x, p.y)] = 1;
    }
    return blocked;
  }

  /** BFS through obstacles from the object to the reachable area; removes the obstacles on the way. */
  private carveTo(reach: Uint8Array, target: MapObject): void {
    const { width } = this.map;
    const hard = this.blockedGrid(false);
    const stops = this.stopGrid();
    const start = tileIndex(this.map, target.x, target.y);
    const came = new Int32Array(reach.length).fill(-2);
    came[start] = -1;
    const queue = [start];
    let head = 0;
    let found = -1;
    while (head < queue.length && found < 0) {
      const cur = queue[head++];
      for (const d of DIRS8) {
        const nx = (cur % width) + d.x;
        const ny = Math.floor(cur / width) + d.y;
        if (!this.isLand(nx, ny)) continue;
        const ni = ny * width + nx;
        if (came[ni] !== -2 || hard[ni] || stops[ni]) continue;
        came[ni] = cur;
        if (reach[ni]) {
          found = ni;
          break;
        }
        queue.push(ni);
      }
    }
    if (found < 0) {
      // Truly isolated (does not happen: objects stand on land joined to the starts): drop the object.
      this.objects = this.objects.filter((o) => o !== target);
      return;
    }
    const clear = new Set<number>([start]);
    for (let i = came[found]; i !== -1; i = came[i]) clear.add(i);
    this.objects = this.objects.filter((o) => !(o.kind === "obstacle" && footprint(o).blocked.some((p) => clear.has(tileIndex(this.map, p.x, p.y)))));
  }
}
