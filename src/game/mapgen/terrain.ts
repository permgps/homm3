// Terrain and big relief of a generated map: noise-shaped terrain bands and
// mountains, hills and craters on open ground of one terrain.
import { DIRS8, fractalNoise, hash2, shuffle, type Point, type Rng, type TerrainId, type Tile } from "../core";
import { RELIEF } from "../content";
import type { Builder } from "./scenery";

/** The terrain of every tile: water, sand coasts, snow in the north, lava, caverns, rough, swamp, dirt, grass. */
export function generateTerrain(width: number, height: number, salt: number): Tile[] {
  const terrain: TerrainId[] = new Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const e = fractalNoise(x, y, 13, salt + 1);
      const m = fractalNoise(x, y, 9, salt + 2);
      const lat = y / height + (fractalNoise(x, y, 11, salt + 3) - 0.5) * 0.35;
      let t: TerrainId = "grass";
      if (e < 0.3) t = "water";
      else if (e < 0.335) t = "sand";
      else if (lat < 0.2) t = "snow";
      else if (e > 0.7 && lat > 0.55 && m < 0.45) t = "lava";
      else if (e > 0.7 && m > 0.6) t = "subterranean";
      else if (e > 0.7) t = "rough";
      else if (lat > 0.82 && m < 0.4) t = "sand";
      else if (m > 0.68 && e < 0.55) t = "swamp";
      else if (m < 0.33) t = "dirt";
      terrain[y * width + x] = t;
    }
  }
  // One majority pass removes single-tile specks.
  const smoothed = terrain.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const counts = new Map<TerrainId, number>();
      for (const d of DIRS8) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const t = terrain[ny * width + nx];
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      const own = terrain[y * width + x];
      if ((counts.get(own) ?? 0) <= 1) {
        let best = own;
        let bestN = 0;
        for (const [t, n] of counts) if (n > bestN) [best, bestN] = [t, n];
        smoothed[y * width + x] = best;
      }
    }
  }
  return smoothed.map((t, i) => ({
    terrain: t,
    road: null,
    variant: hash2(i % width, Math.floor(i / width), salt + 9) < 0.5 ? 0 : 1,
  }));
}

/**
 * Big relief by terrain, as in genre maps: green mountains and hills in the
 * meadows, snowy ranges in the north, mesas in the desert, volcanoes and fire
 * craters on lava. Stalagmites are sandstone pillars: they stand only on sand,
 * whose colour they share, and rarely (RELIEF_KEEP); on the dark cavern ground
 * they looked out of place. Repeats weight the choice.
 */
const RELIEF_BY_TERRAIN: Record<TerrainId, string[]> = {
  grass: ["mountain", "hills", "mountain", "peak"],
  dirt: ["hills", "peak", "crater"],
  sand: ["mesa", "mesa", "crater", "mesa", "stalagmites"],
  rough: ["peak", "mountain", "crater", "peak"],
  snow: ["snowMountain", "snowPeak", "snowMountain"],
  swamp: [],
  water: [],
  lava: ["volcano", "lavaCrater", "volcano"],
  subterranean: ["crater"],
};

/**
 * Share of the spots where a picked relief kind is really placed (default 1). A small kind fits where the big
 * ones do not, so its pick weight alone would not keep it rare.
 */
const RELIEF_KEEP: Record<string, number> = { stalagmites: 0.25 };

/**
 * Mountains, hills and craters: big impassable relief on open ground of one
 * terrain, with a clear ring around it so roads and objects stay reachable.
 */
export function placeRelief(gen: Builder, rng: Rng, salt: number): void {
  const { width, height, tiles } = gen.map;
  const spots: Point[] = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) spots.push({ x, y });
  for (const { x, y } of shuffle(rng, spots)) {
    const terrain = tiles[y * width + x].terrain;
    const kinds = RELIEF_BY_TERRAIN[terrain];
    if (!kinds.length || fractalNoise(x, y, 7, salt + 23) < 0.52) continue;
    const kind = kinds[Math.floor(hash2(x, y, salt + 29) * kinds.length)];
    if (hash2(x, y, salt + 31) >= (RELIEF_KEEP[kind] ?? 1)) continue;
    const { w, h } = RELIEF[kind];
    if (!gen.fitsRelief(x, y, w, h, terrain)) continue;
    gen.add({ kind: "obstacle", x, y, sprites: [kind], w, h });
  }
}
