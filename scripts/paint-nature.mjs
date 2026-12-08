// Paints the adventure-map trees, bushes and rocks: our own art, no third-party
// images.
//
// Each tree is a tiny 3D scene rendered the way pre-rendered strategy-game
// sprites were made: the crown is hundreds of leaf clusters (spheres) around a
// few big lobes, the trunk and branches are tapered cylinders. A z-buffer gives
// per-pixel normals; shading uses a top-left light with wrap-around diffuse,
// self-shadowing inside the crown (ray march through the z-buffer), depth-based
// ambient occlusion and fine leaf noise. Rendered at 2× and downsampled for
// anti-aliasing. Every object also gets a baked soft cast shadow (separate frame).
//
// Rocks are unions of convex polyhedra (random facet planes around an
// ellipsoid) seen from a high three-quarter view, so their flat facets catch
// the light like the pre-rendered boulders of 90s strategy maps.
//
// Output: public/assets/nature/nature.webp + nature.json (PixiJS spritesheet,
// scale 2, trimmed frames, anchor at the foot of the trunk or the front of the rock).
//
// Relief (mountains, hills, mesas, volcanoes, craters) are height fields
// rendered column by column; they go to public/assets/relief/relief.{webp,json}.
//
// Shared modules: the scene, the primitives, the top-left light and the shading
// come from paint/render3d.mjs, the cast shadows from paint/shadow.mjs, the
// downsampling, packing, atlas and preview writers and the command line from
// paint/atlas.mjs, the material ramps from paint/palette.mjs. This script keeps
// the tree, bush, rock and relief models and the material flags.
//
// Usage: npm run paint:nature [-- nature|relief]
//        node scripts/paint-nature.mjs --preview <dir> [nature|relief]   (preview sheets on grass)
import { TAU, clamp, hex, mulberry32, smooth, vnoise } from "./paint/lib.mjs";
import { MATERIALS as PALETTE } from "./paint/palette.mjs";
import { SS, Scene, direction, fbm2, lobe, makeFrame, noise, ridged, rockPlanes, shade } from "./paint/render3d.mjs";
import { castShadow, downsampleShadow } from "./paint/shadow.mjs";
import { downsample, parseArgs, trim, writeAtlas, writePreview } from "./paint/atlas.mjs";

// Frames are square: trees and rocks use 256 output px with the foot at
// (190, 452) internal px, relief (mountains) a bigger frame per kind (see the
// loop at the end). One map tile is 128 output px, 256 internal px
// (render3d.mjs SS = 2).

// ---------------------------------------------------------------------------
// Materials

const pal = (...h) => h.map(hex);
/** A ramp of palette.mjs (the materials every painter may share). */
const shared = (key) => PALETTE[key].map(hex);

const MATERIALS = {
  bark: { ramp: shared("bark"), leafy: false, wrap: 0.25 },
  leaf: { ramp: pal(0x0b200e, 0x1b4419, 0x2f7024, 0x5ea234, 0xa9d653), hi: hex(0xe2f59a), leafy: true, wrap: 0.45 },
  leafDeep: { ramp: pal(0x081a10, 0x143a1e, 0x24602c, 0x4b8e3a, 0x93c65a), hi: hex(0xd4f09a), leafy: true, wrap: 0.45 },
  autumn: { ramp: pal(0x260d05, 0x5f200d, 0xa94916, 0xe08f28, 0xffd466), hi: hex(0xfff0b0), leafy: true, wrap: 0.45 },
  golden: { ramp: pal(0x241604, 0x5c3f0c, 0xa77d16, 0xdfb52a, 0xfff08a), hi: hex(0xfffad0), leafy: true, wrap: 0.45 },
  blossom: { ramp: pal(0x3a1426, 0x7e3a60, 0xc97aa4, 0xf2b8d6, 0xfff0f7), hi: hex(0xffffff), leafy: true, wrap: 0.5 },
  fir: { ramp: pal(0x04120c, 0x0c271c, 0x184430, 0x2f6a48, 0x6b9f6e), hi: hex(0xa8d0a0), leafy: true, wrap: 0.35 },
  firSnow: { ramp: pal(0x04120c, 0x0c271c, 0x184430, 0x2f6a48, 0x6b9f6e), hi: hex(0xa8d0a0), leafy: true, wrap: 0.35, snow: true },
  willow: { ramp: pal(0x08160f, 0x1a3427, 0x30573f, 0x5a8462, 0x9cbc8a), hi: hex(0xd0e6b8), leafy: true, wrap: 0.5 },
  berry: { ramp: pal(0x3a0508, 0x7a0d14, 0xc0202a, 0xf05a50, 0xffb0a0), leafy: false, wrap: 0.3 },
  bloom: { ramp: pal(0x5a4a10, 0xa08a20, 0xe8d040, 0xfff07a, 0xffffff), leafy: false, wrap: 0.3 },
  stone: { ramp: shared("stone"), leafy: false, stone: true, wrap: 0.2 },
  sandstone: { ramp: shared("sandstone"), leafy: false, stone: true, wrap: 0.2 },
  stoneSnow: { ramp: shared("stoneSnow"), leafy: false, stone: true, wrap: 0.2, snow: true },
  moss: { ramp: shared("moss"), leafy: false, stone: true, wrap: 0.3 },
  // Relief surfaces.
  cliff: { ramp: shared("cliff"), leafy: false, stone: true, wrap: 0.25 },
  turf: { ramp: shared("turf"), leafy: false, stone: true, grassy: true, wrap: 0.3 },
  scree: { ramp: shared("scree"), leafy: false, stone: true, wrap: 0.3 },
  snowcap: { ramp: shared("snowcap"), leafy: false, stone: false, wrap: 0.45 },
  dune: { ramp: shared("dune"), leafy: false, stone: true, wrap: 0.4 },
  basalt: { ramp: shared("basalt"), leafy: false, stone: true, wrap: 0.25 },
  ash: { ramp: shared("ash"), leafy: false, stone: true, wrap: 0.35 },
  magma: { ramp: shared("magma"), leafy: false, glow: true, wrap: 0 },
  cave: { ramp: shared("cave"), leafy: false, stone: true, wrap: 0.25 },
  crystal: { ramp: shared("crystal"), leafy: false, wrap: 0.1, gem: true },
};
const SNOW = pal(0x7d97c8, 0xaec4ea, 0xe2ecfb, 0xffffff);

// ---------------------------------------------------------------------------
// Species

function trunk(sc, rnd, topX, topY, r0, r1) {
  const { gx: GX, gy: GY } = sc.frame;
  const midX = (GX + topX) / 2 + (rnd() - 0.5) * 14;
  const midY = (GY + topY) / 2;
  sc.limb(GX, GY - 4, 0, r0, midX, midY, 2, (r0 + r1) / 2, "bark");
  sc.limb(midX, midY, 2, (r0 + r1) / 2, topX, topY, 4, r1, "bark");
  // Root flare.
  for (const s of [-1, 1, (rnd() - 0.5) * 0.6]) {
    sc.limb(GX + s * r0 * 1.9, GY + 2, 6 + rnd() * 6, r0 * 0.35, GX + s * r0 * 0.3, GY - r0 * 1.8, 2, r0 * 0.55, "bark");
  }
}

function broadleaf(frame, seed, leafMats, opts = {}) {
  const { gx: GX, gy: GY } = frame;
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const H = (opts.height ?? 320) * (0.9 + 0.2 * rnd());
  const R = (opts.crown ?? 122) * (0.9 + 0.2 * rnd());
  const lean = (rnd() - 0.5) * 22;
  const cx = GX + lean;
  const cy = GY - H + R * 1.05;
  // Materials come in patches (noise over position), not per cluster at random.
  const pick = (x, y) =>
    leafMats[Math.min(leafMats.length - 1, Math.floor(clamp((vnoise(x / 55, y / 55, 4096, seed) - 0.2) / 0.6) * leafMats.length))];

  trunk(sc, rnd, cx, cy + R * 0.35, 19, 10);
  // Branches reaching into the crown, visible through gaps.
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
    const sy = cy + R * (0.25 + rnd() * 0.25);
    sc.limb(cx, sy, 6, 6, cx + Math.cos(a) * R * 0.75, sy + Math.sin(a) * R * 0.55, 18, 2.5, "bark");
  }
  const lobes = [
    [0, -0.12, 0, 0.78],
    [-0.5, 0.18, -0.1, 0.58],
    [0.52, 0.14, -0.12, 0.6],
    [(rnd() - 0.5) * 0.5, -0.55, -0.15, 0.52],
    [(rnd() - 0.5) * 0.6, 0.3, 0.25, 0.5],
  ];
  for (const [lx, ly, lz, lr] of lobes) {
    lobe(sc, rnd, cx + lx * R, cy + ly * R, lz * R, lr * R * (0.88 + 0.24 * rnd()), pick);
  }
  if (opts.fruit) {
    for (let i = 0; i < opts.fruit.count; i++) {
      const [dx, dy, dz] = direction(rnd);
      if (dz < 0.3) continue;
      sc.sphere(cx + dx * R * 0.8, cy + dy * R * 0.8, dz * R * 0.95 + 14, 4 + rnd() * 2, opts.fruit.mat, 0);
    }
  }
  return sc;
}

function conifer(frame, seed, mat) {
  const { gx: GX, gy: GY } = frame;
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const H = (350 + rnd() * 70) * (mat === "firSnow" ? 0.95 : 1);
  const base = GY - 34;
  const W = 92 + rnd() * 16;
  sc.limb(GX, GY - 4, 0, 11, GX, GY - H * 0.85, 0, 4, "bark");
  sc.limb(GX - 14, GY + 2, 6, 4, GX - 2, GY - 18, 2, 7, "bark");
  sc.limb(GX + 14, GY + 2, 6, 4, GX + 2, GY - 18, 2, 7, "bark");
  const T = 8 + Math.floor(rnd() * 2);
  for (let k = 0; k < T; k++) {
    const f = k / (T - 1);
    const ty = base - f * (H - 70);
    const R = (1 - f) * W + 12;
    sc.sphere(GX, ty - R * 0.1, 0, R * 0.45, mat, -0.18);
    const n = Math.round(14 + R * 0.9);
    for (let j = 0; j < n; j++) {
      const a = rnd() * TAU;
      const z = Math.sin(a);
      if (z < -0.35) continue;
      const rr = R * (0.3 + 0.7 * Math.sqrt(rnd()));
      const droop = Math.pow(rr / R, 1.6) * R * 0.42;
      sc.sphere(GX + Math.cos(a) * rr, ty + droop - R * 0.18, z * rr * 0.85, 7 + rnd() * 6, mat, (rnd() - 0.5) * 0.12);
    }
  }
  for (let j = 0; j < 6; j++) sc.sphere(GX + (rnd() - 0.5) * 8, base - (H - 70) - 10 - j * 7, 4, 8 - j, mat, 0.04);
  return sc;
}

function willow(frame, seed) {
  const { gx: GX, gy: GY } = frame;
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const H = 310 + rnd() * 40;
  const R = 118 + rnd() * 14;
  const cx = GX + (rnd() - 0.5) * 16;
  const cy = GY - H + R * 0.8;
  // Gnarled, leaning trunk in three bends.
  const bend = (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 10);
  sc.limb(GX, GY - 4, 0, 17, GX + bend, GY - H * 0.25, 2, 13, "bark");
  sc.limb(GX + bend, GY - H * 0.25, 2, 13, cx - bend * 0.6, cy + R * 0.35, 4, 9, "bark");
  for (const s of [-1, 1]) sc.limb(GX + s * 32, GY + 3, 6, 5, GX + s * 5, GY - 26, 2, 9, "bark");
  const pick = () => "willow";
  for (const [lx, ly, lz, lr] of [
    [0, -0.05, 0, 0.75],
    [-0.6, 0.15, -0.1, 0.55],
    [0.6, 0.12, -0.1, 0.55],
  ])
    lobe(sc, rnd, cx + lx * R, cy + ly * R, lz * R, lr * R, pick, [9, 16], 0.75);
  // Hanging strands in front of the crown.
  for (let i = 0; i < 150; i++) {
    const a = rnd() * Math.PI;
    const sx = cx + Math.cos(a) * R * (0.4 + 0.65 * rnd()) * (rnd() < 0.5 ? -1 : 1) * 0.95;
    const sy = cy + R * (0.05 + rnd() * 0.35);
    const sz = R * (0.2 + rnd() * 0.5);
    const len = 50 + rnd() * 110;
    const sway = (rnd() - 0.5) * 14;
    sc.limb(sx, sy, sz, 4, sx + sway, sy + len, sz + 8, 2.2, "willow", (rnd() - 0.5) * 0.15);
  }
  return sc;
}

function bush(frame, seed, flowers) {
  const { gx: GX, gy: GY } = frame;
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const R = 52 + rnd() * 10;
  const cy = GY - R * 0.75;
  const pick = () => "leaf";
  for (const [lx, ly, lr] of [
    [0, -0.1, 0.8],
    [-0.62, 0.2, 0.6],
    [0.6, 0.22, 0.62],
  ])
    lobe(sc, rnd, GX + lx * R, cy + ly * R, 0, lr * R, pick, [7, 13]);
  for (let i = 0; i < 24; i++) {
    const [dx, dy, dz] = direction(rnd);
    if (dz < 0.25) continue;
    sc.sphere(GX + dx * R * 0.7, cy + dy * R * 0.6, dz * R * 0.8 + 8, 3.5 + rnd() * 1.5, flowers, 0);
  }
  return sc;
}

// Rocks. Sizes in internal pixels: one map tile is 256 wide.

/** A boulder group: one big rock, a smaller one leaning on it, a few stones. */
function boulder(frame, seed, mat, opts = {}) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const R = (opts.size ?? 78) * (0.9 + rnd() * 0.2);
  const flat = opts.flatTop ?? 0;
  const tall = opts.tall ?? 0.72;
  // Centres sit behind the anchor so the front of the rock meets it.
  const back = R * 0.7;
  sc.hull(rockPlanes(rnd, 0, back, R * tall * 0.55, R, R * 0.85, R * tall, 8, flat), mat);
  const side = rnd() < 0.5 ? -1 : 1;
  const r2 = R * (0.45 + rnd() * 0.15);
  sc.hull(rockPlanes(rnd, side * R * 0.95, back - R * 0.25, r2 * 0.4, r2, r2 * 0.9, r2 * tall, 6, flat), mat, -0.03);
  const r3 = R * (0.3 + rnd() * 0.1);
  sc.hull(rockPlanes(rnd, -side * R * 0.8, back + R * 0.35, r3 * 0.3, r3, r3, r3 * 0.7, 5, flat), mat, 0.02);
  for (let i = 0; i < 4; i++) {
    const r = 9 + rnd() * 9;
    const a = rnd() * TAU;
    sc.hull(rockPlanes(rnd, Math.cos(a) * R * 1.3, back + Math.sin(a) * R * 0.9 - R * 0.1, r * 0.3, r, r, r * 0.7, 3), mat);
  }
  return sc;
}

/** A tall weathered outcrop of several leaning slabs, with rubble at its foot. */
function crag(frame, seed, mat) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const R = 58 + rnd() * 8;
  const spires = [
    [0.1, 0.35, 3.0],
    [-0.85, 0.15, 2.0],
    [0.95, 0.05, 2.3],
    [(rnd() - 0.5) * 0.5, -0.35, 1.4],
    [(rnd() - 0.5) * 1.4, -0.55, 1.0],
  ];
  for (const [x, y, h] of spires) {
    const r = R * (0.6 + rnd() * 0.2);
    const H = R * h * (0.85 + rnd() * 0.3);
    sc.hull(rockPlanes(rnd, x * R + (rnd() - 0.5) * 10, y * R + R * 0.9, H * 0.5, r, r * 0.85, H * 0.62, 8), mat, 0.06 + (rnd() - 0.5) * 0.06);
  }
  for (let i = 0; i < 7; i++) {
    const r = 8 + rnd() * 14;
    const a = rnd() * TAU;
    sc.hull(rockPlanes(rnd, Math.cos(a) * R * 1.55, Math.sin(a) * R * 1.0 + R * 1.1, r * 0.3, r, r, r * 0.7, 3), mat);
  }
  return sc;
}

/** A scatter of small stones (decor). */
function stones(frame, seed, mat) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const r = i === 0 ? 30 + rnd() * 8 : 10 + rnd() * 16;
    const a = rnd() * TAU;
    const d = i === 0 ? 0 : 30 + rnd() * 40;
    sc.hull(rockPlanes(rnd, Math.cos(a) * d, Math.sin(a) * d * 0.8 + 40, r * 0.3, r, r * 0.9, r * 0.65, 4), mat);
  }
  return sc;
}

// ---------------------------------------------------------------------------
// Relief: mountains, hills, craters, mesas, volcanoes (height fields). A
// footprint of w×h tiles spans ±w·128 by ±h·128 internal px around the anchor,
// which sits at the centre of the footprint on the ground.

/** Elliptical mask of the footprint: 1 inside, fading to 0 at the edge. */
function footMask(X, Y, A, B, soft = 0.3) {
  const r = Math.hypot(X / A, Y / B);
  return { r, m: smooth(1, 1 - soft, r) };
}

/** Peaks: soft cones at random spots, the first one the highest. */
function peaks(rnd, A, B, n, H) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU;
    const d = i === 0 ? rnd() * 0.15 : 0.3 + rnd() * 0.35;
    // Ranges spread sideways more than in depth.
    out.push({ x: Math.cos(a) * d * A * 1.1, y: Math.sin(a) * d * B * 0.7 + (i === 0 ? B * 0.1 : 0), h: H * (i === 0 ? 1 : 0.45 + rnd() * 0.35), r: (i === 0 ? 0.75 : 0.45 + rnd() * 0.2) * Math.min(A, B * 1.3) });
  }
  return out;
}

function massif(X, Y, ps) {
  let z = 0;
  for (const p of ps) {
    const d = Math.hypot(X - p.x, (Y - p.y) * 1.15) / p.r;
    if (d < 1.6) z = Math.max(z, p.h * Math.pow(Math.max(0, 1 - d / 1.6), 1.6));
  }
  return z;
}

/**
 * A mountain range: rocky ridges with eroded gullies, scree and turf on the
 * gentle lower slopes, snow on the heights if `snowLine` < 1.
 */
function mountain(frame, seed, w, h, look) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  const H = look.height * 2.1 * Math.min(A, B * 1.4);
  const ps = peaks(rnd, A, B, 4 + Math.floor(rnd() * 3), H);
  const hf = (X, Y) => {
    const { r: rr, m } = footMask(X, Y, A * 1.02, B * 1.02, 0.35);
    if (m <= 0) return { z: 0, fade: 0 };
    // Peaks on a broad base that fills the whole footprint.
    const base = Math.max(massif(X, Y, ps), H * 0.32 * Math.pow(Math.max(0, 1 - rr * rr), 0.8));
    const r = ridged(X + 40 * seed, Y, 160, 5, seed);
    const z = base * (0.6 + 0.55 * r) * m;
    return { z, fade: smooth(0, 0.35, m) };
  };
  const paint = (X, Y, Z, slope, n) => {
    const t = Z / H;
    const jag = (noise(X, Y, 18, seed + 3) - 0.5) * 0.25;
    if (look.snowLine < 1 && t + jag * 0.6 > look.snowLine && n[2] > 0.38 - jag) return ["snowcap", 0];
    if (slope + jag < look.turfSlope && t < look.turfLine + jag) return [look.low, (noise(X, Y, 30, seed + 5) - 0.5) * 0.12];
    if (slope + jag < 0.85 && t < 0.5) return [look.scree, -0.02];
    return [look.rock, (noise(X, Y * 3, 40, seed + 7) - 0.5) * 0.1];
  };
  sc.heightfield(hf, A * 1.05, B * 1.05, paint);
  return sc;
}

/** Rolling green hills with a few outcrops. */
function hills(frame, seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  const ps = peaks(rnd, A, B, 6, 190);
  const hf = (X, Y) => {
    const { m } = footMask(X, Y, A, B, 0.45);
    if (m <= 0) return { z: 0, fade: 0 };
    // Several rounded tops with folds between them.
    const z = massif(X, Y, ps) * (0.7 + 0.45 * fbm2(X, Y, 60, 4, seed) + 0.25 * ridged(X, Y, 140, 3, seed + 4)) * m;
    return { z, fade: smooth(0, 0.45, m) };
  };
  const paint = (X, Y, Z, slope) => (slope > 1.1 + (noise(X, Y, 12, seed) - 0.5) * 0.7 ? ["cliff", 0.05] : ["turf", (noise(X, Y, 26, seed + 1) - 0.5) * 0.14]);
  sc.heightfield(hf, A, B, paint);
  return sc;
}

/** Layered sandstone mesa: flat top, terraced cliffs, sand drifts at the foot. */
function mesa(frame, seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  const H = 380 + rnd() * 80;
  const ps = peaks(rnd, A, B, 3, 1);
  const hf = (X, Y) => {
    const { m } = footMask(X, Y, A, B, 0.3);
    if (m <= 0) return { z: 0, fade: 0 };
    const k = massif(X, Y, ps) + (fbm2(X, Y, 70, 3, seed) - 0.5) * 0.25;
    const plateau = smooth(0.32, 0.42, k) * 0.7 + smooth(0.55, 0.62, k) * 0.3;
    // Terraces: quantise the height into strata with soft steps.
    const raw = plateau * H;
    const band = 34;
    const q = Math.floor(raw / band) * band + band * smooth(0.7, 1, (raw % band) / band);
    return { z: q * m, fade: smooth(0, 0.3, m) };
  };
  const paint = (X, Y, Z, slope) => {
    if (slope < 0.35 && Z < 40) return ["dune", (noise(X, Y, 20, seed) - 0.5) * 0.1];
    const strata = Math.sin(Z * 0.22 + noise(X, Y, 60, seed + 2) * 3) * 0.06;
    return slope < 0.5 ? ["dune", 0.05] : ["sandstone", strata];
  };
  sc.heightfield(hf, A, B, paint);
  return sc;
}

/** A volcano: ash slopes, basalt ridges, a glowing crater and lava runnels. */
function volcano(frame, seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  const H = 620 + rnd() * 80;
  const cx = (rnd() - 0.5) * A * 0.2;
  const cy = B * 0.15;
  const hf = (X, Y) => {
    const { m } = footMask(X, Y, A, B, 0.3);
    if (m <= 0) return { z: 0, fade: 0 };
    const d = Math.hypot((X - cx) / (A * 0.95), (Y - cy) / (B * 0.95));
    let z = H * Math.pow(Math.max(0, 1 - d), 1.35);
    z *= 0.8 + 0.35 * ridged(X, Y, 110, 4, seed);
    const crater = 1 - smooth(0.08, 0.16, d);
    z -= crater * H * 0.22;
    return { z: z * m, fade: smooth(0, 0.3, m) };
  };
  const paint = (X, Y, Z, slope) => {
    const d = Math.hypot((X - cx) / (A * 0.95), (Y - cy) / (B * 0.95));
    if (d < 0.11) return ["magma", 0.25 + noise(X, Y, 8, seed) * 0.5];
    // Lava streams running straight down from the crater, wavering a little.
    const th = Math.atan2(Y - cy, X - cx) + (noise(X, Y, 50, seed + 9) - 0.5) * 0.5;
    const stream = Math.abs(Math.sin(th * 3.5 + seed));
    if (d > 0.1 && d < 0.8 && stream < 0.06 * (1 - d) + 0.012) return ["magma", 0.05 + (1 - d) * 0.4];
    if (slope > 0.9) return ["basalt", 0];
    return ["ash", (noise(X, Y, 24, seed + 1) - 0.5) * 0.14];
  };
  sc.heightfield(hf, A, B, paint);
  return sc;
}

/** An impact crater: raised rim, dark sunken floor. */
function crater(frame, seed, w, h, look) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  const ox = (rnd() - 0.5) * 20;
  const hf = (X, Y) => {
    const { r, m } = footMask(X - ox, Y, A * 0.98, B * 0.98, 0.35);
    if (m <= 0) return { z: 0, fade: 0 };
    const wob = (noise(X, Y, 40, seed) - 0.5) * 0.12;
    const rr = r + wob;
    const rim = Math.exp(-Math.pow((rr - 0.6) / 0.13, 2)) * 70;
    const bowl = -95 * Math.pow(Math.max(0, 1 - rr / 0.62), 1.5);
    const z = (rim + bowl + (fbm2(X, Y, 30, 3, seed + 1) - 0.5) * 14) * m;
    return { z, fade: smooth(0, 0.4, m) };
  };
  const paint = (X, Y, Z, slope) => {
    const r = Math.hypot((X - ox) / A, Y / B);
    if (r < 0.42) return [look.floor, -0.12 + (noise(X, Y, 14, seed) - 0.5) * 0.12];
    return [slope > 0.7 ? look.rock : look.rim, (noise(X, Y, 18, seed + 2) - 0.5) * 0.12];
  };
  sc.heightfield(hf, A, B, paint, 0.4);
  return sc;
}

/** Cave formations: a cluster of stalagmites and glowing crystals. */
function stalagmites(frame, seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene(frame, MATERIALS);
  const A = w * 128;
  const B = h * 128;
  for (let i = 0; i < 9; i++) {
    const x = (rnd() - 0.5) * A * 1.5;
    const y = (rnd() - 0.5) * B * 1.3;
    const r = 28 + rnd() * 30;
    const H = r * (4.5 + rnd() * 3);
    sc.hull(rockPlanes(rnd, x, y, H * 0.42, r, r, H * 0.55, 10), "cave", 0.04);
  }
  for (let i = 0; i < 5; i++) {
    const x = (rnd() - 0.5) * A * 1.3;
    const y = (rnd() - 0.5) * B - 20;
    const r = 18 + rnd() * 16;
    sc.hull(rockPlanes(rnd, x, y, r * 1.6, r * 0.6, r * 0.6, r * 2.6, 6), "crystal", 0.1);
  }
  return sc;
}

const MTN_GREEN = { height: 1.0, snowLine: 1, turfSlope: 1.9, turfLine: 0.34, low: "turf", scree: "scree", rock: "cliff" };
const MTN_SNOW = { height: 1.1, snowLine: 0.22, turfSlope: 1.6, turfLine: 0.2, low: "snowcap", scree: "cliff", rock: "cliff" };
const MTN_ROCK = { height: 1.0, snowLine: 0.8, turfSlope: 1.4, turfLine: 0.22, low: "scree", scree: "scree", rock: "cliff" };
const CRATER_ROUGH = { floor: "cave", rim: "scree", rock: "cliff" };
const CRATER_LAVA = { floor: "magma", rim: "ash", rock: "basalt" };

/**
 * Relief kinds: footprint in tiles and variants. Frame: square output size and
 * anchor (centre of the footprint on the ground) in internal px.
 */
const RELIEF = {
  mountain: { w: 3, h: 2, make: [201, 202, 203].map((s) => (f) => mountain(f, s, 3, 2, MTN_GREEN)) },
  peak: { w: 2, h: 2, make: [211, 212].map((s) => (f) => mountain(f, s, 2, 2, MTN_ROCK)) },
  snowMountain: { w: 3, h: 2, make: [221, 222, 223].map((s) => (f) => mountain(f, s, 3, 2, MTN_SNOW)) },
  snowPeak: { w: 2, h: 2, make: [231, 232].map((s) => (f) => mountain(f, s, 2, 2, MTN_SNOW)) },
  mesa: { w: 3, h: 2, make: [241, 242].map((s) => (f) => mesa(f, s, 3, 2)) },
  volcano: { w: 3, h: 2, make: [251, 252].map((s) => (f) => volcano(f, s, 3, 2)) },
  hills: { w: 3, h: 2, make: [261, 262].map((s) => (f) => hills(f, s, 3, 2)) },
  crater: { w: 2, h: 2, make: [271, 272].map((s) => (f) => crater(f, s, 2, 2, CRATER_ROUGH)) },
  lavaCrater: { w: 2, h: 2, make: [281].map((s) => (f) => crater(f, s, 2, 2, CRATER_LAVA)) },
  stalagmites: { w: 2, h: 1, make: [291, 292].map((s) => (f) => stalagmites(f, s, 2, 1)) },
};

const SPECIES = {
  oak: [11, 12, 13, 14].map((s) => (f) => broadleaf(f, s, ["leaf", "leaf", "leafDeep"])),
  autumn: [
    (f) => broadleaf(f, 21, ["autumn", "autumn", "golden"]),
    (f) => broadleaf(f, 22, ["golden", "golden", "autumn"]),
    (f) => broadleaf(f, 23, ["leaf", "autumn", "golden"]),
  ],
  blossom: [31, 32].map((s) => (f) => broadleaf(f, s, ["leafDeep", "blossom", "blossom", "blossom", "blossom"], { crown: 112 })),
  fir: [41, 42, 43, 44].map((s) => (f) => conifer(f, s, "fir")),
  firSnow: [51, 52, 53].map((s) => (f) => conifer(f, s, "firSnow")),
  willow: [61, 62, 63].map((s) => (f) => willow(f, s)),
  bush: [
    (f) => bush(f, 71, "berry"),
    (f) => bush(f, 72, "bloom"),
    (f) => bush(f, 73, "berry"),
  ],
  boulder: [81, 82, 83, 84].map((s) => (f) => boulder(f, s, "stone")),
  boulderSand: [91, 92, 93].map((s) => (f) => boulder(f, s, "sandstone", { flatTop: 0.55, tall: 0.8 })),
  boulderSnow: [101, 102, 103].map((s) => (f) => boulder(f, s, "stoneSnow")),
  boulderMoss: [111, 112].map((s) => (f) => boulder(f, s, (Z) => (Z < 16 ? "moss" : "stone"), { tall: 0.6 })),
  crag: [121, 122, 123].map((s) => (f) => crag(f, s, "stone")),
  cragSand: [131, 132].map((s) => (f) => crag(f, s, "sandstone")),
  stones: [141, 142, 143].map((s) => (f) => stones(f, s, "stone")),
  stonesSand: [151, 152].map((s) => (f) => stones(f, s, "sandstone")),
  boulderLava: [161, 162].map((s) => (f) => boulder(f, s, "basalt", { tall: 0.85 })),
  stonesLava: [171, 172].map((s) => (f) => stones(f, s, "basalt")),
  boulderCave: [181, 182].map((s) => (f) => boulder(f, s, "cave")),
  stonesCave: [191, 192].map((s) => (f) => stones(f, s, "cave")),
};

// ---------------------------------------------------------------------------

const { previewDir, names } = parseArgs();
const only = names[0];

/** Renders one kind into frames (object + shadow) of the given atlas group. */
function render(frames, kind, k, make, [out, gx, gy]) {
  const frame = makeFrame(out, gx, gy);
  const t0 = Date.now();
  const sc = make(frame);
  const { col, alpha } = shade(sc, 1000 + k * 17 + kind.length, { snow: SNOW });
  const px = downsample(frame, col, alpha);
  const shadow = downsampleShadow(frame, castShadow(sc));
  const anchor = { x: frame.gx / frame.n, y: frame.gy / frame.n };
  frames.push({ name: `${kind}_${k}`, px, out: frame.out, anchor, box: trim(px, frame.out) });
  frames.push({ name: `${kind}_${k}_shadow`, px: shadow, out: frame.out, anchor, box: trim(shadow, frame.out) });
  console.log(`${kind}_${k}: ${Date.now() - t0} ms`);
}

const groups = { nature: [], relief: [] };
for (const [kind, makers] of Object.entries(SPECIES)) {
  if (only && only !== "nature") break;
  makers.forEach((make, k) => render(groups.nature, kind, k, make, [256, 190, 452]));
}
for (const [kind, def] of Object.entries(RELIEF)) {
  if (only && only !== "relief") break;
  // Square frame wide enough for the footprint plus the shadow to the right;
  // the anchor sits low enough to leave room for the peaks above it.
  const out = Math.ceil(((def.w + 1.6) * 128) / 64) * 64;
  def.make.forEach((make, k) => render(groups.relief, kind, k, make, [out, Math.round(out * SS * 0.42), Math.round(out * SS * 0.7)]));
}

for (const [name, frames] of Object.entries(groups)) {
  if (previewDir) writePreview(previewDir, name, frames);
  else writeAtlas(name, frames);
}
