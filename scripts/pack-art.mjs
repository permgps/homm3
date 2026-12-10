// Packs finished pictures into an interface atlas: every <frame>.png of the
// source folders becomes the frame <frame>. Used for the painted portraits
// (portraits/portraits: portrait_hero_*, portrait_creature_*, class_*) and
// icons (icons/painted: icon_spell_*, icon_skill_*, icon_artifact_*,
// icon_machine_*, icon_object_*, icon_town_*, list_town_*), which are prepared
// beforehand at the atlas scale (192 px portraits, 96 px icons, the 288 × 144
// town list pictures; RGBA). Files named sheet-*.png (review sheets) are skipped.
//
// A square picture is centre-anchored; a wide one (the town list pictures) lies
// at the top of a square box, its frame rect is the picture (PaintedCover reads
// the frame rect, not the box).
//
// Output: webp + json PixiJS spritesheet (scale 2, trimmed frames) at
// public/assets/<atlas>.{webp,json}, compressed at --quality (default 70:
// painted pictures need less than the procedural atlases' 92); pages over
// 4096 px are split by atlas.mjs and listed in meta.related_multi_packs.
//
// Usage: node scripts/pack-art.mjs <atlas> <folder>… [--only <prefix>,<prefix>…] [--quality <q>]
//        e.g. node scripts/pack-art.mjs portraits/portraits ../art/portraits/out --only portrait_,class_
import { readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { trim, writeAtlas } from "./paint/atlas.mjs";
import { readPng } from "./paint/preview.mjs";

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const only = option("--only")?.split(",") ?? null;
const quality = Number(option("--quality") ?? 70);
const [atlas, ...folders] = args;
if (!atlas || !folders.length) throw new Error("usage: node scripts/pack-art.mjs <atlas> <folder>… [--only <prefix>,…] [--quality <q>]");

const files = folders.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".png") && !f.startsWith("sheet-") && (!only || only.some((p) => f.startsWith(p))))
    .map((f) => ({ dir, file: f })),
);
if (!files.length) throw new Error(`pack-art: no pictures in ${folders.join(", ")}`);
const names = new Set();

const frames = files
  .sort((a, b) => a.file.localeCompare(b.file))
  .map(({ dir, file }) => {
    const name = file.slice(0, -4);
    if (names.has(name)) throw new Error(`pack-art: ${name} comes twice`);
    names.add(name);
    const img = readPng(join(dir, file));
    const out = Math.max(img.w, img.h);
    const px = new Uint8Array(out * out * 4);
    for (let y = 0; y < img.h; y++) px.set(img.data.subarray(y * img.w * 4, (y + 1) * img.w * 4), y * out * 4);
    const box = trim(px, out);
    if (box.w <= 0) throw new Error(`pack-art: ${file} is empty`);
    return { name, px, out, anchor: { x: 0.5, y: img.w === img.h ? 0.5 : img.h / out / 2 }, box };
  });

writeAtlas(basename(atlas), frames, { dir: join("public/assets", dirname(atlas)), quality });
console.log(`pack-art: ${frames.length} frames into public/assets/${atlas} at quality ${quality}`);
