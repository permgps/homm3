// Shared helpers for the procedural painters: deterministic noise, colour
// ramps and a dependency-free PNG writer.
import { deflateSync } from "node:zlib";

export const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Random, noise

export function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ihash(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const mod = (v, p) => ((v % p) + p) % p;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Periodic value noise; x, y in lattice units, period P lattice cells. */
export function vnoise(x, y, P, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const x0 = mod(xi, P);
  const x1 = mod(xi + 1, P);
  const y0 = mod(yi, P);
  const y1 = mod(yi + 1, P);
  const a = ihash(x0, y0, s);
  const b = ihash(x1, y0, s);
  const c = ihash(x0, y1, s);
  const d = ihash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Tileable fBm over u, v in [0, 1); `freq` must be an integer. */
export function fbm(u, v, freq, oct, s, gain = 0.5) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = freq;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u * f, v * f, f, s + o * 101);
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

/** Pushes fBm (which clusters around 0.5) back towards the full 0..1 range. */
export const stretch = (n, k = 2.2) => clamp((n - 0.5) * k + 0.5);

/** Tileable Worley noise: N×N cells; distances are in cell units. */
export function worley(u, v, N, s) {
  const x = u * N;
  const y = v * N;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx;
      const cy = yi + dy;
      const wx = mod(cx, N);
      const wy = mod(cy, N);
      const px = cx + 0.15 + 0.7 * ihash(wx, wy, s);
      const py = cy + 0.15 + 0.7 * ihash(wx, wy, s + 1);
      const d = Math.hypot(px - x, py - y);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = wy * N + wx;
      } else if (d < f2) f2 = d;
    }
  }
  return { f1, f2, id };
}

// ---------------------------------------------------------------------------
// Colour

export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/** Piecewise-linear colour ramp over evenly spaced stops. */
export function ramp(stops, t) {
  const n = stops.length - 1;
  const x = clamp(t) * n;
  const i = Math.min(n - 1, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}


// ---------------------------------------------------------------------------
// PNG output (RGB, no dependencies)

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function png(w, h, rgbAt) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const c = rgbAt(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round(clamp(c[0]) * 255);
      raw[o + 1] = Math.round(clamp(c[1]) * 255);
      raw[o + 2] = Math.round(clamp(c[2]) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}


/** RGBA PNG from 8-bit, non-premultiplied pixel data. */
export function pngRGBA(w, h, data) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

