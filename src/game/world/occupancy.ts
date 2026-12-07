// Derived per-tile data: what blocks movement, what can be visited, what is guarded.
// Rebuilt from GameState whenever objects or heroes change; never saved.
import { DIRS8, inBounds, tileAt, tileIndex, type GameState, type MapObject, type Point } from "../core";
import { TERRAIN } from "../content";

export const CELL_FREE = 0;
/** Cannot be entered at all. */
export const CELL_BLOCKED = 1;
/** Can be entered as the last step of a route; entering triggers a visit. */
export const CELL_VISIT = 2;
/** A creature stands here: can be targeted (attack) but never entered. */
export const CELL_MONSTER = 3;

export interface Occupancy {
  width: number;
  height: number;
  cell: Uint8Array;
  /** Object id occupying the tile (any kind except decor), or -1. */
  objectAt: Int32Array;
  /** Monster id whose zone of control covers the tile, or -1. */
  guard: Int32Array;
  /** Hero id standing on the tile, or -1. */
  heroAt: Int32Array;
}

export interface Footprint {
  blocked: Point[];
  visit: Point | null;
}

/** Tiles an object occupies, relative to the map. */
export function footprint(obj: MapObject): Footprint {
  const { x, y } = obj;
  switch (obj.kind) {
    case "town": {
      // 3 wide, 2 tall; the entrance is the bottom-middle tile.
      const blocked: Point[] = [];
      for (let dy = -1; dy <= 0; dy++)
        for (let dx = -1; dx <= 1; dx++) if (dx !== 0 || dy !== 0) blocked.push({ x: x + dx, y: y + dy });
      return { blocked, visit: { x, y } };
    }
    case "mine":
    case "pile":
    case "chest":
    case "campfire":
    case "dwelling":
    case "artifact":
      return { blocked: [], visit: { x, y } };
    case "monster":
      return { blocked: [], visit: null };
    case "obstacle": {
      const w = obj.w ?? 1;
      const h = obj.h ?? 1;
      const blocked: Point[] = [];
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) blocked.push({ x: x + dx, y: y - dy });
      return { blocked, visit: null };
    }
    case "decor":
      return { blocked: [], visit: null };
    case "visitable":
      // The hero steps onto the object's tile to visit it (MapObjectDef.blocksTile is false for every type).
      return { blocked: [], visit: { x, y } };
  }
}

export function buildOccupancy(state: GameState): Occupancy {
  const { map } = state;
  const n = map.width * map.height;
  const occ: Occupancy = {
    width: map.width,
    height: map.height,
    cell: new Uint8Array(n),
    objectAt: new Int32Array(n).fill(-1),
    guard: new Int32Array(n).fill(-1),
    heroAt: new Int32Array(n).fill(-1),
  };

  for (let i = 0; i < n; i++) {
    if (!TERRAIN[map.tiles[i].terrain].passable) occ.cell[i] = CELL_BLOCKED;
  }

  for (const obj of state.objects) {
    if (obj.kind === "decor") continue;
    const fp = footprint(obj);
    for (const p of fp.blocked) {
      if (!inBounds(map, p.x, p.y)) continue;
      const i = tileIndex(map, p.x, p.y);
      occ.cell[i] = CELL_BLOCKED;
      occ.objectAt[i] = obj.id;
    }
    if (fp.visit && inBounds(map, fp.visit.x, fp.visit.y)) {
      const i = tileIndex(map, fp.visit.x, fp.visit.y);
      occ.cell[i] = CELL_VISIT;
      occ.objectAt[i] = obj.id;
    }
    if (obj.kind === "monster") {
      const i = tileIndex(map, obj.x, obj.y);
      occ.cell[i] = CELL_MONSTER;
      occ.objectAt[i] = obj.id;
    }
  }

  // Zones of control are laid after all objects so they know what is blocked.
  for (const obj of state.objects) {
    if (obj.kind !== "monster") continue;
    for (const d of DIRS8) {
      const gx = obj.x + d.x;
      const gy = obj.y + d.y;
      if (!inBounds(map, gx, gy)) continue;
      const i = tileIndex(map, gx, gy);
      if (occ.cell[i] === CELL_FREE && TERRAIN[tileAt(map, gx, gy).terrain].passable) occ.guard[i] = obj.id;
    }
  }

  // A garrison hero is inside its town, off the map: it keeps the entrance as its
  // coordinates but leaves the tile free for a visiting hero (docs/mechanics/garrison.md#what-we-adopt).
  const inGarrison = new Set(state.objects.map((o) => (o.kind === "town" ? o.garrisonHeroId : null)));
  for (const hero of state.heroes) {
    if (inGarrison.has(hero.id)) continue;
    occ.heroAt[tileIndex(map, hero.x, hero.y)] = hero.id;
  }
  return occ;
}
