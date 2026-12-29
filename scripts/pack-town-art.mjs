// Packs a faction's painted town art into its town atlas: the panorama, one
// sprite per building (each level of a chain its own) and the construction-grid
// icons. Unlike scripts/paint-town.mjs, which renders the town from 3D scenes,
// this script takes finished images: a source folder prepared beforehand
// (buildings cut out, settled into the backdrop's colours and scaled to the
// atlas scale).
//
// Source folder:
//   panorama.png          the backdrop, 2000 × 860 px (TOWN_VIEW at scale 2)
//   <id>.png              a building, RGBA, atlas scale
//   icon_<id>.png         its construction-grid icon, 96 × 96 RGBA
//   manifest.json         { "<id>": { "anchor": [ax, ay], "place": [x, y] } }: the foot in px
//                         of <id>.png and the foot's place in TOWN_VIEW units
//
// Frames of public/assets/town/<faction>.json (scale 2), as paint-town.mjs writes them:
//   panorama, <faction>_<id>, icon_building_<faction>_<id>. No shadow or loop frames: the
//   shadows are painted into the buildings.
// The places are printed in the form of src/render/sprites.ts BUILDING_SPRITES.
//
// Usage: node scripts/pack-town-art.mjs <faction> <source folder>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { trim, writeAtlas } from "./paint/atlas.mjs";
import { readPng } from "./paint/preview.mjs";
import { importGame } from "./paint/content.mjs";

const { TOWN_BUILDINGS } = await importGame("content/buildings.ts");

const OUT_DIR = "public/assets/town";
const ICON = 96;

const [faction, src] = process.argv.slice(2);
if (!faction || !src) throw new Error("usage: node scripts/pack-town-art.mjs <faction> <source folder>");
const tree = TOWN_BUILDINGS[faction];
if (!tree) throw new Error(`pack-town-art: unknown faction ${faction}`);
const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));

/** An image as a square frame of writeAtlas: the image at the top left, its anchor in [0, 1]. */
function frameOf(name, img, ax, ay) {
  const out = Math.max(img.w, img.h);
  const px = new Uint8Array(out * out * 4);
  for (let y = 0; y < img.h; y++) px.set(img.data.subarray(y * img.w * 4, (y + 1) * img.w * 4), y * out * 4);
  const box = trim(px, out);
  if (box.w <= 0) throw new Error(`pack-town-art: ${name} is empty`);
  return { name, px, out, anchor: { x: ax / out, y: ay / out }, box };
}

const frames = [frameOf("panorama", readPng(join(src, "panorama.png")), 0, 0)];
const missing = Object.keys(tree).filter((id) => !manifest[id]);
if (missing.length) throw new Error(`pack-town-art: no art for ${faction} ${missing.join(", ")}`);
for (const id of Object.keys(tree)) {
  const [ax, ay] = manifest[id].anchor;
  frames.push(frameOf(`${faction}_${id}`, readPng(join(src, `${id}.png`)), ax, ay));
  const icon = readPng(join(src, `icon_${id}.png`));
  if (icon.w !== ICON || icon.h !== ICON) throw new Error(`pack-town-art: icon_${id}.png is not ${ICON} × ${ICON}`);
  frames.push(frameOf(`icon_building_${faction}_${id}`, icon, ICON / 2, ICON - 4));
}
writeAtlas(faction, frames, { dir: OUT_DIR });

console.log(`  ${faction}: {`);
for (const id of Object.keys(tree)) {
  const [x, y] = manifest[id].place;
  console.log(`    ${id}: { frame: "${faction}_${id}", x: ${x}, y: ${y}, z: ${y * 10} },`);
}
console.log("  },");
