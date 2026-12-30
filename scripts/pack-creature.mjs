// Packs the rendered frames of one battle creature into its own atlas.
//
// The frames folder holds square RGBA pictures of the battle frame size
// (docs/mechanics/visual-study.md: 192 px for a one-hex creature, 256 px for a
// two-hex one) named `<animation>_<two digits>.png` (`idle_00.png`, the left
// facing `idle_l_00.png`), the shadows `shadow.png` and `shadow_l.png`, and
// sheet.json: { marks: { attack: 5, … }, fps: { idle: 8, … },
// anchor: [0.5, 0.82], stride: 47 }.
// `marks` names the frame of the hit (attack) or of the release (shoot, breath,
// cast), counted from 0; it holds for both facings, as does `fps`. `stride` is how many field pixels the planted
// foot travels sideways in one walk cycle: a stack that covers so much ground per
// cycle of `move` does not slide.
//
// Output: public/assets/creatures/<id>.{webp,json}, a PixiJS spritesheet (scale 2,
// trimmed frames, more pages in meta.related_multi_packs) with the animations
// `<id>_<action>` and `<id>_<action>_l`, the still frames `<id>_shadow` and
// `<id>_shadow_l`, and meta.marks, meta.fps and meta.stride. With --map: the small atlas of the
// stance for the map, public/assets/creatures/map/<id>.{webp,json}, at half the
// battle size and scale 1; it holds `<id>_idle` and `<id>_shadow`, painted from the
// left-facing frames, because a wandering stack faces left.
//
// The picture is compressed at the highest quality of QUALITIES that keeps the
// atlas (pictures and json) within its limit; the pack fails when none does.
// The atlas is written and checked in the hidden folder .<id>.tmp of the output
// folder and replaces the present one only when it is sound: a pack that fails
// leaves the present atlas as it was.
//
// Usage: node scripts/pack-creature.mjs <id> <frames folder> [--map] [--out <folder>]
//        node scripts/pack-creature.mjs --check <atlas.json>…   (checks written atlases)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { MAX_PAGE, PAD, pack, trim } from "./paint/atlas.mjs";
import { pngRGBA } from "./paint/lib.mjs";
import { readPng } from "./paint/preview.mjs";

/** Frames per action; the four of MARKED carry a marked frame. */
const FRAMES = { idle: 8, move: 10, attack: 10, shoot: 10, breath: 10, cast: 10, hit: 5, defend: 4, death: 10 };
const REQUIRED = ["idle", "move", "attack", "hit", "defend", "death"];
const MARKED = ["attack", "shoot", "breath", "cast"];
const FACINGS = ["", "_l"];
/** Largest weight of an atlas in KB by the side of its battle frame, and of a map atlas. */
const LIMIT_KB = { 192: 450, 256: 700 };
const MAP_LIMIT_KB = 60;
const QUALITIES = [90, 86, 82, 78, 74, 70, 65, 60, 55, 50];
const PAGE_WIDTH = 2048;

const sideOf = (json) => Object.values(json.frames)[0].sourceSize.w;

/** The pages of the atlas whose first page is `file`. */
function readPages(file) {
  const first = JSON.parse(readFileSync(file, "utf8"));
  const rest = (first.meta.related_multi_packs ?? []).map((f) => JSON.parse(readFileSync(join(dirname(file), f), "utf8")));
  return [first, ...rest];
}

function weightOf(file) {
  const pages = readPages(file);
  const files = [file, ...(pages[0].meta.related_multi_packs ?? []).map((f) => join(dirname(file), f)), ...pages.map((p) => join(dirname(file), p.meta.image))];
  return files.reduce((sum, f) => sum + statSync(f).size, 0);
}

/** Everything that is wrong with a written atlas; an empty list = it is sound. */
export function atlasProblems(file, map = basename(dirname(file)) === "map") {
  const id = basename(file, ".json");
  const pages = readPages(file);
  const { meta } = pages[0];
  const frames = Object.assign({}, ...pages.map((p) => p.frames));
  const animations = Object.assign({}, ...pages.map((p) => p.animations));
  const out = [];
  const expected = new Set();
  const animation = (name, count) => {
    const names = animations[name];
    if (!names) return out.push(`no animation ${name}`);
    if (names.length !== count) out.push(`${name} has ${names.length} frames, not ${count}`);
    names.forEach((n, k) => {
      expected.add(n);
      if (n !== `${name}_${k}`) out.push(`${name}: frame ${k} is ${n}`);
      if (!frames[n]) out.push(`frame ${n} is missing`);
    });
  };
  const actions = map ? ["idle"] : Object.keys(FRAMES).filter((a) => REQUIRED.includes(a) || animations[`${id}_${a}`] || animations[`${id}_${a}_l`]);
  for (const facing of map ? [""] : FACINGS) {
    for (const action of actions) animation(`${id}_${action}${facing}`, FRAMES[action]);
    if (!frames[`${id}_shadow${facing}`]) out.push(`frame ${id}_shadow${facing} is missing`);
    expected.add(`${id}_shadow${facing}`);
  }
  for (const n of Object.keys(frames)) if (!expected.has(n)) out.push(`frame ${n} belongs to nothing`);
  for (const action of actions) if (!(meta.fps?.[action] > 0)) out.push(`meta.fps has no ${action}`);
  const marked = actions.filter((a) => MARKED.includes(a));
  for (const action of marked) {
    const mark = meta.marks?.[action];
    if (!Number.isInteger(mark) || mark < 0 || mark >= FRAMES[action]) out.push(`meta.marks has no frame of ${action}`);
  }
  for (const a of Object.keys(meta.marks ?? {})) if (!marked.includes(a)) out.push(`meta.marks names ${a}, which the atlas lacks`);
  if (!map && actions.includes("move") && !(Number.isFinite(meta.stride) && meta.stride > 0)) out.push("meta.stride is missing though the atlas has move");
  if (meta.scale !== (map ? "1" : "2")) out.push(`scale ${meta.scale}`);
  for (const p of pages) if (Math.max(p.meta.size.w, p.meta.size.h) > MAX_PAGE) out.push(`${p.meta.image} is over ${MAX_PAGE} px`);
  const limit = map ? MAP_LIMIT_KB : LIMIT_KB[sideOf(pages[0])];
  const kb = weightOf(file) / 1024;
  if (!limit) out.push(`frames of ${sideOf(pages[0])} px are neither 192 nor 256`);
  else if (kb > limit) out.push(`${kb.toFixed(0)} KB, over ${limit}`);
  return out;
}

/** Half of the size: the mean colour of each 2 × 2 block, weighted by alpha. */
function half(img) {
  const w = img.w / 2;
  const data = new Uint8Array(w * w * 4);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const sum = [0, 0, 0, 0];
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const s = ((2 * y + dy) * img.w + 2 * x + dx) * 4;
        const a = img.data[s + 3];
        for (let c = 0; c < 3; c++) sum[c] += img.data[s + c] * a;
        sum[3] += a;
      }
      const d = (y * w + x) * 4;
      if (sum[3]) for (let c = 0; c < 3; c++) data[d + c] = Math.round(sum[c] / sum[3]);
      data[d + 3] = Math.round(sum[3] / 4);
    }
  return { w, h: w, data };
}

/** Reads the frames folder: [{ name, group, px, out, box, anchor }] and the animations. */
function readFrames(id, folder, sheet, map) {
  const names = new Set(readdirSync(folder).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)));
  const frames = [];
  const animations = {};
  let side = 0;
  const take = (file, name, group) => {
    if (!names.delete(file)) throw new Error(`pack-creature: ${file}.png is missing in ${folder}`);
    const full = readPng(join(folder, `${file}.png`));
    if (full.w !== full.h || !LIMIT_KB[full.w] || (side && full.w !== side)) throw new Error(`pack-creature: ${file}.png is ${full.w} × ${full.h}`);
    side = full.w;
    const img = map ? half(full) : full;
    const box = trim(img.data, img.w);
    if (box.w <= 0) throw new Error(`pack-creature: ${file}.png is empty`);
    if (!map && !group.startsWith("shadow") && (box.x === 0 || box.y === 0 || box.x + box.w === img.w || box.y + box.h === img.h))
      console.warn(`pack-creature: ${file}.png touches the edge of its frame`);
    frames.push({ name, group, px: img.data, out: img.w, box, anchor: { x: sheet.anchor[0], y: sheet.anchor[1] } });
  };
  const has = (action) => names.has(`${action}_00`) || names.has(`${action}_l_00`);
  const actions = map ? ["idle"] : Object.keys(FRAMES).filter((a) => REQUIRED.includes(a) || has(a));
  for (const facing of map ? ["_l"] : FACINGS) {
    const suffix = map ? "" : facing;
    for (const action of actions) {
      const anim = `${id}_${action}${suffix}`;
      animations[anim] = [];
      for (let k = 0; k < FRAMES[action]; k++) {
        take(`${action}${facing}_${String(k).padStart(2, "0")}`, `${anim}_${k}`, action + facing);
        animations[anim].push(`${anim}_${k}`);
      }
    }
    take(`shadow${facing}`, `${id}_shadow${suffix}`, `shadow${facing}`);
  }
  if (!map && names.size) throw new Error(`pack-creature: unknown frames ${[...names].join(", ")}`);
  return { frames, animations, actions };
}

/** Frames spread over pages of at most MAX_PAGE; the frames of one group stay together. */
function paginate(frames) {
  const pages = [];
  let page = [];
  for (const group of new Set(frames.map((f) => f.group))) {
    const unit = frames.filter((f) => f.group === group);
    if (page.length && pack([...page, ...unit], PAGE_WIDTH) > MAX_PAGE) {
      pages.push(page);
      page = [];
    }
    page.push(...unit);
  }
  pages.push(page);
  return pages;
}

function writePage(dir, file, frames, animations, meta, quality) {
  const h = pack(frames, PAGE_WIDTH);
  const w = Math.max(...frames.map((f) => f.at.x + f.box.w)) + PAD;
  const img = new Uint8Array(w * h * 4);
  const json = { frames: {}, animations, meta: { image: `${file}.webp`, format: "RGBA8888", size: { w, h }, ...meta } };
  for (const { name, px, out, box, at, anchor } of frames) {
    for (let y = 0; y < box.h; y++) {
      const from = ((box.y + y) * out + box.x) * 4;
      img.set(px.subarray(from, from + box.w * 4), ((at.y + y) * w + at.x) * 4);
    }
    json.frames[name] = {
      frame: { x: at.x, y: at.y, w: box.w, h: box.h },
      rotated: false,
      trimmed: true,
      spriteSourceSize: { x: box.x, y: box.y, w: box.w, h: box.h },
      sourceSize: { w: out, h: out },
      anchor,
    };
  }
  const png = join(dir, `${file}.png`);
  writeFileSync(png, pngRGBA(w, h, img));
  execFileSync("cwebp", ["-quiet", "-q", String(quality), "-alpha_q", "90", "-m", "6", png, "-o", join(dir, `${file}.webp`)]);
  rmSync(png);
  writeFileSync(join(dir, `${file}.json`), JSON.stringify(json));
}

/** Moves the pages `files` from the folder `from` into `dir` and removes the pages the atlas no longer has. */
function replaceAtlas(id, files, from, dir) {
  for (const f of files) for (const ext of ["webp", "json"]) renameSync(join(from, `${f}.${ext}`), join(dir, `${f}.${ext}`));
  for (const old of readdirSync(dir)) {
    const extra = old.startsWith(`${id}-`) && /^-\d+\.(json|webp)$/.test(old.slice(id.length));
    if (extra && !files.includes(old.slice(0, old.lastIndexOf(".")))) rmSync(join(dir, old));
  }
}

function packCreature(id, folder, map, root) {
  const sheetFile = join(folder, "sheet.json");
  if (!existsSync(sheetFile)) throw new Error(`pack-creature: no sheet.json in ${folder}`);
  const sheet = JSON.parse(readFileSync(sheetFile, "utf8"));
  const dir = map ? join(root, "map") : root;
  mkdirSync(dir, { recursive: true });
  const { frames, animations, actions } = readFrames(id, folder, sheet, map);
  const pages = paginate(frames);
  const files = pages.map((_, k) => (k ? `${id}-${k}` : id));
  const only = (table) => Object.fromEntries(Object.entries(table ?? {}).filter(([a]) => actions.includes(a)));
  const limit = map ? MAP_LIMIT_KB : LIMIT_KB[frames[0].out];
  const temp = join(dir, `.${id}.tmp`);
  const file = join(temp, `${id}.json`);
  rmSync(temp, { recursive: true, force: true }); // left by a pack that was killed
  mkdirSync(temp);
  try {
    for (const quality of QUALITIES) {
      pages.forEach((page, k) => {
        const meta = { scale: map ? "1" : "2" };
        if (k === 0) {
          if (!map) meta.marks = only(sheet.marks);
          meta.fps = only(sheet.fps);
          if (!map) meta.stride = sheet.stride;
          if (pages.length > 1) meta.related_multi_packs = files.slice(1).map((f) => `${f}.json`);
        }
        const held = new Set(page.map((f) => f.name));
        writePage(temp, files[k], page, Object.fromEntries(Object.entries(animations).filter(([, n]) => n.every((x) => held.has(x)))), meta, quality);
      });
      const kb = weightOf(file) / 1024;
      if (kb > limit) continue;
      const problems = atlasProblems(file, map);
      if (problems.length) throw new Error(`pack-creature: ${id}: ${problems.join("; ")}`);
      replaceAtlas(id, files, temp, dir);
      console.log(`${join(dir, `${id}.json`)}: ${frames.length} frames, ${pages.length} page(s), quality ${quality}, ${kb.toFixed(0)} KB of ${limit}`);
      return;
    }
    throw new Error(`pack-creature: ${id} does not fit ${limit} KB at quality ${QUALITIES.at(-1)}`);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
if (args[0] === "--check") {
  let bad = 0;
  for (const file of args.slice(1)) {
    const problems = atlasProblems(file);
    bad += problems.length;
    console.log(problems.length ? `${file}: ${problems.join("; ")}` : `${file}: sound, ${(weightOf(file) / 1024).toFixed(0)} KB`);
  }
  if (bad || args.length < 2) process.exitCode = 1;
} else {
  const map = args.includes("--map");
  const at = args.indexOf("--out");
  const root = at >= 0 ? args[at + 1] : "public/assets/creatures";
  const [id, folder] = args.filter((a, i) => a !== "--map" && (at < 0 || (i !== at && i !== at + 1)));
  if (!id || !folder) throw new Error("usage: node scripts/pack-creature.mjs <id> <frames folder> [--map] [--out <folder>] | --check <atlas.json>…");
  packCreature(id, folder, map, root);
}
