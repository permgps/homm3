// Zone layout of a generated map: one start zone per player and the
// intermediate (neutral-town) zones on a ring around one centre zone, each tile
// given to its nearest zone site, and the connections between zones.
// docs/mechanics/map-generator.md#what-we-adopt
import { fractalNoise, type Point } from "../core";
import { FACTIONS } from "../content";
import { MAP_SIZE_TILES, NEUTRAL_TOWN_ZONES_EXTRA, ZONE_BORDER_NOISE, ZONE_RING_RADIUS } from "../config";
import type { MapGenOptions } from "./generate";

/** The three kinds of zone, from the weakest guards to the strongest. */
export type ZoneKind = "start" | "intermediate" | "centre";

/** Zone kinds in order of guard strength (start < intermediate < centre). */
export const ZONE_KINDS: readonly ZoneKind[] = ["start", "intermediate", "centre"];

/**
 * Zones of a map made from these options: `owner` is the player index of a start zone (null otherwise), and
 * `tileZone[y * width + x]` the zone id of that tile. Not persisted: rebuilt from the options when needed.
 */
export interface ZoneLayout {
  width: number;
  height: number;
  zones: { id: number; kind: ZoneKind; owner: number | null }[];
  tileZone: number[];
}

/** The layout with what the generator needs besides: each zone's site and the zone pairs that are connected. */
export interface ZonePlan extends ZoneLayout {
  /** Site (the town's place, or the centre) of each zone, by zone id. */
  sites: Point[];
  /** Connected zone pairs [a, b]. */
  connections: [number, number][];
}

/** The ring slots that hold start zones: spread evenly over the ring, the first at slot 0. */
function startSlots(players: number, slots: number): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < players; i++) out.add(Math.round((i * slots) / players) % slots);
  return out;
}

/**
 * The zone plan of a map: ring zones (ids in ring order, start zones owned by players 0, 1, … in order) and the
 * centre zone (the last id); tiles go to the nearest site, with a noise term so borders bend. Pure and
 * deterministic from the options.
 */
export function zonePlan(options: MapGenOptions): ZonePlan {
  const side = MAP_SIZE_TILES[options.size];
  const width = side;
  const height = side;
  const players = options.players.length;
  const intermediates = Math.max(Object.keys(FACTIONS).length, 2) + NEUTRAL_TOWN_ZONES_EXTRA[options.size];
  const slots = players + intermediates;
  const starts = startSlots(players, slots);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const radius = ZONE_RING_RADIUS * side;

  const zones: ZoneLayout["zones"] = [];
  const sites: Point[] = [];
  let nextOwner = 0;
  for (let j = 0; j < slots; j++) {
    // From the bottom-left corner around the ring (screen y grows downward).
    const angle = ((135 + (j * 360) / slots) * Math.PI) / 180;
    sites.push({ x: Math.round(cx + radius * Math.cos(angle)), y: Math.round(cy + radius * Math.sin(angle)) });
    const start = starts.has(j);
    zones.push({ id: j, kind: start ? "start" : "intermediate", owner: start ? nextOwner++ : null });
  }
  const centre = slots;
  sites.push({ x: Math.round(cx), y: Math.round(cy) });
  zones.push({ id: centre, kind: "centre", owner: null });

  const salt = (options.seed >>> 0) % 100000;
  const amplitude = ZONE_BORDER_NOISE * side;
  const tileZone = new Array<number>(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let best = 0;
      let bestD = Infinity;
      for (let z = 0; z < sites.length; z++) {
        const d = Math.hypot(x - sites[z].x, y - sites[z].y) + amplitude * (fractalNoise(x, y, 6, salt + 31 + z * 7) - 0.5);
        if (d < bestD) [best, bestD] = [z, d];
      }
      tileZone[y * width + x] = best;
    }
  }

  const connections: [number, number][] = [];
  for (let j = 0; j < slots; j++) connections.push([j, (j + 1) % slots]);
  for (let j = 0; j < slots; j++) connections.push([j, centre]);
  return { width, height, zones, tileZone, sites, connections };
}

/** The zones of the map these options make, and the zone of every tile. Pure and deterministic. */
export function zoneLayout(options: MapGenOptions): ZoneLayout {
  const { width, height, zones, tileZone } = zonePlan(options);
  return { width, height, zones, tileZone };
}
