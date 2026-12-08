// Paints the interface textures: our own art, no third-party images.
//
// Dark stained wood for panels and the bottom bar, gilded bronze mouldings for
// frames (9-slice, used with CSS border-image), bevelled bronze buttons, sunken
// slots. Every piece is a height field lit from the top left, so bevels, beads
// and rivets read as metal and carved wood.
//
// Output: PNG textures public/assets/ui/painted/*.png (button, button-down,
// frame, slot, thin) and wood.webp (cwebp). Images are painted at 2× and shown
// at half size for crisp edges on high-density screens.
//
// Shared modules: the stained-wood and gilt ramps come from paint/palette.mjs
// (MATERIALS.stainedWood, MATERIALS.gilt); the noise, colour and PNG helpers
// from paint/lib.mjs. The height-field lighting stays in this script.
//
// Usage: npm run paint:ui
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clamp, fbm, hex, ihash, mix, mul, pngRGBA, ramp, smooth } from "./paint/lib.mjs";
import { MATERIALS as PALETTE } from "./paint/palette.mjs";

const OUT = "public/assets/ui/painted";
mkdirSync(OUT, { recursive: true });

const LIGHT = (() => {
  const v = [-0.55, -0.65, 0.52];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();

/** RGBA image with a height field; paint, then light, then save. */
class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.c = new Float32Array(w * h * 3);
    this.a = new Float32Array(w * h);
    this.z = new Float32Array(w * h);
    this.k = new Float32Array(w * h).fill(1);
  }

  set(x, y, col, z, a = 1) {
    const i = y * this.w + x;
    this.c[i * 3] = col[0];
    this.c[i * 3 + 1] = col[1];
    this.c[i * 3 + 2] = col[2];
    this.z[i] = z;
    this.a[i] = a;
  }

  /** Lights by the height field; `metal` adds a tight specular highlight. */
  light(bump, strength = 1, metal = null) {
    const { w, h } = this;
    const at = (x, y) => this.z[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    const flat = LIGHT[2];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const dx = (at(x + 1, y) - at(x - 1, y)) * bump;
        const dy = (at(x, y + 1) - at(x, y - 1)) * bump;
        const nl = Math.hypot(dx, dy, 1);
        const n = [-dx / nl, -dy / nl, 1 / nl];
        const lam = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        let k = 1 + (lam / flat - 1) * strength;
        k *= this.k[i];
        let c = mul([this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2]], k);
        if (metal && metal[i]) {
          // Half-vector towards a viewer straight above.
          const hv = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
          const hl = Math.hypot(...hv);
          const spec = Math.pow(Math.max(0, (n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2]) / hl), 40);
          c = mix(c, [1, 0.93, 0.75], spec * 0.5 * metal[i]);
        }
        this.c[i * 3] = c[0];
        this.c[i * 3 + 1] = c[1];
        this.c[i * 3 + 2] = c[2];
      }
  }

  save(name) {
    const data = new Uint8Array(this.w * this.h * 4);
    for (let i = 0; i < this.w * this.h; i++) {
      for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(clamp(this.c[i * 3 + k]) * 255);
      data[i * 4 + 3] = Math.round(clamp(this.a[i]) * 255);
    }
    writeFileSync(join(OUT, `${name}.png`), pngRGBA(this.w, this.h, data));
    console.log(`${name}: ${this.w}×${this.h}`);
  }
}

// ---------------------------------------------------------------------------
// Materials

const WOOD = PALETTE.stainedWood.map(hex);
const GOLD = PALETTE.gilt.map(hex);

/** Dark stained wood, tileable over `w`×`h`: long grain, rings and pores. */
function woodAt(x, y, w, h, seed, dark = 0) {
  const u = x / w;
  const v = y / h;
  const warp = fbm(u, v, 3, 3, seed) * 0.6;
  const grain = Math.sin((v * 22 + warp * 3 + fbm(u, v, 6, 2, seed + 1) * 0.4) * Math.PI * 2);
  const streak = fbm(u * 1, v, 24, 3, seed + 2);
  let t = 0.45 + grain * 0.12 + (streak - 0.5) * 0.5 + (fbm(u, v, 4, 4, seed + 3) - 0.5) * 0.35 - dark;
  if (ihash(x, y, seed + 4) < 0.04) t -= 0.12;
  return { col: ramp(WOOD, clamp(t)), z: grain * 0.01 + streak * 0.02 };
}

// ---------------------------------------------------------------------------
// Pieces

/** Tileable panel wood, 256×256. */
function wood() {
  const S = 256;
  const img = new Img(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const { col, z } = woodAt(x, y, S, S, 11);
      img.set(x, y, col, z);
    }
  img.light(10, 0.6);
  img.save("wood");
}

/**
 * Moulding profile across the border, from the outer edge (d = 0) to the inner
 * edge (d = B): dark rim, a round gilded bead, a groove, a fine inner bead.
 * Returns [height, isMetal, darkening].
 */
function moulding(d, B) {
  const t = d / B;
  const bead = (c, r) => {
    const q = (t - c) / r;
    return q * q < 1 ? Math.sqrt(1 - q * q) : 0;
  };
  const outer = bead(0.2, 0.15);
  const inner = bead(0.84, 0.08);
  // Carved wooden band between the beads: a raised flat with a cove each side.
  const band = smooth(0.38, 0.46, t) * (1 - smooth(0.62, 0.7, t));
  const groove = smooth(0.66, 0.7, t) * (1 - smooth(0.72, 0.76, t));
  const z = outer * 0.8 + inner * 0.4 + band * 0.35 - groove * 0.2 + (t < 0.04 ? -0.2 : 0);
  const metal = outer > 0 || inner > 0 ? 1 : 0;
  return [z, metal, groove * 0.5 + (1 - band) * (outer > 0 || inner > 0 ? 0 : 0.35) + (t < 0.05 ? 0.6 : 0)];
}

/**
 * 9-slice frame: gilded bead moulding over wood, round bosses with rivets in
 * the corners, transparent middle. `B` is the border in image px (2× of CSS).
 */
function frame(name, S, B, opts = {}) {
  const img = new Img(S, S);
  const metal = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const d = Math.min(x, y, S - 1 - x, S - 1 - y);
      if (d >= B) {
        // Middle: transparent, or filled with wood for solid panels.
        if (opts.fill) {
          const { col, z } = woodAt(x, y, S, S, 21, 0.05);
          img.set(x, y, col, z - 0.3);
        }
        continue;
      }
      const [mz, isMetal, dark] = moulding(d + 0.5, B);
      const { col: w } = woodAt(x, y, S, S, 23);
      const g = ramp(GOLD, clamp(0.55 + (fbm(x / S, y / S, 16, 2, 25) - 0.5) * 0.3));
      const col = isMetal ? g : mul(w, 1 - dark);
      img.set(x, y, col, mz * B * 0.12);
      metal[i] = isMetal;
    }
  // Corner bosses: domed gilded rosettes with four rivets.
  const r = B * 0.42;
  for (const [cx, cy] of [
    [B * 0.5, B * 0.5],
    [S - 1 - B * 0.5, B * 0.5],
    [B * 0.5, S - 1 - B * 0.5],
    [S - 1 - B * 0.5, S - 1 - B * 0.5],
  ])
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const q = Math.hypot(x - cx, y - cy) / r;
        if (q >= 1) continue;
        const i = y * S + x;
        const petals = 0.06 * Math.cos(Math.atan2(y - cy, x - cx) * 6) * smooth(0.45, 0.9, q);
        const dome = Math.sqrt(1 - q * q) + petals;
        img.set(x, y, ramp(GOLD, 0.62), dome * B * 0.22 + B * 0.1, 1);
        metal[i] = 1;
        if (q > 0.88) img.k[i] = 0.55;
      }
  img.light(1.2, 1, metal);
  img.save(name);
}

/** Bevelled bronze button plate (9-slice), normal and pressed. */
function button(name, S, B, pressed) {
  const img = new Img(S, S);
  const metal = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      // Rounded rectangle distance.
      const R = B * 0.5;
      const qx = Math.max(R - x, x - (S - 1 - R), 0);
      const qy = Math.max(R - y, y - (S - 1 - R), 0);
      const outside = Math.hypot(qx, qy) - R;
      const d = Math.min(x, y, S - 1 - x, S - 1 - y);
      if (outside > 0.5) continue;
      const a = clamp(0.5 - outside);
      const rim = d < B * 0.3;
      const bevel = smooth(0, B * 0.9, d);
      let z = rim ? Math.sqrt(clamp(1 - Math.pow((d - B * 0.15) / (B * 0.15), 2))) * 0.6 : bevel * (pressed ? -0.4 : 0.9);
      const inner = d >= B * 0.3;
      const { col: w } = woodAt(x, y, S, S, 31, pressed ? 0.06 : -0.06);
      const col = rim ? ramp(GOLD, 0.5) : mix(w, ramp(GOLD, 0.28), 0.35);
      if (inner && d < B * 0.4) img.k[i] = 0.7;
      z += (fbm(x / S, y / S, 8, 2, 33) - 0.5) * 0.08;
      img.set(x, y, col, z * B * 0.1, a);
      metal[i] = rim ? 1 : 0.25;
    }
  img.light(1.4, 1, metal);
  img.save(name);
}

/** Sunken slot (9-slice): dark recess with an inner shadow and a fine gilded lip. */
function slot(name, S, B) {
  const img = new Img(S, S);
  const metal = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const d = Math.min(x, y, S - 1 - x, S - 1 - y);
      const lip = d < B * 0.35;
      const { col: w } = woodAt(x, y, S, S, 41, 0.18);
      const col = lip ? ramp(GOLD, 0.45) : w;
      const z = lip ? Math.sqrt(clamp(1 - Math.pow((d - B * 0.17) / (B * 0.17), 2))) * 0.5 : -smooth(B * 0.35, B, d) * 0.7;
      // Inner shadow along the top and left edges.
      if (!lip) img.k[i] = 0.55 + 0.45 * smooth(B * 0.35, B * 1.6, Math.min(x, y));
      img.set(x, y, col, z * B * 0.12);
      metal[i] = lip ? 1 : 0;
    }
  img.light(1.2, 1, metal);
  img.save(name);
}

wood();
frame("frame", 192, 48, {});
frame("thin", 96, 20, {});
button("button", 96, 22, false);
button("button-down", 96, 22, true);
slot("slot", 64, 14);

// The wood tile is large; ship it as WebP.
execFileSync("cwebp", ["-quiet", "-q", "88", join(OUT, "wood.png"), "-o", join(OUT, "wood.webp")]);
rmSync(join(OUT, "wood.png"));
