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
// Usage: npm run paint:nature [-- nature|relief]
//        node scripts/paint-nature.mjs --preview <dir> [nature|relief]   (preview sheets on grass)
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TAU, clamp, hex, mix, mulberry32, pngRGBA, ramp, smooth, vnoise } from "./paint/lib.mjs";

/**
 * Output frame size (2× world density) and supersampling factor. Frames are
 * square; trees and rocks use 256 px, relief (mountains) a bigger frame, set
 * per kind with setFrame() before it is built. One map tile is 128 output px,
 * 256 internal px.
 */
const SS = 2;
let OUT = 256;
let N = OUT * SS;
/** Foot of the object in internal pixels; becomes the sprite anchor. */
let GX = 190;
let GY = 452;

function setFrame(out, gx, gy) {
  OUT = out;
  N = out * SS;
  GX = gx;
  GY = gy;
}

const L = (() => {
  const v = [-0.55, -0.75, 0.38];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();
const LXY = Math.hypot(L[0], L[1]);

// ---------------------------------------------------------------------------
// Materials

const pal = (...h) => h.map(hex);

const MATERIALS = {
  bark: { ramp: pal(0x1c120b, 0x3a2617, 0x5e3f25, 0x87603a, 0xa98256), leafy: false, wrap: 0.25 },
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
  stone: { ramp: pal(0x1a1918, 0x353130, 0x57514c, 0x7f776d, 0xaba190, 0xd8cfbd), leafy: false, stone: true, wrap: 0.2 },
  sandstone: { ramp: pal(0x2a1209, 0x5a2a13, 0x8e4b24, 0xc07a42, 0xe2aa6e, 0xf6d6a2), leafy: false, stone: true, wrap: 0.2 },
  stoneSnow: { ramp: pal(0x3c4152, 0x565c70, 0x767c8e, 0x989caa, 0xbcbfc9, 0xdfe1e8), leafy: false, stone: true, wrap: 0.2, snow: true },
  moss: { ramp: pal(0x0e1a0c, 0x1f3417, 0x3a5526, 0x5e7a34, 0x8ea252), leafy: false, stone: true, wrap: 0.3 },
  // Relief surfaces.
  cliff: { ramp: pal(0x1c1916, 0x3a332c, 0x5f554a, 0x877a69, 0xb1a28b, 0xd9ccb4), leafy: false, stone: true, wrap: 0.25 },
  turf: { ramp: pal(0x081505, 0x132f0c, 0x224d15, 0x386d20, 0x55902c, 0x86b347), leafy: false, stone: true, grassy: true, wrap: 0.3 },
  scree: { ramp: pal(0x241a10, 0x45341f, 0x6b5434, 0x927852, 0xb89f78, 0xdcc8a4), leafy: false, stone: true, wrap: 0.3 },
  snowcap: { ramp: pal(0x5d73a6, 0x8aa2d2, 0xbfd1f0, 0xe8f0fc, 0xffffff, 0xffffff), leafy: false, stone: false, wrap: 0.45 },
  dune: { ramp: pal(0x6e3f15, 0xa86a2c, 0xd39a4c, 0xebc072, 0xf8dd9c, 0xfff0c8), leafy: false, stone: true, wrap: 0.4 },
  basalt: { ramp: pal(0x0b0908, 0x1d1714, 0x332822, 0x4d3d32, 0x6c5848, 0x8c7764), leafy: false, stone: true, wrap: 0.25 },
  ash: { ramp: pal(0x161210, 0x2b2420, 0x463a33, 0x625249, 0x7e6c60, 0x9c8a7c), leafy: false, stone: true, wrap: 0.35 },
  magma: { ramp: pal(0x4a0800, 0x9a1a02, 0xe04a08, 0xff8a1a, 0xffd050, 0xfff4b0), leafy: false, glow: true, wrap: 0 },
  cave: { ramp: pal(0x15110f, 0x2c2420, 0x4a3d35, 0x6c5c50, 0x928070, 0xb6a592), leafy: false, stone: true, wrap: 0.25 },
  crystal: { ramp: pal(0x10183a, 0x22357a, 0x3f63c4, 0x6fa0f0, 0xb4d8ff, 0xffffff), leafy: false, wrap: 0.1, gem: true },
};
const MAT_IDS = Object.keys(MATERIALS);
const SNOW = pal(0x7d97c8, 0xaec4ea, 0xe2ecfb, 0xffffff);

// ---------------------------------------------------------------------------
// Scene: z-buffer of spheres and tapered cylinders

class Scene {
  constructor() {
    this.z = new Float32Array(N * N).fill(-1e9);
    this.nx = new Float32Array(N * N);
    this.ny = new Float32Array(N * N);
    this.nz = new Float32Array(N * N);
    this.mat = new Int8Array(N * N).fill(-1);
    this.tone = new Float32Array(N * N);
  }

  put(i, z, nx, ny, nz, mat, tone) {
    if (z <= this.z[i]) return false;
    this.z[i] = z;
    this.nx[i] = nx;
    this.ny[i] = ny;
    this.nz[i] = nz;
    this.mat[i] = MAT_IDS.indexOf(mat);
    this.tone[i] = tone;
    if (this.cover) this.cover[i] = 1;
    return true;
  }

  /**
   * Height-field relief (mountains, hills, craters, mesas). World X right,
   * Y away from the viewer, Z up; origin at the anchor (GX, GY). `hf(X, Y)`
   * gives { z, fade } (fade 0..1 blends the foot into the map's own ground);
   * `paint(X, Y, Z, slope, n)` gives [material, tone].
   *
   * Rendered column by column from front to back, as voxel-space landscapes
   * are: a screen column is one world X slice, and each sample fills the span
   * between its own top and the highest pixel drawn so far, so there are no
   * holes even on steep slopes. Ground shadows are cast along the true light
   * direction.
   */
  heightfield(hf, ex, ey, paint, step = 0.5) {
    const sE = Math.sin(ELEV);
    const cE = Math.cos(ELEV);
    this.cover ??= new Float32Array(N * N);
    this.ground ??= new Float32Array(N * N);
    const h = (X, Y) => hf(X, Y).z;
    const e = 1.5;
    for (let x = Math.max(0, Math.floor(GX - ex)); x <= Math.min(N - 1, Math.ceil(GX + ex)); x++) {
      const X = x + 0.5 - GX;
      let top = GY + ey * sE + 2;
      for (let Y = -ey; Y <= ey; Y += step) {
        const { z: Z, fade } = hf(X, Y);
        const sy = GY - (Y * sE + Z * cE);
        if (sy >= top) continue;
        const from = Math.max(0, Math.ceil(sy - 0.5));
        const to = Math.min(N - 1, Math.floor(top - 0.5));
        top = sy;
        // The foot dissolves into the map's own ground: only real relief is drawn.
        const vis = fade * smooth(3, 26, Math.abs(Z));
        if (vis <= 0) continue;
        const dzx = (h(X + e, Y) - h(X - e, Y)) / (2 * e);
        const dzy = (h(X, Y + e) - h(X, Y - e)) / (2 * e);
        const l = Math.hypot(dzx, dzy, 1);
        const wn = [-dzx / l, -dzy / l, 1 / l];
        const vn = [wn[0], -(wn[1] * sE + wn[2] * cE), wn[2] * sE - wn[1] * cE];
        const [mat, tone] = paint(X, Y, Z, Math.hypot(dzx, dzy), wn);
        const vz = Z * sE - Y * cE;
        for (let py = from; py <= to; py++) {
          const i = py * N + x;
          if (this.put(i, vz, vn[0], vn[1], vn[2], mat, tone)) this.cover[i] = vis;
        }
        if (Z > 1) {
          // Ground point under the light ray through this sample.
          const k = Z / LW[2];
          const gx = Math.round(GX + X - LW[0] * k);
          const gy = Math.round(GY - (Y - LW[1] * k) * sE);
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++)
              if (gx + dx >= 0 && gy + dy >= 0 && gx + dx < N && gy + dy < N) this.ground[(gy + dy) * N + gx + dx] = fade;
        }
      }
    }
  }

  sphere(cx, cy, cz, r, mat, tone = 0) {
    const r2 = r * r;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, Math.ceil(cy + r)); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, Math.ceil(cx + r)); x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r2) continue;
        const dz = Math.sqrt(r2 - d2);
        this.put(y * N + x, cz + dz, dx / r, dy / r, dz / r, mat, tone);
      }
  }

  /** Tapered cylinder with round caps from (x0,y0,z0) radius r0 to (x1,y1,z1) radius r1. */
  limb(x0, y0, z0, r0, x1, y1, z1, r1, mat, tone = 0) {
    const m = Math.max(r0, r1) + 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - m)); y <= Math.min(N - 1, Math.ceil(Math.max(y0, y1) + m)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - m)); x <= Math.min(N - 1, Math.ceil(Math.max(x0, x1) + m)); x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const t = clamp(((px - x0) * dx + (py - y0) * dy) / len2);
        const qx = x0 + dx * t;
        const qy = y0 + dy * t;
        const r = r0 + (r1 - r0) * t;
        const ex = px - qx;
        const ey = py - qy;
        const d = Math.hypot(ex, ey);
        if (d >= r) continue;
        const dz = Math.sqrt(r * r - d * d);
        this.put(y * N + x, z0 + (z1 - z0) * t + dz, ex / r, ey / r, dz / r, mat, tone);
      }
  }

  /**
   * Convex polyhedron (a rock): the intersection of half-spaces n·p ≤ d given
   * in world space (X right, Y away from the viewer, Z up; origin at the foot
   * GX, GY) and seen from ELEV above the horizon. Along each view ray the
   * visible face is the nearest upper bound; the plane that gives it supplies
   * the flat facet normal. The ground plane Z ≥ 0 clips the bottom.
   * `matAt(Z)` may vary the material with height (moss at the foot, say).
   */
  hull(planes, mat, tone = 0) {
    const [sE, cE] = [Math.sin(ELEV), Math.cos(ELEV)];
    // World → view: x = X; y (down) = -(Y sinE + Z cosE); z (to viewer) = Z sinE - Y cosE.
    const view = planes.map(([nx, ny, nz, d]) => [nx, -(ny * sE + nz * cE), nz * sE - ny * cE, d]);
    view.push([0, cE, -sE, 0]); // Z ≥ 0
    let reach = 0;
    for (const p of planes) reach = Math.max(reach, p[3]);
    reach = reach * 1.8 + 2;
    for (let y = Math.max(0, Math.floor(GY - reach * 1.6)); y <= Math.min(N - 1, Math.ceil(GY + reach)); y++)
      for (let x = Math.max(0, Math.floor(GX - reach)); x <= Math.min(N - 1, Math.ceil(GX + reach)); x++) {
        const vx = x + 0.5 - GX;
        const vy = y + 0.5 - GY;
        let front = Infinity;
        let back = -Infinity;
        let best = null;
        let ok = true;
        for (const p of view) {
          const rhs = p[3] - p[0] * vx - p[1] * vy;
          if (p[2] > 1e-6) {
            const z = rhs / p[2];
            if (z < front) {
              front = z;
              best = p;
            }
          } else if (p[2] < -1e-6) back = Math.max(back, rhs / p[2]);
          else if (rhs < 0) ok = false;
        }
        if (!ok || !best || front < back) continue;
        const Z = -cE * vy + sE * front;
        const m = typeof mat === "function" ? mat(Z) : mat;
        const l = Math.hypot(best[0], best[1], best[2]);
        this.put(y * N + x, front, best[0] / l, best[1] / l, best[2] / l, m, tone - 0.22 * (1 - smooth(0, 26, Z)));
      }
  }
}

/** Camera elevation for rocks and relief: the map's high three-quarter view. */
const ELEV = (52 * Math.PI) / 180;
/** The light in world space (view → world is the same symmetric rotation). */
const LW = (() => {
  const sE = Math.sin(ELEV);
  const cE = Math.cos(ELEV);
  return [L[0], -sE * L[1] - cE * L[2], -cE * L[1] + sE * L[2]];
})();

/** Smooth noise in world units (internal px) with a large period. */
const noise = (x, y, scale, seed) => vnoise(x / scale, y / scale, 4096, seed);
function fbm2(x, y, scale, oct, seed) {
  let s = 0;
  let a = 1;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * noise(x, y, scale, seed + o * 31);
    n += a;
    a *= 0.5;
    scale /= 2;
  }
  return s / n;
}
/** Ridged multifractal: sharp crests and eroded gullies. */
function ridged(x, y, scale, oct, seed) {
  let s = 0;
  let a = 1;
  let n = 0;
  let w = 1;
  for (let o = 0; o < oct; o++) {
    let r = 1 - Math.abs(2 * noise(x, y, scale, seed + o * 37) - 1);
    r *= r * w;
    w = clamp(r * 1.6);
    s += a * r;
    n += a;
    a *= 0.5;
    scale /= 2;
  }
  return s / n;
}

/**
 * Random rock planes around centre (cx, cy, cz) in world space: an ellipsoid
 * (radii a, b, c) cut by `k` facets, plus a few deeper chips for a craggy edge.
 * `flatTop` adds a horizontal cut (sandstone mesas).
 */
function rockPlanes(rnd, cx, cy, cz, a, b, c, k = 16, flatTop = 0) {
  const out = [];
  // A closed hull needs facets all round: a ring of sides, a ring of upper
  // bevels and a cap come first, then random facets and a few deep chips.
  const rot = rnd() * TAU;
  const dirs = [];
  for (let i = 0; i < 6; i++) dirs.push([rot + (i + (rnd() - 0.5) * 0.5) * (TAU / 6), (rnd() - 0.4) * 0.4]);
  for (let i = 0; i < 4; i++) dirs.push([rot + (i + 0.5 + (rnd() - 0.5) * 0.6) * (TAU / 4), 0.55 + rnd() * 0.25]);
  dirs.push([rnd() * TAU, 0.92 + rnd() * 0.08]);
  for (let i = 0; i < k; i++) dirs.push([rnd() * TAU, rnd() * 1.5 - 0.5]);
  k = dirs.length;
  for (let i = 0; i < k; i++) {
    const [ang, zz] = dirs[i];
    const sxy = Math.sqrt(1 - zz * zz);
    const n = [Math.cos(ang) * sxy, Math.sin(ang) * sxy, zz];
    const support = Math.hypot(a * n[0], b * n[1], c * n[2]);
    const d = support * (i < k - 3 ? 0.88 + rnd() * 0.12 : 0.7 + rnd() * 0.12);
    out.push([n[0], n[1], n[2], d + n[0] * cx + n[1] * cy + n[2] * cz]);
  }
  if (flatTop) {
    const tilt = (rnd() - 0.5) * 0.12;
    const n = [tilt, (rnd() - 0.5) * 0.12, 1];
    const l = Math.hypot(...n);
    out.push([n[0] / l, n[1] / l, n[2] / l, (cz + c * flatTop) / l]);
  }
  return out;
}

/** Uniform random direction; `front` keeps it facing the viewer (z ≥ -0.25). */
function direction(rnd, front = true) {
  for (;;) {
    const z = rnd() * 2 - 1;
    const a = rnd() * TAU;
    const s = Math.sqrt(1 - z * z);
    if (!front || z > -0.25) return [Math.cos(a) * s, Math.sin(a) * s, z];
  }
}

/**
 * A leafy lobe: a dark core and many small leaf clusters on its surface.
 * `pick` chooses the material per cluster (for mixed crowns).
 */
function lobe(sc, rnd, cx, cy, cz, R, pick, clusterR = [12, 24], squash = 1) {
  sc.sphere(cx, cy, cz, R * 0.86, pick(cx, cy), -0.16);
  const n = Math.round((R * R) / 110);
  for (let i = 0; i < n; i++) {
    const [dx, dy, dz] = direction(rnd);
    const k = R * (0.78 + 0.27 * rnd());
    const big = rnd() < 0.15;
    const r = big ? clusterR[1] * (1.1 + rnd() * 0.3) : clusterR[0] + rnd() * (clusterR[1] - clusterR[0]);
    const x = cx + dx * k;
    const y = cy + dy * k * squash;
    sc.sphere(x, y, cz + dz * k, r, pick(x, y), (rnd() - 0.5) * 0.16);
  }
}

// ---------------------------------------------------------------------------
// Species

function trunk(sc, rnd, topX, topY, r0, r1) {
  const midX = (GX + topX) / 2 + (rnd() - 0.5) * 14;
  const midY = (GY + topY) / 2;
  sc.limb(GX, GY - 4, 0, r0, midX, midY, 2, (r0 + r1) / 2, "bark");
  sc.limb(midX, midY, 2, (r0 + r1) / 2, topX, topY, 4, r1, "bark");
  // Root flare.
  for (const s of [-1, 1, (rnd() - 0.5) * 0.6]) {
    sc.limb(GX + s * r0 * 1.9, GY + 2, 6 + rnd() * 6, r0 * 0.35, GX + s * r0 * 0.3, GY - r0 * 1.8, 2, r0 * 0.55, "bark");
  }
}

function broadleaf(seed, leafMats, opts = {}) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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

function conifer(seed, mat) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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

function willow(seed) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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

function bush(seed, flowers) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function boulder(seed, mat, opts = {}) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function crag(seed, mat) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function stones(seed, mat) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function mountain(seed, w, h, look) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function hills(seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function mesa(seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function volcano(seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function crater(seed, w, h, look) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
function stalagmites(seed, w, h) {
  const rnd = mulberry32(seed);
  const sc = new Scene();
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
  mountain: { w: 3, h: 2, make: [201, 202, 203].map((s) => () => mountain(s, 3, 2, MTN_GREEN)) },
  peak: { w: 2, h: 2, make: [211, 212].map((s) => () => mountain(s, 2, 2, MTN_ROCK)) },
  snowMountain: { w: 3, h: 2, make: [221, 222, 223].map((s) => () => mountain(s, 3, 2, MTN_SNOW)) },
  snowPeak: { w: 2, h: 2, make: [231, 232].map((s) => () => mountain(s, 2, 2, MTN_SNOW)) },
  mesa: { w: 3, h: 2, make: [241, 242].map((s) => () => mesa(s, 3, 2)) },
  volcano: { w: 3, h: 2, make: [251, 252].map((s) => () => volcano(s, 3, 2)) },
  hills: { w: 3, h: 2, make: [261, 262].map((s) => () => hills(s, 3, 2)) },
  crater: { w: 2, h: 2, make: [271, 272].map((s) => () => crater(s, 2, 2, CRATER_ROUGH)) },
  lavaCrater: { w: 2, h: 2, make: [281].map((s) => () => crater(s, 2, 2, CRATER_LAVA)) },
  stalagmites: { w: 2, h: 1, make: [291, 292].map((s) => () => stalagmites(s, 2, 1)) },
};

const SPECIES = {
  oak: [11, 12, 13, 14].map((s) => () => broadleaf(s, ["leaf", "leaf", "leafDeep"])),
  autumn: [
    () => broadleaf(21, ["autumn", "autumn", "golden"]),
    () => broadleaf(22, ["golden", "golden", "autumn"]),
    () => broadleaf(23, ["leaf", "autumn", "golden"]),
  ],
  blossom: [31, 32].map((s) => () => broadleaf(s, ["leafDeep", "blossom", "blossom", "blossom", "blossom"], { crown: 112 })),
  fir: [41, 42, 43, 44].map((s) => () => conifer(s, "fir")),
  firSnow: [51, 52, 53].map((s) => () => conifer(s, "firSnow")),
  willow: [61, 62, 63].map((s) => () => willow(s)),
  bush: [
    () => bush(71, "berry"),
    () => bush(72, "bloom"),
    () => bush(73, "berry"),
  ],
  boulder: [81, 82, 83, 84].map((s) => () => boulder(s, "stone")),
  boulderSand: [91, 92, 93].map((s) => () => boulder(s, "sandstone", { flatTop: 0.55, tall: 0.8 })),
  boulderSnow: [101, 102, 103].map((s) => () => boulder(s, "stoneSnow")),
  boulderMoss: [111, 112].map((s) => () => boulder(s, (Z) => (Z < 16 ? "moss" : "stone"), { tall: 0.6 })),
  crag: [121, 122, 123].map((s) => () => crag(s, "stone")),
  cragSand: [131, 132].map((s) => () => crag(s, "sandstone")),
  stones: [141, 142, 143].map((s) => () => stones(s, "stone")),
  stonesSand: [151, 152].map((s) => () => stones(s, "sandstone")),
  boulderLava: [161, 162].map((s) => () => boulder(s, "basalt", { tall: 0.85 })),
  stonesLava: [171, 172].map((s) => () => stones(s, "basalt")),
  boulderCave: [181, 182].map((s) => () => boulder(s, "cave")),
  stonesCave: [191, 192].map((s) => () => stones(s, "cave")),
};

// ---------------------------------------------------------------------------
// Shading

function shade(sc, seed) {
  const col = new Float32Array(N * N * 3);
  const alpha = new Float32Array(N * N);
  let zmin = Infinity;
  let zmax = -Infinity;
  let ymin = N;
  let ymax = 0;
  for (let i = 0; i < N * N; i++)
    if (sc.mat[i] >= 0 && MATERIALS[MAT_IDS[sc.mat[i]]].leafy) {
      zmin = Math.min(zmin, sc.z[i]);
      zmax = Math.max(zmax, sc.z[i]);
      ymin = Math.min(ymin, Math.floor(i / N));
      ymax = Math.max(ymax, Math.floor(i / N));
    }

  // Self-shadow: march towards the light through the z-buffer, then soften.
  const occ = new Float32Array(N * N);
  const sx = L[0] / LXY;
  const sy = L[1] / LXY;
  const zs = L[2] / LXY;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (sc.mat[i] < 0) continue;
      for (let k = 4; k < Math.max(90, N * 0.4); k += 3) {
        const px = Math.round(x + sx * k);
        const py = Math.round(y + sy * k);
        if (px < 0 || py < 0 || px >= N || py >= N) break;
        if (sc.z[py * N + px] > sc.z[i] + zs * k + 3) {
          occ[i] = 1;
          break;
        }
      }
    }
  const soft = blur(occ, 3, 2);

  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (sc.mat[i] < 0) continue;
      const m = MATERIALS[MAT_IDS[sc.mat[i]]];
      alpha[i] = sc.cover ? sc.cover[i] : 1;
      if (m.glow) {
        // Molten rock lights itself: no shading, a bright core and a crust.
        const crust = vnoise(x / 5, y / 5, 4096, seed + 13);
        const c = ramp(m.ramp, clamp(sc.tone[i] + 0.35 + (crust - 0.5) * 0.5));
        col[i * 3] = c[0];
        col[i * 3 + 1] = c[1];
        col[i * 3 + 2] = c[2];
        continue;
      }
      let nx = sc.nx[i];
      let ny = sc.ny[i];
      let nz = sc.nz[i];
      if (m.leafy) {
        // Leaf-scale bumps on the normal.
        const e = 1.5;
        const f = 1 / 3.2;
        const gx = vnoise((x + e) * f, y * f, 4096, seed) - vnoise((x - e) * f, y * f, 4096, seed);
        const gy = vnoise(x * f, (y + e) * f, 4096, seed) - vnoise(x * f, (y - e) * f, 4096, seed);
        nx += gx * 1.6;
        ny += gy * 1.6;
        const l = Math.hypot(nx, ny, nz);
        nx /= l;
        ny /= l;
        nz /= l;
      }
      const lam = nx * L[0] + ny * L[1] + nz * L[2];
      const wrap = clamp((lam + m.wrap) / (1 + m.wrap));
      const sh = soft[i];
      const ao = m.leafy ? Math.pow(clamp((sc.z[i] - zmin) / Math.max(1, zmax - zmin)), 0.75) : m.stone ? 0.85 : 0.7;
      const sky = clamp(0.5 - ny * 0.5);
      const lit = wrap * (1 - 0.7 * sh);
      let t = m.stone
        ? 0.06 + 0.9 * lit + 0.1 * sky + sc.tone[i]
        : 0.0 + 0.78 * lit + 0.18 * ao + 0.08 * sky + sc.tone[i];
      if (m.leafy) {
        // The underside of the crown sits in its own shade.
        t -= 0.2 * smooth(ymin + (ymax - ymin) * 0.45, ymax, y);
        t += (vnoise(x / 2.2, y / 2.2, 4096, seed + 7) - 0.5) * 0.16;
        if (vnoise(x / 1.6, y / 1.6, 4096, seed + 9) < 0.14) t -= 0.18; // gaps between leaves
      } else if (m.stone) {
        // Weathered stone: blotches, fine grain, darker pits.
        t += (vnoise(x / 14, y / 11, 4096, seed + 4) - 0.5) * 0.12;
        t += (vnoise(x / 4, y / 4, 4096, seed + 8) - 0.5) * 0.08;
        t += (vnoise(x / 1.4, y / 1.4, 4096, seed + 5) - 0.5) * 0.07;
        if (m.grassy) {
          // Tufts and darker clumps, like the meadow texture around it.
          t += (vnoise(x / 1.2, y / 3.2, 4096, seed + 14) - 0.5) * 0.22;
          t += (vnoise(x / 22, y / 18, 4096, seed + 15) - 0.5) * 0.18;
        }
      } else {
        t += (vnoise(x / 1.5, y / 6, 4096, seed + 3) - 0.5) * 0.25; // bark grain
      }
      if (m.gem) t = 0.25 + 0.55 * lit + 0.35 * Math.pow(clamp(lam), 6) + sc.tone[i];
      let c = ramp(m.ramp, t);
      if (m.hi && lam > 0.62 && sh < 0.5) c = mix(c, m.hi, Math.min(0.7, (lam - 0.62) * 1.8 * (1 - sh)));
      // Cool sky light in the shade, a little warmth in the sun.
      c = mix(c, [c[0] * 0.72, c[1] * 0.86, c[2] * 1.25], (1 - lit) * 0.3);
      c = mix(c, [c[0] * 1.08, c[1] * 1.04, c[2] * 0.9], lit * 0.35);
      if (m.snow) {
        const up = smooth(-0.05, -0.55, ny);
        const patch = m.stone ? smooth(0.2, 0.35, vnoise(x / 16, y / 16, 4096, seed + 11)) : smooth(0.38, 0.55, vnoise(x / 9, y / 9, 4096, seed + 11));
        const s = up * patch;
        if (s > 0) c = mix(c, ramp(SNOW, clamp(0.25 + 0.75 * wrap * (1 - 0.5 * sh))), s);
      }
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
    }
  return { col, alpha };
}

/** Separable box blur, `passes` times. */
function blur(src, radius, passes) {
  let a = Float32Array.from(src);
  let b = new Float32Array(N * N);
  const w = 2 * radius + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) {
      let s = 0;
      for (let x = -radius; x <= radius; x++) s += a[y * N + clamp(x, 0, N - 1)];
      for (let x = 0; x < N; x++) {
        b[y * N + x] = s / w;
        s += a[y * N + Math.min(N - 1, x + radius + 1)] - a[y * N + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let y = -radius; y <= radius; y++) s += b[clamp(y, 0, N - 1) * N + x];
      for (let y = 0; y < N; y++) {
        a[y * N + x] = s / w;
        s += b[Math.min(N - 1, y + radius + 1) * N + x] - b[Math.max(0, y - radius) * N + x];
      }
    }
  }
  return a;
}

/** Cast shadow on the ground, towards the bottom right, plus a contact shadow at the foot. */
function castShadow(sc) {
  if (sc.ground) return blur(sc.ground, 9, 3);
  const s = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (sc.mat[y * N + x] < 0) continue;
      const h = Math.max(0, GY - y);
      const px = Math.round(x + h * 0.45);
      const py = Math.round(GY + h * 0.1 - 6);
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const qx = px + dx;
          const qy = py + dy;
          if (qx >= 0 && qy >= 0 && qx < N && qy < N) s[qy * N + qx] = 1;
        }
    }
  let x0 = N;
  let x1 = 0;
  for (let y = GY - 40; y < GY; y++)
    for (let x = 0; x < N; x++)
      if (sc.mat[y * N + x] >= 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const rx = clamp((x1 - x0) / 2 + 12, 30, 140);
  const cx = x1 >= x0 ? (x0 + x1) / 2 + 6 : GX + 6;
  for (let y = GY - 30; y < Math.min(N, GY + 30); y++)
    for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(N, cx + rx); x++) {
      const d = Math.hypot((x - cx) / rx, (y - GY) / 16);
      if (d < 1) s[y * N + x] = Math.max(s[y * N + x], 1 - d * d);
    }
  return blur(s, 7, 3);
}

// ---------------------------------------------------------------------------
// Downsample, trim, pack

function downsample(col, alpha) {
  const out = new Uint8Array(OUT * OUT * 4);
  for (let y = 0; y < OUT; y++)
    for (let x = 0; x < OUT; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let dy = 0; dy < SS; dy++)
        for (let dx = 0; dx < SS; dx++) {
          const i = (y * SS + dy) * N + x * SS + dx;
          if (!(alpha[i] > 0)) continue;
          r += col[i * 3];
          g += col[i * 3 + 1];
          b += col[i * 3 + 2];
          a += alpha[i];
          n++;
        }
      const o = (y * OUT + x) * 4;
      if (n) {
        out[o] = Math.round(clamp(r / n) * 255);
        out[o + 1] = Math.round(clamp(g / n) * 255);
        out[o + 2] = Math.round(clamp(b / n) * 255);
        out[o + 3] = Math.round((a / (SS * SS)) * 255);
      }
    }
  return out;
}

function downsampleShadow(s) {
  const out = new Uint8Array(OUT * OUT * 4);
  for (let y = 0; y < OUT; y++)
    for (let x = 0; x < OUT; x++) {
      let a = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) a += s[(y * SS + dy) * N + x * SS + dx];
      out[(y * OUT + x) * 4 + 3] = Math.round(clamp(a / (SS * SS)) * 255);
    }
  return out;
}

function trim(px) {
  let x0 = OUT;
  let y0 = OUT;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < OUT; y++)
    for (let x = 0; x < OUT; x++)
      if (px[(y * OUT + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const PAD = 4;
const ATLAS_W = 2048;

function pack(frames) {
  const order = [...frames].sort((a, b) => b.box.h - a.box.h);
  let x = PAD;
  let y = PAD;
  let row = 0;
  for (const f of order) {
    if (x + f.box.w + PAD > ATLAS_W) {
      x = PAD;
      y += row + PAD;
      row = 0;
    }
    f.at = { x, y };
    x += f.box.w + PAD;
    row = Math.max(row, f.box.h);
  }
  return y + row + PAD;
}

// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const previewAt = args.indexOf("--preview");
const previewDir = previewAt >= 0 ? args[previewAt + 1] : null;
const only = args.find((a, i) => !a.startsWith("--") && (previewAt < 0 || i !== previewAt + 1));

/** Renders one kind into frames (object + shadow) of the given atlas group. */
function render(frames, kind, k, make, frame) {
  setFrame(...frame);
  const t0 = Date.now();
  const sc = make();
  const { col, alpha } = shade(sc, 1000 + k * 17 + kind.length);
  const px = downsample(col, alpha);
  const shadow = downsampleShadow(castShadow(sc));
  const anchor = { x: GX / N, y: GY / N };
  frames.push({ name: `${kind}_${k}`, px, out: OUT, anchor, box: trim(px) });
  frames.push({ name: `${kind}_${k}_shadow`, px: shadow, out: OUT, anchor, box: trim(shadow) });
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

function writePreview(name, frames) {
  // Each object on a grass-coloured cell with its shadow, 6 per row.
  const objs = frames.filter((f) => !f.name.endsWith("_shadow"));
  if (!objs.length) return;
  const cell = Math.max(...objs.map((f) => f.out));
  const cols = cell > 256 ? 3 : 6;
  const W = cols * cell;
  const H = Math.ceil(objs.length / cols) * cell;
  const img = new Uint8Array(W * H * 4);
  const bg = hex(0x3f8a2a);
  objs.forEach((f, n) => {
    const shadow = frames.find((g) => g.name === `${f.name}_shadow`).px;
    const ox = (n % cols) * cell;
    const oy = Math.floor(n / cols) * cell;
    for (let y = 0; y < cell; y++)
      for (let x = 0; x < cell; x++) {
        const o = ((oy + y) * W + ox + x) * 4;
        img[o + 3] = 255;
        if (x >= f.out || y >= f.out) {
          for (let c = 0; c < 3; c++) img[o + c] = Math.round(bg[c] * 255);
          continue;
        }
        const i = (y * f.out + x) * 4;
        const sa = (shadow[i + 3] / 255) * 0.45;
        const ta = f.px[i + 3] / 255;
        for (let c = 0; c < 3; c++) {
          const ground = bg[c] * (1 - sa);
          img[o + c] = Math.round((ground * (1 - ta) + (f.px[i + c] / 255) * ta) * 255);
        }
      }
  });
  mkdirSync(previewDir, { recursive: true });
  writeFileSync(join(previewDir, `${name}-preview.png`), pngRGBA(W, H, img));
}

function writeAtlas(name, frames) {
  if (!frames.length) return;
  const H = pack(frames);
  const img = new Uint8Array(ATLAS_W * H * 4);
  const json = { frames: {}, meta: { image: `${name}.webp`, format: "RGBA8888", size: { w: ATLAS_W, h: H }, scale: "2" } };
  for (const f of frames) {
    const { box, at, out } = f;
    for (let y = 0; y < box.h; y++)
      for (let x = 0; x < box.w; x++) {
        const s = ((box.y + y) * out + box.x + x) * 4;
        const d = ((at.y + y) * ATLAS_W + at.x + x) * 4;
        for (let c = 0; c < 4; c++) img[d + c] = f.px[s + c];
      }
    json.frames[f.name] = {
      frame: { x: at.x, y: at.y, w: box.w, h: box.h },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: box.x, y: box.y, w: box.w, h: box.h },
      sourceSize: { w: out, h: out },
      anchor: f.anchor,
    };
  }
  const outDir = `public/assets/${name}`;
  mkdirSync(outDir, { recursive: true });
  const tmp = join(outDir, `${name}.png`);
  writeFileSync(tmp, pngRGBA(ATLAS_W, H, img));
  execFileSync("cwebp", ["-quiet", "-q", "92", "-alpha_q", "100", "-m", "6", tmp, "-o", join(outDir, `${name}.webp`)]);
  rmSync(tmp);
  writeFileSync(join(outDir, `${name}.json`), JSON.stringify(json, null, 1));
  console.log(`${name}: atlas ${ATLAS_W}×${H}, ${frames.length} frames`);
}

for (const [name, frames] of Object.entries(groups)) {
  if (previewDir) writePreview(name, frames);
  else writeAtlas(name, frames);
}
