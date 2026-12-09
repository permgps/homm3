// Paints the adventure-map terrain textures procedurally: our own art, no
// third-party images. Each texture is seamless (tiles in both directions), 512 px,
// and covers 4×4 map tiles at 2× density. Everything is deterministic.
//
// Rendering: each texture is painted on a wrap-around canvas (noise, Worley
// cells, scattered dabs) and lit from the top left through its own height
// field; the textures keep their own techniques. Output: seamless .webp
// textures (cwebp -q 90) in public/assets/terrain/, one per terrain.
//
// Shared modules: the base ground ramp of each terrain comes from
// paint/palette.mjs (MATERIALS.<terrain>Ground, swampWater, lavaCrust); the
// noise, colour and PNG helpers from paint/lib.mjs.
//
// Usage: npm run paint                    (writes public/assets/terrain/*.webp, needs cwebp)
//        node scripts/paint-terrain.mjs --preview <dir> [names...]   (2×2 PNG previews)
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  TAU,
  clamp,
  fbm,
  hex,
  ihash,
  mix,
  mod,
  mul,
  mulberry32,
  png,
  ramp,
  smooth,
  stretch,
  worley,
} from "./paint/lib.mjs";
import { MATERIALS as PALETTE } from "./paint/palette.mjs";

const S = 512;

// ---------------------------------------------------------------------------
// Canvas with wrap-around painting

class Canvas {
  constructor() {
    this.c = new Float32Array(S * S * 3);
    this.h = new Float32Array(S * S);
  }

  get(x, y) {
    const i = (mod(Math.round(y), S) * S + mod(Math.round(x), S)) * 3;
    return [this.c[i], this.c[i + 1], this.c[i + 2]];
  }

  height(x, y) {
    return this.h[mod(y, S) * S + mod(x, S)];
  }

  set(x, y, col) {
    const i = (y * S + x) * 3;
    this.c[i] = col[0];
    this.c[i + 1] = col[1];
    this.c[i + 2] = col[2];
  }

  blend(x, y, col, a) {
    if (a <= 0) return;
    const i = (mod(y, S) * S + mod(x, S)) * 3;
    this.c[i] += (col[0] - this.c[i]) * a;
    this.c[i + 1] += (col[1] - this.c[i + 1]) * a;
    this.c[i + 2] += (col[2] - this.c[i + 2]) * a;
  }

  /** Fills colour and height from a per-pixel function of (u, v, x, y). */
  fill(fn) {
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const r = fn(x / S, y / S, x, y);
        this.set(x, y, r.col);
        this.h[y * S + x] = r.h ?? 0;
      }
  }

  /** Soft round dab; `hard` 0..1 is how much of the radius is fully opaque. */
  dab(cx, cy, rad, col, alpha = 1, hard = 0.6, sx = 1, sy = 1) {
    const ex = rad * sx + 1;
    const ey = rad * sy + 1;
    const edge = Math.max(0.7, rad * (1 - hard));
    for (let y = Math.floor(cy - ey); y <= Math.ceil(cy + ey); y++)
      for (let x = Math.floor(cx - ex); x <= Math.ceil(cx + ex); x++) {
        const d = Math.hypot((x - cx) / sx, (y - cy) / sy);
        this.blend(x, y, col, alpha * clamp((rad - d) / edge + 0.5));
      }
  }

  /** Tapered stroke from (x0,y0) to (x1,y1), width w0→w1, colour c0→c1. */
  stroke(x0, y0, x1, y1, w0, w1, c0, c1, alpha = 1) {
    const m = Math.max(w0, w1) / 2 + 1;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len2 = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.ceil(Math.max(y0, y1) + m); y++)
      for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.ceil(Math.max(x0, x1) + m); x++) {
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / len2);
        const d = Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
        const w = (w0 + (w1 - w0) * t) / 2;
        const a = clamp(w - d + 0.5);
        if (a > 0) this.blend(x, y, mix(c0, c1, t), alpha * a);
      }
  }

  /** Grass blade: two strokes with a slight bend. */
  blade(x, y, len, ang, w, c0, c1, alpha, bend = 0.25) {
    const mx = x + Math.cos(ang) * len * 0.55;
    const my = y + Math.sin(ang) * len * 0.55;
    const a2 = ang + bend;
    const tx = mx + Math.cos(a2) * len * 0.45;
    const ty = my + Math.sin(a2) * len * 0.45;
    const cm = mix(c0, c1, 0.55);
    this.stroke(x, y, mx, my, w, w * 0.6, c0, cm, alpha);
    this.stroke(mx, my, tx, ty, w * 0.6, 0.25, cm, c1, alpha);
  }

  /** Small shaded stone: cast shadow, body, rim light. */
  pebble(cx, cy, r, col, rnd, alpha = 1) {
    const sx = 0.8 + rnd() * 0.5;
    const sy = 0.65 + rnd() * 0.3;
    this.dab(cx + r * 0.35, cy + r * 0.45, r * 1.05, [0.1, 0.07, 0.04], 0.45 * alpha, 0.2, sx, sy);
    this.dab(cx, cy, r, mul(col, 0.72), alpha, 0.75, sx, sy);
    this.dab(cx - r * 0.12, cy - r * 0.15, r * 0.78, col, alpha, 0.5, sx, sy);
    this.dab(cx - r * 0.35, cy - r * 0.4, r * 0.32, mix(col, [1, 1, 0.95], 0.55), 0.8 * alpha, 0.3, sx, sy);
  }

  /**
   * Angular stone, splatted into colour and height before `light()`: a convex
   * polygon pyramid (the minimum of 5–8 facet planes) with a slightly tilted
   * flat top. Lit, the facets give the crisp light and shade of pre-rendered
   * rubble instead of the soft dome of a dab. `sy` < 1 squashes the stone, as
   * seen from the map's high three-quarter view.
   */
  rock(cx, cy, r, rnd, palette, { tall = 1, sx = 1, sy = 0.78 } = {}) {
    const k = 5 + Math.floor(rnd() * 4);
    const rot = rnd() * TAU;
    const facets = [];
    for (let i = 0; i < k; i++) {
      const a = rot + (i + (rnd() - 0.5) * 0.7) * (TAU / k);
      facets.push([Math.cos(a), Math.sin(a), r * (0.72 + rnd() * 0.4), 0.55 + rnd() * 0.9]);
    }
    const slope = 0.05 * tall;
    const top = r * slope * (0.3 + rnd() * 0.35);
    const tx = (rnd() - 0.5) * slope * 0.5;
    const ty = (rnd() - 0.5) * slope * 0.5;
    const base = mul(palette[Math.floor(rnd() * palette.length)], 0.88 + rnd() * 0.24);
    const ground = this.height(Math.round(cx), Math.round(cy));
    const seed = Math.floor(rnd() * 1e6);
    const ex = r * 1.15 * sx + 2;
    const ey = r * 1.15 * sy + 2;
    for (let y = Math.floor(cy - ey); y <= Math.ceil(cy + ey); y++)
      for (let x = Math.floor(cx - ex); x <= Math.ceil(cx + ex); x++) {
        const px = (x - cx) / sx;
        const py = (y - cy) / sy;
        let h = top + tx * px + ty * py;
        for (const [nx, ny, d, fs] of facets) h = Math.min(h, fs * slope * (d - (px * nx + py * ny)));
        if (h <= -slope) continue;
        const a = clamp(h / (slope * 0.6) + 0.5);
        if (a <= 0) continue;
        const i = mod(y, S) * S + mod(x, S);
        this.h[i] = Math.max(this.h[i], ground + Math.max(0, h));
        // Mottled surface: lichen-like blotches and fine grain; the foot is grimier.
        const blot = fbm(mod(x, S) / S, mod(y, S) / S, 64, 2, seed % 997) - 0.5;
        const grain = ihash(mod(x, S), mod(y, S), seed) - 0.5;
        const foot = smooth(0, top * 0.6, h);
        const col = mul(base, (0.82 + 0.18 * foot) * (1 + blot * 0.35 + grain * 0.12));
        this.blend(x, y, col, a);
      }
  }

  /**
   * Lights the canvas by its height field from the top-left. `strength` scales
   * the effect; `shadowLen` > 0 adds short cast shadows.
   */
  light(strength, bump, shadowLen = 0, shadowK = 4, shadowSlope = 0.012) {
    const L = [-0.5, -0.6, 0.62];
    const ln = Math.hypot(...L);
    const flat = L[2] / ln;
    const out = new Float32Array(S * S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const dx = (this.height(x + 1, y) - this.height(x - 1, y)) * bump;
        const dy = (this.height(x, y + 1) - this.height(x, y - 1)) * bump;
        const nl = Math.hypot(dx, dy, 1);
        const diff = Math.max(0, (-dx * L[0] - dy * L[1] + L[2]) / (nl * ln));
        let k = 1 + (diff / flat - 1) * strength;
        if (shadowLen > 0) {
          const h0 = this.height(x, y);
          let sh = 0;
          for (let s = 1; s <= shadowLen; s++) {
            const hx = this.height(x - Math.round(0.63 * s), y - Math.round(0.77 * s));
            sh = Math.max(sh, (hx - h0 - s * shadowSlope) * shadowK);
          }
          k *= 1 - clamp(sh) * 0.45;
        }
        out[y * S + x] = k;
      }
    for (let i = 0; i < S * S; i++) {
      this.c[i * 3] *= out[i];
      this.c[i * 3 + 1] *= out[i];
      this.c[i * 3 + 2] *= out[i];
    }
    return out;
  }

  /**
   * Ambient occlusion from the height field: darkens ground that lies below
   * its surroundings (the foot of stones, gaps in rubble).
   */
  occlude(radius, k, max = 0.5) {
    const blur = boxBlur(this.h, radius);
    for (let i = 0; i < S * S; i++) {
      const o = 1 - clamp((blur[i] - this.h[i]) * k) * max;
      this.c[i * 3] *= o;
      this.c[i * 3 + 1] *= o;
      this.c[i * 3 + 2] *= o;
    }
  }

  /** Saturation and contrast around mid-grey, then clamp. */
  grade(sat = 1.1, contrast = 1.05) {
    for (let i = 0; i < S * S; i++) {
      const r = this.c[i * 3];
      const g = this.c[i * 3 + 1];
      const b = this.c[i * 3 + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      for (let k = 0; k < 3; k++) {
        const v = l + (this.c[i * 3 + k] - l) * sat;
        this.c[i * 3 + k] = clamp((v - 0.5) * contrast + 0.5);
      }
    }
  }

  /** Scatter helper: n random points, wrapped. */
  static scatter(rnd, n, fn) {
    for (let i = 0; i < n; i++) fn(rnd() * S, rnd() * S, i);
  }
}

/** Wrapping separable box blur of an S×S field. */
function boxBlur(src, r) {
  const tmp = new Float32Array(S * S);
  const out = new Float32Array(S * S);
  const n = 2 * r + 1;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += src[y * S + mod(x + k, S)];
      tmp[y * S + x] = sum / n;
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += tmp[mod(y + k, S) * S + x];
      out[y * S + x] = sum / n;
    }
  return out;
}

// ---------------------------------------------------------------------------
// Terrains

const TERRAINS = {
  grass() {
    const cv = new Canvas();
    const rnd = mulberry32(11);
    const stops = PALETTE.grassGround.map(hex);
    const sun = hex(0xa9cc4c);
    cv.fill((u, v) => {
      const n1 = stretch(fbm(u, v, 3, 5, 1), 2.4);
      const n2 = stretch(fbm(u, v, 5, 4, 2), 2.6);
      let col = ramp(stops, n1 * 0.85 + n2 * 0.15);
      col = mix(col, sun, smooth(0.65, 1, n2) * 0.35);
      return { col, h: fbm(u, v, 6, 5, 3) * 0.7 + fbm(u, v, 32, 3, 4) * 0.3 };
    });
    cv.light(0.45, 6);
    // Dark hollows and sunlit patches under the blades.
    Canvas.scatter(rnd, 260, (x, y) => cv.dab(x, y, 5 + rnd() * 9, mul(cv.get(x, y), 0.68), 0.3, 0.1));
    Canvas.scatter(rnd, 160, (x, y) => cv.dab(x, y, 4 + rnd() * 7, mix(cv.get(x, y), sun, 0.3), 0.22, 0.1));
    // Blades: dark first, then light ones on top.
    for (const light of [false, true]) {
      Canvas.scatter(rnd, light ? 6500 : 9000, (x, y) => {
        const base = cv.get(x, y);
        const ang = -Math.PI / 2 + (rnd() - 0.5) * 1.2;
        const len = 3.5 + rnd() * 5;
        const c0 = light ? base : mul(base, 0.62);
        const c1 = light ? mix(mul(base, 1.35), sun, 0.35) : mul(base, 0.85);
        cv.blade(x, y, len, ang, 1.5 + rnd() * 0.8, c0, c1, 0.8, (rnd() - 0.5) * 0.7);
      });
    }
    // Flowers in small clusters.
    const petals = [0xfff4c4, 0xffd23f, 0xe58ae6, 0x8ec5ff, 0xff8a7a].map(hex);
    Canvas.scatter(rnd, 46, (x, y) => {
      const col = petals[Math.floor(rnd() * petals.length)];
      const n = 3 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const fx = x + (rnd() - 0.5) * 12;
        const fy = y + (rnd() - 0.5) * 9;
        cv.dab(fx + 0.8, fy + 1, 1.9, [0.06, 0.12, 0.03], 0.45, 0.3);
        cv.dab(fx, fy, 1.6, col, 1, 0.6);
        cv.dab(fx - 0.4, fy - 0.5, 0.7, mix(col, [1, 1, 1], 0.6), 0.9, 0.5);
      }
    });
    cv.grade(1.12, 1.05);
    return cv;
  },

  // Classic painted dirt: soft lumpy soil with mottled light and dark patches,
  // plenty of small angular pebbles and green sprigs; no crack network.
  dirt() {
    const cv = new Canvas();
    const rnd = mulberry32(21);
    const stops = PALETTE.dirtGround.map(hex);
    cv.fill((u, v, x, y) => {
      const n1 = stretch(fbm(u, v, 4, 5, 10), 2.4);
      const n2 = fbm(u, v, 12, 3, 11);
      const grain = fbm(u, v, 256, 1, 12) - 0.5;
      let col = ramp(stops, n1 * 0.8 + n2 * 0.2);
      col = mul(col, 1 + (ihash(x, y, 13) - 0.5) * 0.1);
      return { col, h: fbm(u, v, 6, 4, 15) * 0.35 + fbm(u, v, 48, 2, 16) * 0.04 + grain * 0.014 };
    });
    // Soil crumbs: tiny low clods in the soil's own colours.
    const clods = [0x6a4224, 0x80522c, 0x9a6638, 0x5a361c].map(hex);
    Canvas.scatter(rnd, 4200, (x, y) => cv.rock(x, y, 0.9 + rnd() * 1.6, rnd, clods, { tall: 0.55 }));
    const stones = [0x8f7d66, 0xa18c70, 0x7c6a56, 0xb7a283, 0x8a6a4e].map(hex);
    const dense = (x, y) => fbm(x / S, y / S, 5, 3, 17);
    Canvas.scatter(rnd, 50, (x, y) => dense(x, y) > 0.5 && cv.rock(x, y, 4 + rnd() * 4, rnd, stones));
    Canvas.scatter(rnd, 700, (x, y) => dense(x, y) > 0.42 + rnd() * 0.2 && cv.rock(x, y, 1.3 + rnd() * 2.4, rnd, stones));
    cv.light(0.65, 9, 5, 5, 0.03);
    cv.occlude(3, 6, 0.4);
    // Darker damp patches and dusty light ones.
    Canvas.scatter(rnd, 140, (x, y) => cv.dab(x, y, 6 + rnd() * 14, mul(cv.get(x, y), rnd() < 0.55 ? 0.88 : 1.1), 0.18, 0));
    Canvas.scatter(rnd, 2600, (x, y) => cv.dab(x, y, 0.55 + rnd() * 0.35, rnd() < 0.6 ? hex(0x3a2412) : hex(0xc9a576), 0.45, 0.5));
    // Green sprigs and small tufts, as on genre dirt maps.
    Canvas.scatter(rnd, 60, (x, y) => {
      const n = 6 + Math.floor(rnd() * 8);
      cv.dab(x + 1, y + 1, 4, hex(0x2a1a0c), 0.25, 0, 1.3, 0.6);
      for (let k = 0; k < n; k++)
        cv.blade(x + (rnd() - 0.5) * 6, y + (rnd() - 0.5) * 2, 4 + rnd() * 5, -Math.PI / 2 + (rnd() - 0.5) * 1.7, 1.3, hex(0x3d5a1a), hex(0x93b040), 0.95, (rnd() - 0.5) * 0.6);
    });
    cv.grade(1.08, 1.06);
    return cv;
  },

  // Classic painted sand: warm golden, fine-grained, softly mottled by low dunes,
  // faint wind ripples in a few patches, scattered grains and rare pebbles.
  sand() {
    const cv = new Canvas();
    const rnd = mulberry32(31);
    const stops = PALETTE.sandGround.map(hex);
    cv.fill((u, v, x, y) => {
      const dune = fbm(u, v, 2, 4, 21);
      const n1 = stretch(fbm(u, v, 4, 5, 20), 2.2);
      const n2 = fbm(u, v, 16, 3, 22);
      // Low dunes with soft crests: ridged noise, one side lit, one in shade.
      // Wind-blown dunes: a slow rise and a short steep lee slope, bent by warp.
      const ph = mod(u * 2 + v * 3 + fbm(u, v, 2, 3, 27) * 1.6 + fbm(u, v, 6, 2, 29) * 0.15, 1);
      const crest = ph < 0.8 ? smooth(0, 0.8, ph) : 1 - smooth(0.8, 1, ph);
      const warp = fbm(u, v, 3, 3, 23) * 6;
      const patch = smooth(0.5, 0.7, fbm(u, v, 3, 3, 24));
      const ripple = Math.sin(TAU * (u * 11 + v * 19) + warp) * patch;
      const grain = fbm(u, v, 256, 1, 25) - 0.5;
      const grit = fbm(u, v, 128, 1, 28) - 0.5;
      let col = ramp(stops, n1 * 0.4 + stretch(dune, 1.8) * 0.2 + n2 * 0.15 + crest * 0.2 + 0.03);
      col = mul(col, 1 + (ihash(x, y, 26) - 0.5) * 0.12 + grit * 0.1);
      return { col, h: dune * 0.6 + crest * 0.09 + n2 * 0.08 + ripple * 0.012 + grain * 0.022 + grit * 0.02 };
    });
    const pebbles = [0xb58e62, 0xd6bf98, 0x9a7650, 0x8c7c6a].map(hex);
    Canvas.scatter(rnd, 70, (x, y) => cv.rock(x, y, 1.4 + rnd() * 2.2, rnd, pebbles, { tall: 0.8 }));
    Canvas.scatter(rnd, 6, (x, y) => cv.rock(x, y, 4 + rnd() * 2.5, rnd, pebbles, { tall: 0.8 }));
    cv.light(0.7, 12, 4, 5, 0.03);
    // Coloured grains: rust and dark specks, pale glints.
    Canvas.scatter(rnd, 9000, (x, y) => {
      const t = rnd();
      const c = t < 0.45 ? hex(0xa8692a) : t < 0.7 ? hex(0x6e4a2a) : hex(0xfff4d6);
      cv.dab(x, y, 0.5 + rnd() * 0.3, c, 0.5, 0.5);
    });
    // Soft darker drifts where the sand is coarser.
    Canvas.scatter(rnd, 40, (x, y) => cv.dab(x, y, 8 + rnd() * 12, mul(cv.get(x, y), 0.9), 0.15, 0, 1.4, 0.8));
    cv.grade(1.08, 1.04);
    return cv;
  },

  // Classic painted rough land: dusty khaki ground densely strewn with angular
  // stones of every size (big slabs, medium rubble, gravel), lit from the
  // top left with short crisp shadows, and dry grass between them.
  rough() {
    const cv = new Canvas();
    const rnd = mulberry32(41);
    const earth = PALETTE.roughGround.map(hex);
    cv.fill((u, v, x, y) => {
      const n1 = stretch(fbm(u, v, 4, 5, 30), 2.2);
      const n2 = fbm(u, v, 14, 3, 31);
      const grain = fbm(u, v, 256, 1, 32) - 0.5;
      const grit = fbm(u, v, 96, 2, 36) - 0.5;
      let col = ramp(earth, n1 * 0.7 + n2 * 0.3);
      col = mul(col, 1 + (ihash(x, y, 33) - 0.5) * 0.14 + grit * 0.12);
      return { col, h: fbm(u, v, 6, 4, 34) * 0.3 + grain * 0.02 + grit * 0.03 };
    });
    const clods = [0x75603f, 0x8a7350, 0x5e4c34].map(hex);
    Canvas.scatter(rnd, 3000, (x, y) => cv.rock(x, y, 0.9 + rnd() * 1.4, rnd, clods, { tall: 0.6 }));
    const rocks = [0x837a6e, 0x968c80, 0xa69c8a, 0x726859, 0x93795f, 0x9c8e74].map(hex);
    const dense = (x, y) => fbm(x / S, y / S, 4, 3, 35);
    // Biggest first so the rubble piles around them.
    Canvas.scatter(rnd, 30, (x, y) => cv.rock(x, y, 12 + rnd() * 9, rnd, rocks, { tall: 0.9, sx: 1 + rnd() * 0.4 }));
    Canvas.scatter(rnd, 420, (x, y) => dense(x, y) > 0.3 + rnd() * 0.25 && cv.rock(x, y, 4.5 + rnd() * 5, rnd, rocks));
    Canvas.scatter(rnd, 2200, (x, y) => dense(x, y) > 0.28 + rnd() * 0.3 && cv.rock(x, y, 1.8 + rnd() * 2.6, rnd, rocks));
    Canvas.scatter(rnd, 5000, (x, y) => dense(x, y) > 0.25 + rnd() * 0.35 && cv.rock(x, y, 0.8 + rnd() * 1.1, rnd, rocks, { tall: 1.2 }));
    cv.light(0.85, 10, 8, 6, 0.035);
    cv.occlude(4, 5, 0.5);
    Canvas.scatter(rnd, 1800, (x, y) => cv.dab(x, y, 0.55 + rnd() * 0.3, rnd() < 0.55 ? hex(0x3d3022) : hex(0xd9ccb0), 0.4, 0.5));
    // Dry grass in the gaps.
    Canvas.scatter(rnd, 55, (x, y) => {
      if (cv.height(Math.round(x), Math.round(y)) > 0.5) return;
      const n = 4 + Math.floor(rnd() * 6);
      for (let k = 0; k < n; k++)
        cv.blade(x + (rnd() - 0.5) * 5, y, 3 + rnd() * 5, -Math.PI / 2 + (rnd() - 0.5) * 1.6, 1.3, hex(0x5e5a24), hex(0xc2b25a), 0.9, (rnd() - 0.5) * 0.6);
    });
    cv.grade(1.06, 1.08);
    return cv;
  },

  snow() {
    const cv = new Canvas();
    const rnd = mulberry32(51);
    cv.fill((u, v) => ({ col: [1, 1, 1], h: fbm(u, v, 3, 5, 40) * 0.7 + fbm(u, v, 10, 4, 41) * 0.3 }));
    const shade = cv.light(0, 9);
    // Colour comes from the lighting: blue shadows, warm white highlights.
    const stops = PALETTE.snowGround.map(hex);
    {
      const L = [-0.5, -0.6, 0.62];
      const ln = Math.hypot(...L);
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const dx = (cv.height(x + 1, y) - cv.height(x - 1, y)) * 9;
          const dy = (cv.height(x, y + 1) - cv.height(x, y - 1)) * 9;
          const diff = Math.max(0, (-dx * L[0] - dy * L[1] + L[2]) / (Math.hypot(dx, dy, 1) * ln));
          cv.set(x, y, ramp(stops, clamp((diff - 0.45) * 1.9)));
        }
      void shade;
    }
    // Rocks peeking out, with snow caps.
    Canvas.scatter(rnd, 12, (x, y) => {
      const r = 2 + rnd() * 2.5;
      cv.pebble(x, y, r, hex(0x6e6a70), rnd);
      cv.dab(x - r * 0.15, y - r * 0.45, r * 0.75, hex(0xf6f9ff), 0.95, 0.5, 1.1, 0.55);
    });
    // Sparkles.
    Canvas.scatter(rnd, 600, (x, y) => cv.dab(x, y, 0.6, [1, 1, 1], 0.9, 0.5));
    Canvas.scatter(rnd, 50, (x, y) => {
      const c = hex(0xe8f6ff);
      cv.stroke(x - 3, y, x + 3, y, 0.9, 0.9, c, c, 0.7);
      cv.stroke(x, y - 3, x, y + 3, 0.9, 0.9, c, c, 0.7);
      cv.dab(x, y, 1.2, [1, 1, 1], 1, 0.6);
    });
    cv.grade(1.05, 1.02);
    return cv;
  },

  swamp() {
    const cv = new Canvas();
    const rnd = mulberry32(61);
    const ground = PALETTE.swampGround.map(hex);
    const water = PALETTE.swampWater.map(hex);
    const pool = new Float32Array(S * S);
    cv.fill((u, v, x, y) => {
      const n1 = stretch(fbm(u, v, 4, 5, 50), 2.2);
      const p = fbm(u, v, 5, 5, 51);
      const inPool = smooth(0.545, 0.565, p);
      const rim = smooth(0.49, 0.55, p) * (1 - inPool);
      pool[y * S + x] = inPool;
      let col = ramp(ground, n1);
      col = mix(col, hex(0x2a2515), rim * 0.6);
      const w = ramp(water, stretch(fbm(u, v, 8, 3, 52), 2));
      col = mix(col, w, inPool);
      return { col, h: fbm(u, v, 8, 4, 53) * 0.4 * (1 - inPool) - inPool * 0.05 };
    });
    cv.light(0.5, 6);
    const inPool = (x, y) => pool[mod(Math.round(y), S) * S + mod(Math.round(x), S)] > 0.5;
    // Glints on the water.
    Canvas.scatter(rnd, 700, (x, y) => {
      if (!inPool(x, y) || !inPool(x + 6, y)) return;
      const c = hex(0x6fa39a);
      cv.stroke(x, y, x + 3 + rnd() * 5, y, 0.9, 0.4, c, c, 0.45);
    });
    // Moss clumps and blades on land.
    Canvas.scatter(rnd, 7000, (x, y) => {
      if (inPool(x, y)) return;
      const base = cv.get(x, y);
      const light = rnd() < 0.45;
      cv.blade(x, y, 3 + rnd() * 4, -Math.PI / 2 + (rnd() - 0.5) * 1.3, 1.5, mul(base, light ? 1 : 0.6), light ? mix(base, hex(0x9cb04c), 0.5) : mul(base, 0.8), 0.75, (rnd() - 0.5) * 0.6);
    });
    // Lily pads.
    Canvas.scatter(rnd, 120, (x, y) => {
      if (!inPool(x, y) || !inPool(x + 5, y) || !inPool(x - 5, y)) return;
      const r = 2.5 + rnd() * 2.5;
      cv.dab(x + 0.8, y + 1, r, hex(0x0f201c), 0.5, 0.4, 1, 0.7);
      cv.dab(x, y, r, hex(0x4c8a39), 1, 0.7, 1, 0.7);
      cv.dab(x - r * 0.3, y - r * 0.25, r * 0.45, hex(0x86c25a), 0.6, 0.3, 1, 0.7);
      cv.stroke(x, y, x + r, y - r * 0.2, 1, 0.6, hex(0x1d3a2f), hex(0x1d3a2f), 0.9);
      if (rnd() < 0.35) {
        cv.dab(x - 0.5, y - 1, 1.8, hex(0xf3a6d6), 1, 0.5);
        cv.dab(x - 0.7, y - 1.4, 0.7, hex(0xfff0f8), 1, 0.5);
      }
    });
    // Reeds with cattails, mostly at the pool edges.
    Canvas.scatter(rnd, 2600, (x, y) => {
      if (inPool(x, y)) return;
      const nearPool = inPool(x + 5, y) || inPool(x - 5, y) || inPool(x, y + 5) || inPool(x, y - 5);
      if (!nearPool && rnd() < 0.85) return;
      const len = 6 + rnd() * 8;
      const ang = -Math.PI / 2 + (rnd() - 0.5) * 0.5;
      cv.blade(x, y, len, ang, 1.4, hex(0x2c4a1c), hex(0x9aa84a), 0.9, (rnd() - 0.5) * 0.3);
      if (rnd() < 0.25) cv.dab(x + Math.cos(ang) * len * 0.8, y + Math.sin(ang) * len * 0.8, 1.4, hex(0x5a3a1e), 1, 0.6, 0.8, 1.6);
    });
    // Will-o'-the-wisps: faint glowing motes.
    Canvas.scatter(rnd, 26, (x, y) => {
      cv.dab(x, y, 4, hex(0xb6ff9e), 0.18, 0);
      cv.dab(x, y, 1, hex(0xf2ffe0), 0.95, 0.5);
    });
    cv.grade(1.15, 1.06);
    return cv;
  },

  water() {
    const cv = new Canvas();
    const rnd = mulberry32(71);
    const stops = PALETTE.waterGround.map(hex);
    cv.fill((u, v) => {
      const n = fbm(u, v, 4, 5, 60);
      const r = 1 - Math.abs(2 * fbm(u, v, 8, 4, 61) - 1);
      const ridge = Math.pow(r, 4);
      return { col: ramp(stops, stretch(n, 1.4) * 0.65 + ridge * 0.35), h: ridge * 0.12 };
    });
    cv.light(0.4, 8);
    // Wave crests: short light strokes, roughly horizontal.
    Canvas.scatter(rnd, 300, (x, y) => {
      const len = 4 + rnd() * 9;
      const ang = (rnd() - 0.5) * 0.5;
      const c = hex(0xa9d8fa);
      cv.blade(x, y, len, ang, 1.3, mix(cv.get(x, y), c, 0.3), c, 0.4, 0.3);
    });
    cv.grade(1.08, 1.03);
    return cv;
  },

  // Volcanic land: dark basalt crust in plates, glowing fissures between some
  // of them, ash and cinders.
  lava() {
    const cv = new Canvas();
    const rnd = mulberry32(91);
    const crust = PALETTE.lavaCrust.map(hex);
    const glow = new Float32Array(S * S);
    cv.fill((u, v, x, y) => {
      const n1 = stretch(fbm(u, v, 4, 5, 90), 2.2);
      const wu = u + (fbm(u, v, 5, 3, 91) - 0.5) * 0.08;
      const wv = v + (fbm(u, v, 5, 3, 92) - 0.5) * 0.08;
      const w = worley(wu, wv, 9, 93);
      const gap = w.f2 - w.f1;
      const live = smooth(0.38, 0.55, fbm(u, v, 4, 3, 94));
      const crack = (1 - smooth(0.0, 0.045, gap)) * live;
      const pool = 0;
      glow[y * S + x] = crack;
      const plate = clamp(gap * 5);
      let col = ramp(crust, n1 * 0.7 + ihash(w.id, 2, 93) * 0.3);
      col = mul(col, 1 + (ihash(x, y, 96) - 0.5) * 0.14);
      return { col, h: fbm(u, v, 8, 4, 97) * 0.3 + plate * 0.08 * (1 - pool) + (fbm(u, v, 128, 1, 98) - 0.5) * 0.02 };
    });
    const cinders = [0x2a211c, 0x3b2f28, 0x51423a].map(hex);
    Canvas.scatter(rnd, 1400, (x, y) => glow[mod(Math.round(y), S) * S + mod(Math.round(x), S)] < 0.2 && cv.rock(x, y, 0.9 + rnd() * 2.2, rnd, cinders, { tall: 0.8 }));
    Canvas.scatter(rnd, 40, (x, y) => glow[mod(Math.round(y), S) * S + mod(Math.round(x), S)] < 0.1 && cv.rock(x, y, 4 + rnd() * 4, rnd, cinders));
    cv.light(0.75, 10, 5, 5, 0.03);
    cv.occlude(3, 5, 0.4);
    // Molten light: a soft halo first, then the bright core on top.
    const halo = boxBlur(boxBlur(glow, 5), 4);
    const magma = [0x7a1003, 0xd8380a, 0xff7a18, 0xffc84a, 0xfff0a0].map(hex);
    for (let i = 0; i < S * S; i++) {
      const x = i % S;
      const y = Math.floor(i / S);
      const c = [cv.c[i * 3], cv.c[i * 3 + 1], cv.c[i * 3 + 2]];
      let out = mix(c, mul(hex(0xff5a10), 0.8), clamp(halo[i] * 0.9) * 0.55);
      if (glow[i] > 0) {
        const heat = clamp(glow[i] * (0.35 + 0.7 * fbm(x / S, y / S, 32, 2, 99)));
        out = mix(out, ramp(magma, heat), clamp(glow[i] * 1.3));
      }
      cv.set(x, y, out);
    }
    Canvas.scatter(rnd, 900, (x, y) => cv.dab(x, y, 0.55, rnd() < 0.7 ? hex(0x6e5e54) : hex(0xffb050), 0.5, 0.5));
    cv.grade(1.08, 1.06);
    return cv;
  },

  // Cavern floor: worn natural slabs of grey-brown rock, gravel in the seams,
  // and a few faintly glowing crystals.
  subterranean() {
    const cv = new Canvas();
    const rnd = mulberry32(101);
    const stone = PALETTE.subterraneanGround.map(hex);
    cv.fill((u, v, x, y) => {
      const n1 = stretch(fbm(u, v, 4, 5, 100), 2.2);
      const wu = u + (fbm(u, v, 4, 3, 101) - 0.5) * 0.1;
      const wv = v + (fbm(u, v, 4, 3, 102) - 0.5) * 0.1;
      const w = worley(wu, wv, 7, 103);
      const gap = w.f2 - w.f1;
      // Seams only here and there: a cave floor, not a pavement.
      const patch = smooth(0.42, 0.62, fbm(u, v, 5, 3, 107));
      const seam = (1 - smooth(0.0, 0.03, gap)) * patch;
      let col = ramp(stone, n1 * 0.75 + ihash(w.id, 4, 103) * 0.25 * patch);
      col = mix(col, hex(0x231c18), seam * 0.5);
      col = mul(col, 1 + (ihash(x, y, 104) - 0.5) * 0.12 + (fbm(u, v, 20, 3, 108) - 0.5) * 0.2);
      const dome = Math.min(1, gap * 6) * patch;
      return { col, h: dome * 0.06 + fbm(u, v, 6, 4, 109) * 0.3 + fbm(u, v, 24, 3, 105) * 0.08 + (fbm(u, v, 128, 1, 106) - 0.5) * 0.02 };
    });
    const grit = [0x5a4c42, 0x73645a, 0x8a7a6c].map(hex);
    Canvas.scatter(rnd, 2200, (x, y) => cv.rock(x, y, 0.9 + rnd() * 1.6, rnd, grit, { tall: 0.8 }));
    Canvas.scatter(rnd, 60, (x, y) => cv.rock(x, y, 3.5 + rnd() * 4, rnd, grit));
    cv.light(0.8, 10, 5, 5, 0.03);
    cv.occlude(3, 5, 0.45);
    // Glowing crystals in small clusters.
    const gems = [0x6fd6ff, 0xb08cff, 0x7dffc4].map(hex);
    Canvas.scatter(rnd, 14, (x, y) => {
      const g = gems[Math.floor(rnd() * gems.length)];
      cv.dab(x, y, 12, g, 0.16, 0);
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * 1.4;
        const len = 4 + rnd() * 6;
        cv.stroke(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 2.6, 0.7, mul(g, 0.7), mix(g, [1, 1, 1], 0.6), 1);
      }
    });
    cv.grade(1.06, 1.06);
    return cv;
  },

  road() {
    const cv = new Canvas();
    const rnd = mulberry32(81);
    const stone = PALETTE.roadGround.map(hex);
    cv.fill((u, v) => {
      const wu = u + (fbm(u, v, 6, 3, 70) - 0.5) * 0.05;
      const wv = v + (fbm(u, v, 6, 3, 71) - 0.5) * 0.05;
      const w = worley(wu, wv, 16, 72);
      const gap = w.f2 - w.f1;
      const inside = smooth(0.05, 0.12, gap);
      const tone = ihash(w.id, 3, 72);
      let col = ramp(stone, tone * 0.8 + stretch(fbm(u, v, 24, 3, 73)) * 0.2);
      col = mix(hex(0x5b4a35), col, inside);
      return { col, h: inside * (0.35 + Math.min(1, gap * 4) * 0.25) };
    });
    cv.light(0.8, 6, 3, 4);
    Canvas.scatter(rnd, 900, (x, y) => cv.dab(x, y, 0.6, rnd() < 0.5 ? hex(0x4a3b29) : hex(0xeee0c0), 0.4, 0.5));
    cv.grade(1.05, 1.04);
    return cv;
  },
};

// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const previewAt = args.indexOf("--preview");
const previewDir = previewAt >= 0 ? args[previewAt + 1] : null;
const names = args.filter((a, i) => !a.startsWith("--") && (previewAt < 0 || i !== previewAt + 1));
const todo = names.length ? names : Object.keys(TERRAINS);

const outDir = "public/assets/terrain";
const tmpDir = "assets-src/terrain";
if (!previewDir) {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(tmpDir, { recursive: true });
}

for (const name of todo) {
  const t0 = Date.now();
  const cv = TERRAINS[name]();
  const at = (x, y) => {
    const i = (mod(y, S) * S + mod(x, S)) * 3;
    return [cv.c[i], cv.c[i + 1], cv.c[i + 2]];
  };
  if (previewDir) {
    mkdirSync(previewDir, { recursive: true });
    writeFileSync(join(previewDir, `${name}.png`), png(S * 2, S * 2, at));
  } else {
    const src = join(tmpDir, `${name}.png`);
    writeFileSync(src, png(S, S, at));
    execFileSync("cwebp", ["-quiet", "-q", "90", "-m", "6", src, "-o", join(outDir, `${name}.webp`)]);
    rmSync(src);
  }
  console.log(`${name}: ${Date.now() - t0} ms`);
}
