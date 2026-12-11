// Paints the hero screen's marks (the rest of the game icons, spells, skills,
// artifacts, war machines, map objects and towns, are painted pictures packed
// by scripts/pack-art.mjs into icons/painted): the four primary skills are
// signs on a round steel boss, the six specialty kinds signs on a small heater
// shield, and every empty paper-doll slot a faint, flat silhouette of what the
// slot holds (its alpha lowered, so the slot reads as empty). Our own art, no
// third-party images.
//
// Every mark is an embossed height field (paint/emboss.mjs: a flat design in
// signed distance shapes, here with the glyphs of paint/glyphs.mjs, raised
// with rounded and bevelled profiles) rasterised into a paint/render3d.mjs
// Scene and lit by render3d `shade` like the 3D figures: one light from the
// top left, wrap-around diffuse, self-shadow marched through the height field,
// depth AO. Rendered at 2× the output size and downsampled by paint/atlas.mjs,
// on a transparent background; marks stand in interface slots, so there are
// no `_shadow` frames. Colours come from palette.mjs; seeds are derived from
// the ids, so a second run writes the same json.
//
// Output: webp + json PixiJS spritesheet (scale 2, trimmed frames, 96 output
// px = 48 CSS px) in public/assets/icons/game.{webp,json}. Frames:
// icon_<family>_<id> with family primary (attack, defense, power, knowledge),
// slot (the paper-doll slot ids of SLOT_IDS) and specialty (the specialty kinds).
//
// Usage: npm run paint:icons
//        node scripts/paint-icons-game.mjs --preview <dir>
//        (game-marks-preview.png: the marks on the painted wood panel beside
//        the gilt frame and the bronze button; nothing is written under public/)
import { MATERIALS as PALETTE } from "./paint/palette.mjs";
import { hex } from "./paint/lib.mjs";
import { shade } from "./paint/render3d.mjs";
import { downsample, parseArgs, trim, writeAtlas } from "./paint/atlas.mjs";
import { FIGURE_MATERIALS, seedOf } from "./paint/creatures.mjs";
import { arc, box, circle, cut, ellipse, emboss, iconFrame, move, poly, ring, scale, seg, union } from "./paint/emboss.mjs";
import { G } from "./paint/glyphs.mjs";
import { writeUiPreview } from "./paint/preview.mjs";

const OUT_DIR = "public/assets/icons";
/** Output size (docs/mechanics/visual-study.md § Frame sizes): icon 96. */
const ICON = 96;

const MATERIALS = { ...FIGURE_MATERIALS, parchment: { ramp: PALETTE.parchment.map(hex), wrap: 0.45 } };

// ---------------------------------------------------------------------------
// Layers

/**
 * A stack of raised parts: [shape, material, options] each, back to front.
 * Unless given, each part sits a little above the one before it.
 */
function parts(list, step = 0.035) {
  return list.map(([shape, mat, o = {}], i) => ({ shape, mat, z: o.z ?? i * step, height: o.h ?? 0.07, bevel: o.b ?? 0.07, profile: o.p ?? "dome", grain: o.grain ?? 0, tone: o.tone ?? 0, seed: o.seed ?? 1 + i, bump: o.bump ?? 0 }));
}

/** Renders an icon's layers. */
function render(name, layers, seed) {
  const frame = iconFrame(ICON);
  const { col, alpha } = shade(emboss(frame, layers, MATERIALS), seed);
  return { name, px: downsample(frame, col, alpha), out: ICON };
}

// ---------------------------------------------------------------------------
// Silhouettes of what the paper-doll slots hold

const robe = (w = 1) => poly([[-0.2 * w, -0.46], [0.2 * w, -0.46], [0.3 * w, -0.3], [0.48 * w, -0.18], [0.4 * w, 0.0], [0.3 * w, -0.06], [0.34 * w, 0.48], [-0.34 * w, 0.48], [-0.3 * w, -0.06], [-0.4 * w, 0.0], [-0.48 * w, -0.18], [-0.3 * w, -0.3]]);
const cloak = () => poly([[-0.16, -0.44], [0.16, -0.44], [0.3, -0.3], [0.46, 0.46], [-0.46, 0.46], [-0.3, -0.3]]);
const ringBand = (r = 0.3) => ring(ellipse(0, 0.08, r, r * 0.85), 0.07);
const chain = () => arc(0, -0.2, 0.36, 0.02, -Math.PI * 0.95, -Math.PI * 0.05);
const bootPair = () => union(move(G.boot(0.8), -0.14, 0.04), move(G.boot(0.8), 0.18, 0.08));

const wheelAt = (x, y, r) => union(ring(circle(x, y, r), r * 0.22), circle(x, y, r * 0.25), seg(x - r, y, x + r, y, r * 0.1), seg(x, y - r, x, y + r, r * 0.1));

const MACHINE_DESIGNS = {
  ballista: () => [[union(seg(-0.4, 0.36, 0.0, -0.02, 0.05), seg(0.4, 0.36, 0.0, -0.02, 0.05), seg(0, -0.02, 0, 0.4, 0.05)), "timber"], [union(seg(-0.44, -0.2, 0.44, -0.2, 0.05), box(0, -0.12, 0.08, 0.14)), "timber", { tone: 0.06 }], [arc(0, 0.1, 0.48, 0.035, -Math.PI * 0.82, -Math.PI * 0.18), "darkSteel"], [union(seg(0, -0.46, 0, 0.12, 0.025), poly([[-0.06, -0.42], [0, -0.54], [0.06, -0.42]])), "steel"]],
  ammoCart: () => [[box(0, -0.04, 0.42, 0.18, 0.03), "timber", { grain: 0.3 }], [union(box(-0.2, -0.26, 0.14, 0.1, 0.02), box(0.12, -0.28, 0.16, 0.12, 0.02)), "canvas"], [union(wheelAt(-0.26, 0.24, 0.17), wheelAt(0.26, 0.24, 0.17)), "darkSteel"], [seg(0.42, 0.0, 0.56, 0.2, 0.03), "timber"]],
  firstAidTent: () => [[poly([[-0.48, 0.4], [0, -0.38], [0.48, 0.4]]), "canvas"], [poly([[-0.12, 0.4], [0, 0.0], [0.12, 0.4]]), "canvas", { tone: -0.35, h: 0.02 }], [seg(0, -0.38, 0, -0.52, 0.025), "timber"], [poly([[0.0, -0.52], [0.22, -0.46], [0.0, -0.4]]), "banner_forest"], [move(G.leaf(0.3), -0.24, 0.12), "glowGreen"]],
  catapult: () => [[box(0, 0.26, 0.44, 0.07, 0.02), "timber"], [union(wheelAt(-0.3, 0.34, 0.13), wheelAt(0.3, 0.34, 0.13)), "darkSteel"], [union(seg(-0.08, 0.2, 0.0, -0.12, 0.05), seg(0.08, 0.2, 0.0, -0.12, 0.05)), "timber", { tone: 0.06 }], [seg(0.22, 0.14, -0.3, -0.42, 0.04), "timber"], [union(circle(-0.3, -0.42, 0.11), circle(-0.3, -0.48, 0.09)), "stone"]],
};

// ---------------------------------------------------------------------------
// The hero screen's marks: primary skills, empty paper-doll slots, specialties

/** Primary skills: [sign, its material] on a round steel boss with a stained-wood field. */
const PRIMARY_SIGNS = {
  attack: [G.sword(1.05), "steel"],
  defense: [G.shield(0.95), "gilt"],
  power: [G.flame(1.05), "magma"],
  knowledge: [G.book(1.0), "parchment"],
};

function primaryIcon(id) {
  const [sign, mat] = PRIMARY_SIGNS[id];
  const layers = parts([
    [circle(0, 0, 0.92), "darkSteel", { z: 0, h: 0.09, b: 0.12 }],
    [union(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => circle(Math.cos((i * Math.PI) / 4) * 0.83, Math.sin((i * Math.PI) / 4) * 0.83, 0.05))), "steel", { z: 0.07, h: 0.04, b: 0.04 }],
    [circle(0, 0, 0.72), "stainedWood", { z: 0.03, h: 0.02, b: 0.08, grain: 0.25 }],
    [scale(sign, 1.25), mat, { z: 0.06, h: 0.08, b: 0.07 }],
  ]);
  return render(`icon_primary_${id}`, layers, seedOf(`primary_${id}`));
}

/** A heater shield: the specialty marks' ground. */
const heater = (k = 1) => scale(poly([[-0.42, -0.46], [0.42, -0.46], [0.42, 0.02], [0.24, 0.32], [0, 0.48], [-0.24, 0.32], [-0.42, 0.02]]), k);

/** Specialty kinds: a gilt sign on a violet field. */
const SPECIALTY_SIGNS = {
  creature: G.figure(0.85),
  resource: G.coins(0.85),
  skill: G.scroll(0.85),
  spell: G.star(0.8, 6, 0.16),
  speed: G.wing(0.85),
  warMachine: G.wheel(0.8),
};

function specialtyIcon(kind) {
  const layers = parts([
    [heater(1.9), "gilt", { z: 0, h: 0.08, b: 0.1 }],
    [heater(1.65), "violetCloth", { z: 0.03, h: 0.02, b: 0.06 }],
    [move(scale(SPECIALTY_SIGNS[kind], 1.15), 0, -0.06), "gilt", { z: 0.06, h: 0.07, b: 0.07 }],
  ]);
  return render(`icon_specialty_${kind}`, layers, seedOf(`specialty_${kind}`));
}

/** A helmet: a dome with a brim and a nose guard. */
const helm = () => union(cut(circle(0, 0.02, 0.36), box(0, 0.32, 0.5, 0.18)), box(0, 0.16, 0.42, 0.05, 0.02), box(0, 0.14, 0.05, 0.2, 0.02));
const machineShape = (id) => union(...MACHINE_DESIGNS[id]().map(([shape]) => shape));

/** What each paper-doll slot holds (SLOT_IDS), as one flat shape. */
const SLOT_SHAPES = {
  head: helm,
  neck: () => union(chain(), circle(0, 0.14, 0.16)),
  shoulders: cloak,
  torso: () => robe(0.9),
  rightHand: () => G.sword(1.1),
  leftHand: () => G.shield(1.0),
  ring1: () => union(ringBand(), circle(0, -0.22, 0.1)),
  ring2: () => union(ringBand(), circle(0, -0.22, 0.1)),
  feet: bootPair,
  misc1: () => G.gem(0.9),
  misc2: () => G.gem(0.9),
  misc3: () => G.gem(0.9),
  misc4: () => G.gem(0.9),
  misc5: () => G.gem(0.9),
  ballista: () => machineShape("ballista"),
  ammoCart: () => machineShape("ammoCart"),
  firstAidTent: () => machineShape("firstAidTent"),
  catapult: () => machineShape("catapult"),
  spellbook: () => G.book(1.0),
};
/** The opacity of an empty slot's silhouette. */
const EMPTY_ALPHA = 0.55;

function slotIcon(slot) {
  const layers = parts([[scale(SLOT_SHAPES[slot](), 1.55), "linen", { z: 0, h: 0.03, b: 0.05, p: "flat", tone: -0.1 }]]);
  const icon = render(`icon_slot_${slot}`, layers, seedOf(`slot_${slot}`));
  for (let i = 3; i < icon.px.length; i += 4) icon.px[i] = Math.round(icon.px[i] * EMPTY_ALPHA);
  return icon;
}

const marks = [...Object.keys(PRIMARY_SIGNS).map(primaryIcon), ...Object.keys(SLOT_SHAPES).map(slotIcon), ...Object.keys(SPECIALTY_SIGNS).map(specialtyIcon)];

// ---------------------------------------------------------------------------

const { previewDir } = parseArgs();
if (previewDir) {
  writeUiPreview(previewDir, "game-marks", marks, { cols: 8 });
} else {
  for (const f of marks) {
    f.box = trim(f.px, f.out);
    f.anchor = { x: 0.5, y: 0.5 };
  }
  writeAtlas("game", marks, { dir: OUT_DIR });
}
