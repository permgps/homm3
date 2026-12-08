// Paints the objects of the adventure map: every visitable object type of
// MAP_OBJECTS (windmills, wheels and fountains with looping animations), a
// creature dwelling for every (faction, tier) that has a hireable creature, an
// artifact for every artifact class, the treasure chest, the owner flag pole,
// each faction's town (its owner flags a layer of their own) and the wandering
// monster of every creature that is not summoned only (a looping idle at map
// scale). Each comes with its cast shadow. Our own art, no third-party images.
//
// Each frame is a small 3D scene (scripts/paint/mapObjects.mjs and
// scripts/paint/townBuildings.mjs designs on the scripts/paint/architecture.mjs
// kit; monsters from scripts/paint/creatures.mjs buildCreature) rendered at 2×
// the output size (render3d.mjs SS; the monsters are the battle figures) and downsampled by paint/atlas.mjs,
// lit by one light from the top left (render3d.mjs: wrap-around diffuse,
// self-shadow, depth AO), with a baked soft cast shadow towards the bottom
// right (paint/shadow.mjs) as its own frame. Owner flags are cut out in light
// neutral grey (palette.mjs `pennant`) for a runtime tint. Colours come from
// paint/palette.mjs. Seeds come from the ids, so a second run writes the same
// json.
//
// Frames (anchor at the bottom centre of the visit tile; `<x>_shadow` each):
//   object_<type>                  a MAP_OBJECTS type; looping ones also have the
//                                  animation object_<type>_loop (6 or 4 frames)
//   dwelling_<faction>_<tier>      a creature dwelling (neutral, order, forest)
//   artifact_<class>               an artifact on the ground (treasure, minor, major, relic)
//   chest                          the treasure chest
//   flag_pole, flag (animation, 4 frames)
//                                  an owner's flag for dwellings (tinted cloth)
//   town_<faction>, town_<faction>_flag (animation, 4 frames)
//                                  the town (3 × 2 tiles) and its tinted owner flags
//   monster_<id>_idle (animation, 6 frames), monster_<id>_shadow
//                                  the wandering monster, facing left
//
// Output: public/assets/map-objects/map-objects.{webp,json} (webp + json PixiJS
// spritesheet, scale 2; pages over 4096 px split by atlas.mjs).
//
// Usage: npm run paint:objects [-- <frame prefix>…]
//        node scripts/paint-map-objects.mjs --preview <dir> [<frame prefix>…]
//        (map-objects-preview.png: every object, dwelling, artifact, town and
//        monster on grass beside trees and rocks of the nature atlas for scale,
//        flags tinted blue; nothing is written under public/)
import { Scene, SS } from "./paint/render3d.mjs";
import { parseArgs, writeAtlas } from "./paint/atlas.mjs";
import { Rig, buildCreature, battleFrame } from "./paint/creatures.mjs";
import { ARCH_MATERIALS, Kit, MAP_ELEV, frameOf, pushFrame, pushShadow, renderLayers, renderPx, seedFrom } from "./paint/architecture.mjs";
import { ARTIFACT_DESIGNS, MAP_K, SMALL_K, NEUTRAL_DWELLINGS, OBJECT_DESIGNS, drawChest, drawFlagPole } from "./paint/mapObjects.mjs";
import { TOWN_DESIGNS, drawMapTown } from "./paint/townBuildings.mjs";
import { Sheet, imageOf, readAtlas } from "./paint/sheet.mjs";
import { PREVIEW_TINTS } from "./paint/palette.mjs";
import { MAP_OBJECTS } from "../src/game/content/mapObjects.ts";
import { CREATURES } from "../src/game/content/creatures.ts";
import { ARTIFACTS } from "../src/game/content/artifacts.ts";
import { TOWN_BUILDINGS } from "../src/game/content/buildings.ts";

const OUT_DIR = "public/assets/map-objects";
const YAW = 0.3;
const FLAG_FRAMES = 4;
const IDLE_FRAMES = 6;
/** Town designs on the map: 1 unit = 3 internal px (the 240-unit town is three tiles wide). */
const TOWN_K = 3;
/** Town dwellings on the map: their panorama designs at this many internal px per unit. */
const DWELLING_K = 1.9;

const objectFrame = frameOf(352, SS, 0.4, 0.84);
const townFrame = frameOf(640, SS, 0.44, 0.86);
const smallFrame = frameOf(160, SS, 0.4, 0.8);

function scene(frame, k, draw) {
  const sc = new Scene(frame, ARCH_MATERIALS);
  draw(new Kit(new Rig(sc, { yaw: YAW, elev: MAP_ELEV }), k));
  return sc;
}

/** A still object: frame and shadow. */
function still(sink, name, frame, k, draw) {
  const sc = scene(frame, k, draw);
  pushFrame(sink.frames, name, renderPx(sc, seedFrom(name)), frame, name);
  pushShadow(sink.frames, `${name}_shadow`, sc, name);
}

/** A looping object: frame 0 under `name`, the loop `<name>_loop`, one shadow. */
function looping(sink, name, frame, k, frames, draw) {
  const seed = seedFrom(name);
  const names = [];
  for (let i = 0; i < frames; i++) {
    const sc = scene(frame, k, (b) => draw(b, i / frames));
    const px = renderPx(sc, seed);
    if (i === 0) {
      pushFrame(sink.frames, name, px, frame, name);
      pushShadow(sink.frames, `${name}_shadow`, sc, name);
    }
    pushFrame(sink.frames, `${name}_loop_${i}`, px, frame, name);
    names.push(`${name}_loop_${i}`);
  }
  sink.animations[`${name}_loop`] = names;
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

/** The wandering monster: the battle figure (192 px, 256 for two hexes) idling, facing left; the map draws it smaller. */
function monster(sink, id) {
  const frame = battleFrame(CREATURES[id].size);
  const name = `monster_${id}`;
  const seed = seedFrom(name);
  const names = [];
  for (let i = 0; i < IDLE_FRAMES; i++) {
    const sc = buildCreature(id, { action: "idle", t: i / IDLE_FRAMES, facing: "left", frame });
    pushFrame(sink.frames, `${name}_idle_${i}`, renderPx(sc, seed), frame, name);
    names.push(`${name}_idle_${i}`);
    if (i === 0) pushShadow(sink.frames, `${name}_shadow`, sc, name);
  }
  sink.animations[`${name}_idle`] = names;
}

/** Every unit of the atlas as [name, paint()] in a fixed order. */
function units() {
  const list = [];
  for (const type of Object.keys(MAP_OBJECTS)) {
    const d = OBJECT_DESIGNS[type];
    if (!d) throw new Error(`paint-map-objects: no design for ${type}`);
    const name = `object_${type}`;
    list.push([name, (sink) => (d.loop ? looping(sink, name, objectFrame, MAP_K, d.loop, d.draw) : still(sink, name, objectFrame, MAP_K, (b) => d.draw(b, 0)))]);
  }
  const pairs = new Set();
  for (const c of Object.values(CREATURES)) if (!c.summonOnly) pairs.add(`${c.faction}_${c.tier}`);
  for (const pair of [...pairs].sort()) {
    const [faction, tier] = pair.split("_");
    const name = `dwelling_${pair}`;
    if (faction === "neutral") list.push([name, (sink) => still(sink, name, objectFrame, MAP_K, NEUTRAL_DWELLINGS[tier])]);
    else {
      const design = TOWN_DESIGNS[faction][`dwelling${tier}`];
      // The panorama designs stand on their origin; on the map they stand a little behind the visit tile.
      list.push([name, (sink) => still(sink, name, objectFrame, DWELLING_K, (b) => b.rig.at([0, 0, 0], { move: [0, 0, -40 * DWELLING_K] }, () => design.draw(b, () => {})))]);
    }
  }
  const classes = [...new Set(Object.values(ARTIFACTS).map((a) => a.class))].sort();
  for (const cls of classes) list.push([`artifact_${cls}`, (sink) => still(sink, `artifact_${cls}`, smallFrame, SMALL_K, ARTIFACT_DESIGNS[cls])]);
  list.push(["chest", (sink) => still(sink, "chest", smallFrame, SMALL_K, drawChest)]);
  list.push(["flag_pole", (sink) => flagged(sink, "flag_pole", "flag", smallFrame, MAP_K, drawFlagPole)]);
  for (const faction of Object.keys(TOWN_BUILDINGS)) {
    const name = `town_${faction}`;
    list.push([
      name,
      (sink) =>
        flagged(sink, name, `${name}_flag`, townFrame, TOWN_K, (b, t) => {
          const live = (fn) => fn();
          live.t = t;
          // The front wall stands on the visit tile's lower edge.
          b.rig.at([0, 0, 0], { move: [0, 0, -50 * TOWN_K] }, () => drawMapTown(b, faction, live));
        }),
    ]);
  }
  for (const [id, c] of Object.entries(CREATURES)) if (!c.summonOnly) list.push([`monster_${id}`, (sink) => monster(sink, id)]);
  return list;
}

/** Every unit on grass at one scale (0.6), with an oak and a boulder of the nature atlas first for scale; flags tinted blue. */
function writeObjectsPreview(dir, sink) {
  const K = 0.6;
  const W = 1500;
  const byName = new Map(sink.frames.map((f) => [f.name, f]));
  const nature = readAtlas("public/assets/nature/nature.json");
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
