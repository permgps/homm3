// Buildings, props and the frame plumbing of the town, hero and map-object
// painters (paint-town.mjs, paint-heroes.mjs, paint-map-objects.mjs): a kit of
// architectural solids over the creatures.mjs Rig (walls, gable, hip and cone
// roofs, round towers, battlements, windows and doors, timber, palisades,
// trees, owner flags, smoke and water), the materials they use and the
// render-to-frame helpers. Everything is lit by render3d.mjs `shade` (one light
// from the top left), rendered at render3d `SS`× and downsampled by atlas.mjs.
//
// Exports
//   MAP_ELEV           camera elevation of the map figures (heroes, objects, towns): 38°.
//   TOWN_ELEV          camera elevation of the panorama buildings: 20°.
//   ARCH_MATERIALS     the Scene materials: creatures.mjs FIGURE_MATERIALS plus
//                      plaster, terracotta, slate, thatch, glass, horseBay,
//                      horseGrey and `pennant` (the light grey owner-flag cloth a
//                      runtime tint colours), ramps from palette.mjs MATERIALS; the
//                      loop materials bannerOrder, bannerForest (faction cloth), smoke,
//                      ripple (water) and pennant are used only by moving parts.
//   LOOP_MATERIALS     the set of those loop material keys.
//   new Kit(rig, k = 1)
//                      solids in model units × k (rig model space: X right along a
//                      facade, Y up, D towards the viewer; origin at the foot):
//     .box(x, y, z, w, h, d, mat, tone)        a box standing on y (x, z its centre)
//     .gable(x, y, z, w, h, d, mat, along)      a gable roof on y, ridge along "x" or "d"
//     .hip(x, y, z, w, h, d, mat)               a four-sided roof (a pyramid)
//     .cone(x, y, z, r, h, mat, sides)          a cone roof
//     .cyl(x, y, z, r, h, mat, sides)           a round tower
//     .battlements(x, y, z, w, d, s, mat)       merlons round a rectangle
//     .ringBattlements(x, y, z, r, s, mat)      merlons round a circle
//     .windowsD(x, y, z, w, n, h, gap)          dark windows on the front face (D = z)
//     .windowsX(x, y, z, d, n, h, gap)          dark windows on the right face (X = x)
//     .door(x, y, z, w, h, mat)                 a door on a front face at D = z
//     .timber(x, y, z, w, h)                    timber framing on a front face
//     .palisade(x0, z0, x1, z1, h, r, mat)      a row of sharpened logs
//     .tree(x, y, z, s, leaf, seed)             a round tree (trunk and crown spheres)
//     .rock(x, z, a, b, c, seed, mat)           a faceted boulder (render3d rockPlanes)
//     .stones(x, z, s, n, seed, mat)            a few rocks on the ground
//     .flag(x, y, z, len, h, t, mat)            a pole (and, when len > 0, a waving cloth at phase t)
//     .cloth(x, y, z, len, h, t, mat)           the waving cloth alone
//     .smoke(x, y, z, s, t)                     a rising smoke column at phase t
//     .water(x, y, z, w, d, t, mat)             a rippled water surface at phase t
//   renderPx(sc, seed, keep?) -> Uint8Array
//                      shades and downsamples a scene; `keep(materialKey)` (optional)
//                      keeps only the pixels of those materials (a layer of the frame).
//   renderLayers(sc, seed, keeps) -> Uint8Array[]
//                      shades a scene once and cuts one layer per material filter
//                      (a hero's figure and its flag, say).
//   pushFrame(list, name, px, frame, group?)
//                      trims a rendered frame and appends { name, px, out, anchor, box, group }.
//   pushShadow(list, name, sc, group?)
//                      the baked cast shadow of a scene (shadow.mjs) as a frame.
//   frameOf(out, ss, fx, fy) -> frame
//                      a render3d frame of `out` output px at `ss` internal px per output
//                      px with the foot at (fx, fy) of the frame (0..1).
//   seedFrom(text) -> int   a deterministic seed from a string.
import { TAU, clamp, hex, mulberry32 } from "./lib.mjs";
import { MATERIALS as PALETTE } from "./palette.mjs";
import { rockPlanes, shade } from "./render3d.mjs";
import { castShadow, downsampleShadow } from "./shadow.mjs";
import { downsample, trim } from "./atlas.mjs";
import { FIGURE_MATERIALS, seedOf } from "./creatures.mjs";

export const MAP_ELEV = (38 * Math.PI) / 180;
export const TOWN_ELEV = (20 * Math.PI) / 180;

const shared = (key) => PALETTE[key].map(hex);

export const ARCH_MATERIALS = {
  ...FIGURE_MATERIALS,
  plaster: { ramp: shared("plaster"), wrap: 0.35 },
  terracotta: { ramp: shared("terracotta"), wrap: 0.3 },
  slate: { ramp: shared("slate"), wrap: 0.25, gem: true },
  thatch: { ramp: shared("thatch"), wrap: 0.4 },
  glass: { ramp: shared("glass"), wrap: 0.1, gem: true },
  horseBay: { ramp: shared("horseBay"), wrap: 0.4 },
  horseGrey: { ramp: shared("horseGrey"), wrap: 0.4 },
  pennant: { ramp: shared("pennant"), wrap: 0.5 },
  moss: { ramp: shared("moss"), wrap: 0.4, stone: true },
  turf: { ramp: shared("turf"), wrap: 0.4, stone: true, grassy: true },
  // The moving parts of the loops (kept apart so a layer of only them can be cut out).
  bannerOrder: { ramp: FIGURE_MATERIALS.orderCloth.ramp, wrap: 0.45 },
  bannerForest: { ramp: FIGURE_MATERIALS.forestCloth.ramp, wrap: 0.45 },
  smoke: { ramp: shared("pennant"), leafy: true, wrap: 0.6 },
  ripple: { ramp: shared("waterGround"), gem: true, wrap: 0.45, hi: hex(0xe8f6ff) },
  sail: { ramp: shared("canvas"), wrap: 0.45 },
};

/** The materials of the moving parts: a loop's layer keeps only these. */
export const LOOP_MATERIALS = new Set(["bannerOrder", "bannerForest", "smoke", "ripple", "pennant"]);

export const seedFrom = (text) => seedOf(text);

/** A frame of `out` output px rendered at `ss`× with its foot at (fx, fy) of the frame. */
export function frameOf(out, ss, fx, fy) {
  const n = out * ss;
  return { out, ss, n, gx: Math.round(n * fx), gy: Math.round(n * fy) };
}

/**
 * render3d shades a leafy material by its vertical extent; a leafy part hidden
 * down to a single pixel row has none, so such slivers are dropped first.
 */
function dropLeafySlivers(sc) {
  const n = sc.frame.n;
  const rows = new Map();
  for (let i = 0; i < sc.mat.length; i++) {
    const m = sc.mat[i];
    if (m < 0 || !sc.materials[sc.ids[m]].leafy) continue;
    const y = Math.floor(i / n);
    const r = rows.get(m) ?? [y, y];
    rows.set(m, [Math.min(r[0], y), Math.max(r[1], y)]);
  }
  for (const [m, [y0, y1]] of rows) if (y0 === y1) for (let i = 0; i < sc.mat.length; i++) if (sc.mat[i] === m) sc.mat[i] = -1;
}

/** Shades and downsamples a scene; `keep(material)` limits the output to those materials. */
export function renderPx(sc, seed, keep) {
  dropLeafySlivers(sc);
  const { col, alpha } = shade(sc, seed);
  if (keep) {
    const ok = sc.ids.map((id) => !!keep(id));
    for (let i = 0; i < alpha.length; i++) if (sc.mat[i] < 0 || !ok[sc.mat[i]]) alpha[i] = 0;
  }
  return downsample(sc.frame, col, alpha);
}

/** Shades a scene once and returns one downsampled layer per `keep(material)` filter. */
export function renderLayers(sc, seed, keeps) {
  dropLeafySlivers(sc);
  const { col, alpha } = shade(sc, seed);
  return keeps.map((keep) => {
    const ok = sc.ids.map((id) => !!keep(id));
    const a = Float32Array.from(alpha);
    for (let i = 0; i < a.length; i++) if (sc.mat[i] < 0 || !ok[sc.mat[i]]) a[i] = 0;
    return downsample(sc.frame, col, a);
  });
}

export function pushFrame(list, name, px, frame, group) {
  const box = trim(px, frame.out);
  if (box.w <= 0) throw new Error(`architecture: frame ${name} is empty`);
  list.push({ name, px, out: frame.out, anchor: { x: frame.gx / frame.n, y: frame.gy / frame.n }, box, group });
}

export function pushShadow(list, name, sc, group) {
  pushFrame(list, name, downsampleShadow(sc.frame, castShadow(sc)), sc.frame, group);
}

// ---------------------------------------------------------------------------
// The kit

const X = [1, 0, 0];
const Y = [0, 1, 0];
const D = [0, 0, 1];

export class Kit {
  constructor(rig, k = 1) {
    this.rig = rig;
    this.k = k;
  }

  box(x, y, z, w, h, d, mat, tone = 0) {
    const k = this.k;
    this.rig.box([x * k, (y + h / 2) * k, z * k], [(w / 2) * k, (h / 2) * k, (d / 2) * k], mat, tone);
  }

  /** A gable roof standing on y: ridge along X ("x") or along D ("d"), eaves at the box's edges. */
  gable(x, y, z, w, h, d, mat, along = "x", tone = 0) {
    const k = this.k;
    const c = [x * k, y * k, z * k];
    if (along === "x") this.rig.prism(c, D, Y, X, [[(-d / 2) * k, 0], [(d / 2) * k, 0], [0, h * k]], (w / 2) * k, mat, tone);
    else this.rig.prism(c, X, Y, D, [[(-w / 2) * k, 0], [(w / 2) * k, 0], [0, h * k]], (d / 2) * k, mat, tone);
  }

  /** A pyramid roof of base w × d standing on y. */
  hip(x, y, z, w, h, d, mat, tone = 0) {
    const k = this.k;
    const apex = [x * k, (y + h) * k, z * k];
    const planes = [];
    for (const [ax, az, half] of [
      [1, 0, w / 2],
      [-1, 0, w / 2],
      [0, 1, d / 2],
      [0, -1, d / 2],
    ]) {
      const n = norm([ax * h, half, az * h]);
      planes.push([n, dot(n, apex)]);
    }
    planes.push([[0, -1, 0], -y * k]);
    this.rig.convex(planes, [x * k, (y + h / 2) * k, z * k], Math.hypot(w, h, d) * k * 0.6, mat, tone);
  }

  cone(x, y, z, r, h, mat, sides = 14, tone = 0) {
    const k = this.k;
    const apex = [x * k, (y + h) * k, z * k];
    const planes = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU;
      const n = norm([Math.cos(a) * h, r, Math.sin(a) * h]);
      planes.push([n, dot(n, apex)]);
    }
    planes.push([[0, -1, 0], -y * k]);
    this.rig.convex(planes, [x * k, (y + h / 2) * k, z * k], Math.hypot(r, h) * k * 0.7, mat, tone);
  }

  cyl(x, y, z, r, h, mat, sides = 16, tone = 0) {
    const k = this.k;
    this.rig.cylinder([x * k, (y + h / 2) * k, z * k], Y, r * k, (h / 2) * k, mat, tone, sides);
  }

  battlements(x, y, z, w, d, s, mat) {
    const nx = Math.max(2, Math.round(w / (s * 2)));
    const nd = Math.max(2, Math.round(d / (s * 2)));
    for (let i = 0; i <= nx; i++) {
      const px = x - w / 2 + (i * w) / nx;
      this.box(px, y, z + d / 2 - s / 2, s, s * 1.1, s, mat);
      this.box(px, y, z - d / 2 + s / 2, s, s * 1.1, s, mat);
    }
    for (let i = 1; i < nd; i++) {
      const pz = z - d / 2 + (i * d) / nd;
      this.box(x + w / 2 - s / 2, y, pz, s, s * 1.1, s, mat);
      this.box(x - w / 2 + s / 2, y, pz, s, s * 1.1, s, mat);
    }
  }

  ringBattlements(x, y, z, r, s, mat) {
    const n = Math.max(6, Math.round((TAU * r) / (s * 2)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      this.box(x + Math.cos(a) * (r - s / 2), y, z + Math.sin(a) * (r - s / 2), s, s * 1.1, s, mat);
    }
  }

  /** `n` windows of width w across the front face at D = z, sill at y. */
  windowsD(x, y, z, w, n, h, gap, mat = "glass") {
    const total = n * w + (n - 1) * gap;
    for (let i = 0; i < n; i++) this.box(x - total / 2 + w / 2 + i * (w + gap), y, z, w, h, 2, mat);
  }

  /** `n` windows of depth d across the right face at X = x, sill at y. */
  windowsX(x, y, z, d, n, h, gap, mat = "glass") {
    const total = n * d + (n - 1) * gap;
    for (let i = 0; i < n; i++) this.box(x, y, z - total / 2 + d / 2 + i * (d + gap), 2, h, d, mat);
  }

  door(x, y, z, w, h, mat = "stainedWood") {
    this.box(x, y, z, w, h, 3, mat);
    this.box(x, y + h, z, w * 0.7, w * 0.25, 3, mat);
  }

  /** Dark timber framing on a front face at D = z: posts, a beam and braces. */
  timber(x, y, z, w, h, mat = "stainedWood") {
    const t = Math.max(3, w * 0.05);
    for (const px of [-w / 2 + t / 2, 0, w / 2 - t / 2]) this.box(x + px, y, z, t, h, 2.5, mat);
    this.box(x, y + h * 0.48, z, w, t, 2.5, mat);
    this.box(x, y + h - t, z, w, t, 2.5, mat);
  }

  /** Sharpened logs from (x0, z0) to (x1, z1). */
  palisade(x0, z0, x1, z1, h, r, mat = "timber") {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(2, Math.round(len / (r * 1.9)));
    const k = this.k;
    for (let i = 0; i <= n; i++) {
      const px = x0 + ((x1 - x0) * i) / n;
      const pz = z0 + ((z1 - z0) * i) / n;
      const hh = h * (0.92 + 0.08 * Math.sin(i * 2.3));
      this.rig.limb([px * k, 0, pz * k], r * k, [px * k, hh * k, pz * k], r * 0.9 * k, mat, (i % 3) * 0.03);
      this.cone(px, hh, pz, r * 0.9, r * 1.6, mat, 8);
    }
  }

  tree(x, y, z, s, leaf = "foliage", seed = 1) {
    const k = this.k;
    const rnd = mulberry32(seed);
    this.rig.limb([x * k, y * k, z * k], 6 * s * k, [x * k, (y + 45 * s) * k, z * k], 4 * s * k, "bark");
    const cy = y + 62 * s;
    this.rig.sphere([x * k, cy * k, z * k], 30 * s * k, leaf, -0.12);
    for (let i = 0; i < 14; i++) {
      const a = rnd() * TAU;
      const b = rnd() * 1.4 - 0.5;
      const rr = 26 * s;
      this.rig.sphere([(x + Math.cos(a) * rr * Math.cos(b)) * k, (cy + Math.sin(b) * rr) * k, (z + Math.sin(a) * rr * Math.cos(b)) * k], (9 + rnd() * 7) * s * k, leaf, (rnd() - 0.5) * 0.14);
    }
  }

  /** A faceted boulder of radii a (X), b (D), c (up) standing at (x, z). */
  rock(x, z, a, b, c, seed, mat = "cliff", tone = 0) {
    const k = this.k;
    const rnd = mulberry32(seed);
    // rockPlanes works in X right, Y away, Z up: the model's D is −Y, its up is Z.
    const planes = rockPlanes(rnd, x * k, -z * k, c * 0.45 * k, a * k, b * k, c * k, 18).map(([nx, ny, nz, d]) => [[nx, nz, -ny], d]);
    this.rig.convex(planes, [x * k, c * 0.6 * k, z * k], Math.max(a, b, c) * 1.6 * k, mat, tone);
  }

  stones(x, z, s, n, seed, mat = "stone") {
    const rnd = mulberry32(seed);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU;
      const r = rnd() * s;
      const w = (0.35 + rnd() * 0.4) * s;
      this.box(x + Math.cos(a) * r, -w * 0.25, z + Math.sin(a) * r * 0.7, w, w * 0.8, w * 0.8, mat, (rnd() - 0.5) * 0.1);
    }
  }

  /** A pole from (x, y, z) up `h` with a cloth of length `len` waving at phase t. */
  flag(x, y, z, len, h, t, mat = "pennant", pole = "timber") {
    const k = this.k;
    this.rig.limb([x * k, y * k, z * k], 1.6 * k, [x * k, (y + h) * k, z * k], 1.3 * k, pole);
    this.rig.sphere([x * k, (y + h + 1.5) * k, z * k], 2.4 * k, "gilt");
    if (len > 0) this.cloth(x, y + h, z, len, len * 0.55, t, mat);
  }

  /** The cloth of a flag, hanging from (x, y, z) towards +X, waving at phase t. */
  cloth(x, y, z, len, h, t, mat = "pennant") {
    const k = this.k;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const u0 = i / n;
      const u1 = (i + 1) / n;
      const w0 = Math.sin(TAU * (t - u0 * 0.8)) * 0.16 * len * u0;
      const w1 = Math.sin(TAU * (t - u1 * 0.8)) * 0.16 * len * u1;
      const sag = h * 0.12 * u0;
      const hh = h * (1 - 0.35 * u0);
      const px = x + len * (u0 + u1) * 0.5;
      const pz = z + (w0 + w1) * 0.5;
      const ang = Math.atan2(w1 - w0, len / n);
      this.rig.box([px * k, (y - hh / 2 - sag) * k, pz * k], [((len / n) * 0.55) * k, (hh / 2) * k, 0.9 * k], mat, (w1 - w0) / len, [
        [Math.cos(ang), 0, Math.sin(ang)],
        Y,
        [-Math.sin(ang), 0, Math.cos(ang)],
      ]);
    }
  }

  /** Smoke puffs rising from (x, y, z), drifting right, at phase t of a loop. */
  smoke(x, y, z, s, t) {
    const k = this.k;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = (i + t) / n;
      const r = (4 + 9 * u) * s;
      this.rig.sphere([(x + 14 * s * u * u) * k, (y + 70 * s * u) * k, z * k], r * k * (1 - 0.35 * u * u), "smoke", -0.2 - 0.2 * u);
    }
  }

  /** A flat rippled water surface w × d at height y, phase t. */
  water(x, y, z, w, d, t, mat = "ripple") {
    const k = this.k;
    const nx = Math.max(3, Math.round(w / 8));
    const nz = Math.max(2, Math.round(d / 8));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const px = x - w / 2 + ((i + 0.5) * w) / nx;
        const pz = z - d / 2 + ((j + 0.5) * d) / nz;
        const wave = Math.sin(TAU * (t + i * 0.23 + j * 0.31)) * 0.9;
        const tilt = Math.cos(TAU * (t + i * 0.23 + j * 0.31)) * 0.18;
        this.rig.box([px * k, (y + wave * 0.5) * k, pz * k], [((w / nx) * 0.62) * k, 0.8 * k, ((d / nz) * 0.62) * k], mat, tilt * 0.6, [
          [Math.cos(tilt), Math.sin(tilt), 0],
          [-Math.sin(tilt), Math.cos(tilt), 0],
          D,
        ]);
      }
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const clamp01 = (v) => clamp(v);
