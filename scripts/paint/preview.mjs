// Comparison sheets of interface images (portraits and icons) on the painted
// interface: the stained-wood panel (public/assets/ui/painted/wood.webp, decoded
// with `dwebp`), every image inside a sunken slot (slot.png, 9-slice), and the
// gilt frame and the bronze button (frame.png, button.png) beside them, all made
// by scripts/paint-ui.mjs. A small PNG reader on node:zlib reads the PNG pieces.
//
// Exports
//   readPng(path) -> { w, h, data }   8-bit RGB or RGBA PNG (non-interlaced) as RGBA.
//   readWebp(path) -> { w, h, data }  a WebP decoded through `dwebp -pam`.
//   writeUiPreview(dir, name, frames, options = {})
//                      <dir>/<name>-preview.png: the frames { name, px, out } (RGBA
//                      out × out, not premultiplied) each in a slot cell of
//                      options.cell px (default out + 24), options.cols per row
//                      (default 8), on the wood panel; frame.png and button.png
//                      in a strip above the grid.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { pngRGBA } from "./lib.mjs";

const UI = "public/assets/ui/painted";

/** Decodes a non-interlaced 8-bit RGB or RGBA PNG into RGBA. */
export function readPng(path) {
  const b = readFileSync(path);
  let o = 8;
  let w = 0;
  let h = 0;
  let type = 0;
  const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o);
    const kind = b.toString("ascii", o + 4, o + 8);
    const body = b.subarray(o + 8, o + 8 + len);
    if (kind === "IHDR") {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error(`readPng: ${path} is not an 8-bit non-interlaced PNG`);
      type = body[9];
    } else if (kind === "IDAT") idat.push(body);
    else if (kind === "IEND") break;
    o += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!bpp) throw new Error(`readPng: ${path} colour type ${type} is not RGB or RGBA`);
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const cur = new Uint8Array(stride);
  let prev = new Uint8Array(stride);
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const up = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) {
        const p = a + up - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const d = (y * w + x) * 4;
      data[d] = cur[x * bpp];
      data[d + 1] = cur[x * bpp + 1];
      data[d + 2] = cur[x * bpp + 2];
      data[d + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    prev = Uint8Array.from(cur);
  }
  return { w, h, data };
}

/** Decodes a WebP through `dwebp -pam` (installed with cwebp). */
export function readWebp(path) {
  const dir = mkdtempSync(join(tmpdir(), "paint-preview-"));
  try {
    const out = join(dir, "img.pam");
    execFileSync("dwebp", ["-quiet", path, "-pam", "-o", out]);
    const b = readFileSync(out);
    const end = b.indexOf("ENDHDR\n") + 7;
    const head = b.toString("ascii", 0, end);
    const w = Number(/WIDTH (\d+)/.exec(head)[1]);
    const h = Number(/HEIGHT (\d+)/.exec(head)[1]);
    const depth = Number(/DEPTH (\d+)/.exec(head)[1]);
    const data = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      for (let c = 0; c < 3; c++) data[i * 4 + c] = b[end + i * depth + c];
      data[i * 4 + 3] = depth === 4 ? b[end + i * depth + 3] : 255;
    }
    return { w, h, data };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Alpha-blends `src` (RGBA, not premultiplied) at (ox, oy) of the RGBA canvas. */
function blit(canvas, W, H, src, sw, sh, ox, oy) {
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const X = ox + x;
      const Y = oy + y;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const s = (y * sw + x) * 4;
      const a = src[s + 3] / 255;
      if (!a) continue;
      const d = (Y * W + X) * 4;
      for (let c = 0; c < 3; c++) canvas[d + c] = Math.round(src[s + c] * a + canvas[d + c] * (1 - a));
    }
}

/** A 9-slice image stretched to w × h (corners `k` px kept, nearest sampling elsewhere). */
function nineSlice(img, k, w, h) {
  const out = new Uint8Array(w * h * 4);
  const map = (t, size, src) => (t < k ? t : t >= size - k ? src - (size - t) : k + Math.floor(((t - k) / Math.max(1, size - 2 * k)) * (src - 2 * k)));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const s = (map(y, h, img.h) * img.w + map(x, w, img.w)) * 4;
      out.set(img.data.subarray(s, s + 4), (y * w + x) * 4);
    }
  return out;
}

/** The comparison sheet of interface images (see the header). */
export function writeUiPreview(dir, name, frames, options = {}) {
  if (!frames.length) return;
  const wood = readWebp(join(UI, "wood.webp"));
  const slot = readPng(join(UI, "slot.png"));
  const frame = readPng(join(UI, "frame.png"));
  const button = readPng(join(UI, "button.png"));
  const out = Math.max(...frames.map((f) => f.out));
  const cell = options.cell ?? out + 24;
  const cols = options.cols ?? 8;
  const strip = Math.max(frame.h, button.h) + 16;
  const W = cols * cell + 16;
  const H = strip + Math.ceil(frames.length / cols) * cell + 16;
  const img = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const s = ((y % wood.h) * wood.w + (x % wood.w)) * 4;
      img.set(wood.data.subarray(s, s + 4), (y * W + x) * 4);
      img[(y * W + x) * 4 + 3] = 255;
    }
  blit(img, W, H, frame.data, frame.w, frame.h, 8, 8);
  blit(img, W, H, button.data, button.w, button.h, 16 + frame.w, 8 + (frame.h - button.h) / 2);
  const box = nineSlice(slot, 14, cell - 4, cell - 4);
  frames.forEach((f, n) => {
    const ox = 8 + (n % cols) * cell;
    const oy = strip + 8 + Math.floor(n / cols) * cell;
    blit(img, W, H, box, cell - 4, cell - 4, ox + 2, oy + 2);
    const pad = Math.floor((cell - f.out) / 2);
    blit(img, W, H, f.px, f.out, f.out, ox + pad, oy + pad);
  });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}-preview.png`), pngRGBA(W, H, img));
}
