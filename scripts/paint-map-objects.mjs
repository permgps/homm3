// Paints the animated pieces of the adventure map: the owner flag pole (its
// cloth a looping layer of its own) and the stand-in of every line of creatures: its
// base in a looping idle, shown until the creature's own stance is loaded
// (public/assets/creatures/map). Each comes with its cast shadow. Our own art, no third-party images. The still map art (mines,
// piles, campfire, visitable objects, dwellings, artifacts, chest, towns) is the
// painted atlas map/painted, drawn locally by an image model (docs/assets.md).
//
// Each frame is a small 3D scene (scripts/paint/mapObjects.mjs flag pole on the
// scripts/paint/architecture.mjs kit; stand-ins from scripts/paint/creatures.mjs
// buildCreature) rendered at 2× the output size (render3d.mjs SS) and downsampled by paint/atlas.mjs, lit by one light
// from the top left (render3d.mjs: wrap-around diffuse, self-shadow, depth AO),
// with a baked soft cast shadow towards the bottom right (paint/shadow.mjs) as
// its own frame. The flag cloth is cut out in light neutral grey (palette.mjs
// `pennant`) for a runtime tint. Seeds come from the ids, so a second run
// writes the same json.
//
// Frames (anchor at the bottom centre of the visit tile; `<x>_shadow` each):
//   flag_pole, flag (animation, 4 frames)
//                                  an owner's flag for dwellings, mines and towns (tinted cloth)
//   monster_<id>_idle (animation, 6 frames), monster_<id>_shadow
//                                  the stand-in, facing left
//
// Output: public/assets/map-objects/map-objects.{webp,json} (webp + json PixiJS
// spritesheet, scale 2; pages over 4096 px split by atlas.mjs).
//
// Usage: npm run paint:objects [-- <frame prefix>…]
//        node scripts/paint-map-objects.mjs --preview <dir> [<frame prefix>…]
//        (map-objects-preview.png: the flag and every stand-in on grass beside
//        an oak and a boulder of the painted nature atlas for scale, flags tinted
//        blue; nothing is written under public/)
import { Scene, SS } from "./paint/render3d.mjs";
import { parseArgs, writeAtlas } from "./paint/atlas.mjs";
import { Rig, buildCreature, battleFrame } from "./paint/creatures.mjs";
import { ARCH_MATERIALS, Kit, MAP_ELEV, frameOf, pushFrame, pushShadow, renderLayers, renderPx, seedFrom } from "./paint/architecture.mjs";
import { MAP_K, drawFlagPole } from "./paint/mapObjects.mjs";
import { Sheet, imageOf, readAtlas } from "./paint/sheet.mjs";
import { PREVIEW_TINTS } from "./paint/palette.mjs";
import { CREATURES } from "../src/game/content/creatures.ts";

const OUT_DIR = "public/assets/map-objects";
const YAW = 0.3;
const FLAG_FRAMES = 4;
const IDLE_FRAMES = 6;

const smallFrame = frameOf(160, SS, 0.4, 0.8);

function scene(frame, k, draw) {
  const sc = new Scene(frame, ARCH_MATERIALS);
  draw(new Kit(new Rig(sc, { yaw: YAW, elev: MAP_ELEV }), k));
  return sc;
}

/** A still body with a waving `pennant` layer: `base` (the rest), animation `flag` (the cloth), one shadow. */
function flagged(sink, base, flag, frame, k, draw) {
  const seed = seedFrom(base);
  const names = [];
  for (let i = 0; i < FLAG_FRAMES; i++) {
    const sc = scene(frame, k, (b) => draw(b, i / FLAG_FRAMES));
    const [body, cloth] = renderLayers(sc, seed, [(m) => m !== "pennant", (m) => m === "pennant"]);
    if (i === 0) {
      pushFrame(sink.frames, base, body, frame, base);
      pushShadow(sink.frames, `${base}_shadow`, sc, base);
    }
    pushFrame(sink.frames, `${flag}_${i}`, cloth, frame, base);
    names.push(`${flag}_${i}`);
  }
  sink.animations[flag] = names;
}

/**
 * The stand-in of a line on the map until the creature's own stance is loaded: the base of the line (192 px, 256 for
 * two hexes) idling, facing left; the map draws it smaller.
 */
function monster(sink, id) {
  const frame = battleFrame(CREATURES[id].size);
  const name = `monster_${id}`;
  const seed = seedFrom(name);
  const names = [];
  for (let i = 0; i < IDLE_FRAMES; i++) {
    const sc = buildCreature(id, { t: i / IDLE_FRAMES, facing: "left", frame });
    pushFrame(sink.frames, `${name}_idle_${i}`, renderPx(sc, seed), frame, name);
    names.push(`${name}_idle_${i}`);
    if (i === 0) pushShadow(sink.frames, `${name}_shadow`, sc, name);
  }
  sink.animations[`${name}_idle`] = names;
}

/** Every unit of the atlas as [name, paint()] in a fixed order. */
function units() {
  const list = [["flag_pole", (sink) => flagged(sink, "flag_pole", "flag", smallFrame, MAP_K, drawFlagPole)]];
  for (const [id, c] of Object.entries(CREATURES)) if (c.line === id && !c.summonOnly) list.push([`monster_${id}`, (sink) => monster(sink, id)]);
  return list;
}

/** Every unit on grass at one scale (0.6), with an oak and a boulder of the nature atlas first for scale; flags tinted blue. */
function writeObjectsPreview(dir, sink) {
  const K = 0.6;
  const W = 1500;
  const byName = new Map(sink.frames.map((f) => [f.name, f]));
  const nature = readAtlas("public/assets/nature/painted.json");
  const items = [
    { name: "oak_0", img: nature("oak_0"), shadow: nature("oak_0_shadow") },
    { name: "boulder_0", img: nature("boulder_0"), shadow: nature("boulder_0_shadow") },
    ...[...new Set(sink.frames.map((f) => f.group))].map((u) => ({
      name: u,
      img: imageOf(byName.get(u) ?? byName.get(`${u}_idle_0`)),
      shadow: imageOf(byName.get(`${u}_shadow`)),
      flag: byName.get(u === "flag_pole" ? "flag_0" : `${u}_flag_0`),
    })),
  ];
  // Flow layout: each cell as wide as its frame at scale K, rows as tall as their tallest frame.
  const placed = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const it of items) {
    const w = Math.max(90, it.img.w * K * 0.8);
    const h = Math.max(90, it.img.h * K * 0.9);
    if (x + w > W) {
      x = 0;
      y += rowH;
      rowH = 0;
    }
    placed.push({ it, x: x + w / 2, y: y + h * 0.88 });
    x += w;
    rowH = Math.max(rowH, h);
  }
  const sheet = new Sheet(W, Math.ceil(y + rowH + 10), 0x3f8a2a);
  for (const { it, x: px, y: py } of placed) sheet.draw(it.shadow, px, py, { shadow: true, k: K });
  for (const { it, x: px, y: py } of placed) {
    sheet.draw(it.img, px, py, { k: K });
    if (it.flag) sheet.draw(imageOf(it.flag), px, py, { k: K, tint: PREVIEW_TINTS[0] });
  }
  sheet.write(`${dir}/map-objects-preview.png`);
}

const { previewDir, names } = parseArgs();
const sink = { frames: [], animations: {} };
for (const [name, paint] of units()) {
  if (names.length && !names.some((p) => name.startsWith(p))) continue;
  const t0 = Date.now();
  paint(sink);
  console.log(`${name}: ${Date.now() - t0} ms`);
}
if (previewDir) writeObjectsPreview(previewDir, sink);
else writeAtlas("map-objects", sink.frames, { dir: OUT_DIR, animations: sink.animations });
