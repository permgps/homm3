// The pre-rendered 3D look of the painted figures: a tiny scene per frame,
// rasterised into a z-buffer with per-pixel normals and material ids, then
// shaded with one directional light from the top left (wrap-around diffuse,
// self-shadow by a ray march through the z-buffer, depth-based ambient
// occlusion). Rendered at SS× the output size; atlas.mjs downsamples it.
//
// Exports
//   SS                 supersampling factor (2): internal px per output px.
//   L, LXY             the light in view space (x right, y down, z to the viewer)
//                      from the top left, and the length of its xy part.
//   ELEV               camera elevation of the map's high three-quarter view (52°).
//   LW                 the same light in world space (X right, Y away, Z up).
//   makeFrame(out, gx, gy) -> { out, ss, n, gx, gy }
//                      frame geometry: square output size `out`, internal size
//                      n = out·SS, foot point (gx, gy) in internal px (the sprite
//                      anchor is { x: gx / n, y: gy / n }).
//   new Scene(frame, materials)
//                      z-buffer, normals, material ids and tone of one frame.
//                      `materials` maps a material key to its definition
//                      { ramp: rgb[] (lib.mjs hex), wrap, leafy?, stone?, grassy?,
//                      snow?, glow?, gem?, hi?: rgb }; at most 127 keys.
//     .sphere(cx, cy, cz, r, mat, tone = 0)
//                      a sphere in view space (leaf clusters, fruit).
//     .limb(x0, y0, z0, r0, x1, y1, z1, r1, mat, tone = 0)
//                      a tapered cylinder with round caps (trunks, branches).
//     .hull(planes, mat, tone = 0)
//                      a convex polyhedron: half-spaces [nx, ny, nz, d] (n·p ≤ d) in
//                      world space around the foot, seen from ELEV, clipped by the
//                      ground Z ≥ 0; `mat` may be a function of the height Z.
//     .heightfield(hf, ex, ey, paint, step = 0.5)
//                      height-field columns around the foot: hf(X, Y) -> { z, fade },
//                      paint(X, Y, Z, slope, normal) -> [mat, tone]; fills
//                      `cover` (alpha) and `ground` (cast-shadow mask).
//   rockPlanes(rnd, cx, cy, cz, a, b, c, k = 16, flatTop = 0) -> planes
//                      facets of a rock around an ellipsoid (radii a, b, c) for hull().
//   direction(rnd, front = true) -> [x, y, z]
//                      a random unit vector (front: facing the viewer, z > -0.25).
//   lobe(sc, rnd, cx, cy, cz, R, pick, clusterR = [12, 24], squash = 1)
//                      a leafy lobe: a dark core sphere and leaf-cluster spheres on its
//                      surface; pick(x, y) -> material key.
//   noise(x, y, scale, seed), fbm2(x, y, scale, oct, seed), ridged(x, y, scale, oct, seed)
//                      smooth, fractal and ridged noise in internal px (period 4096 cells).
//   SHADE_DEFAULTS     the nature painter's shading parameters (see shade).
//   shade(sc, seed, options = {}) -> { col: Float32Array(n·n·3), alpha: Float32Array(n·n) }
//                      lights a scene. Options (defaults in SHADE_DEFAULTS):
//                      marchStart 4, marchStep 3, marchMin 90, marchFrac 0.4 (the march
//                      runs to max(marchMin, n·marchFrac) px), marchBias 3, softRadius 3,
//                      softPasses 2 (blur of the self-shadow), shadowDepth 0.7 (light lost
//                      in self-shadow), snow: rgb ramp of the snow cover laid on the
//                      up-facing parts of `snow` materials (required when one is used).
import { TAU, clamp, mix, ramp, smooth, vnoise } from "./lib.mjs";
import { blur } from "./shadow.mjs";

/** Supersampling factor: frames are rendered at SS× and downsampled. */
export const SS = 2;

/** The light from the top left, in view space. */
export const L = (() => {
  const v = [-0.55, -0.75, 0.38];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();
export const LXY = Math.hypot(L[0], L[1]);

/** Camera elevation for rocks and relief: the map's high three-quarter view. */
export const ELEV = (52 * Math.PI) / 180;
/** The light in world space (view → world is the same symmetric rotation). */
export const LW = (() => {
  const sE = Math.sin(ELEV);
  const cE = Math.cos(ELEV);
  return [L[0], -sE * L[1] - cE * L[2], -cE * L[1] + sE * L[2]];
})();

/** Frame geometry: square output size, internal size and the foot (anchor) in internal px. */
export function makeFrame(out, gx, gy) {
  return { out, ss: SS, n: out * SS, gx, gy };
}

// ---------------------------------------------------------------------------
// Scene: z-buffer of spheres, tapered cylinders, convex hulls and height fields

export class Scene {
  constructor(frame, materials) {
    const N = frame.n;
    this.frame = frame;
    this.materials = materials;
    this.ids = Object.keys(materials);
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
    this.mat[i] = this.ids.indexOf(mat);
    this.tone[i] = tone;
    if (this.cover) this.cover[i] = 1;
    return true;
  }

  /**
   * Height-field relief (mountains, hills, craters, mesas). World X right,
   * Y away from the viewer, Z up; origin at the anchor (gx, gy). `hf(X, Y)`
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
    const { n: N, gx: GX, gy: GY } = this.frame;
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
    const N = this.frame.n;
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
    const N = this.frame.n;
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
   * gx, gy) and seen from ELEV above the horizon. Along each view ray the
   * visible face is the nearest upper bound; the plane that gives it supplies
   * the flat facet normal. The ground plane Z ≥ 0 clips the bottom.
   * `matAt(Z)` may vary the material with height (moss at the foot, say).
   */
  hull(planes, mat, tone = 0) {
    const { n: N, gx: GX, gy: GY } = this.frame;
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

// ---------------------------------------------------------------------------
// Geometry and noise helpers

/** Smooth noise in world units (internal px) with a large period. */
export const noise = (x, y, scale, seed) => vnoise(x / scale, y / scale, 4096, seed);

export function fbm2(x, y, scale, oct, seed) {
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
export function ridged(x, y, scale, oct, seed) {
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
export function rockPlanes(rnd, cx, cy, cz, a, b, c, k = 16, flatTop = 0) {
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
export function direction(rnd, front = true) {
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
export function lobe(sc, rnd, cx, cy, cz, R, pick, clusterR = [12, 24], squash = 1) {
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
// Shading

/** The nature painter's shading parameters; shade() takes any of them as options. */
export const SHADE_DEFAULTS = Object.freeze({
  marchStart: 4,
  marchStep: 3,
  marchMin: 90,
  marchFrac: 0.4,
  marchBias: 3,
  softRadius: 3,
  softPasses: 2,
  shadowDepth: 0.7,
  snow: null,
});

export function shade(sc, seed, options = {}) {
  const o = { ...SHADE_DEFAULTS, ...options };
  const N = sc.frame.n;
  const mats = sc.ids.map((id) => sc.materials[id]);
  const col = new Float32Array(N * N * 3);
  const alpha = new Float32Array(N * N);
  let zmin = Infinity;
  let zmax = -Infinity;
  let ymin = N;
  let ymax = 0;
  for (let i = 0; i < N * N; i++)
    if (sc.mat[i] >= 0 && mats[sc.mat[i]].leafy) {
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
      for (let k = o.marchStart; k < Math.max(o.marchMin, N * o.marchFrac); k += o.marchStep) {
        const px = Math.round(x + sx * k);
        const py = Math.round(y + sy * k);
        if (px < 0 || py < 0 || px >= N || py >= N) break;
        if (sc.z[py * N + px] > sc.z[i] + zs * k + o.marchBias) {
          occ[i] = 1;
          break;
        }
      }
    }
  const soft = blur(occ, N, o.softRadius, o.softPasses);

  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (sc.mat[i] < 0) continue;
      const m = mats[sc.mat[i]];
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
      const lit = wrap * (1 - o.shadowDepth * sh);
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
        if (!o.snow) throw new Error("shade: a snow material needs the `snow` ramp option");
        const up = smooth(-0.05, -0.55, ny);
        const patch = m.stone ? smooth(0.2, 0.35, vnoise(x / 16, y / 16, 4096, seed + 11)) : smooth(0.38, 0.55, vnoise(x / 9, y / 9, 4096, seed + 11));
        const s = up * patch;
        if (s > 0) c = mix(c, ramp(o.snow, clamp(0.25 + 0.75 * wrap * (1 - 0.5 * sh))), s);
      }
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
    }
  return { col, alpha };
}
