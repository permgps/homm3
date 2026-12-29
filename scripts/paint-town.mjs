// Paints the town screens: for each faction a panorama background, a sprite
// for every building of its tree (each level of a chain its own, standing on
// the same spot), looping flags, smoke and water as layers over the buildings
// that carry them, a cast shadow per building and a construction-grid icon per
// building. Our own art, no third-party images.
//
// Each building is a small 3D scene (scripts/paint/townBuildings.mjs designs on
// the scripts/paint/architecture.mjs kit) rendered at 2× the output size
// (render3d.mjs SS) and downsampled by paint/atlas.mjs for anti-aliasing, lit
// by one light from the top left (render3d.mjs: wrap-around diffuse,
// self-shadow, depth AO), with a baked soft cast shadow towards the bottom
// right (paint/shadow.mjs) as its own frame. The panorama (sky, hills, meadow
// and paths) is painted per pixel at 2× and averaged down, lit from the top
// left as well. Colours come from paint/palette.mjs (MATERIALS ramps,
// FACTION_COLORS through the banner cloth). Seeds come from the ids, so a
// second run writes the same json.
//
// Frames of public/assets/town/<faction>.json (scale 2; the panorama is
// TOWN_VIEW 1000 × 430 view units = 2000 × 860 px):
//   panorama                         the background, anchor at its top left
//   <faction>_<id>                   a building, anchor at the bottom centre of its foot
//   <faction>_<id>_shadow            its cast shadow
//   <faction>_<id>_anim_<k>          the moving parts (flags, smoke, water), animation
//                                    `<faction>_<id>_anim` of 4 frames, same anchor
//   icon_building_<faction>_<id>     the construction-grid icon (96 px, no shadow)
// The building places (anchor in TOWN_VIEW units and draw order) are printed
// and repeated in src/render/sprites.ts BUILDING_SPRITES.
//
// Output: public/assets/town/<faction>.{webp,json} (webp + json PixiJS
// spritesheets, pages over 4096 px split by atlas.mjs into <faction>-<k>).
//
// Factions whose town art is packed from finished images by scripts/pack-town-art.mjs
// (PACKED) are skipped unless named: painting them would overwrite that atlas.
//
// Usage: npm run paint:town [-- <faction>…]
//        node scripts/paint-town.mjs --preview <dir> [<faction>…]
//        (town-<faction>-preview.png: the panorama with every building built,
//        the highest level of each chain, and the grid icons in a strip below;
//        nothing is written under public/)
import { TAU, clamp, fbm, hex, mix, ramp, smooth, vnoise } from "./paint/lib.mjs";
import { MATERIALS as PALETTE } from "./paint/palette.mjs";
import { Scene, SS } from "./paint/render3d.mjs";
import { parseArgs, writeAtlas } from "./paint/atlas.mjs";
import { Rig } from "./paint/creatures.mjs";
import { ARCH_MATERIALS, Kit, LOOP_MATERIALS, TOWN_ELEV, frameOf, pushFrame, pushShadow, renderPx, seedFrom } from "./paint/architecture.mjs";
import { TOWN_DESIGNS } from "./paint/townBuildings.mjs";
import { Sheet, imageOf } from "./paint/sheet.mjs";
import { importGame } from "./paint/content.mjs";

const { TOWN_BUILDINGS, dwellingStage } = await importGame("content/buildings.ts");

const OUT_DIR = "public/assets/town";
/** TOWN_VIEW of src/render/sprites.ts, in view units; the panorama is 2 px per unit. */
const VIEW = { width: 1000, height: 430 };
const PX = 2;
/** Design units → internal px of a panorama frame (1 unit = 1 output px = 0.5 view units). */
const K = 2;
const YAW = 0.35;
const LOOP_FRAMES = 4;

/**
 * Where each building stands: the bottom centre of its foot in view units.
 * A later level of a chain stands on its predecessor's spot, a step forward
 * (one unit per level), and replaces it on the screen.
 */
const PLACES = {
  order: {
    fort: [520, 196], hall: [800, 206], guild: [130, 200], knightsCourt: [300, 212],
    dwelling6: [660, 252], dwelling7: [915, 270], tavern: [370, 300], marketplace: [560, 322],
    blacksmith: [780, 312], resourceSilo: [935, 362], dwelling1: [80, 302], dwelling2: [225, 334],
    dwelling3: [430, 396], dwelling4: [60, 418], dwelling5: [650, 412], drillYard: [840, 418],
  },
  forest: {
    fort: [500, 192], hall: [790, 210], guild: [140, 206], springOfLuck: [310, 216],
    dwelling6: [660, 252], dwelling7: [900, 282], tavern: [360, 302], marketplace: [560, 322],
    blacksmith: [770, 316], resourceSilo: [935, 366], dwelling1: [80, 302], dwelling2: [230, 336],
    dwelling3: [420, 398], dwelling4: [80, 418], dwelling5: [650, 414], sanctuaryOfGrowth: [850, 418],
  },
};

/** The chain a building belongs to and its step in it (TOWN_BUILDINGS kind, level, tier, stage). */
function chainOf(id, def) {
  if (def.kind === "hall" || def.kind === "fort") return [def.kind, def.level - 1];
  if (def.kind === "mageGuild") return ["guild", def.level - 1];
  if (def.kind === "dwelling") return [`dwelling${def.tier}`, dwellingStage(def)];
  return [id, 0];
}

/** Anchor (view units) and draw order of every building of a faction's tree. */
function placesOf(faction) {
  const out = {};
  for (const [id, def] of Object.entries(TOWN_BUILDINGS[faction])) {
    const [chain, step] = chainOf(id, def);
    const at = PLACES[faction][chain];
    if (!at) throw new Error(`paint-town: no place for ${faction} ${id}`);
    out[id] = { x: at[0], y: at[1] + step, z: at[1] * 10 + step, chain, step };
  }
  return out;
}

// ---------------------------------------------------------------------------
// The panorama

const shared = (key) => PALETTE[key].map(hex);
const LOOK = {
  order: { sky: [hex(0x3f78c4), hex(0x9cc6ec), hex(0xf4e6c4)], far: shared("stoneSnow"), hills: shared("turf"), ground: shared("grassGround"), path: shared("roadGround"), haze: hex(0xc8dcf0) },
  forest: { sky: [hex(0x2f6a7a), hex(0x8fc0b0), hex(0xe8eec4)], far: shared("moss"), hills: shared("turf"), ground: shared("grassGround"), path: shared("dirtGround"), haze: hex(0xb8d4c0) },
};

/** 1-D fractal noise along x (period-free, in px). */
const line = (x, scale, oct, seed) => {
  let s = 0;
  let a = 1;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x / scale, 0.5 + o * 7.3, 1 << 20, seed + o * 13);
    n += a;
    a *= 0.5;
    scale /= 2;
  }
  return s / n;
};

/** Colour of the panorama at (x, y) in output px. */
function panoramaAt(faction, x, y, seed) {
  const L = LOOK[faction];
  const W = VIEW.width * PX;
  const far = 150 + (line(x, 420, 5, seed) - 0.5) * 150 - 40 * Math.exp(-(((x - W * 0.55) / 300) ** 2));
  const hills = 228 + (line(x, 260, 4, seed + 1) - 0.5) * 50;
  const forest = faction === "forest" ? hills - 30 - line(x, 24, 3, seed + 2) * 40 : hills;
  if (y < far) {
    const t = clamp(y / far);
    let c = t < 0.6 ? mix(L.sky[0], L.sky[1], t / 0.6) : mix(L.sky[1], L.sky[2], (t - 0.6) / 0.4);
    const cloud = smooth(0.55, 0.8, fbm(x / W, y / 600, 6, 5, seed + 3)) * smooth(far, far * 0.3, y);
    return mix(c, [1, 1, 1], cloud * 0.75);
  }
  if (y < Math.min(hills, forest)) {
    // Far mountains: slopes facing the light (left) are brighter; haze towards the foot.
    const slope = (line(x + 3, 420, 5, seed) - line(x - 3, 420, 5, seed)) * 150 / 6;
    const rock = fbm(x / W, y / 300, 24, 5, seed + 4);
    const lit = clamp(0.5 - slope * 1.4 + (rock - 0.5) * 0.9);
    const snow = smooth(0.55, 0.7, rock + (far + 40 - y) / 120) * (faction === "order" ? 1 : 0);
    const c = mix(ramp(L.far, 0.15 + lit * 0.6), [0.95, 0.96, 1], snow * 0.8);
    return mix(c, L.haze, 0.3 + 0.45 * smooth(far, hills, y));
  }
  if (faction === "forest" && y < hills + 6) {
    // A dark forest edge behind the meadow.
    const t = clamp(0.25 + (fbm(x / W, y / 200, 40, 3, seed + 5) - 0.5) * 0.8 - 0.15 * smooth(forest, hills, y));
    return ramp(shared("moss"), t);
  }
  // The meadow: brighter towards the front, tufts and patches; paths of beaten earth.
  const depth = clamp((y - hills) / (VIEW.height * PX - hills));
  const patch = fbm(x / W, y / W, 14, 5, seed + 6);
  let t = 0.3 + depth * 0.3 + (patch - 0.5) * 1.1 + (vnoise(x / 2.5, y / 1.1, 1 << 20, seed + 7) - 0.5) * 0.25;
  t -= 0.18 * smooth(0.55, 0.75, vnoise(x / 9, y / 6, 1 << 20, seed + 9));
  let c = ramp(L.ground, clamp(t));
  // Small flowers in the grass, brighter in the front.
  if (vnoise(x / 1.6, y / 1.6, 1 << 20, seed + 10) > 0.93 - depth * 0.02) c = mix(c, faction === "order" ? hex(0xf4e27a) : hex(0xe8f0ff), 0.55);
  const bend = W * 0.5 + Math.sin((y / 860) * TAU * 0.8 + 0.6) * 220 * (1 - depth * 0.3);
  const road = 1 - smooth(18 + depth * 60, 30 + depth * 90, Math.abs(x - bend));
  const lane = 1 - smooth(10 + depth * 30, 18 + depth * 40, Math.abs(y - (330 + (x - W / 2) * 0.12 + Math.sin(x / 300) * 20)));
  const p = Math.max(road * smooth(hills + 20, hills + 80, y), lane * 0.85);
  if (p > 0) c = mix(c, ramp(L.path, clamp(0.45 + (vnoise(x / 4, y / 4, 1 << 20, seed + 8) - 0.5) * 0.5)), p);
  return mix(c, L.haze, 0.25 * (1 - smooth(hills, hills + 160, y)));
}

/** The panorama frame: 2000 × 860 px at 2× supersampling, anchored at its top left. */
function paintPanorama(faction) {
  const W = VIEW.width * PX;
  const H = VIEW.height * PX;
  const out = W;
  const px = new Uint8Array(out * out * 4);
  const seed = seedFrom(`panorama_${faction}`);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = [0, 0, 0];
      for (const [dx, dy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        const s = panoramaAt(faction, x + dx, y + dy, seed);
        c[0] += s[0] / 4;
        c[1] += s[1] / 4;
        c[2] += s[2] / 4;
      }
      const o = (y * out + x) * 4;
      px[o] = Math.round(clamp(c[0]) * 255);
      px[o + 1] = Math.round(clamp(c[1]) * 255);
      px[o + 2] = Math.round(clamp(c[2]) * 255);
      px[o + 3] = 255;
    }
  return { name: "panorama", px, out, anchor: { x: 0, y: 0 }, box: { x: 0, y: 0, w: W, h: H } };
}

// ---------------------------------------------------------------------------
// Buildings

/** A live() that records whether a design has moving parts (and draws none). */
function recorder() {
  const live = () => (live.used = true);
  live.t = 0;
  live.used = false;
  return live;
}
function player(t) {
  const live = (fn) => fn();
  live.t = t;
  return live;
}

function scene(frame, k, design, live) {
  const sc = new Scene(frame, ARCH_MATERIALS);
  const rig = new Rig(sc, { yaw: YAW, elev: TOWN_ELEV });
  design.draw(new Kit(rig, k), live);
  return sc;
}

/** The smallest box holding both boxes. */
function union(a, b) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** Renders one building: base frame, shadow, loop layers and grid icon. */
function paintBuilding(faction, id, sink) {
  const t0 = Date.now();
  const design = TOWN_DESIGNS[faction][id];
  if (!design) throw new Error(`paint-town: no design for ${faction} ${id}`);
  const name = `${faction}_${id}`;
  const seed = seedFrom(name);
  const frame = frameOf(design.big ? 512 : 384, SS, 0.42, 0.86);
  const rec = recorder();
  const sc = scene(frame, K, design, rec);
  pushFrame(sink.frames, name, renderPx(sc, seed), frame, name);
  pushShadow(sink.frames, `${name}_shadow`, sc, name);
  const base = sink.frames.find((f) => f.name === name);
  if (rec.used) {
    const names = [];
    for (let k = 0; k < LOOP_FRAMES; k++) {
      const fname = `${name}_anim_${k}`;
      pushFrame(sink.frames, fname, renderPx(scene(frame, K, design, player(k / LOOP_FRAMES)), seed, (m) => LOOP_MATERIALS.has(m)), frame, name);
      names.push(fname);
    }
    sink.animations[`${name}_anim`] = names;
  }
  // The icon: the whole building with its moving parts at rest, fitted into 96 px.
  const loop0 = sink.frames.find((f) => f.name === `${name}_anim_0`);
  const box = loop0 ? union(base.box, loop0.box) : base.box;
  const icon = 96 * SS;
  const k = (K * icon * 0.86) / (SS * Math.max(box.w, box.h));
  const cx = (box.x + box.w / 2) * SS - frame.gx;
  const cy = (box.y + box.h / 2) * SS - frame.gy;
  const iframe = { out: 96, ss: SS, n: icon, gx: Math.round(icon / 2 - (cx * k) / K), gy: Math.round(icon / 2 - (cy * k) / K) };
  pushFrame(sink.frames, `icon_building_${faction}_${id}`, renderPx(scene(iframe, k, design, player(0)), seed), iframe);
  sink.loops[id] = rec.used ? `${name}_anim` : null;
  console.log(`${name}: ${Date.now() - t0} ms`);
}

// ---------------------------------------------------------------------------

function paintFaction(faction) {
  const sink = { frames: [], animations: {}, loops: {} };
  const t0 = Date.now();
  sink.frames.push(paintPanorama(faction));
  console.log(`${faction} panorama: ${Date.now() - t0} ms`);
  for (const id of Object.keys(TOWN_BUILDINGS[faction])) paintBuilding(faction, id, sink);
  return sink;
}

/** Prints the building places as they stand in src/render/sprites.ts BUILDING_SPRITES. */
function printPlaces(faction, sink) {
  const places = placesOf(faction);
  for (const [id, p] of Object.entries(places)) {
    const anim = sink.loops[id] ? ` anim ${sink.loops[id]}` : "";
    console.log(`place ${faction} ${id}: x ${p.x} y ${p.y} z ${p.z}${anim}`);
  }
}

/** The panorama with the highest level of every chain built, and the grid icons in a strip below. */
function writeTownPreview(dir, faction, sink) {
  const places = placesOf(faction);
  const byName = new Map(sink.frames.map((f) => [f.name, f]));
  const pano = byName.get("panorama");
  const W = pano.box.w;
  const H = pano.box.h;
  const ids = Object.keys(TOWN_BUILDINGS[faction]);
  const cols = Math.floor(W / 104);
  const sheet = new Sheet(W, H + Math.ceil(ids.length / cols) * 104 + 8, 0x1a140e);
  sheet.draw({ w: pano.out, h: pano.out, data: pano.px, anchor: { x: 0, y: 0 } }, 0, 0);
  const top = new Map();
  for (const [id, p] of Object.entries(places)) if (!top.has(p.chain) || places[top.get(p.chain)].step < p.step) top.set(p.chain, id);
  const shown = [...top.values()].sort((a, b) => places[a].z - places[b].z);
  for (const id of shown) sheet.draw(imageOf(byName.get(`${faction}_${id}_shadow`)), places[id].x * PX, places[id].y * PX, { shadow: true });
  for (const id of shown) {
    const p = places[id];
    sheet.draw(imageOf(byName.get(`${faction}_${id}`)), p.x * PX, p.y * PX);
    const loop = byName.get(`${faction}_${id}_anim_0`);
    if (loop) sheet.draw(imageOf(loop), p.x * PX, p.y * PX);
  }
  ids.forEach((id, i) => {
    const x = (i % cols) * 104 + 4;
    const y = H + 8 + Math.floor(i / cols) * 104;
    sheet.rect(x, y, 96, 96, 0x2d1c10);
    sheet.draw({ ...imageOf(byName.get(`icon_building_${faction}_${id}`)), anchor: { x: 0, y: 0 } }, x, y);
  });
  sheet.write(`${dir}/town-${faction}-preview.png`);
}

/** Factions whose town atlas scripts/pack-town-art.mjs writes from finished images. */
const PACKED = new Set(["forest", "order"]);

const { previewDir, names } = parseArgs();
const factions = names.length ? names : Object.keys(TOWN_BUILDINGS).filter((f) => !PACKED.has(f));
for (const faction of factions) {
  if (!TOWN_BUILDINGS[faction]) throw new Error(`paint-town: unknown faction ${faction}`);
  const sink = paintFaction(faction);
  printPlaces(faction, sink);
  if (previewDir) writeTownPreview(previewDir, faction, sink);
  else writeAtlas(faction, sink.frames, { dir: OUT_DIR, animations: sink.animations });
}
