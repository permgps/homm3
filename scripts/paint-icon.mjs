// Paints the app icons for the installable web app: our own art, no
// third-party images. A gilded watchtower on a blue heater shield over dark
// stained wood, framed by a gilded moulding — the same materials and light as
// the interface (scripts/paint-ui.mjs).
//
// Every pixel is a small lit height field (2×2 supersampled): the frame, the
// shield rim and the tower are raised and catch a light from the top left.
//
// Output: public/icons/icon-192.png, icon-512.png, icon-maskable-512.png
// (emblem inside the maskable safe circle) and apple-touch-icon.png (180).
//
// Usage: npm run paint:icon
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clamp, fbm, hex, ihash, mix, mul, png, ramp, smooth } from "./paint/lib.mjs";

const OUT = "public/icons";
mkdirSync(OUT, { recursive: true });

const WOOD = [0x120a06, 0x1f130b, 0x2d1c10, 0x3b2616, 0x4a311c].map(hex);
const GOLD = [0x1c1106, 0x3d280e, 0x684719, 0x93692d, 0xbd954d, 0xe2c784].map(hex);
const BLUE = [0x0d1a33, 0x16305c, 0x24498a, 0x3a66ad].map(hex);
const DOOR = hex(0x140b05);

const LIGHT = (() => {
  const v = [-0.55, -0.65, 0.52];
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
})();

const box = (x, y, x0, y0, x1, y1) => Math.min(x - x0, x1 - x, y - y0, y1 - y);

/** Signed inside-margin of a heater shield centred at 0.5 (positive inside). */
function shield(x, y, s) {
  const w = 0.29 * s;
  const top = 0.5 - 0.3 * s;
  const mid = 0.5 + 0.02 * s;
  const bottom = 0.5 + 0.33 * s;
  const dx = Math.abs(x - 0.5);
  if (y < top || y > bottom) return -1;
  const half = y <= mid ? w : w * (1 - ((y - mid) / (bottom - mid)) ** 1.7);
  return Math.min(half - dx, y - top, (bottom - y) * 0.6);
}

/** Tower on the shield: body, three merlons, an arched door and a window slit. */
function tower(x, y, s) {
  const u = (x - 0.5) / s;
  const v = (y - 0.5) / s;
  const body = box(u, v, -0.105, -0.08, 0.105, 0.2);
  const parapet = box(u, v, -0.135, -0.12, 0.135, -0.06);
  let merlon = -1;
  for (const c of [-0.105, 0, 0.105]) merlon = Math.max(merlon, box(u, v, c - 0.032, -0.2, c + 0.032, -0.11));
  const inside = Math.max(body, parapet, merlon);
  const doorArch = v >= 0.09 ? box(u, v, -0.045, 0.09, 0.045, 0.2) : 0.045 - Math.hypot(u, v - 0.09);
  const slit = box(u, v, -0.014, -0.045, 0.014, 0.0);
  return { inside, hole: Math.max(doorArch, slit) };
}

/** Colour and height at (x, y) in [0, 1]; `s` scales the emblem (smaller for maskable icons). */
function scene(x, y, s, framed) {
  // Stained wood with a vignette.
  const warp = fbm(x, y, 3, 3, 7) * 0.6;
  const grain = Math.sin((y * 9 + warp * 3 + fbm(x, y, 6, 2, 8) * 0.4) * Math.PI * 2);
  const r = Math.hypot(x - 0.5, y - 0.5);
  let t = 0.5 + grain * 0.1 + (fbm(x, y, 20, 3, 9) - 0.5) * 0.4 - smooth(0.3, 0.75, r) * 0.45;
  let col = ramp(WOOD, clamp(t));
  let z = grain * 0.002;
  let metal = 0;

  // Gilded moulding around the edge (regular icons only).
  if (framed) {
    const e = Math.min(x, y, 1 - x, 1 - y);
    if (e < 0.075) {
      const k = e / 0.075;
      const bead = Math.sin(k * Math.PI);
      col = ramp(GOLD, clamp(0.35 + bead * 0.45 + (fbm(x, y, 30, 2, 11) - 0.5) * 0.15));
      z = 0.03 + bead * 0.05;
      metal = 1;
    }
  }

  // Shield: gold rim, blue field with a soft diagonal sheen.
  const sh = shield(x, y, s);
  if (sh > 0) {
    const rim = 0.035 * s;
    if (sh < rim) {
      const k = sh / rim;
      col = ramp(GOLD, clamp(0.3 + Math.sin(k * Math.PI) * 0.6));
      z = 0.05 + Math.sin(k * Math.PI) * 0.03;
      metal = 1;
    } else {
      const sheen = clamp(0.55 - (x - 0.5 + y - 0.5) * 0.9 / s + (fbm(x, y, 14, 2, 12) - 0.5) * 0.25);
      col = ramp(BLUE, sheen);
      z = 0.05 + (sh - rim) * 0.15;
      metal = 0;
      const tw = tower(x, y, s);
      if (tw.inside > 0) {
        const bevel = smooth(0, 0.012 * s, tw.inside);
        col = ramp(GOLD, clamp(0.45 + bevel * 0.35 + (fbm(x, y, 40, 2, 13) - 0.5) * 0.12));
        z = 0.08 + bevel * 0.025;
        metal = 1;
        if (tw.hole > 0) {
          col = mix(DOOR, ramp(GOLD, 0.15), clamp(1 - tw.hole / (0.02 * s)) * 0.5);
          z = 0.07;
          metal = 0;
        }
      }
    }
  }
  if (ihash(Math.floor(x * 900), Math.floor(y * 900), 14) < 0.02) col = mul(col, 0.92);
  return { col, z, metal };
}

/** Lights the height field; gold gets a tight highlight. */
function shade(x, y, s, framed, px) {
  const c = scene(x, y, s, framed);
  const zx = scene(x + px, y, s, framed).z - scene(x - px, y, s, framed).z;
  const zy = scene(x, y + px, s, framed).z - scene(x, y - px, s, framed).z;
  const bump = 0.9 / px / 60;
  const n = [-zx * bump, -zy * bump, 1];
  const nl = Math.hypot(...n);
  const lam = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / nl);
  let col = mul(c.col, 0.35 + (lam / LIGHT[2]) * 0.75);
  if (c.metal) {
    const h = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
    const hl = Math.hypot(...h);
    const spec = Math.max(0, (n[0] * h[0] + n[1] * h[1] + n[2] * h[2]) / (nl * hl)) ** 40;
    col = mix(col, hex(0xfff1c4), spec * 0.8);
  }
  return col;
}

function paint(size, { emblem, framed }) {
  const px = 1 / size;
  return png(size, size, (x, y) => {
    let acc = [0, 0, 0];
    for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const c = shade((x + ox) * px, (y + oy) * px, emblem, framed, px * 0.75);
      acc = [acc[0] + c[0] / 4, acc[1] + c[1] / 4, acc[2] + c[2] / 4];
    }
    return acc;
  });
}

const ICONS = [
  ["icon-512.png", 512, { emblem: 1, framed: true }],
  ["icon-192.png", 192, { emblem: 1, framed: true }],
  ["apple-touch-icon.png", 180, { emblem: 1, framed: true }],
  // Maskable: launchers crop to a circle or squircle; keep the emblem in the safe zone, no frame.
  ["icon-maskable-512.png", 512, { emblem: 0.78, framed: false }],
];

for (const [name, size, opts] of ICONS) {
  writeFileSync(join(OUT, name), paint(size, opts));
  console.log(`${name} ${size}×${size}`);
}
