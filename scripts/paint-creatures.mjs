// Paints the battlefield: every creature of CREATURES, the four war machines,
// the siege pieces, the spell obstacles and the projectiles. Our own art, no
// third-party images.
//
// Each figure is a tiny 3D scene (scripts/paint/creatures.mjs models, posed per
// frame) rendered the way pre-rendered strategy sprites were made: z-buffered
// spheres, tapered limbs and faceted solids, shaded by paint/render3d.mjs with
// one light from the top left (wrap-around diffuse, self-shadow, depth AO), at
// 2× the output size and downsampled by paint/atlas.mjs for anti-aliasing. The
// left-facing set is rendered from the mirrored model, never a mirrored image, so
// the light stays at the top left; each figure also gets a baked soft cast shadow
// towards the bottom right per facing (paint/shadow.mjs). Colours come from
// paint/palette.mjs (MATERIALS ramps, FACTION_COLORS accents). Seeds are derived
// from the ids, so a second run writes the same json.
//
// Animations per creature and facing (frames, docs/mechanics/visual-study.md):
// idle 6 (loop), move 8 (loop; a flight cycle with wing beats for fliers),
// attack 6, hit 4, death 6 (ends lying on the ground), shoot 6 for shooters.
// War machines: idle 6, hit 4, death 6 and shoot 6 (bolt and stone throwers) or
// attack 6 (the healing tent). Names: animation `<id>_<action>` (`_l` appended
// for the left facing), frames `<animation>_<k>`, shadows `<id>_shadow`,
// `<id>_shadow_l`; projectiles `projectile_<kind>` (pointing right); siege
// pieces `siege_<piece>` with `_shadow`; spell obstacles `obstacle_<kind>` (fire
// is the 6-frame animation `obstacle_fire`). Heroes beside the field, one
// mounted figure per hero class (paint/battleHeroes.mjs): `battlehero_<class>`,
// its banner layer `battlehero_<class>_flag` (light grey, tinted with the side's
// colour at runtime) and `battlehero_<class>_shadow`, each also with `_l`.
//
// Output: webp + json PixiJS spritesheets (scale 2, trimmed frames, anchor at the
// foot): public/assets/creatures/<faction>.{webp,json} per `faction` value of
// CREATURES (neutral, order, forest; pages over 4096 px are split by atlas.mjs and
// listed in meta.related_multi_packs) and public/assets/creatures/battlefield.{webp,json}.
//
// Usage: npm run paint:creatures [-- <atlas>…]
//        node scripts/paint-creatures.mjs --preview <dir> [<atlas>… | <id>…]
//        (comparison sheets <atlas>-preview.png on the battle grass with a tree and
//        a boulder of the nature atlas, and <atlas>-anim-preview.png; nothing is
//        written under public/)
// The content tables are read from src/game/content/*.ts (Node strips the types).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TAU, clamp, hex, mulberry32, pngRGBA } from "./paint/lib.mjs";
import { MATERIALS as PALETTE } from "./paint/palette.mjs";
import { Scene, makeFrame, rockPlanes, shade } from "./paint/render3d.mjs";
import { castShadow, downsampleShadow } from "./paint/shadow.mjs";
import { downsample, parseArgs, trim, writeAtlas } from "./paint/atlas.mjs";
import { CREATURE_MODELS, FIGURE_MATERIALS, Rig, battleFrame, buildCreature, drawFalcon, seedOf } from "./paint/creatures.mjs";
import { battleHeroFrame, paintBattleHeroes } from "./paint/battleHeroes.mjs";
import { CREATURES } from "../src/game/content/creatures.ts";
import { HERO_CLASSES } from "../src/game/content/heroClasses.ts";
import { WAR_MACHINES } from "../src/game/content/warMachines.ts";

const OUT_DIR = "public/assets/creatures";
/** Frames per animation (visual-study.md § Frame counts). */
const FRAMES = { idle: 6, move: 8, attack: 6, hit: 4, death: 6, shoot: 6 };
const LOOPS = new Set(["idle", "move"]);
/** Phase of frame k of n: loops sample [0, 1); actions their middle; death ends at 1 (lying). */
const phase = (action, k, n) => (LOOPS.has(action) ? k / n : action === "death" ? (k + 1) / n : (k + 0.5) / n);
const FACINGS = [
  ["right", ""],
  ["left", "_l"],
];

/** Projectile of each shooter (and of the two shooting machines). */
const PROJECTILE = {
  archer: "projectile_arrow",
  cultist: "projectile_druidBolt",
  slinger: "projectile_stone",
  hurler: "projectile_stone",
  crossbowman: "projectile_bolt",
  heavyCrossbowman: "projectile_bolt",
  falconer: "projectile_falcon",
  masterFalconer: "projectile_falcon",
  druid: "projectile_druidBolt",
  archdruid: "projectile_druidBolt",
  ballista: "projectile_bolt",
  catapult: "projectile_stone",
};

// ---------------------------------------------------------------------------
// Rendering

/**
 * render3d shades a leafy material by its vertical extent; a leafy part hidden
 * down to a single pixel row has none, so such slivers are dropped first.
 */
function dropLeafySlivers(sc) {
  const n = sc.frame.n;
  const rows = new Map();
  for (let i = 0; i < sc.mat.length; i++) {
    const m = sc.mat[i];
    if (m < 0 || !sc.materials[sc.ids[m]].leafy) continue;
    const y = Math.floor(i / n);
    const r = rows.get(m) ?? [y, y];
    rows.set(m, [Math.min(r[0], y), Math.max(r[1], y)]);
  }
  for (const [m, [y0, y1]] of rows) if (y0 === y1) for (let i = 0; i < sc.mat.length; i++) if (sc.mat[i] === m) sc.mat[i] = -1;
}

/** Shades a scene and returns its RGBA at the frame's output size. */
function render(sc, seed) {
  dropLeafySlivers(sc);
  const { col, alpha } = shade(sc, seed);
  return downsample(sc.frame, col, alpha);
}

function anchorOf(frame) {
  return { x: frame.gx / frame.n, y: frame.gy / frame.n };
}

function pushFrame(out, name, px, frame, group) {
  const box = trim(px, frame.out);
  if (box.w <= 0) throw new Error(`paint-creatures: frame ${name} is empty`);
  out.push({ name, px, out: frame.out, anchor: anchorOf(frame), box, group });
}

/**
 * Renders a figure: every action of `actions` in both facings, and one shadow
 * per facing from the idle pose. `make(action, t, facing)` returns the Scene.
 */
function renderFigure(id, actions, frame, make, sink) {
  const t0 = Date.now();
  const seed = 7000 + seedOf(id);
  for (const [facing, sfx] of FACINGS) {
    for (const action of actions) {
      const n = FRAMES[action];
      const names = [];
      for (let k = 0; k < n; k++) {
        const name = `${id}_${action}${sfx}_${k}`;
        pushFrame(sink.frames, name, render(make(action, phase(action, k, n), facing), seed), frame, id);
        names.push(name);
      }
      sink.animations[`${id}_${action}${sfx}`] = names;
    }
    const sc = make("idle", 0, facing);
    pushFrame(sink.frames, `${id}_shadow${sfx}`, downsampleShadow(frame, castShadow(sc)), frame, id);
  }
  console.log(`${id}: ${Date.now() - t0} ms`);
}

// ---------------------------------------------------------------------------
// War machines (our own designs, built with the creature rig)

const MACHINE_YAW = 0.35;

/** A spoked wheel in the X-Y plane at depth d. */
function wheel(rig, c, r, mat = "timber") {
  const k = 12;
  const pts = [];
  for (let i = 0; i <= k; i++) pts.push([c[0] + Math.cos((i / k) * TAU) * r, c[1] + Math.sin((i / k) * TAU) * r, c[2]]);
  rig.chain(pts, pts.map(() => r * 0.14), mat);
  for (let i = 0; i < 6; i++) rig.limb(c, r * 0.07, [c[0] + Math.cos((i / 6) * TAU + 0.3) * r, c[1] + Math.sin((i / 6) * TAU + 0.3) * r, c[2]], r * 0.06, mat);
  rig.sphere(c, r * 0.2, "darkSteel");
}

/** A small pennant on a pole that flutters with the phase t. */
function pennant(rig, base, h, t, cloth) {
  const top = [base[0], base[1] + h, base[2]];
  rig.limb(base, 4, top, 3, "timber");
  rig.sphere(top, 4.5, "gilt");
  for (let k = 0; k < 6; k++) {
    const f = k / 5;
    const wave = 5 * Math.sin(TAU * t + k * 0.9) * f;
    rig.limb([top[0] - 4 - f * 44, top[1] - 6 + wave * 0.5, top[2] + wave], 7 * (1 - f * 0.6), [top[0] - 4 - f * 44, top[1] - 30 + f * 10 + wave * 0.5, top[2] + wave], 7 * (1 - f * 0.6), cloth);
  }
}

/**
 * Draws the machine's parts; in death each part flies off and ends on the
 * ground. `parts` is a list of [centre, restY, draw()].
 */
function machineParts(rig, parts, action, t, seed) {
  const rnd = mulberry32(seed);
  const k = action === "death" ? t : 0;
  const shake = action === "hit" ? Math.sin(Math.PI * t) : 0;
  rig.at([0, 0, 0], { pitch: 0.05 * shake * Math.sin(t * 20), move: [-8 * shake, 0, 0] }, () => {
    for (const [c, restY, draw] of parts) {
      const vx = (rnd() - 0.5) * 120;
      const vd = (rnd() - 0.5) * 90;
      const rot = (rnd() - 0.5) * 2.2;
      const roll = (rnd() - 0.5) * 1.2;
      if (k <= 0) {
        draw();
        continue;
      }
      const hop = Math.sin(Math.PI * Math.min(1, k * 1.2)) * 40;
      rig.at(c, { pitch: rot * k, roll: roll * k, move: [vx * k, (restY - c[1]) * k + hop * (1 - k), vd * k] }, draw);
    }
  });
}

function ballista(rig, action, t) {
  const draw = action === "shoot" ? kfm(t, [[0, 0.3], [0.45, 1], [0.55, 1], [0.6, 0], [1, 0.3]]) : 0.3;
  const loaded = action !== "shoot" || t < 0.58;
  const quiver = action === "shoot" && t > 0.58 ? Math.sin((t - 0.58) * 40) * (1 - t) * 8 : 0;
  const parts = [
    [[-20, 38, 55], 38, () => wheel(rig, [-20, 38, 58], 38)],
    [[-20, 38, -55], 38, () => wheel(rig, [-20, 38, -58], 38)],
    [[-20, 38, 0], 8, () => rig.limb([-20, 38, -62], 6, [-20, 38, 62], 6, "darkSteel")],
    [
      [-10, 60, 0],
      14,
      () => {
        rig.limb([-120, 8, 0], 10, [72, 96, 0], 11, "timber");
        rig.limb([-30, 40, 0], 8, [10, 92, 0], 7, "timber");
        rig.limb([-70, 60, -26], 5, [-70, 60, 26], 5, "timber");
        for (const d of [-30, 30]) rig.limb([-70, 60, d], 4, [-70, 74, d], 3, "darkSteel");
        rig.box([30, 100, 0], [48, 5, 9], "timber", 0, [norm2([0.9, 0.42, 0]), norm2([-0.42, 0.9, 0]), [0, 0, 1]]);
      },
    ],
    [
      [72, 100, 0],
      12,
      () => {
        const front = [78, 104, 0];
        for (const s of [-1, 1]) {
          const tip = [78 - 30 + quiver * s, 104, s * 92];
          rig.chain([front, [72, 104, s * 50], tip], [10, 8, 4], "timber");
          rig.sphere(tip, 6, "darkSteel");
        }
        rig.sphere(front, 12, "darkSteel");
        const nut = [78 - 30 - 80 * draw, 106, 0];
        for (const s of [-1, 1]) rig.limb([78 - 30 + quiver * s, 104, s * 92], 2, nut, 2, "linen");
        if (loaded) {
          rig.limb(nut, 3.5, [nut[0] + 150, 108, 0], 3, "timber");
          rig.limb([nut[0] + 150, 108, 0], 8, [nut[0] + 175, 108, 0], 1, "steel");
          for (const s of [-1, 1]) rig.limb([nut[0] + 6, 108, 0], 1, [nut[0] + 22, 108, s * 8], 1, "feather");
        }
      },
    ],
    [[-110, 60, 0], 6, () => pennant(rig, [-112, 14, 0], 140, t, "crimsonCloth")],
  ];
  machineParts(rig, parts, action, t, 301);
}

function catapult(rig, action, t) {
  const swing = action === "shoot" ? kfm(t, [[0, 0], [0.4, -0.12], [0.55, 1], [0.7, 0.95], [1, 0]]) : 0;
  const loaded = action !== "shoot" || t < 0.56;
  const armA = Math.PI * 0.94 - swing * 1.45; // from +X, up positive: rests pointing back, swings up and over
  const pivot = [-10, 50, 0];
  const parts = [
    ...[
      [-70, 50],
      [-70, -50],
      [60, 50],
      [60, -50],
    ].map(([x, d]) => [[x, 22, d], 22, () => wheel(rig, [x, 24, d * 1.12], 24)]),
    [
      [0, 26, 0],
      10,
      () => {
        for (const d of [-50, 50]) rig.limb([-100, 26, d], 9, [95, 26, d], 9, "timber");
        for (const x of [-80, 0, 80]) rig.limb([x, 28, -56], 8, [x, 28, 56], 8, "timber");
      },
    ],
    [
      [30, 80, 0],
      12,
      () => {
        for (const d of [-44, 44]) {
          rig.limb([20, 26, d], 9, [30, 128, d], 8, "timber");
          rig.limb([-40, 26, d], 6, [30, 110, d], 5, "timber");
        }
        rig.limb([30, 128, -50], 9, [30, 128, 50], 9, "timber");
        rig.limb([30, 128, -20], 12, [30, 128, 20], 12, "leather");
      },
    ],
    [
      pivot,
      14,
      () => {
        rig.limb([pivot[0], pivot[1], -40], 15, [pivot[0], pivot[1], 40], 15, "linen");
        const tip = [pivot[0] + Math.cos(armA) * 150, pivot[1] + Math.sin(armA) * 150, 0];
        rig.limb(pivot, 10, tip, 7, "timber");
        rig.sphere(tip, 18, "timber");
        rig.sphere([tip[0], tip[1] + 6, 0], 13, "leather", -0.2);
        if (loaded) rig.sphere([tip[0], tip[1] + 14, 0], 12, "stone");
      },
    ],
    [[95, 60, 30], 6, () => pennant(rig, [96, 26, 46], 110, t, "linen")],
  ];
  machineParts(rig, parts, action, t, 302);
}

function firstAidTent(rig, action, t) {
  const open = action === "attack" ? kfm(t, [[0, 0], [0.3, 1], [0.75, 1], [1, 0]]) : 0;
  const glow = action === "attack" ? kfm(t, [[0, 0], [0.35, 0], [0.6, 1], [1, 0]]) : 0;
  const breathe = action === "idle" ? Math.sin(TAU * t) * 2 : 0;
  const parts = [
    [
      [0, 70, 0],
      18,
      () => {
        // A ridge tent: a triangular section in the Y-D plane, extruded along X.
        rig.prism([0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], [[-82, 0], [82, 0], [0, 150 + breathe]], 92, "canvas");
        rig.prism([0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], [[-88, 0], [-80, 0], [0, 154 + breathe], [0, 160 + breathe]], 96, "crimsonCloth", -0.05);
        rig.prism([0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], [[88, 0], [80, 0], [0, 154 + breathe], [0, 160 + breathe]], 96, "crimsonCloth", -0.05);
        for (const x of [-98, 98]) rig.limb([x, 0, 0], 4, [x, 182, 0], 3.5, "timber");
        for (const [x, d] of [[-98, -110], [-98, 110], [98, -110], [98, 110]]) rig.limb([x, 175, 0], 1.2, [x * 1.2, 2, d], 1.2, "linen");
      },
    ],
    [
      [96, 60, 0],
      8,
      () => {
        // The door flap on the front face lifts to the side while tending.
        rig.at([96, 0, -40], { yaw: -1.2 * open }, () => rig.prism([97, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 0], [[-40, 0], [40, 0], [0, 120]], 3, "linen"));
        rig.sphere([100, 70, 0], 6, "glowGreen", 0.1 + 0.3 * glow);
        rig.limb([100, 62, 0], 2.5, [100, 78, 0], 2.5, "glowGreen", 0.2);
        rig.limb([100, 70, -8], 2.5, [100, 70, 8], 2.5, "glowGreen", 0.2);
      },
    ],
    [[98, 120, 0], 6, () => pennant(rig, [98, 182, 0], 40, t, "crimsonCloth")],
  ];
  machineParts(rig, parts, action, t, 303);
  if (glow > 0) for (let k = 0; k < 7; k++) rig.sphere([110 + Math.sin(k * 2.3) * 20, 60 + k * 14 * glow, Math.cos(k * 1.7) * 26], 7 * glow + 2, "glowGreen", 0.3);
}

function ammoCart(rig, action, t) {
  const sway = Math.sin(TAU * t);
  const parts = [
    [[-10, 38, 62], 38, () => wheel(rig, [-10, 40, 66], 40)],
    [[-10, 38, -62], 38, () => wheel(rig, [-10, 40, -66], 40)],
    [
      [0, 80, 0],
      30,
      () => {
        rig.box([0, 78, 0], [78, 26, 56], "timber");
        rig.box([0, 106, 0], [80, 3, 58], "stainedWood");
        for (const x of [-60, 0, 60]) rig.box([x, 78, 0], [4, 27, 57], "darkSteel");
        rig.limb([60, 60, -30], 6, [150, 12, -34], 5, "timber");
        rig.limb([60, 60, 30], 6, [150, 12, 34], 5, "timber");
      },
    ],
    [
      [0, 130, 0],
      14,
      () => {
        // Sheaves of arrows and a bundle of bolts under a canvas.
        for (let k = 0; k < 5; k++) {
          const x = -50 + k * 22;
          rig.limb([x, 104, -20], 9, [x - 6, 160, -26], 9, "timber");
          rig.sphere([x - 6, 162, -26], 10, "feather");
        }
        rig.prism([10, 104, 18], [1, 0, 0], [0, 1, 0], [0, 0, 1], [[-60, 0], [60, 0], [44, 34], [-44, 34]], 34, "canvas");
        rig.box([-40, 118, 30], [16, 12, 14], "stainedWood");
      },
    ],
    [
      [-70, 150, 0],
      6,
      () => {
        rig.limb([-72, 104, 40], 3, [-72, 170, 40], 3, "timber");
        rig.limb([-72, 168, 40], 1, [-72 + 6 * sway, 150, 40], 1, "darkSteel");
        rig.sphere([-72 + 7 * sway, 144, 40], 7, "magma", 0.1);
      },
    ],
    [[-80, 110, -40], 6, () => pennant(rig, [-84, 104, -46], 80, t, "linen")],
  ];
  machineParts(rig, parts, action, t, 304);
}

const MACHINE_MODELS = { ballista, ammoCart, firstAidTent, catapult };

/** The animations of a war machine from its battle action. */
function machineActions(id) {
  const action = WAR_MACHINES[id].action;
  if (action === "shoot" || action === "siegeShot") return ["idle", "hit", "death", "shoot"];
  if (action === "heal") return ["idle", "hit", "death", "attack"];
  return ["idle", "hit", "death"];
}

function buildMachine(id, action, t, facing) {
  const sc = new Scene(battleFrame(2), FIGURE_MATERIALS);
  const rig = new Rig(sc, { facing, yaw: MACHINE_YAW });
  MACHINE_MODELS[id](rig, action, t);
  return sc;
}

// ---------------------------------------------------------------------------
// Siege pieces (the battle's 3/4 view, built with the rig) and spell obstacles

const PIECE_YAW = 0.5;

function pieceRig() {
  const sc = new Scene(battleFrame(2), FIGURE_MATERIALS);
  return [sc, new Rig(sc, { yaw: PIECE_YAW })];
}

/** A rough block of masonry, turned by a seeded random rotation. */
function block(rig, rnd, c, half, mat = "stone", tone = 0) {
  rig.at(c, { pitch: (rnd() - 0.5) * 0.9, roll: (rnd() - 0.5) * 0.9, yaw: rnd() * TAU }, () => rig.box(c, half, mat, tone + (rnd() - 0.5) * 0.08));
}

function rubble(rig, rnd, n, spread, size) {
  for (let i = 0; i < n; i++) {
    const r = size * (0.45 + rnd() * 0.6);
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * spread;
    block(rig, rnd, [Math.cos(a) * d, r * 0.5, Math.sin(a) * d * 0.8], [r, r * 0.7, r * 0.85], i % 3 ? "stone" : "cliff");
  }
}

/** Merlons along the top of a wall running along D, from d0 to d1 at height y. */
function merlons(rig, y, d0, d1, thick, skip = () => false) {
  const n = Math.max(2, Math.round((d1 - d0) / 44));
  for (let k = 0; k < n; k++) {
    if (skip(k)) continue;
    const d = d0 + ((k + 0.5) * (d1 - d0)) / n;
    rig.box([0, y + 18, d], [thick, 18, (d1 - d0) / n / 2 - 7], "stone", 0.04);
  }
}

function wallPiece(damaged) {
  const [sc, rig] = pieceRig();
  const rnd = mulberry32(damaged ? 412 : 411);
  const h = damaged ? 140 : 190;
  rig.box([0, 14, 0], [52, 14, 118], "cliff", -0.05);
  rig.box([0, h / 2, 0], [44, h / 2, 110], "stone");
  // Courses of masonry: thin darker joints on the faces.
  for (let y = 40; y < h - 10; y += 38) rig.box([0, y, 0], [45, 1.5, 111], "cliff", -0.12);
  if (damaged) {
    for (let k = 0; k < 6; k++) block(rig, rnd, [(rnd() - 0.5) * 40, h + 4 + rnd() * 18, -90 + k * 36], [16 + rnd() * 10, 14, 16], "stone");
    rubble(rig, rnd, 10, 120, 24);
  } else merlons(rig, h, -110, 110, 46);
  return sc;
}

function gatePiece(damaged) {
  const [sc, rig] = pieceRig();
  const rnd = mulberry32(damaged ? 422 : 421);
  rig.box([0, 14, 0], [56, 14, 122], "cliff", -0.05);
  for (const d of [-88, 88]) rig.box([0, 115, d], [48, 115, 30], "stone");
  rig.box([0, 205, 0], [48, 25, 118], "stone", 0.02);
  merlons(rig, 230, -118, 118, 50);
  // The archway's shadow, then the gate leaves (or what is left of them).
  rig.box([-6, 90, 0], [36, 90, 58], "cave", -0.3);
  const leaf = (d0, d1, top, tone) => {
    rig.box([34, top / 2, (d0 + d1) / 2], [6, top / 2, (d1 - d0) / 2], "timber", tone);
    for (const y of [36, 96, 150]) if (y < top) rig.box([41, y, (d0 + d1) / 2], [2, 5, (d1 - d0) / 2], "darkSteel");
  };
  if (damaged) {
    leaf(-58, -4, 110, -0.08);
    for (let k = 0; k < 4; k++) block(rig, rnd, [60 + rnd() * 40, 8, -30 + k * 22], [26, 4, 7], "timber", -0.1);
    rubble(rig, rnd, 6, 100, 20);
  } else {
    leaf(-58, 0, 178, 0);
    leaf(0, 58, 178, -0.05);
  }
  return sc;
}

function towerPiece(damaged) {
  const [sc, rig] = pieceRig();
  const rnd = mulberry32(damaged ? 432 : 431);
  const h = damaged ? 230 : 310;
  rig.cylinder([0, 12, 0], [0, 1, 0], 104, 12, "cliff", -0.05, 16);
  rig.cylinder([0, h / 2, 0], [0, 1, 0], 92, h / 2, "stone", 0, 16);
  for (let y = 46; y < h - 20; y += 42) rig.cylinder([0, y, 0], [0, 1, 0], 93, 1.5, "cliff", -0.12, 16);
  rig.cylinder([0, h - 8, 0], [0, 1, 0], 102, 12, "stone", 0.05, 16);
  const n = 10;
  for (let k = 0; k < n; k++) {
    if (damaged && k % 3 === 0) continue;
    const a = (k / n) * TAU;
    rig.at([0, 0, 0], { yaw: a }, () => rig.box([94, h + 20, 0], [9, 16, 15], "stone", 0.04));
  }
  // Arrow slits.
  for (const y of [110, 200]) if (y < h - 30) rig.at([0, 0, 0], { yaw: -0.2 }, () => rig.box([0, y, 89], [5, 18, 5], "cave", -0.4));
  if (damaged) rubble(rig, rnd, 10, 130, 26);
  return sc;
}

function rubblePiece() {
  const [sc, rig] = pieceRig();
  rubble(rig, mulberry32(441), 16, 110, 30);
  return sc;
}

const OBSTACLE_FRAME = () => makeFrame(192, 192, Math.round(384 * 0.75));

function fireObstacle(t) {
  const sc = new Scene(OBSTACLE_FRAME(), FIGURE_MATERIALS);
  const rig = new Rig(sc, { yaw: 0 });
  const rnd = mulberry32(451);
  for (let k = 0; k < 14; k++) {
    const x = (rnd() - 0.5) * 150;
    const d = (rnd() - 0.5) * 110;
    const ph = rnd() * TAU;
    const h = 60 + rnd() * 70;
    const f = 0.65 + 0.35 * Math.sin(TAU * t * 2 + ph);
    rig.limb([x, 8, d], 16 + rnd() * 6, [x - 8 + 10 * Math.sin(TAU * t + ph), 8 + h * f, d], 1.5, "magma", 0.05 + 0.1 * f);
  }
  for (let k = 0; k < 6; k++) rig.sphere([(rnd() - 0.5) * 120, 6, (rnd() - 0.5) * 90], 10, "basalt");
  return sc;
}

function mineObstacle() {
  const sc = new Scene(OBSTACLE_FRAME(), FIGURE_MATERIALS);
  const rig = new Rig(sc, { yaw: 0.3 });
  rig.sphere([0, 26, 0], 26, "darkSteel");
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    const up = k % 2 ? 0.6 : -0.1;
    rig.limb([0, 26, 0], 6, [Math.cos(a) * 44, 26 + up * 30, Math.sin(a) * 44], 1, "darkSteel");
  }
  rig.sphere([0, 50, 0], 8, "arcane", 0.25);
  return sc;
}

function forceObstacle() {
  const sc = new Scene(OBSTACLE_FRAME(), FIGURE_MATERIALS);
  const rnd = mulberry32(461);
  for (let k = 0; k < 5; k++) {
    const y = -80 + k * 40;
    const h = 150 + rnd() * 60;
    sc.hull(rockPlanes(rnd, (rnd() - 0.5) * 30, y, h * 0.45, 26, 22, h * 0.55, 8), "crystal", 0.05);
  }
  return sc;
}

function quicksandObstacle() {
  const sc = new Scene(OBSTACLE_FRAME(), FIGURE_MATERIALS);
  const hf = (X, Y) => {
    const r = Math.hypot(X / 150, Y / 110);
    if (r > 1) return { z: 0, fade: 0 };
    const swirl = Math.sin(Math.atan2(Y, X) * 3 + r * 12) * 4;
    return { z: -26 * (1 - r * r) + swirl * (1 - r) + 12 * Math.exp(-Math.pow((r - 0.85) / 0.1, 2)), fade: clamp((1 - r) * 4) };
  };
  sc.heightfield(hf, 160, 120, (X, Y, Z) => [Z < -12 ? "leather" : "dune", Z < -12 ? -0.1 : 0]);
  return sc;
}

// Projectiles: single frames pointing right, anchored at their centre.

const PROJ_FRAME = () => makeFrame(64, 64, 64);

function projectile(kind) {
  const sc = new Scene(PROJ_FRAME(), FIGURE_MATERIALS);
  const rig = new Rig(sc, { yaw: 0, elev: 0.35 });
  rig.clip = false;
  if (kind === "arrow") {
    rig.limb([-40, 0, 0], 2.2, [34, 0, 0], 2.2, "timber");
    rig.limb([32, 0, 0], 5, [48, 0, 0], 0.8, "steel");
    for (const s of [-1, 1]) rig.limb([-40, 0, 0], 1.5, [-30, 0, s * 7], 2.5, "feather");
    rig.limb([-42, 0, 0], 1.5, [-30, 6, 0], 2.5, "crimsonCloth");
  } else if (kind === "bolt") {
    rig.limb([-34, 0, 0], 3.5, [28, 0, 0], 3.5, "timber");
    rig.limb([26, 0, 0], 7, [46, 0, 0], 1, "darkSteel");
    for (const s of [-1, 1]) rig.limb([-34, 0, 0], 1.5, [-24, 0, s * 9], 2.5, "leather");
  } else if (kind === "stone") {
    rig.sphere([0, 0, 0], 16, "stone");
    rig.sphere([8, 6, 6], 9, "cliff");
  } else if (kind === "druidBolt") {
    for (let k = 0; k < 6; k++) rig.sphere([-k * 9, Math.sin(k * 1.3) * 3, 0], 13 - k * 1.8, "glowGreen", 0.3 - k * 0.04);
  } else if (kind === "falcon") {
    drawFalcon(rig, [0, -14, 0], { scale: 1.7, wing: 1, dir: 1 });
  }
  return sc;
}

// ---------------------------------------------------------------------------
// Small helpers

function kfm(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, a] = keys[i - 1];
      const [t1, b] = keys[i];
      const u = (t - t0) / (t1 - t0);
      return a + (b - a) * u * u * (3 - 2 * u);
    }
  }
  return keys[keys.length - 1][1];
}

function norm2(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

// ---------------------------------------------------------------------------
// Atlases

function factionAtlases() {
  const out = {};
  for (const [id, def] of Object.entries(CREATURES)) {
    if (!CREATURE_MODELS[id]) throw new Error(`paint-creatures: CREATURE_MODELS has no ${id}`);
    (out[def.faction] ??= []).push(id);
  }
  return out;
}

function paintFaction(ids, sink) {
  for (const id of ids) {
    const def = CREATURES[id];
    const actions = ["idle", "move", "attack", "hit", "death"];
    if (def.shots > 0) actions.push("shoot");
    renderFigure(id, actions, battleFrame(def.size), (action, t, facing) => buildCreature(id, { action, t, facing }), sink);
  }
}

function paintBattlefield(sink, only) {
  for (const id of Object.keys(WAR_MACHINES)) {
    if (only && !only.has(id)) continue;
    renderFigure(id, machineActions(id), battleFrame(2), (action, t, facing) => buildMachine(id, action, t, facing), sink);
  }
  if (only && !only.has("battlefield")) return;
  const still = (name, sc, withShadow) => {
    const seed = 7000 + seedOf(name);
    pushFrame(sink.frames, name, render(sc, seed), sc.frame, name);
    if (withShadow) pushFrame(sink.frames, `${name}_shadow`, downsampleShadow(sc.frame, castShadow(sc)), sc.frame, name);
  };
  still("siege_wall", wallPiece(false), true);
  still("siege_wallDamaged", wallPiece(true), true);
  still("siege_gate", gatePiece(false), true);
  still("siege_gateDamaged", gatePiece(true), true);
  still("siege_tower", towerPiece(false), true);
  still("siege_towerDamaged", towerPiece(true), true);
  still("siege_rubble", rubblePiece(), true);
  const fire = [];
  for (let k = 0; k < 6; k++) {
    const name = `obstacle_fire_${k}`;
    const sc = fireObstacle(k / 6);
    pushFrame(sink.frames, name, render(sc, 7000 + seedOf("obstacle_fire")), sc.frame, "obstacle_fire");
    fire.push(name);
  }
  sink.animations.obstacle_fire = fire;
  still("obstacle_mine", mineObstacle(), true);
  still("obstacle_force", forceObstacle(), true);
  still("obstacle_quicksand", quicksandObstacle(), false);
  for (const kind of ["arrow", "stone", "bolt", "druidBolt", "falcon"]) still(`projectile_${kind}`, projectile(kind), false);
  paintBattleHeroes(Object.keys(HERO_CLASSES), sink);
  console.log("battlefield pieces done");
}

// ---------------------------------------------------------------------------
// Preview sheets: on the battle grass, with a painted tree and a boulder

/** Decodes a webp through dwebp's PAM output: { w, h, data: Uint8Array RGBA }. */
function readWebp(file) {
  const tmp = join(TMP, `${file.replace(/[^a-z0-9]/gi, "_")}.pam`);
  execFileSync("dwebp", ["-quiet", "-pam", file, "-o", tmp]);
  const buf = readFileSync(tmp);
  rmSync(tmp);
  const end = buf.indexOf("ENDHDR\n") + 7;
  const head = buf.subarray(0, end).toString();
  const w = Number(/WIDTH (\d+)/.exec(head)[1]);
  const h = Number(/HEIGHT (\d+)/.exec(head)[1]);
  return { w, h, data: new Uint8Array(buf.subarray(end)) };
}

const TMP = join(process.env.TMPDIR ?? "/tmp", `paint-creatures-${process.pid}`);

/** A frame of a packed atlas as an image { w, h, data } in its untrimmed source size, plus its anchor. */
function atlasFrame(img, json, name) {
  const f = json.frames[name];
  const w = f.sourceSize.w;
  const h = f.sourceSize.h;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < f.frame.h; y++)
    for (let x = 0; x < f.frame.w; x++) {
      const s = ((f.frame.y + y) * img.w + f.frame.x + x) * 4;
      const d = ((f.spriteSourceSize.y + y) * w + f.spriteSourceSize.x + x) * 4;
      for (let c = 0; c < 4; c++) data[d + c] = img.data[s + c];
    }
  return { w, h, data, anchor: f.anchor };
}

class Sheet {
  constructor(w, h, grass) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const s = ((y % grass.h) * grass.w + (x % grass.w)) * 4;
        const d = (y * w + x) * 4;
        this.data[d] = grass.data[s];
        this.data[d + 1] = grass.data[s + 1];
        this.data[d + 2] = grass.data[s + 2];
        this.data[d + 3] = 255;
      }
  }

  /**
   * Blends an image scaled by `k` (bilinear) with its anchor at (ax, ay); `shadow` images use alpha only at 45 %;
   * `tint` (0xRRGGBB) multiplies the colour, as a runtime tint does.
   */
  draw(img, ax, ay, k = 1, shadow = false, tint = null) {
    const mul = tint === null ? [1, 1, 1] : [(tint >> 16) & 255, (tint >> 8) & 255, tint & 255].map((v) => v / 255);
    const ox = ax - img.anchor.x * img.w * k;
    const oy = ay - img.anchor.y * img.h * k;
    const x0 = Math.max(0, Math.floor(ox));
    const y0 = Math.max(0, Math.floor(oy));
    const x1 = Math.min(this.w, Math.ceil(ox + img.w * k));
    const y1 = Math.min(this.h, Math.ceil(oy + img.h * k));
    const at = (x, y, c) => img.data[(clamp(y, 0, img.h - 1) * img.w + clamp(x, 0, img.w - 1)) * 4 + c];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const sx = (x + 0.5 - ox) / k - 0.5;
        const sy = (y + 0.5 - oy) / k - 0.5;
        const ix = Math.floor(sx);
        const iy = Math.floor(sy);
        const fx = sx - ix;
        const fy = sy - iy;
        const samp = (c) => {
          // Premultiplied bilinear sample.
          let v = 0;
          for (const [dx, dy, wgt] of [
            [0, 0, (1 - fx) * (1 - fy)],
            [1, 0, fx * (1 - fy)],
            [0, 1, (1 - fx) * fy],
            [1, 1, fx * fy],
          ]) {
            const xx = ix + dx;
            const yy = iy + dy;
            if (xx < 0 || yy < 0 || xx >= img.w || yy >= img.h) continue;
            const a = at(xx, yy, 3) / 255;
            v += wgt * (c === 3 ? a : (at(xx, yy, c) / 255) * a);
          }
          return v;
        };
        const a = samp(3);
        if (a <= 0) continue;
        const d = (y * this.w + x) * 4;
        if (shadow) {
          for (let c = 0; c < 3; c++) this.data[d + c] = Math.round(this.data[d + c] * (1 - 0.45 * a));
          continue;
        }
        for (let c = 0; c < 3; c++) this.data[d + c] = Math.round(this.data[d + c] * (1 - a) + samp(c) * 255 * mul[c]);
      }
  }

  /** The outline of a battle hex (radius 64 output px) centred at (cx, cy). */
  hex(cx, cy, r = 64) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 30);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    for (let k = 0; k < 6; k++) {
      const [x0, y0] = pts[k];
      const [x1, y1] = pts[k + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i <= n; i++) {
        const x = Math.round(x0 + ((x1 - x0) * i) / n);
        const y = Math.round(y0 + ((y1 - y0) * i) / n);
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
        ]) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
          const d = (yy * this.w + xx) * 4;
          for (let c = 0; c < 3; c++) this.data[d + c] = Math.round(this.data[d + c] * 0.6 + 0x1a * 0.4);
        }
      }
    }
  }

  write(file) {
    writeFileSync(file, pngRGBA(this.w, this.h, this.data));
  }
}

const asImage = (f) => ({ w: f.out, h: f.out, data: f.px, anchor: f.anchor });

/** The comparison sheet and the animation sheet of one atlas. */
function writePreviews(dir, name, sink, layout) {
  const grass = readWebp("public/assets/terrain/grass.webp");
  const natureImg = readWebp("public/assets/nature/painted.webp");
  const natureJson = JSON.parse(readFileSync("public/assets/nature/painted.json", "utf8"));
  const tree = atlasFrame(natureImg, natureJson, "oak_0");
  const treeShadow = atlasFrame(natureImg, natureJson, "oak_0_shadow");
  const boulder = atlasFrame(natureImg, natureJson, "boulder_0");
  const boulderShadow = atlasFrame(natureImg, natureJson, "boulder_0_shadow");
  const byName = new Map(sink.frames.map((f) => [f.name, f]));
  const cell = 256;
  const cols = 4;
  // A partial run (single figures) leaves out what it did not paint.
  const rows = [[{ scale: true }], ...layout.map((row) => row.filter((it) => byName.has(it.frame))).filter((row) => row.length)];
  const W = cols * cell;
  const H = rows.length * cell;
  const sheet = new Sheet(W, H, grass);
  rows.forEach((row, r) => {
    row.forEach((item, c) => {
      const cx = c * cell + cell / 2;
      const foot = r * cell + Math.round(cell * 0.8);
      if (item.scale) {
        // A tree and a boulder as the battle draws obstacles (×0.85), and a hex.
        sheet.hex(cx, foot - 22);
        sheet.draw(treeShadow, cx, foot, 0.85, true);
        sheet.draw(tree, cx, foot, 0.85);
        sheet.hex(cx + cell, foot - 22);
        sheet.draw(boulderShadow, cx + cell, foot, 0.85, true);
        sheet.draw(boulder, cx + cell, foot, 0.85);
        return;
      }
      if (!item) return;
      const f = byName.get(item.frame);
      if (!f) throw new Error(`preview: no frame ${item.frame}`);
      if (item.hex !== false) sheet.hex(cx, foot - 22);
      const sh = item.shadow && byName.get(item.shadow);
      if (sh) sheet.draw(asImage(sh), cx, foot, 1, true);
      sheet.draw(asImage(f), cx, foot);
      const flag = item.flag && byName.get(item.flag);
      if (flag) sheet.draw(asImage(flag), cx, foot, 1, false, item.tint);
    });
  });
  mkdirSync(dir, { recursive: true });
  sheet.write(join(dir, `${name}-preview.png`));

  // Animation sheet: one row per figure and animation (right facing), frames left to right, at half size.
  const anims = Object.entries(sink.animations).filter(([a]) => !a.endsWith("_l"));
  const acell = 128;
  const acols = Math.max(...anims.map(([, f]) => f.length));
  const asheet = new Sheet(acols * acell, anims.length * acell, grass);
  anims.forEach(([anim, names], r) => {
    const id = anim.replace(/_[a-z]+$/, "");
    const sh = byName.get(`${id}_shadow`);
    names.forEach((n, c) => {
      const f = byName.get(n);
      const cx = c * acell + acell / 2;
      const foot = r * acell + Math.round(acell * 0.8);
      if (sh) asheet.draw(asImage(sh), cx, foot, 0.5, true);
      asheet.draw(asImage(f), cx, foot, 0.5);
    });
  });
  asheet.write(join(dir, `${name}-anim-preview.png`));
  console.log(`${name}: previews written to ${dir}`);
}

/** Preview rows of a faction: base and upgraded creatures side by side, both facings. */
function factionLayout(ids) {
  const cellOf = (id, sfx) => ({ frame: `${id}_idle${sfx}_0`, shadow: `${id}_shadow${sfx}` });
  const rows = [];
  const done = new Set();
  for (const id of ids) {
    if (done.has(id)) continue;
    const up = ids.find((u) => CREATURES[u].upgradeOf === id);
    if (up) {
      rows.push([cellOf(id, ""), cellOf(id, "_l"), cellOf(up, ""), cellOf(up, "_l")]);
      done.add(up);
    } else if (!CREATURES[id].upgradeOf) {
      rows.push([cellOf(id, ""), cellOf(id, "_l")]);
    }
    done.add(id);
  }
  // Two creatures per row where they have no upgrade.
  const out = [];
  for (const row of rows) {
    const last = out[out.length - 1];
    if (row.length === 2 && last && last.length === 2) last.push(...row);
    else out.push(row);
  }
  return out;
}

function battlefieldLayout() {
  const rows = [];
  for (const id of Object.keys(WAR_MACHINES)) rows.push([{ frame: `${id}_idle_0`, shadow: `${id}_shadow` }, { frame: `${id}_idle_l_0`, shadow: `${id}_shadow_l` }]);
  const pairs = [];
  for (let i = 0; i < rows.length; i += 2) pairs.push([...rows[i], ...(rows[i + 1] ?? [])]);
  const pieces = ["siege_wall", "siege_wallDamaged", "siege_gate", "siege_gateDamaged", "siege_tower", "siege_towerDamaged", "siege_rubble"].map((n) => ({ frame: n, shadow: `${n}_shadow` }));
  const obstacles = [{ frame: "obstacle_fire_0" }, { frame: "obstacle_mine", shadow: "obstacle_mine_shadow" }, { frame: "obstacle_force", shadow: "obstacle_force_shadow" }, { frame: "obstacle_quicksand" }];
  const proj = ["arrow", "stone", "bolt", "druidBolt", "falcon"].map((k) => ({ frame: `projectile_${k}`, hex: false }));
  const chunk = (list) => {
    const out = [];
    for (let i = 0; i < list.length; i += 4) out.push(list.slice(i, i + 4));
    return out;
  };
  // Heroes beside the field: both facings, the banner in the two sides' colours (BattleScene SIDE_COLORS).
  const heroes = Object.keys(HERO_CLASSES).flatMap((c) => {
    const b = battleHeroFrame(c);
    return [
      { frame: b, shadow: `${b}_shadow`, flag: `${b}_flag`, tint: 0x3b82f6 },
      { frame: `${b}_l`, shadow: `${b}_shadow_l`, flag: `${b}_flag_l`, tint: 0xc0392b },
    ];
  });
  return [...pairs, ...chunk(pieces), ...chunk(obstacles), ...chunk(proj), ...chunk(heroes)];
}

// ---------------------------------------------------------------------------

const { previewDir, names } = parseArgs();
const factions = factionAtlases();
const atlasNames = [...Object.keys(factions), "battlefield"];
const wantedAtlases = names.filter((n) => atlasNames.includes(n));
const wantedIds = new Set(names.filter((n) => !atlasNames.includes(n)));
for (const id of wantedIds) if (!CREATURES[id] && !WAR_MACHINES[id] && id !== "pieces") throw new Error(`paint-creatures: unknown atlas or id ${id}`);
if (wantedIds.size && !previewDir) throw new Error("paint-creatures: single figures are painted only with --preview (an atlas needs all its figures)");
mkdirSync(TMP, { recursive: true });

try {
  for (const atlas of atlasNames) {
    if (wantedAtlases.length && !wantedAtlases.includes(atlas)) continue;
    const sink = { frames: [], animations: {} };
    let layout;
    if (atlas === "battlefield") {
      const only = wantedIds.size ? new Set([...wantedIds].map((x) => (x === "pieces" ? "battlefield" : x))) : null;
      if (only && ![...only].some((x) => WAR_MACHINES[x] || x === "battlefield")) continue;
      paintBattlefield(sink, only);
      layout = battlefieldLayout();
    } else {
      const ids = factions[atlas].filter((id) => !wantedIds.size || wantedIds.has(id));
      if (!ids.length) continue;
      paintFaction(ids, sink);
      layout = factionLayout(ids);
    }
    if (previewDir) {
      writePreviews(previewDir, atlas, sink, layout);
    } else writeAtlas(atlas, sink.frames, { dir: OUT_DIR, animations: sink.animations });
  }
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
