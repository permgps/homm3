// Paints the heroes of the adventure map: for every hero class a mounted
// figure (scripts/paint/mounted.mjs: a horse and a rider dressed after the
// class's people of scripts/paint/heroes.mjs) in the eight directions, each
// painted from its own view of the model, so the light stays at the top left.
// Our own art, no third-party images.
//
// Each frame is a small 3D scene rendered at 2× the output size (render3d.mjs
// SS) and downsampled by paint/atlas.mjs, lit by one light from the top left
// (render3d.mjs: wrap-around diffuse, self-shadow, depth AO). The banner cloth
// is cut out of the same render as its own layer in light neutral grey (the
// palette.mjs `pennant` ramp), so a runtime tint gives the owner's colour; a
// baked soft cast shadow towards the bottom right (paint/shadow.mjs) is its
// own frame. Colours come from paint/palette.mjs. Seeds come from the ids, so a
// second run writes the same json.
//
// Per class and direction <dir> (n, ne, e, se, s, sw, w, nw; screen up is n):
//   hero_<class>_walk_<dir>      walk animation, 8 frames `hero_<class>_walk_<dir>_<k>`
//   hero_<class>_flag_<dir>      the banner layer, 8 frames in step with the walk
//   hero_<class>_shadow_<dir>    the cast shadow
// Frames are 256 px with the anchor at the hooves (the tile foot).
//
// Output: public/assets/heroes/heroes.{webp,json} (webp + json PixiJS
// spritesheet, scale 2; pages over 4096 px split by atlas.mjs).
//
// Usage: npm run paint:heroes [-- <class>…]
//        node scripts/paint-heroes.mjs --preview <dir> [<class>…]
//        (heroes-preview.png: every direction of every class with the flag
//        tinted in two player colours, beside a tree and a rock of the nature
//        atlas for scale; nothing is written under public/)
import { Scene, SS } from "./paint/render3d.mjs";
import { parseArgs, writeAtlas } from "./paint/atlas.mjs";
import { Rig } from "./paint/creatures.mjs";
import { ARCH_MATERIALS, MAP_ELEV, frameOf, pushFrame, pushShadow, renderLayers, seedFrom } from "./paint/architecture.mjs";
import { DIRS, drawMounted } from "./paint/mounted.mjs";
import { Sheet, imageOf, readAtlas } from "./paint/sheet.mjs";
import { PREVIEW_TINTS } from "./paint/palette.mjs";
import { HERO_CLASSES } from "../src/game/content/heroClasses.ts";

const OUT_DIR = "public/assets/heroes";
const WALK_FRAMES = 8;
const frame = frameOf(256, SS, 0.5, 0.8);

function scene(classId, dir, t) {
  const sc = new Scene(frame, ARCH_MATERIALS);
  drawMounted(new Rig(sc, { yaw: 0, elev: MAP_ELEV }), classId, dir, t);
  return sc;
}

function paintClass(classId, sink) {
  const t0 = Date.now();
  const seed = seedFrom(`hero_${classId}`);
  for (const dir of DIRS) {
    const group = `hero_${classId}_${dir}`;
    const walk = [];
    const flag = [];
    for (let k = 0; k < WALK_FRAMES; k++) {
      const [body, cloth] = renderLayers(scene(classId, dir, k / WALK_FRAMES), seed, [(m) => m !== "pennant", (m) => m === "pennant"]);
      const w = `hero_${classId}_walk_${dir}_${k}`;
      const f = `hero_${classId}_flag_${dir}_${k}`;
      pushFrame(sink.frames, w, body, frame, group);
      pushFrame(sink.frames, f, cloth, frame, group);
      walk.push(w);
      flag.push(f);
    }
    sink.animations[`hero_${classId}_walk_${dir}`] = walk;
    sink.animations[`hero_${classId}_flag_${dir}`] = flag;
    pushShadow(sink.frames, `hero_${classId}_shadow_${dir}`, scene(classId, dir, 0), group);
  }
  console.log(`hero ${classId}: ${Date.now() - t0} ms`);
}

/** Every direction of every class on grass, frame 0 and frame 4, flags in blue and red, next to a tree and a boulder. */
function writeHeroPreview(dir, sink, classes) {
  const byName = new Map(sink.frames.map((f) => [f.name, f]));
  const nature = readAtlas("public/assets/nature/painted.json");
  const cell = 150;
  const sheet = new Sheet(cell * (DIRS.length + 2), cell * classes.length * 2, 0x3f8a2a);
  classes.forEach((classId, row) => {
    for (let half = 0; half < 2; half++) {
      const y = (row * 2 + half + 0.82) * cell;
      const tree = nature("oak_0");
      const rock = nature("boulder_0");
      sheet.draw(nature("oak_0_shadow"), cell * 0.5, y, { shadow: true });
      sheet.draw(tree, cell * 0.5, y);
      sheet.draw(nature("boulder_0_shadow"), cell * 1.5, y, { shadow: true });
      sheet.draw(rock, cell * 1.5, y);
      DIRS.forEach((d, i) => {
        const x = (i + 2.5) * cell;
        const k = half * 4;
        sheet.draw(imageOf(byName.get(`hero_${classId}_shadow_${d}`)), x, y, { shadow: true });
        sheet.draw(imageOf(byName.get(`hero_${classId}_walk_${d}_${k}`)), x, y);
        sheet.draw(imageOf(byName.get(`hero_${classId}_flag_${d}_${k}`)), x, y, { tint: PREVIEW_TINTS[half] });
      });
    }
  });
  sheet.write(`${dir}/heroes-preview.png`);
}

const { previewDir, names } = parseArgs();
const classes = names.length ? names : Object.keys(HERO_CLASSES);
const sink = { frames: [], animations: {} };
for (const classId of classes) {
  if (!HERO_CLASSES[classId]) throw new Error(`paint-heroes: unknown hero class ${classId}`);
  paintClass(classId, sink);
}
if (previewDir) writeHeroPreview(previewDir, sink, classes);
else writeAtlas("heroes", sink.frames, { dir: OUT_DIR, animations: sink.animations });
