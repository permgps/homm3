// From rendered frames to PixiJS spritesheets: downsampling to the output
// size, trimming, shelf packing, the atlas writer (PNG → cwebp → .webp + .json,
// split into pages of at most 4096 px a side), the --preview comparison sheet
// and the painters' command line.
//
// Exports
//   PAD = 4, ATLAS_W = 2048, MAX_PAGE = 4096
//                      packing padding, atlas width and the largest page side.
//   downsample(frame, col, alpha) -> Uint8Array
//                      RGBA of frame.out × frame.out: mean colour of the covered
//                      internal pixels of each frame.ss × frame.ss block, alpha = mean
//                      coverage (8-bit, not premultiplied).
//   trim(px, out) -> { x, y, w, h }
//                      bounding box of the non-transparent pixels of an out × out frame.
//   pack(frames, width = ATLAS_W, pad = PAD) -> height
//                      shelf packing, tallest first; sets `frame.at = { x, y }` on each
//                      frame { box }; returns the packed height.
//   writeAtlas(name, frames, options = {})
//                      frames: { name, px, out, anchor, box, group? }. Writes
//                      <dir>/<name>.webp + <name>.json (dir = options.dir, default
//                      public/assets/<name>): PNG via pngRGBA → cwebp -q 92
//                      -alpha_q 100 -m 6; json { frames, meta: { image, format:
//                      "RGBA8888", size: { w, h }, scale: "2" } } with trimmed frames
//                      and their `anchor`.
//                      options.quality: cwebp -q (default 92; painted pictures use less).
//                      options.animations: { <animation>: [frame names in order] }
//                      written as the json's `animations` (only animations whose
//                      frames the page holds).
//                      Pages: when the packed height would exceed MAX_PAGE, frames are
//                      spread over pages; page 0 keeps <name>.{webp,json} and lists the
//                      others in meta.related_multi_packs (["<name>-1.json", …]); page
//                      k ≥ 1 is <name>-<k>.{webp,json}. Frames that must share a page
//                      stay together: the frames of one animation, a frame `<x>_shadow`
//                      (or `<x>_shadow_l`) with frame `<x>` (or `<x>_l`), and frames
//                      with the same `group` value (a figure's id, so its shadow frames
//                      stay with its animations).
//   writePreview(dir, name, frames, options = {})
//                      <dir>/<name>-preview.png: every frame not named *_shadow on a cell
//                      of options.bg (default grass 0x3f8a2a) with its `<name>_shadow`
//                      frame (if any) at 45 % under it; options.cols (default 6, 3 for
//                      cells wider than 256 px).
//   parseArgs(argv = process.argv.slice(2)) -> { previewDir, names }
//                      `--preview <dir>` and the plain arguments (group or texture names).
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clamp, hex, pngRGBA } from "./lib.mjs";

export const PAD = 4;
export const ATLAS_W = 2048;
export const MAX_PAGE = 4096;

/** Mean colour of the covered internal pixels per output pixel; alpha is the mean coverage. */
export function downsample(frame, col, alpha) {
  const { out: OUT, n: N, ss: SS } = frame;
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

/** Bounding box of the non-transparent pixels of an out × out RGBA frame. */
export function trim(px, out) {
  let x0 = out;
  let y0 = out;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < out; y++)
    for (let x = 0; x < out; x++)
      if (px[(y * out + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Shelf packing, tallest first: sets `at` on every frame and returns the height. */
export function pack(frames, width = ATLAS_W, pad = PAD) {
  const order = [...frames].sort((a, b) => b.box.h - a.box.h);
  let x = pad;
  let y = pad;
  let row = 0;
  for (const f of order) {
    if (x + f.box.w + pad > width) {
      x = pad;
      y += row + pad;
      row = 0;
    }
    f.at = { x, y };
    x += f.box.w + pad;
    row = Math.max(row, f.box.h);
  }
  return y + row + pad;
}

/** Units of frames that must share a page (animations, shadows with their figure, `group`), in frame order. */
function units(frames, animations) {
  const parent = frames.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join2 = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  const index = new Map(frames.map((f, i) => [f.name, i]));
  const groups = new Map();
  frames.forEach((f, i) => {
    if (f.group !== undefined) {
      if (groups.has(f.group)) join2(groups.get(f.group), i);
      else groups.set(f.group, i);
    }
    const m = /^(.*)_shadow(_l)?$/.exec(f.name);
    if (m) {
      const owner = index.get(m[1] + (m[2] ?? ""));
      if (owner !== undefined) join2(owner, i);
    }
  });
  for (const [anim, names] of Object.entries(animations)) {
    const ids = names.map((n) => {
      const i = index.get(n);
      if (i === undefined) throw new Error(`atlas: animation ${anim} names a missing frame ${n}`);
      return i;
    });
    for (const i of ids.slice(1)) join2(ids[0], i);
  }
  const out = new Map();
  frames.forEach((f, i) => {
    const r = find(i);
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(f);
  });
  return [...out.values()];
}

/** Spreads the frames over pages no taller than MAX_PAGE; every unit stays on one page. */
function paginate(frames, animations) {
  if (pack(frames) <= MAX_PAGE) return [frames];
  const pages = [];
  let page = [];
  const sorted = units(frames, animations).sort((a, b) => Math.max(...b.map((f) => f.box.h)) - Math.max(...a.map((f) => f.box.h)));
  for (const unit of sorted) {
    if (pack(unit) > MAX_PAGE) throw new Error(`atlas: frames ${unit.map((f) => f.name).join(", ")} do not fit one ${ATLAS_W}×${MAX_PAGE} page`);
    if (page.length && pack([...page, ...unit]) > MAX_PAGE) {
      pages.push(page);
      page = [];
    }
    page.push(...unit);
  }
  if (page.length) pages.push(page);
  return pages;
}

/** Writes one page: PNG → cwebp → <file>.webp, plus <file>.json. */
function writePage(dir, file, frames, animations, related, quality = 92) {
  const H = pack(frames);
  const img = new Uint8Array(ATLAS_W * H * 4);
  const json = { frames: {}, meta: { image: `${file}.webp`, format: "RGBA8888", size: { w: ATLAS_W, h: H }, scale: "2" } };
  if (related.length) json.meta.related_multi_packs = related;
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
  const held = new Set(frames.map((f) => f.name));
  const anims = Object.entries(animations).filter(([, names]) => names.every((n) => held.has(n)));
  if (anims.length) json.animations = Object.fromEntries(anims);
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `${file}.png`);
  writeFileSync(tmp, pngRGBA(ATLAS_W, H, img));
  execFileSync("cwebp", ["-quiet", "-q", String(quality), "-alpha_q", "100", "-m", "6", tmp, "-o", join(dir, `${file}.webp`)]);
  rmSync(tmp);
  writeFileSync(join(dir, `${file}.json`), JSON.stringify(json, null, 1));
  return H;
}

/** Writes the atlas <name> (one or more pages) of trimmed frames. */
export function writeAtlas(name, frames, options = {}) {
  if (!frames.length) return;
  const dir = options.dir ?? `public/assets/${name}`;
  const animations = options.animations ?? {};
  const pages = paginate(frames, animations);
  const files = pages.map((_, k) => (k === 0 ? name : `${name}-${k}`));
  pages.forEach((page, k) => {
    const related = k === 0 ? files.slice(1).map((f) => `${f}.json`) : [];
    const H = writePage(dir, files[k], page, animations, related, options.quality);
    console.log(`${files[k]}: atlas ${ATLAS_W}×${H}, ${page.length} frames`);
  });
}

/** A comparison sheet: each figure with its shadow on a cell of the background colour. */
export function writePreview(dir, name, frames, options = {}) {
  // Each object on a grass-coloured cell with its shadow, 6 per row.
  const objs = frames.filter((f) => !f.name.endsWith("_shadow"));
  if (!objs.length) return;
  const cell = Math.max(...objs.map((f) => f.out));
  const cols = options.cols ?? (cell > 256 ? 3 : 6);
  const W = cols * cell;
  const H = Math.ceil(objs.length / cols) * cell;
  const img = new Uint8Array(W * H * 4);
  const bg = hex(options.bg ?? 0x3f8a2a);
  objs.forEach((f, n) => {
    const shadow = frames.find((g) => g.name === `${f.name}_shadow`)?.px;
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
        const sa = shadow ? (shadow[i + 3] / 255) * 0.45 : 0;
        const ta = f.px[i + 3] / 255;
        for (let c = 0; c < 3; c++) {
          const ground = bg[c] * (1 - sa);
          img[o + c] = Math.round((ground * (1 - ta) + (f.px[i + c] / 255) * ta) * 255);
        }
      }
  });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}-preview.png`), pngRGBA(W, H, img));
}

/** The painters' command line: `--preview <dir>` and the plain arguments. */
export function parseArgs(argv = process.argv.slice(2)) {
  const previewAt = argv.indexOf("--preview");
  const previewDir = previewAt >= 0 ? argv[previewAt + 1] : null;
  const names = argv.filter((a, i) => !a.startsWith("--") && (previewAt < 0 || i !== previewAt + 1));
  return { previewDir, names };
}
