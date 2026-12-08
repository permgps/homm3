// Paints the portraits: every creature of CREATURES, every hero of HEROES and
// an emblem for every hero class of HERO_CLASSES. Our own art, no third-party
// images.
//
// A creature portrait is the creature's own battle model (paint/creatures.mjs,
// idle pose at t = 0, facing right) seen through a closer camera: head and
// shoulders, or the whole figure for small creatures, framed per body plan
// from the model's height and outline. A hero portrait is the bust of one of
// sixteen people of our own design (paint/heroes.mjs). Both are tiny 3D scenes
// lit by paint/render3d.mjs `shade` with one light from the top left
// (wrap-around diffuse, self-shadow, depth AO), rendered at 2× the output size
// and downsampled by paint/atlas.mjs, over an opaque backdrop in the faction's
// colours (a neutral one for neutral creatures) — an embossed height field lit
// by the same light, with the figure's soft shade towards the bottom right.
// A class emblem is an embossed height field (paint/emboss.mjs with the glyphs
// of paint/glyphs.mjs) in the faction's accent colour, on a transparent
// background. Portraits and emblems stand in interface slots, so there are no
// `_shadow` frames.
//
// Colours come from paint/palette.mjs (MATERIALS ramps, FACTION_COLORS accents).
// Seeds are derived from the ids, so a second run writes the same json.
//
// Output: webp + json PixiJS spritesheet (scale 2, trimmed frames) in
// public/assets/portraits/portraits.{webp,json} (pages over 4096 px are split
// by atlas.mjs and listed in meta.related_multi_packs). Frames:
// portrait_creature_<id> and portrait_hero_<id> (192 output px, 96 CSS px),
// class_<id> (96 output px).
//
// Usage: npm run paint:portraits
//        node scripts/paint-portraits.mjs --preview <dir>
//        (portraits-preview.png: every image in a slot on the painted wood panel
//        beside the gilt frame and the bronze button; nothing is written under
//        public/)
// The content tables are read from src/game/content/*.ts (Node strips the types).
import { hex } from "./paint/lib.mjs";
import { FACTION_COLORS, MATERIALS as PALETTE } from "./paint/palette.mjs";
import { SS, Scene, makeFrame, shade } from "./paint/render3d.mjs";
import { blur } from "./paint/shadow.mjs";
import { downsample, parseArgs, trim, writeAtlas } from "./paint/atlas.mjs";
import { CREATURE_MODELS, FIGURE_MATERIALS, Rig, battleFrame, buildCreature, buildCreatureZoomed, seedOf } from "./paint/creatures.mjs";
import { HERO_MODELS, buildHeroBust } from "./paint/heroes.mjs";
import { box, circle, emboss, iconFrame, move, ring, scale, union } from "./paint/emboss.mjs";
import { G } from "./paint/glyphs.mjs";
import { writeUiPreview } from "./paint/preview.mjs";
import { CREATURES } from "../src/game/content/creatures.ts";
import { HEROES } from "../src/game/content/heroes.ts";
import { HERO_CLASSES } from "../src/game/content/heroClasses.ts";

const OUT_DIR = "public/assets/portraits";
/** Output sizes (docs/mechanics/visual-study.md § Frame sizes): portrait 192, icon 96. */
const PORTRAIT = 192;
const ICON = 96;

// ---------------------------------------------------------------------------
// Materials

/** A ramp around an accent colour, dark to light (as creatures.mjs builds faction cloth). */
function accentRamp(color) {
  const c = hex(color);
  return [0.2, 0.42, 0.68, 0.92].map((k) => c.map((v) => v * k)).concat([0.25, 0.5].map((k) => c.map((v) => v + (1 - v) * k)));
}

const MATERIALS = {
  ...FIGURE_MATERIALS,
  backdrop_order: { ramp: accentRamp(FACTION_COLORS.order), wrap: 0.5, stone: true },
  backdrop_forest: { ramp: accentRamp(FACTION_COLORS.forest), wrap: 0.5, stone: true },
  backdrop_neutral: { ramp: PALETTE.cliff.map(hex), wrap: 0.5, stone: true },
  accent_order: { ramp: accentRamp(FACTION_COLORS.order), wrap: 0.3, gem: true, hi: hex(0xfff2c0) },
  accent_forest: { ramp: accentRamp(FACTION_COLORS.forest), wrap: 0.3, gem: true, hi: hex(0xe0ffd0) },
};

// ---------------------------------------------------------------------------
// Backdrop and composition

/** The opaque backdrop of a portrait: a softly bumped panel in the faction's colours, lit from the top left. */
function backdrop(frame, faction, seed) {
  const mat = `backdrop_${FACTION_COLORS[faction] === undefined ? "neutral" : faction}`;
  const sc = emboss(frame, [{ shape: box(0, 0, 1.5, 1.5), mat, profile: "flat", height: 0, bump: 0.012, grain: 0.06, seed, tone: -0.12 }], MATERIALS);
  return shade(sc, seed);
}

/**
 * Figure over backdrop at internal resolution: the figure's coverage blends
 * it over the panel; its blurred coverage, moved towards the bottom right,
 * darkens the panel (the figure's soft shade from the top-left light); the
 * corners are darkened a little to hold the eye in the middle.
 */
function compose(frame, fig, bg) {
  const N = frame.n;
  const shadow = blur(Float32Array.from(fig.alpha), N, 9 * SS, 2);
  const col = new Float32Array(N * N * 3);
  const alpha = new Float32Array(N * N).fill(1);
  const dx = 10 * SS;
  const dy = 12 * SS;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const sx = x - dx;
      const sy = y - dy;
      const s = sx >= 0 && sy >= 0 ? shadow[sy * N + sx] : 0;
      const u = (x + 0.5) / N - 0.45;
      const v = (y + 0.5) / N - 0.42;
      const vignette = 1 - 0.32 * Math.min(1, (u * u + v * v) * 2.4);
      const a = fig.alpha[i];
      for (let c = 0; c < 3; c++) {
        const b = bg.col[i * 3 + c] * vignette * (1 - 0.42 * s);
        col[i * 3 + c] = fig.col[i * 3 + c] * a + b * (1 - a);
      }
    }
  return { col, alpha };
}

/** Bounding box of the covered pixels of a scene, in internal px. */
function bounds(sc) {
  const N = sc.frame.n;
  let x0 = N;
  let y0 = N;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (sc.mat[y * N + x] >= 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Camera yaw of a humanoid's portrait: turned further towards the viewer than
 * the battle camera (creatures.mjs YAW.humanoid 0.55), so the face shows, as on
 * the hero busts (heroes.mjs BUST_YAW).
 */
const HUMANOID_YAW = 2.0;

/**
 * The window of the battle frame (internal px at zoom 1) that a creature's
 * portrait shows: { cx, cy, size }. Humanoids: head and shoulders around the
 * head (0.88 of the model's height above the foot); four-legged beasts and
 * serpents: the front of the body around the head; swarms and spirits (small or
 * shapeless creatures): the whole figure.
 */
function window(id) {
  const model = CREATURE_MODELS[id];
  const frame = battleFrame(model.size);
  const sc = buildCreature(id, { action: "idle", t: 0, facing: "right" });
  const b = bounds(sc);
  const override = FRAMING[id] ?? {};
  let w;
  if (model.plan === "humanoid") {
    const H = model.cfg.height;
    const probe = new Rig(new Scene(frame, FIGURE_MATERIALS), { facing: "right", yaw: HUMANOID_YAW });
    const [hx, hy] = probe.view([0.02 * H, 0.86 * H, 0]);
    const size = 0.6 * H * (override.size ?? 1);
    w = { cx: hx + 0.02 * size, cy: hy + 0.1 * size, size };
  } else if (model.plan === "quadruped" || model.plan === "serpent") {
    const size = b.h * (override.size ?? 0.95);
    w = { cx: b.x1 - 0.44 * size, cy: b.y0 + 0.5 * size, size };
  } else {
    const size = Math.max(b.w, b.h) * (override.size ?? 1.12);
    w = { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, size };
  }
  return { ...w, cx: w.cx + (override.dx ?? 0) * w.size, cy: w.cy + (override.dy ?? 0) * w.size, frame };
}

/** Per-creature corrections of the framing (fractions of the window): size, dx, dy. */
const FRAMING = {
  hornetSwarm: { size: 0.95 },
  royalSwarm: { size: 0.95 },
  waterSpirit: { size: 1.0 },
  boar: { size: 1.0, dx: 0.02 },
  tusker: { size: 1.0, dx: 0.02 },
  brownBear: { size: 0.9, dx: 0.02 },
  rogueBear: { size: 0.9, dx: 0.02 },
  emeraldSerpent: { size: 0.8, dx: 0.04 },
  ancientSerpent: { size: 0.8, dx: 0.04 },
  sunLion: { size: 0.9 },
  giantLion: { size: 0.9 },
  wolfhound: { size: 1.05 },
  warhound: { size: 1.05 },
};

function creaturePortrait(id) {
  const w = window(id);
  const n = PORTRAIT * SS;
  const k = n / w.size;
  const frame = makeFrame(PORTRAIT, n / 2 - k * (w.cx - w.frame.gx), n / 2 - k * (w.cy - w.frame.gy));
  const seed = seedOf(id);
  const yaw = CREATURE_MODELS[id].plan === "humanoid" ? HUMANOID_YAW : undefined;
  const fig = shade(buildCreatureZoomed(id, { action: "idle", t: 0, facing: "right", frame, zoom: k, yaw }), seed);
  const bg = backdrop(frame, CREATURES[id].faction, seed + 1);
  const { col, alpha } = compose(frame, fig, bg);
  return { name: `portrait_creature_${id}`, px: downsample(frame, col, alpha), out: PORTRAIT };
}

function heroPortrait(id) {
  const n = PORTRAIT * SS;
  const frame = makeFrame(PORTRAIT, n / 2, n);
  const seed = seedOf(id);
  const fig = shade(buildHeroBust(id, frame), seed);
  const bg = backdrop(frame, HEROES[id].faction, seed + 1);
  const { col, alpha } = compose(frame, fig, bg);
  return { name: `portrait_hero_${id}`, px: downsample(frame, col, alpha), out: PORTRAIT };
}

// ---------------------------------------------------------------------------
// Class emblems

/** One emblem per class: the glyph layers over a round boss in the faction's accent colour. */
const CLASS_EMBLEMS = {
  // Might of the order: a shield on crossed swords.
  marshal: (accent) => [
    { shape: G.swords(1.5), mat: "steel", height: 0.06, bevel: 0.05 },
    { shape: scale(G.shield(1), 1.15), mat: accent, z: 0.04, height: 0.1, bevel: 0.12 },
    { shape: move(G.sun(0.42), 0, -0.04), mat: "gilt", z: 0.12, height: 0.05, bevel: 0.04 },
  ],
  // Faith of the order: a book open over a sun.
  chaplain: (accent) => [
    { shape: G.sun(1.8), mat: accent, height: 0.08, bevel: 0.1 },
    { shape: move(G.book(1.1), 0, 0.06), mat: "linen", z: 0.08, height: 0.05, bevel: 0.05 },
    { shape: move(G.plus(0.3), 0.2, 0.06), mat: "gilt", z: 0.13, height: 0.03, bevel: 0.03 },
  ],
  // Might of the forest: a bow and arrow over a leaf.
  hunter: (accent) => [
    { shape: scale(G.leaf(1), 1.8), mat: accent, height: 0.08, bevel: 0.14 },
    { shape: G.bow(1.4), mat: "bark", z: 0.06, height: 0.06, bevel: 0.05 },
  ],
  // Sight of the forest: an eye inside a crescent.
  seer: (accent) => [
    { shape: scale(G.crescent(1), 1.9), mat: accent, height: 0.1, bevel: 0.12 },
    { shape: move(G.eye(1.05), -0.08, 0.06), mat: "ivory", z: 0.05, height: 0.07, bevel: 0.07 },
    { shape: move(G.iris(1.2), -0.08, 0.06), mat: "serpentScale", z: 0.1, height: 0.05, bevel: 0.05 },
  ],
};

function classIcon(id) {
  const faction = HERO_CLASSES[id].faction;
  const design = CLASS_EMBLEMS[id];
  if (!design) throw new Error(`paint-portraits: no emblem for class ${id}`);
  const frame = iconFrame(ICON);
  const accent = `accent_${faction}`;
  const layers = [{ shape: union(circle(0, 0, 0.9)), mat: "gilt", height: 0.06, bevel: 0.08 }, { shape: circle(0, 0, 0.8), mat: "stainedWood", z: 0.02, height: 0.02, bevel: 0.06, grain: 0.2 }, { shape: ring(circle(0, 0, 0.8), 0.015), mat: "darkSteel", z: 0.03, height: 0.01, bevel: 0.01 }, ...design(accent).map((l) => ({ ...l, z: (l.z ?? 0) + 0.05 }))];
  const sc = emboss(frame, layers, MATERIALS);
  const { col, alpha } = shade(sc, seedOf(id));
  return { name: `class_${id}`, px: downsample(frame, col, alpha), out: ICON };
}

// ---------------------------------------------------------------------------

const { previewDir } = parseArgs();
const frames = [];
for (const id of Object.keys(CREATURES)) frames.push(creaturePortrait(id));
for (const id of Object.keys(HEROES)) {
  if (!HERO_MODELS[id]) throw new Error(`paint-portraits: no hero model for ${id}`);
  frames.push(heroPortrait(id));
}
for (const id of Object.keys(HERO_CLASSES)) frames.push(classIcon(id));

if (previewDir) writeUiPreview(previewDir, "portraits", frames, { cols: 8 });
else {
  for (const f of frames) {
    f.box = trim(f.px, f.out);
    f.anchor = { x: 0.5, y: 0.5 };
  }
  writeAtlas("portraits", frames, { dir: OUT_DIR });
}
