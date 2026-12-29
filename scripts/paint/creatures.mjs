// The bases of the creature lines as small models of our own, built from the
// render3d.mjs primitives (spheres, tapered limbs and flat-faceted convex solids):
// the stand-ins the map shows until a creature's own stance is loaded
// (paint-map-objects.mjs). Also the Rig, the frame and the materials that the
// painters of machines, heroes and buildings share. The painters render a scene
// with render3d.mjs `shade` (light from the top left) at render3d `SS`× and
// downsample it through atlas.mjs.
//
// Exports
//   CREATURE_MODELS    one entry per base of a line that stands on the map:
//                      { plan, size: 1 | 2, cfg } — `plan` is the body plan
//                      ("humanoid", "quadruped", "swarm", "serpent") and `cfg` its
//                      design (sizes, materials, gear).
//   battleFrame(size) -> frame
//                      the render3d frame of a battle figure: 192 output px with
//                      the foot at (0.5, 0.82) for one hex, 256 for two hexes or a
//                      war machine (docs/mechanics/visual-study.md § Our design).
//   buildCreature(id, { t, facing, frame? }) -> Scene
//                      the render3d Scene of creature `id` standing, at phase `t` in
//                      [0, 1) of its loop, facing "right" (default) or "left". The
//                      left facing mirrors the model's geometry before it is lit,
//                      never the painted image, so the light stays at the top left.
//                      `frame` defaults to battleFrame(size).
//   FIGURE_MATERIALS   the Scene materials of the figures (ramps from palette.mjs
//                      MATERIALS, faction cloth from palette.mjs FACTION_COLORS).
//   Rig                a posing helper over a Scene: model space X forward, Y up,
//                      D towards the viewer, origin at the foot; a stack of rigid
//                      transforms (`at`), the figure camera (a yaw towards the viewer
//                      and FIGURE_ELEV above the horizon) and the primitives sphere,
//                      limb, chain, convex, box, cylinder, disc, prism.
//   FIGURE_ELEV        camera elevation of the battle figures (22°).
//   drawFalcon(rig, at, { scale, wing, dir }) a bird (the falconer's falcon and
//                      the falcon projectile).
//   seedOf(id) -> int  a deterministic seed from an id string.
import { TAU, clamp, hex, mulberry32 } from "./lib.mjs";
import { FACTION_COLORS, MATERIALS as PALETTE } from "./palette.mjs";
import { Scene, makeFrame, SS } from "./render3d.mjs";

export const FIGURE_ELEV = (22 * Math.PI) / 180;

// ---------------------------------------------------------------------------
// Materials

const shared = (key) => PALETTE[key].map(hex);
/** A cloth ramp around a faction's accent colour, dark to light. */
function accentRamp(color) {
  const c = hex(color);
  return [0.2, 0.42, 0.68, 0.92].map((k) => c.map((v) => v * k)).concat([0.25, 0.5].map((k) => c.map((v) => v + (1 - v) * k)));
}

export const FIGURE_MATERIALS = {
  skin: { ramp: shared("skin"), wrap: 0.45, gem: true },
  steel: { ramp: shared("steel"), wrap: 0.2, gem: true, hi: hex(0xffffff) },
  darkSteel: { ramp: shared("darkSteel"), wrap: 0.2, gem: true, hi: hex(0xdfe6ee) },
  gilt: { ramp: shared("gilt"), wrap: 0.25, gem: true, hi: hex(0xfff2c0) },
  leather: { ramp: shared("leather"), wrap: 0.3 },
  linen: { ramp: shared("linen"), wrap: 0.45 },
  wool: { ramp: shared("wool"), wrap: 0.4 },
  crimsonCloth: { ramp: shared("crimsonCloth"), wrap: 0.4 },
  violetCloth: { ramp: shared("violetCloth"), wrap: 0.4 },
  orderCloth: { ramp: accentRamp(FACTION_COLORS.order), wrap: 0.45 },
  forestCloth: { ramp: accentRamp(FACTION_COLORS.forest), wrap: 0.45 },
  mossCloth: { ramp: shared("moss"), wrap: 0.4 },
  foliage: { ramp: shared("moss"), leafy: true, wrap: 0.45 },
  bark: { ramp: shared("bark"), wrap: 0.25 },
  timber: { ramp: shared("timber"), wrap: 0.25 },
  stainedWood: { ramp: shared("stainedWood"), wrap: 0.25 },
  canvas: { ramp: shared("canvas"), wrap: 0.45 },
  bone: { ramp: shared("bone"), wrap: 0.35 },
  ivory: { ramp: shared("ivory"), wrap: 0.35, gem: true },
  greyFur: { ramp: shared("greyFur"), wrap: 0.4 },
  brownFur: { ramp: shared("brownFur"), wrap: 0.4 },
  tawnyFur: { ramp: shared("tawnyFur"), wrap: 0.4 },
  blackFur: { ramp: shared("blackFur"), wrap: 0.4 },
  chitin: { ramp: shared("chitin"), wrap: 0.35, gem: true },
  chitinDark: { ramp: shared("chitinDark"), wrap: 0.35, gem: true },
  royalChitin: { ramp: shared("royalChitin"), wrap: 0.35, gem: true },
  wing: { ramp: shared("wing"), wrap: 0.6, gem: true },
  feather: { ramp: shared("feather"), wrap: 0.4 },
  serpentScale: { ramp: shared("serpentScale"), wrap: 0.3, gem: true, hi: hex(0xd8ffc8) },
  jadeScale: { ramp: shared("jadeScale"), wrap: 0.3, gem: true, hi: hex(0xd0fff0) },
  stone: { ramp: shared("stone"), stone: true, wrap: 0.2 },
  cliff: { ramp: shared("cliff"), stone: true, wrap: 0.25 },
  cave: { ramp: shared("cave"), stone: true, wrap: 0.25 },
  mist: { ramp: shared("mist"), leafy: true, wrap: 0.6 },
  magma: { ramp: shared("magma"), glow: true, wrap: 0 },
  glowGreen: { ramp: shared("glowGreen"), glow: true, wrap: 0 },
  arcane: { ramp: shared("arcane"), glow: true, wrap: 0 },
  water: { ramp: shared("waterGround"), gem: true, wrap: 0.45, hi: hex(0xe8f6ff) },
  foam: { ramp: shared("snowcap"), leafy: true, wrap: 0.5 },
  crystal: { ramp: shared("crystal"), gem: true, wrap: 0.1 },
  dune: { ramp: shared("dune"), stone: true, wrap: 0.4 },
  basalt: { ramp: shared("basalt"), stone: true, wrap: 0.25 },
};

// ---------------------------------------------------------------------------
// Math

const I3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const mv = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2], A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2], A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + (b[2] ?? 0) * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Rotation in the X-Y plane (about D): +a turns +X towards +Y. */
const rotPitch = (a) => [
  [Math.cos(a), -Math.sin(a), 0],
  [Math.sin(a), Math.cos(a), 0],
  [0, 0, 1],
];
/** Rotation in the Y-D plane (about X): +a turns +Y towards +D. */
const rotRoll = (a) => [
  [1, 0, 0],
  [0, Math.cos(a), -Math.sin(a)],
  [0, Math.sin(a), Math.cos(a)],
];
/** Rotation in the X-D plane (about Y): +a turns +X towards +D. */
const rotYaw = (a) => [
  [Math.cos(a), 0, -Math.sin(a)],
  [0, 1, 0],
  [Math.sin(a), 0, Math.cos(a)],
];
/** Direction in the X-Y plane by angle from straight down, positive forward. */
const down = (a) => [Math.sin(a), -Math.cos(a), 0];
/** Direction in the X-Y plane by angle from +X, positive up. */
const dirW = (w) => [Math.cos(w), Math.sin(w), 0];

/** Two-link inverse kinematics in the X-Y plane: angles [a, b] of a limb from S reaching T (elbow below). */
function ik(S, T, L1, L2) {
  const dx = T[0] - S[0];
  const dy = T[1] - S[1];
  const d = clamp(Math.hypot(dx, dy), 1e-3, L1 + L2 - 1e-3);
  const base = Math.atan2(dx, -dy);
  const A = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const a = base - A;
  const E = [S[0] + L1 * Math.sin(a), S[1] - L1 * Math.cos(a)];
  const fa = Math.atan2(T[0] - E[0], -(T[1] - E[1]));
  return [a, fa - a];
}

/** A deterministic seed from an id string. */
export function seedOf(id) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 1000003;
}

// ---------------------------------------------------------------------------
// Rig: posing over a Scene

export class Rig {
  constructor(sc, { facing = "right", yaw = 0.6, elev = FIGURE_ELEV } = {}) {
    this.sc = sc;
    this.s = facing === "left" ? -1 : 1;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ce = Math.cos(elev);
    const se = Math.sin(elev);
    // Model (X fwd, Y up, D to viewer) → view (x right, y down, z to viewer):
    // a yaw that turns the forward axis towards the viewer, the camera elevation,
    // then the facing (a mirror of the geometry, so the light is unchanged).
    this.V = [
      [this.s * cy, 0, -this.s * sy],
      [se * sy, -ce, se * cy],
      [ce * sy, se, ce * cy],
    ];
    this.O = [sc.frame.gx, sc.frame.gy, 0];
    this.R = I3;
    this.t = [0, 0, 0];
    this.stack = [];
    this.clip = true;
  }

  /** Runs fn with a rigid transform about `pivot`: rotations pitch, roll, yaw (radians) then a move. */
  at(pivot, { pitch = 0, roll = 0, yaw = 0, move = [0, 0, 0] } = {}, fn) {
    const Rl = mm(rotYaw(yaw), mm(rotRoll(roll), rotPitch(pitch)));
    // p' = Rl (p − pivot) + pivot + move, composed after the current transform.
    const tl = add(sub(pivot, mv(Rl, pivot)), move);
    this.stack.push([this.R, this.t]);
    this.t = add(mv(this.R, tl), this.t);
    this.R = mm(this.R, Rl);
    try {
      fn();
    } finally {
      [this.R, this.t] = this.stack.pop();
    }
  }

  world(p) {
    return add(mv(this.R, p), this.t);
  }

  view(p) {
    const v = mv(this.V, this.world(p));
    return [this.O[0] + v[0], this.O[1] + v[1], v[2]];
  }

  sphere(p, r, mat, tone = 0) {
    if (r <= 0.3) return;
    const q = this.view(p);
    this.sc.sphere(q[0], q[1], q[2], r, mat, tone);
  }

  limb(p0, r0, p1, r1, mat, tone = 0) {
    const a = this.view(p0);
    const b = this.view(p1);
    this.sc.limb(a[0], a[1], a[2], Math.max(0.5, r0), b[0], b[1], b[2], Math.max(0.5, r1), mat, tone);
  }

  /** Limbs through consecutive points; radii per point. */
  chain(points, radii, mat, tone = 0) {
    for (let i = 0; i + 1 < points.length; i++) this.limb(points[i], radii[i], points[i + 1], radii[i + 1], mat, tone);
  }

  /**
   * A convex solid: half-spaces [n, d] (n·p ≤ d) in the current model space,
   * drawn with flat facet normals like render3d's rocks; `center` and `reach`
   * bound the pixels visited. The ground (Y ≥ 0 after every transform) clips it.
   */
  convex(planes, center, reach, mat, tone = 0) {
    const N = this.sc.frame.n;
    const vp = planes.map(([n, d]) => {
      const nw = mv(this.R, n);
      const dw = d + dot(nw, this.t);
      const nv = norm(mv(this.V, nw));
      const l = Math.hypot(...mv(this.V, nw));
      return [nv[0], nv[1], nv[2], (dw + dot(mv(this.V, nw), this.O)) / l];
    });
    if (this.clip) {
      const g = mv(this.V, [0, -1, 0]);
      vp.push([g[0], g[1], g[2], dot(g, this.O)]);
    }
    const c = this.view(center);
    const r = Math.ceil(reach) + 2;
    for (let y = Math.max(0, Math.floor(c[1] - r)); y <= Math.min(N - 1, Math.ceil(c[1] + r)); y++)
      for (let x = Math.max(0, Math.floor(c[0] - r)); x <= Math.min(N - 1, Math.ceil(c[0] + r)); x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        let front = Infinity;
        let back = -Infinity;
        let best = null;
        let ok = true;
        for (const p of vp) {
          const rhs = p[3] - p[0] * px - p[1] * py;
          if (p[2] > 1e-6) {
            const z = rhs / p[2];
            if (z < front) {
              front = z;
              best = p;
            }
          } else if (p[2] < -1e-6) back = Math.max(back, rhs / p[2]);
          else if (rhs < 0) ok = false;
        }
        if (!ok || !best || front < back) continue;
        this.sc.put(y * N + x, front, best[0], best[1], best[2], mat, tone);
      }
  }

  /** A box with half sizes `half` along the unit axes u, v, w around c. */
  box(c, half, mat, tone = 0, axes = I3) {
    const planes = [];
    axes.forEach((a, i) => {
      planes.push([a, dot(a, c) + half[i]]);
      planes.push([a.map((x) => -x), -dot(a, c) + half[i]]);
    });
    this.convex(planes, c, Math.hypot(...half), mat, tone);
  }

  /** A convex polygon [[a, b], …] in the u-v plane around c, extruded ±halfW along w. */
  prism(c, u, v, w, poly, halfW, mat, tone = 0) {
    const cu = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const cv = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const planes = [
      [w, dot(w, c) + halfW],
      [w.map((x) => -x), -dot(w, c) + halfW],
    ];
    let reach = halfW;
    for (let i = 0; i < poly.length; i++) {
      const [a0, b0] = poly[i];
      const [a1, b1] = poly[(i + 1) % poly.length];
      let na = b1 - b0;
      let nb = -(a1 - a0);
      if (na * (a0 - cu) + nb * (b0 - cv) < 0) {
        na = -na;
        nb = -nb;
      }
      const n = norm(add(u.map((x) => x * na), v.map((x) => x * nb)));
      const p0 = add(add(c, u, a0), v, b0);
      planes.push([n, dot(n, p0)]);
      reach = Math.max(reach, Math.hypot(a0, b0, halfW));
    }
    this.convex(planes, c, reach, mat, tone);
  }

  /** A cylinder of radius r along the unit axis, ±halfLen around c, with `sides` facets. */
  cylinder(c, axis, r, halfLen, mat, tone = 0, sides = 14) {
    const a = norm(axis);
    const u = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const v = cross(a, u);
    const poly = [];
    for (let k = 0; k < sides; k++) poly.push([r * Math.cos((k / sides) * TAU), r * Math.sin((k / sides) * TAU)]);
    this.prism(c, u, v, a, poly, halfLen, mat, tone);
  }

  /** A flat disc (a round shield, a wheel) facing `normal`. */
  disc(c, normal, r, halfThick, mat, tone = 0, sides = 16) {
    this.cylinder(c, normal, r, halfThick, mat, tone, sides);
  }
}

/** The battle frame of a figure: 192 output px for one hex, 256 for two hexes or a machine; foot at (0.5, 0.82). */
export function battleFrame(size) {
  const out = size === 2 ? 256 : 192;
  const n = out * SS;
  return makeFrame(out, Math.round(n * 0.5), Math.round(n * 0.82));
}

// ---------------------------------------------------------------------------
// Humanoids

/**
 * Pose of a standing humanoid at phase t: torso lean, pelvis offset, legs
 * [thigh, knee] (near, far), arms [shoulder, elbow] (near, far), weapon angle
 * (from +X, up positive) and head tilt.
 */
function humanoidPose(cfg, t) {
  const ph = TAU * t;
  const p = {
    lean: 0.05,
    bob: 0,
    legs: [
      [0.08, 0.12],
      [-0.06, 0.08],
    ],
    armN: [0.3, 0.9],
    armF: [0.1, 0.5],
    w: cfg.weapon?.rest ?? 1.35,
    tilt: 0,
    sway: 0,
  };
  if (cfg.idleArms) Object.assign(p, cfg.idleArms);
  p.lean += 0.015 * Math.sin(ph);
  p.bob = 0.006 * Math.sin(ph);
  p.armN = [p.armN[0] + 0.04 * Math.sin(ph), p.armN[1]];
  p.sway = Math.sin(ph);
  p.tilt = 0.03 * Math.sin(ph + 1);
  return p;
}

/** Draws a humanoid of design `cfg` in pose `p` (model space, foot at the origin). */
function drawHumanoid(rig, cfg, p, t) {
  const H = cfg.height;
  // Stylised, sturdy proportions: the figure reads at a hex's size.
  const b = (cfg.bulk ?? 1) * 1.38;
  const thighL = 0.235 * H;
  const shinL = 0.215 * H;
  const ankH = 0.03 * H;
  const torsoL = 0.3 * H;
  const upperL = 0.165 * H;
  const foreL = 0.15 * H;
  const reach = ([th, kn]) => thighL * Math.cos(th) + shinL * Math.cos(th - kn) + ankH;
  const hipY = Math.max(reach(p.legs[0]), reach(p.legs[1])) + p.bob * H;
  const pelvis = [0, hipY, 0];
  const up = [Math.sin(p.lean), Math.cos(p.lean), 0];
  const chest = add(pelvis, up, 0.62 * torsoL);
  const shoulderC = add(pelvis, up, 0.84 * torsoL);
  const neck = add(pelvis, up, torsoL);
  const hl = p.lean + p.tilt;
  const headR = 0.075 * H * 1.28 * (cfg.headScale ?? 1);
  const head = add(neck, [Math.sin(hl), Math.cos(hl), 0], headR * 1.05);
  const fwd = [Math.cos(hl), -Math.sin(hl), 0];
  const hup = [Math.sin(hl), Math.cos(hl), 0];
  const M = cfg.mats;
  const sk = M.skin ?? "skin";

  // Legs and boots.
  [0, 1].forEach((side) => {
    const [th, kn] = p.legs[side];
    const hip = [pelvis[0], hipY, (side === 0 ? 1 : -1) * 0.055 * H * b];
    const knee = add(hip, down(th), thighL);
    const ankle = add(knee, down(th - kn), shinL);
    const toe = add(ankle, [0.07 * H, -0.015 * H, 0]);
    const lr = cfg.thin ? 0.55 : 1;
    rig.limb(hip, 0.05 * H * b * lr, knee, 0.038 * H * b * lr, M.legs);
    rig.limb(knee, 0.038 * H * b * lr, ankle, 0.028 * H * lr, M.shins ?? M.legs);
    if (cfg.thin) rig.sphere(knee, 0.03 * H, M.legs);
    rig.sphere(add(ankle, [0, 0.01 * H, 0]), 0.032 * H, M.boots);
    rig.limb(ankle, 0.03 * H, toe, 0.024 * H, M.boots);
  });

  // Robe: a cone from the waist to the ground.
  if (cfg.robe) {
    const top = add(pelvis, up, 0.15 * torsoL);
    const hem = [pelvis[0] + 0.03 * H * p.sway - 0.02 * H, 0.05 * H, 0];
    rig.limb(top, 0.1 * H * b, hem, 0.17 * H * b, cfg.robe);
    if (cfg.robeTrim) rig.limb(add(hem, [0, 0.012 * H, 0]), 0.172 * H * b, add(hem, [0, -0.004 * H, 0]), 0.175 * H * b, cfg.robeTrim);
  }

  // Cape behind the body.
  if (cfg.cape) {
    for (const dz of [-0.07, 0, 0.07]) {
      const s = 0.025 * H * p.sway;
      const pts = [add(neck, [-0.04 * H, -0.02 * H, dz * H]), add(pelvis, [-0.12 * H + s * 0.5, 0.05 * H, dz * H * 1.4]), [pelvis[0] - 0.17 * H + s, 0.1 * H, dz * H * 1.7]];
      rig.chain(pts, [0.06 * H, 0.07 * H, 0.08 * H], cfg.cape);
    }
  }

  // Torso.
  const torsoMat = M.torso;
  rig.sphere(pelvis, 0.085 * H * b, M.hips ?? torsoMat);
  if (cfg.thin) {
    // A rib cage and spine of bones.
    rig.limb(pelvis, 0.025 * H, neck, 0.022 * H, torsoMat);
    for (let k = 0; k < 4; k++) {
      const c = add(pelvis, up, (0.45 + k * 0.14) * torsoL);
      rig.limb(add(c, [0.05 * H, 0, -0.07 * H]), 0.014 * H, add(c, [0.07 * H, 0, 0.07 * H]), 0.014 * H, torsoMat);
      rig.limb(add(c, [-0.03 * H, 0.01 * H, -0.075 * H]), 0.013 * H, add(c, [0.05 * H, -0.01 * H, -0.07 * H]), 0.013 * H, torsoMat);
      rig.limb(add(c, [-0.03 * H, 0.01 * H, 0.075 * H]), 0.013 * H, add(c, [0.07 * H, -0.01 * H, 0.07 * H]), 0.013 * H, torsoMat);
    }
  } else {
    rig.limb(pelvis, 0.082 * H * b, chest, 0.095 * H * b, torsoMat);
    for (const dz of [-0.04, 0.04]) rig.sphere(add(chest, [0, 0, dz * H * b]), 0.098 * H * b, torsoMat);
    if (M.armor) {
      rig.sphere(add(chest, [0.012 * H, 0.005 * H, 0]), 0.104 * H * b, M.armor);
      rig.sphere(add(pelvis, up, 0.3 * torsoL), 0.09 * H * b, M.armor);
    }
    if (M.tabard) {
      rig.limb(add(chest, [0.07 * H * b, 0.02 * H, 0]), 0.06 * H * b, add(pelvis, [0.06 * H * b + 0.01 * H * p.sway, -0.17 * H, 0]), 0.055 * H * b, M.tabard);
      if (cfg.emblem) rig.sphere(add(chest, [0.1 * H * b, -0.01 * H, 0.01 * H]), 0.03 * H, cfg.emblem);
    }
    if (M.belt) rig.limb(add(pelvis, [0, 0.06 * H, -0.08 * H * b]), 0.026 * H, add(pelvis, [0.01 * H, 0.06 * H, 0.085 * H * b]), 0.026 * H, M.belt);
  }
  rig.limb(add(neck, up, -0.03 * H), 0.032 * H, head, 0.03 * H, cfg.thin ? torsoMat : sk);

  // Arms.
  const shoulders = [add(shoulderC, [0, 0, 0.11 * H * b]), add(shoulderC, [0, 0, -0.11 * H * b])];
  const wristAt = (side, [a, bb]) => add(add(shoulders[side], down(a), upperL), down(a + bb), foreL);
  const wk = cfg.weapon?.kind;
  if (wk === "crossbow") {
    // The near hand holds the stock at the waist, the far hand its front.
    const tN = wristAt(0, p.armN);
    p.armN = ik(shoulders[0], tN, upperL, foreL);
    const front = add(tN, dirW(p.w), 0.16 * H);
    p.armF = ik(shoulders[1], front, upperL, foreL);
  }
  const wrists = [];
  [p.armN, p.armF].forEach(([a, bb], side) => {
    const s = shoulders[side];
    const elbow = add(s, down(a), upperL);
    const wrist = add(elbow, down(a + bb), foreL);
    wrists.push(wrist);
    const lr = cfg.thin ? 0.5 : 1;
    rig.sphere(s, 0.045 * H * b * (cfg.thin ? 0.6 : 1), M.shoulders ?? torsoMat);
    rig.limb(s, 0.036 * H * b * lr, elbow, 0.03 * H * b * lr, M.arms);
    rig.limb(elbow, 0.03 * H * b * lr, wrist, 0.025 * H * b * lr, M.forearms ?? M.arms);
    rig.sphere(wrist, 0.03 * H * (cfg.claws ? 1.15 : 1), M.hands ?? sk);
    if (cfg.claws) for (const k of [-1, 0, 1]) rig.limb(wrist, 0.01 * H, add(wrist, add(down(a + bb + 0.25 * k), [0, 0, 0.012 * H * k]), 0.06 * H), 0.002 * H, "ivory");
    if (M.pauldrons) rig.sphere(add(s, [0, 0.015 * H, 0]), 0.06 * H * b, M.pauldrons);
  });

  // Head.
  drawHead(rig, cfg, head, headR, fwd, hup);

  // Gear.
  if (cfg.shield) drawShield(rig, cfg.shield, H, chest);
  if (cfg.weapon) drawWeapon(rig, cfg, wrists, H, p, t);
  if (cfg.falcon) drawFalcon(rig, add(wrists[1], [0, 0.02 * H, 0]), { scale: H / 220, wing: 0.15 + 0.05 * p.sway, dir: 1 });
}

function drawHead(rig, cfg, c, r, fwd, hup) {
  const h = cfg.head ?? { kind: "bare" };
  const sk = cfg.mats.skin ?? "skin";
  const at = (f, u, d = 0) => add(add(add(c, fwd, f * r), hup, u * r), [0, 0, d * r]);
  if (h.kind === "skull") {
    rig.sphere(c, r * 0.92, "bone");
    rig.limb(at(0.3, -0.55), r * 0.35, at(0.7, -0.6), r * 0.28, "bone");
    for (const d of [-0.45, 0.45]) rig.sphere(at(0.72, 0.05, d), r * 0.24, "darkSteel", -0.4);
  } else if (h.kind === "wolf") {
    rig.sphere(c, r * 1.1, h.mat);
    rig.limb(at(0.5, -0.15), r * 0.6, at(1.55, -0.45), r * 0.32, h.mat);
    rig.limb(at(0.6, -0.5), r * 0.35, at(1.4, -0.75), r * 0.2, h.mat);
    rig.sphere(at(1.6, -0.4), r * 0.16, "darkSteel");
    for (const d of [-0.5, 0.5]) rig.limb(at(-0.2, 0.7, d), r * 0.32, at(-0.45, 1.5, d * 1.1), r * 0.05, h.mat);
    for (const d of [-0.35, 0.35]) rig.sphere(at(0.75, 0.25, d), r * 0.12, h.eyes ?? "magma");
  } else {
    rig.sphere(c, r, sk);
    rig.sphere(at(0.95, -0.1), r * 0.24, sk);
    if (h.beard) rig.limb(at(0.55, -0.55), r * 0.55, at(0.4, -1.2), r * 0.3, h.beard);
    if (h.hair) rig.sphere(at(-0.18, 0.22), r * 0.96, h.hair);
  }
  const m = h.mat;
  switch (h.kind) {
    case "kettle":
      rig.sphere(at(-0.05, 0.28), r * 1.08, m);
      rig.disc(at(0, 0.36), hup, r * 1.6, r * 0.07, m);
      break;
    case "cap":
      rig.sphere(at(-0.1, 0.3), r * 1.04, m);
      break;
    case "helm":
      rig.sphere(at(0, 0.08), r * 1.16, m);
      rig.limb(at(1.0, 0.0, -0.55), r * 0.1, at(1.0, 0.0, 0.55), r * 0.1, "darkSteel", -0.3);
      break;
    case "hood":
      rig.sphere(at(-0.15, 0.15), r * 1.28, m);
      rig.limb(at(-0.7, 0), r * 0.9, at(-1.4, -1.3), r * 0.35, m);
      rig.sphere(at(-0.2, -1.3), r * 1.25, m);
      break;
    default:
      break;
  }
  if (h.crest) rig.limb(at(-0.6, 1.05), r * 0.16, at(0.7, 1.1), r * 0.12, h.crest);
  if (h.horns)
    for (const d of [-0.7, 0.7]) rig.chain([at(0.1, 0.55, d), at(-0.1, 1.2, d * 1.4), at(-0.6, 1.55, d * 1.5), at(-0.9, 1.3, d * 1.4)], [r * 0.22, r * 0.17, r * 0.1, r * 0.03], h.horns);
  if (h.antlers)
    for (const d of [-0.6, 0.6]) {
      const base = at(0, 0.9, d);
      const tip = at(-0.5, 2.6, d * 2.2);
      rig.limb(base, r * 0.12, tip, r * 0.04, h.antlers);
      for (const k of [0.35, 0.6, 0.85]) {
        const q = lerp3(base, tip, k);
        rig.limb(q, r * 0.07, add(q, [0.35 * r, 0.55 * r, d * 0.3 * r]), r * 0.02, h.antlers);
      }
    }
}

function drawShield(rig, s, H, chest) {
  const c = add(chest, [0.15 * H, -0.06 * H, -0.03 * H]);
  const n = norm([1, 0.05, 0.35]);
  if (s.kind === "round") {
    rig.disc(c, n, 0.13 * H, 0.012 * H, s.mat);
    rig.sphere(add(c, n, 0.02 * H), 0.03 * H, s.boss ?? "steel");
    if (s.rim) for (let k = 0; k < 14; k++) {
      const u = norm(cross(n, [0, 1, 0]));
      const v = cross(u, n);
      const a0 = (k / 14) * TAU;
      const a1 = ((k + 1) / 14) * TAU;
      const q0 = add(add(c, u, Math.cos(a0) * 0.13 * H), v, Math.sin(a0) * 0.13 * H);
      const q1 = add(add(c, u, Math.cos(a1) * 0.13 * H), v, Math.sin(a1) * 0.13 * H);
      rig.limb(add(q0, n, 0.01 * H), 0.012 * H, add(q1, n, 0.01 * H), 0.012 * H, s.rim);
    }
  } else {
    const u = norm(cross([0, 1, 0], n));
    const v = [0, 1, 0];
    const tall = s.kind === "tower";
    const poly = tall
      ? [
          [-0.12 * H, -0.2 * H],
          [0.12 * H, -0.2 * H],
          [0.12 * H, 0.2 * H],
          [-0.12 * H, 0.2 * H],
        ]
      : [
          [-0.11 * H, 0.12 * H],
          [0.11 * H, 0.12 * H],
          [0.1 * H, -0.02 * H],
          [0, -0.2 * H],
          [-0.1 * H, -0.02 * H],
        ];
    const cc = tall ? add(c, [0, -0.06 * H, 0]) : c;
    rig.prism(cc, u, v, n, poly, 0.012 * H, s.mat);
    if (s.rim) rig.prism(add(cc, n, -0.004 * H), u, v, n, poly.map(([a, bb]) => [a * 1.1, bb * 1.06]), 0.01 * H, s.rim);
    if (s.emblem) rig.sphere(add(cc, n, 0.012 * H), 0.04 * H, s.emblem);
  }
}

/** The weapon in the near hand (and the bow or crossbow across both). */
function drawWeapon(rig, cfg, wrists, H, p, t) {
  const wpn = cfg.weapon;
  const hand = add(wrists[0], [0, 0, 0.02 * H]);
  const d = dirW(p.w);
  const steel = wpn.metal ?? "steel";
  const wood = wpn.wood ?? "timber";
  switch (wpn.kind) {
    case "spear":
    case "halberd": {
      const len = wpn.len ?? 0.6;
      const tail = add(hand, d, -0.35 * H);
      const end = add(hand, d, len * H);
      rig.limb(tail, 0.012 * H, end, 0.012 * H, wood);
      rig.limb(end, 0.024 * H, add(end, d, 0.1 * H), 0.002 * H, steel);
      if (wpn.kind === "halberd") {
        const nrm = [-d[1], d[0], 0];
        rig.box(add(add(end, d, -0.03 * H), nrm, -0.04 * H), [0.035 * H, 0.05 * H, 0.006 * H], steel, 0, [d, nrm, [0, 0, 1]]);
      }
      break;
    }
    case "sword":
    case "dagger": {
      const blade = wpn.kind === "dagger" ? 0.14 : 0.3;
      rig.sphere(add(hand, d, -0.05 * H), 0.018 * H, wpn.hilt ?? steel);
      rig.limb(add(hand, d, -0.04 * H), 0.013 * H, add(hand, d, 0.035 * H), 0.013 * H, "leather");
      const g = add(hand, d, 0.04 * H);
      rig.limb(add(g, [0, 0, -0.055 * H]), 0.012 * H, add(g, [0, 0, 0.055 * H]), 0.012 * H, wpn.hilt ?? steel);
      rig.limb(g, 0.02 * H, add(g, d, blade * H), 0.004 * H, steel);
      break;
    }
    case "axe": {
      const end = add(hand, d, 0.3 * H);
      rig.limb(add(hand, d, -0.06 * H), 0.013 * H, end, 0.013 * H, wood);
      const nrm = [-d[1], d[0], 0];
      rig.box(add(add(end, d, -0.03 * H), nrm, -0.045 * H), [0.03 * H, 0.06 * H, 0.007 * H], steel, 0, [d, nrm, [0, 0, 1]]);
      if (wpn.double) rig.box(add(add(end, d, -0.03 * H), nrm, 0.045 * H), [0.03 * H, 0.05 * H, 0.007 * H], steel, 0, [d, nrm, [0, 0, 1]]);
      break;
    }
    case "staff": {
      const top = add(hand, d, 0.42 * H);
      rig.limb(add(hand, d, -0.42 * H), 0.012 * H, top, 0.014 * H, wood);
      const orb = add(top, d, 0.045 * H);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU;
        rig.limb(top, 0.01 * H, add(orb, [Math.cos(a) * 0.035 * H, 0.03 * H, Math.sin(a) * 0.035 * H]), 0.004 * H, wpn.claw ?? wood);
      }
      rig.sphere(orb, 0.035 * H, wpn.orb ?? "glowGreen", -0.1);
      break;
    }
    case "banner": {
      const top = add(hand, d, 0.72 * H);
      rig.limb(add(hand, d, -0.38 * H), 0.012 * H, top, 0.012 * H, wood);
      rig.sphere(add(top, d, 0.02 * H), 0.025 * H, wpn.finial ?? "gilt");
      for (let k = 0; k < 9; k++) {
        const f = k / 8;
        const wave = 0.022 * H * Math.sin(TAU * t + k * 0.8) * f;
        const x = top[0] - (0.02 + f * 0.3) * H;
        const y0 = top[1] - 0.03 * H + wave * 0.4;
        rig.limb([x, y0, top[2] + wave], 0.022 * H, [x, y0 - 0.22 * H + f * 0.04 * H, top[2] + wave], 0.022 * H, k % 4 === 2 && wpn.stripe ? wpn.stripe : wpn.cloth);
      }
      break;
    }
    case "bow": {
      // The bow in the far hand, the string drawn by the near hand.
      const grip = add(wrists[1], [0.01 * H, 0, 0.02 * H]);
      const Rb = 0.3 * H;
      const tips = [];
      const pts = [];
      for (let k = -4; k <= 4; k++) {
        const a = (k / 4) * 0.75;
        pts.push([grip[0] - Rb + Rb * Math.cos(a), grip[1] + Rb * Math.sin(a), grip[2]]);
      }
      tips.push(pts[0], pts[8]);
      rig.chain(pts, pts.map((_, i) => (i === 4 ? 0.014 : 0.01 - Math.abs(i - 4) * 0.0012) * H), wood);
      const nock = [grip[0] - 0.08 * H, grip[1], grip[2]];
      rig.limb(tips[0], 0.003 * H, nock, 0.003 * H, "linen");
      rig.limb(nock, 0.003 * H, tips[1], 0.003 * H, "linen");
      break;
    }
    case "crossbow": {
      const h0 = wrists[0];
      const dd = dirW(p.w);
      const front = add(h0, dd, 0.22 * H);
      rig.limb(add(h0, dd, -0.06 * H), 0.018 * H, front, 0.014 * H, wood);
      const prodC = add(front, dd, -0.015 * H);
      const span = 0.13;
      const bend = 0.04 * H * (1 - 0.6);
      const left = add(add(prodC, [0, 0, -span * H]), dd, -bend);
      const right = add(add(prodC, [0, 0, span * H]), dd, -bend);
      rig.chain([left, prodC, right], [0.007 * H, 0.014 * H, 0.007 * H], wpn.prod ?? steel);
      const nut = add(prodC, dd, -0.02 * H);
      rig.limb(left, 0.003 * H, nut, 0.003 * H, "linen");
      rig.limb(nut, 0.003 * H, right, 0.003 * H, "linen");
      rig.limb(nut, 0.006 * H, add(prodC, dd, 0.03 * H), 0.004 * H, "darkSteel");
      break;
    }
    case "sling": {
      const pouch = add(hand, [0, -0.17 * H, 0.01 * H]);
      rig.limb(hand, 0.004 * H, pouch, 0.004 * H, "leather");
      rig.limb(add(hand, [0, 0, 0.012 * H]), 0.004 * H, add(pouch, [0, 0, 0.012 * H]), 0.004 * H, "leather");
      rig.sphere(pouch, 0.02 * H, "leather");
      rig.sphere(add(pouch, [0, 0, 0.01 * H]), 0.018 * H, "stone");
      break;
    }
    default:
      break;
  }
}

/** A falcon: on the falconer's arm (wings folded) or flying (the projectile frame, wings spread). */
export function drawFalcon(rig, at, { scale = 1, wing = 0.15, dir = 1 } = {}) {
  const k = scale;
  const f = (x, y, z = 0) => add(at, [x * k * dir, y * k, z * k]);
  rig.limb(f(-14, 10), 8, f(10, 20), 10, "feather");
  rig.sphere(f(14, 28), 7.5, "feather", 0.05);
  rig.limb(f(18, 29), 3, f(24, 26), 1, "gilt");
  rig.limb(f(-12, 10), 6, f(-30, 4), 2, "feather", -0.05);
  rig.sphere(f(16, 30, 4), 1.6, "darkSteel");
  for (const s of [-1, 1]) {
    const lift = wing * 40;
    rig.chain([f(4, 22, s * 6), f(-6, 22 + lift * 0.6, s * (14 + lift * 0.3)), f(-20, 18 + lift, s * (18 + lift * 0.5))], [6, 5, 2], "feather", s < 0 ? -0.08 : 0);
  }
  rig.limb(f(2, 10), 1.5, f(2, 0), 1.2, "gilt");
}

// ---------------------------------------------------------------------------
// Quadrupeds (hounds, big cats, boars, bears)

function drawQuadruped(rig, cfg, breathe) {
  const L = cfg.length;
  const Hh = cfg.height;
  const fur = cfg.fur;
  const legL = 0.56 * Hh * (cfg.legScale ?? 1);
  const bodyY = legL + 0.16 * Hh;
  const bodyR = 0.2 * Hh * (cfg.girth ?? 1);
  const shoulder = [0.24 * L, bodyY + 0.04 * Hh + (cfg.hump ?? 0) * Hh, 0];
  const hip = [-0.24 * L, bodyY, 0];
  const bob = 0.006 * Hh * breathe;
  // Body: a smooth barrel from the haunches to the chest, with a rounded rump and chest.
  const rHip = bodyR * 0.98 * (1 + 0.01 * breathe);
  const rChest = bodyR * (1.06 + (cfg.chest ?? 0.1)) * (1 + 0.01 * breathe);
  const cHip = [hip[0] - 0.02 * L, hip[1] + bob, 0];
  const cChest = [shoulder[0] + 0.02 * L, shoulder[1] + bob, 0];
  const cMid = [lerp(cHip[0], cChest[0], 0.5), lerp(cHip[1], cChest[1], 0.5) + 0.02 * Hh, 0];
  const rump = cfg.rump ?? fur;
  rig.limb(cHip, rHip, cChest, rChest, fur);
  rig.sphere(cHip, rHip, rump);
  rig.sphere(cChest, rChest, fur);
  if (cfg.bristles) for (let k = 0; k < 7; k++) {
    const f = k / 6;
    const c = [lerp(hip[0], shoulder[0], f), lerp(hip[1], shoulder[1], f) + bodyR * 0.9 + bob, 0];
    rig.limb(c, 0.025 * Hh, add(c, [-0.04 * L, 0.08 * Hh, 0]), 0.004 * Hh, cfg.bristles);
  }

  // Legs.
  const legs = [
    [shoulder, 1],
    [shoulder, -1],
    [hip, 1],
    [hip, -1],
  ];
  legs.forEach(([root, side], i) => {
    const fore = i < 2;
    const th = fore ? -0.05 : 0.08;
    const kn = fore ? -0.15 : 0.45;
    const top = add(root, [fore ? 0.02 * L : -0.03 * L, -0.02 * Hh + bob, side * bodyR * 0.62]);
    const upper = legL * 0.52;
    const lower = legL * 0.5;
    const knee = add(top, down(th), upper);
    const paw = add(knee, down(th - kn), lower);
    const thick = cfg.legThick ?? 1;
    rig.limb(top, 0.085 * Hh * thick, knee, 0.055 * Hh * thick, fur, side < 0 ? -0.06 : 0);
    rig.limb(knee, 0.05 * Hh * thick, paw, 0.04 * Hh * thick, cfg.lowerLeg ?? fur, side < 0 ? -0.06 : 0);
    rig.sphere(add(paw, [0.02 * L, 0.01 * Hh, 0]), 0.05 * Hh * thick, cfg.paw ?? cfg.lowerLeg ?? fur, side < 0 ? -0.06 : 0);
    if (cfg.hooves) rig.sphere(add(paw, [0.02 * L, 0.005 * Hh, 0]), 0.035 * Hh * thick, "chitinDark");
    if (cfg.claws && fore) for (const dz of [-1, 0, 1]) rig.limb(add(paw, [0.03 * L, 0, dz * 0.02 * Hh]), 0.008 * Hh, add(paw, [0.07 * L, -0.01 * Hh, dz * 0.025 * Hh]), 0.002 * Hh, "ivory");
  });

  // Tail.
  if (cfg.tail) {
    const tw = 0.05 * Hh * breathe;
    const base = add(hip, [-0.06 * L, 0.04 * Hh + bob, 0]);
    const pts = [base, add(base, [-0.12 * L, -0.05 * Hh, tw]), add(base, [-0.22 * L, -0.2 * Hh, tw * 2]), add(base, [-0.26 * L, -0.38 * Hh * cfg.tail, tw * 2.5])];
    rig.chain(pts, [0.04 * Hh, 0.03 * Hh, 0.022 * Hh, 0.015 * Hh], fur);
    if (cfg.tailTuft) rig.sphere(pts[3], 0.045 * Hh, cfg.tailTuft);
  }

  // Neck and head.
  const neckBase = add(shoulder, [0.04 * L, 0.05 * Hh + bob, 0]);
  const hc = add(neckBase, cfg.headAt ?? [0.17 * L, 0.18 * Hh, 0]);
  rig.limb(neckBase, bodyR * 0.85, hc, bodyR * 0.55, cfg.neck ?? fur);
  drawBeastHead(rig, cfg, hc);
}

function drawBeastHead(rig, cfg, c) {
  const Hh = cfg.height;
  const r = 0.155 * Hh * (cfg.headScale ?? 1);
  const at = (x, y, z = 0) => add(c, [x * r, y * r, z * r]);
  const h = cfg.head ?? "dog";
  const fur = cfg.headFur ?? cfg.fur;
  rig.sphere(c, r, fur);
  if (h === "dog") {
    rig.limb(at(0.4, -0.1), r * 0.55, at(1.5, -0.45), r * 0.35, fur);
    rig.limb(at(0.45, -0.55), r * 0.35, at(1.35, -0.85), r * 0.2, fur);
    rig.sphere(at(1.55, -0.38), r * 0.17, "chitinDark");
    for (const d of [-0.5, 0.5]) rig.limb(at(-0.15, 0.6, d), r * 0.3, at(-0.35, 1.45, d * 1.2), r * 0.05, fur);
  } else if (h === "cat") {
    rig.limb(at(0.4, -0.2), r * 0.62, at(1.1, -0.45), r * 0.48, fur);
    rig.limb(at(0.4, -0.6), r * 0.38, at(1.0, -0.95), r * 0.28, fur);
    rig.sphere(at(1.25, -0.35), r * 0.17, "chitinDark");
    for (const d of [-0.6, 0.6]) rig.sphere(at(-0.1, 0.75, d), r * 0.28, fur);
    if (cfg.mane) {
      // A full mane: a ruff around the face running down the neck to the chest.
      rig.sphere(at(-0.45, 0.05), r * 1.3, cfg.mane);
      rig.limb(at(-0.6, -0.2), r * 1.25, at(-1.5, -1.2), r * 1.0, cfg.mane);
      for (let k = 0; k < 7; k++) {
        const a = -0.9 + (k / 6) * 2.6;
        rig.sphere(at(-0.25 - 0.15 * Math.abs(Math.sin(a)), Math.cos(a) * 1.05 - 0.1, Math.sin(a) * 1.05), r * 0.5, cfg.mane);
      }
    }
  } else if (h === "boar") {
    rig.limb(at(0.3, -0.1), r * 0.75, at(1.4, -0.5), r * 0.45, fur);
    rig.sphere(at(1.5, -0.5), r * 0.4, cfg.snout ?? "leather");
    for (const d of [-0.45, 0.45]) {
      const tl = cfg.tuskLen ?? 1;
      rig.chain([at(1.2, -0.7, d), at(1.5, -0.6 + 0.2 * tl, d * 1.3), at(1.6 - 0.2 * tl, -0.1 + 0.5 * tl, d * 1.4)], [r * 0.13, r * 0.09, r * 0.02], cfg.tusks ?? "ivory");
      rig.limb(at(-0.2, 0.55, d), r * 0.3, at(-0.3, 1.1, d * 1.5), r * 0.06, fur);
    }
  } else if (h === "bear") {
    rig.limb(at(0.4, -0.15), r * 0.6, at(1.25, -0.4), r * 0.4, fur);
    rig.sphere(at(1.3, -0.4), r * 0.2, "chitinDark");
    rig.limb(at(0.5, -0.55), r * 0.35, at(1.1, -0.8), r * 0.25, fur);
    for (const d of [-0.65, 0.65]) rig.sphere(at(-0.1, 0.75, d), r * 0.26, fur);
  }
  for (const d of [-0.45, 0.45]) rig.sphere(at(0.72, 0.2, d), r * 0.11, cfg.eyes ?? "darkSteel");
  if (cfg.collar) for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    rig.sphere(at(-0.9, Math.sin(a) * 0.75 - 0.4, Math.cos(a) * 0.75), r * 0.22, cfg.collar);
  }
}

// ---------------------------------------------------------------------------
// Swarm of flying insects

function drawSwarm(rig, cfg, t) {
  const rnd = mulberry32(cfg.seed);
  const n = cfg.count;
  const ph = TAU * t;
  const bees = [];
  for (let i = 0; i < n; i++) bees.push({ x: (rnd() - 0.5) * 120, y: 95 + (rnd() - 0.5) * 80, d: (rnd() - 0.5) * 90, ph: rnd() * TAU, s: 0.85 + rnd() * 0.3 });
  for (const b of bees) {
    const at = [b.x + 6 * Math.sin(ph + b.ph), b.y + 6 * Math.cos(ph + b.ph * 1.3), b.d];
    drawBee(rig, at, b.s, Math.sin(TAU * t * 4 + b.ph * 3), cfg);
  }
}

function drawBee(rig, c, s, flap, look) {
  const k = 1.15 * s;
  const at = (x, y, z = 0) => add(c, [x * k, y * k, z * k]);
  rig.sphere(at(0, 0), 6.5 * k, look.thorax ?? "chitinDark");
  rig.sphere(at(8, 1), 5 * k, look.thorax ?? "chitinDark");
  for (let j = 0; j < 3; j++) rig.sphere(at(-7 - j * 6, -2 - j * 2.5), (7 - j * 1.4) * k, j % 2 ? look.stripe ?? "chitinDark" : look.body ?? "chitin");
  rig.limb(at(-24, -9), 2 * k, at(-28, -12), 0.5 * k, "chitinDark");
  for (const sd of [-1, 1]) {
    const a = flap * 0.9;
    rig.limb(at(0, 5, sd * 2), 3.5 * k, at(-8, 13 + 9 * Math.cos(a), sd * (8 + 10 * Math.sin(a + 1))), 5.5 * k, "wing", sd < 0 ? -0.08 : 0.05);
  }
}

// ---------------------------------------------------------------------------
// Serpent (a great crested snake)

function drawSerpent(rig, cfg, t) {
  const L = cfg.length;
  const Hh = cfg.height;
  const ph = TAU * t;
  const wave = 0.4 * Math.sin(ph);
  // Spine from the tail tip (s = 0) to the head (s = 1).
  const pts = [];
  const radii = [];
  const M = 22;
  for (let i = 0; i <= M; i++) {
    const s = i / M;
    const x = lerp(-0.5 * L, 0.32 * L, s);
    let d = Math.sin(s * 7 - ph) * 0.07 * L * (1 - s) * (0.6 + 0.4 * Math.abs(wave)) - 0.05 * L * Math.sin(s * 3.2);
    const rr = Hh * (0.025 + 0.1 * Math.sin(Math.min(1, s * 1.25) * Math.PI * 0.9));
    let y = rr;
    if (s > 0.62) {
      const u = (s - 0.62) / 0.38;
      const raise = 0.55 * Hh * Math.sin(u * Math.PI * 0.55);
      y = rr + raise + Math.sin(ph * 1) * 0.02 * Hh * u;
      d *= 1 - u;
    }
    pts.push([x, y, d]);
    radii.push(rr * (cfg.girth ?? 1));
  }
  rig.chain(pts, radii, cfg.scale);
  // Belly plates and dorsal spines.
  for (let i = 2; i < M; i += 1) {
    const q = pts[i];
    if (cfg.belly) rig.sphere(add(q, [0, -radii[i] * 0.35, radii[i] * 0.45]), radii[i] * 0.62, cfg.belly);
    if (i % 2 === 0 && cfg.spines) rig.limb(add(q, [0, radii[i] * 0.85, 0]), radii[i] * 0.25, add(q, [-0.03 * L, radii[i] * 1.6, 0]), 1, cfg.spines);
  }
  // Head.
  const neck = pts[M];
  const dir = norm(sub(pts[M], pts[M - 2]));
  const hr = 0.1 * Hh * (cfg.headScale ?? 1);
  const head = add(neck, dir, hr * 0.6);
  const fwdH = norm([dir[0] + 0.6, dir[1] * 0.3 - 0.25, 0]);
  const at = (f, u, z = 0) => add(add(head, fwdH, f * hr), [-fwdH[1] * u * hr, fwdH[0] * u * hr, z * hr]);
  rig.sphere(head, hr, cfg.scale);
  rig.limb(at(0.3, 0.1), hr * 0.8, at(1.6, -0.1), hr * 0.45, cfg.scale);
  rig.limb(at(0.4, -0.45), hr * 0.5, at(1.5, -0.6), hr * 0.28, cfg.belly ?? cfg.scale);
  for (const z of [-0.55, 0.55]) rig.sphere(at(0.6, 0.45, z), hr * 0.18, cfg.eyes ?? "glowGreen", 0.1);
  if (cfg.frill) for (let k = -3; k <= 3; k++) {
    const a = k * 0.28;
    rig.limb(at(-0.4, 0.1, k * 0.15), hr * 0.12, at(-0.4 - 1.4 * Math.cos(a) * 0.5, 0.2 + 1.5 * Math.cos(a), k * 0.55), hr * 0.05, cfg.frill);
  }
}

// ---------------------------------------------------------------------------
// Designs

const HUMAN = (height, extra) => ({ height, ...extra });
const O = "orderCloth";
const F = "forestCloth";

/** Every creature of CREATURES with its body plan and design (our own). */
export const CREATURE_MODELS = {
  // Neutral prototypes.
  militia: { plan: "humanoid", size: 1, cfg: HUMAN(205, { mats: { torso: "linen", legs: "wool", boots: "leather", arms: "linen", belt: "leather", hips: "wool" }, head: { kind: "cap", mat: "leather", hair: "wool" }, weapon: { kind: "spear", attack: "thrust", rest: 1.25, len: 0.62 } }) },
  archer: { plan: "humanoid", size: 1, ranged: "bow", cfg: HUMAN(210, { ranged: "bow", mats: { torso: "mossCloth", legs: "wool", boots: "leather", arms: "leather", belt: "leather" }, head: { kind: "hood", mat: "mossCloth" }, weapon: { kind: "bow", attack: "swing", wood: "bark" }, idleArms: { armF: [0.25, 0.4] } }) },
  swordsman: { plan: "humanoid", size: 1, cfg: HUMAN(220, { bulk: 1.05, mats: { torso: "wool", armor: "steel", legs: "wool", shins: "steel", boots: "leather", arms: "steel", belt: "leather", hands: "leather" }, head: { kind: "kettle", mat: "steel" }, weapon: { kind: "sword", rest: 0.9 }, shield: { kind: "round", mat: "timber", rim: "steel" }, idleArms: { armF: [0.9, 0.7] } }) },
  bandit: { plan: "humanoid", size: 1, cfg: HUMAN(208, { mats: { torso: "leather", legs: "wool", boots: "leather", arms: "wool", belt: "crimsonCloth" }, head: { kind: "hood", mat: "crimsonCloth" }, cape: "wool", weapon: { kind: "dagger", attack: "thrust", rest: 0.3 } }) },
  cultist: { plan: "humanoid", size: 1, ranged: "staff", cfg: HUMAN(212, { ranged: "staff", mats: { torso: "violetCloth", legs: "violetCloth", boots: "wool", arms: "violetCloth" }, robe: "violetCloth", robeTrim: "wool", head: { kind: "hood", mat: "violetCloth" }, weapon: { kind: "staff", attack: "cast", rest: 1.45, orb: "arcane", wood: "stainedWood" } }) },
  sentinel: { plan: "humanoid", size: 1, cfg: HUMAN(228, { bulk: 1.3, headScale: 0.85, mats: { skin: "stone", torso: "stone", legs: "stone", boots: "stone", arms: "stone", hands: "stone", pauldrons: "cliff" }, head: { kind: "helm", mat: "cliff" }, weapon: { kind: "halberd", attack: "thrust", rest: 1.3, len: 0.55, wood: "cliff", metal: "cliff" } }) },
  marauder: { plan: "humanoid", size: 1, cfg: HUMAN(214, { bulk: 1.08, mats: { torso: "leather", legs: "wool", boots: "brownFur", arms: "skin", belt: "leather", shoulders: "brownFur" }, head: { kind: "helm", mat: "darkSteel", horns: "ivory", beard: "brownFur" }, cape: "brownFur", weapon: { kind: "axe", double: true, rest: 0.8 } }) },
  warden: { plan: "humanoid", size: 1, cfg: HUMAN(226, { bulk: 1.05, mats: { torso: "bark", legs: "bark", boots: "bark", arms: "bark", pauldrons: "foliage", hands: "skin" }, head: { kind: "bare", hair: "foliage", beard: "foliage" }, weapon: { kind: "staff", attack: "swing", rest: 1.45, orb: "glowGreen", wood: "bark", claw: "bark" } }) },
  boneWarrior: { plan: "humanoid", size: 1, cfg: HUMAN(200, { thin: true, mats: { skin: "bone", torso: "bone", legs: "bone", boots: "bone", arms: "bone", hands: "bone", hips: "bone" }, head: { kind: "skull" }, weapon: { kind: "sword", rest: 0.9, metal: "darkSteel" }, shield: { kind: "round", mat: "stainedWood", rim: "darkSteel" }, idleArms: { armF: [0.9, 0.7] } }) },

  // Order.
  slinger: { plan: "humanoid", size: 1, ranged: "sling", cfg: HUMAN(200, { ranged: "sling", mats: { torso: "linen", tabard: O, legs: "wool", boots: "leather", arms: "linen", belt: "leather" }, head: { kind: "bare", hair: "brownFur" }, weapon: { kind: "sling", attack: "swing", rest: 0 } }) },
  shieldbearer: { plan: "humanoid", size: 1, cfg: HUMAN(214, { bulk: 1.05, mats: { torso: "wool", tabard: O, legs: "wool", boots: "leather", arms: "wool", hands: "leather" }, head: { kind: "kettle", mat: "steel" }, weapon: { kind: "spear", attack: "thrust", rest: 1.2, len: 0.5 }, shield: { kind: "tower", mat: "timber", rim: "steel", emblem: O }, idleArms: { armF: [0.9, 0.7] } }) },
  wolfhound: { plan: "quadruped", size: 1, cfg: { length: 210, height: 140, fur: "greyFur", head: "dog", tail: 0.8, collar: "leather", attack: "bite", girth: 0.9 } },
  crossbowman: { plan: "humanoid", size: 1, ranged: "crossbow", cfg: HUMAN(222, { ranged: "crossbow", mats: { torso: "linen", tabard: O, legs: "wool", boots: "leather", arms: "linen", belt: "leather", hands: "leather" }, head: { kind: "kettle", mat: "steel" }, weapon: { kind: "crossbow", attack: "swing", rest: 0.05 }, idleArms: { armN: [0.6, 0.9], armF: [0.95, 0.6] } }) },
  standardBearer: { plan: "humanoid", size: 1, cfg: HUMAN(230, { bulk: 1.05, mats: { torso: "wool", armor: "steel", tabard: O, legs: "wool", shins: "steel", boots: "leather", arms: "steel", hands: "leather" }, head: { kind: "kettle", mat: "steel" }, weapon: { kind: "banner", attack: "bash", rest: 1.45, cloth: O, stripe: "linen" } }) },
  templar: { plan: "humanoid", size: 1, cfg: HUMAN(238, { bulk: 1.12, mats: { torso: "steel", armor: "steel", tabard: "linen", legs: "steel", boots: "steel", arms: "steel", hands: "steel", pauldrons: "steel" }, emblem: O, head: { kind: "helm", mat: "steel", crest: O }, weapon: { kind: "sword", rest: 0.9 }, shield: { kind: "kite", mat: "linen", rim: "steel", emblem: O }, idleArms: { armF: [0.9, 0.7] } }) },
  sunLion: { plan: "quadruped", size: 2, cfg: { length: 360, height: 200, fur: "tawnyFur", head: "cat", mane: "brownFur", tail: 1, tailTuft: "brownFur", attack: "swipe", headScale: 1.1, chest: 0.15, claws: true } },

  // Forest.
  hornetSwarm: { plan: "swarm", size: 1, flier: true, cfg: { seed: 11, count: 8 } },
  falconer: { plan: "humanoid", size: 1, ranged: "falcon", cfg: HUMAN(212, { ranged: "falcon", falcon: true, mats: { torso: F, legs: "wool", boots: "leather", arms: "leather", belt: "leather", hands: "leather" }, head: { kind: "hood", mat: F }, weapon: { kind: "dagger", attack: "thrust", rest: 0.3 }, idleArms: { armF: [1.3, 0.6] } }) },
  boar: { plan: "quadruped", size: 2, cfg: { length: 320, height: 165, hump: 0.04, headAt: [0.15 * 320, -0.02 * 165, 0], fur: "brownFur", head: "boar", tail: 0.4, bristles: "blackFur", attack: "gore", girth: 1.2, legScale: 0.8, hooves: true, headScale: 1.1, tuskLen: 0.8 } },
  brownBear: { plan: "quadruped", size: 2, cfg: { length: 330, height: 200, hump: 0.08, headAt: [0.15 * 330, 0.05 * 200, 0], fur: "brownFur", head: "bear", tail: 0.15, attack: "rear", girth: 1.3, legThick: 1.3, headScale: 1.1, claws: true } },
  druid: { plan: "humanoid", size: 1, ranged: "staff", cfg: HUMAN(226, { ranged: "staff", mats: { torso: F, legs: F, boots: "leather", arms: F }, robe: F, robeTrim: "mossCloth", head: { kind: "hood", mat: "mossCloth", beard: "linen", antlers: "bark" }, weapon: { kind: "staff", attack: "cast", rest: 1.45, orb: "glowGreen", wood: "bark", claw: "bark" } }) },
  werewolf: { plan: "humanoid", size: 1, cfg: HUMAN(236, { bulk: 1.15, claws: true, mats: { skin: "greyFur", torso: "greyFur", legs: "greyFur", boots: "greyFur", arms: "greyFur", hands: "greyFur", belt: "leather", hips: "leather" }, head: { kind: "wolf", mat: "greyFur", eyes: "magma" }, weapon: { kind: "none", attack: "claws" }, idleArms: { lean: 0.22, armN: [0.5, 0.6], armF: [0.4, 0.6] } }) },
  emeraldSerpent: { plan: "serpent", size: 2, cfg: { length: 400, height: 230, scale: "serpentScale", belly: "ivory", spines: "serpentScale", frill: F, eyes: "magma" } },
};

const PLANS = {
  humanoid: (rig, cfg, t) => drawHumanoid(rig, cfg, humanoidPose(cfg, t), t),
  quadruped: (rig, cfg, t) => drawQuadruped(rig, cfg, Math.sin(TAU * t)),
  swarm: drawSwarm,
  serpent: drawSerpent,
};

const YAW = { humanoid: 0.55, quadruped: 0.32, serpent: 0.3, swarm: 0.4 };

/** The scene of a creature in a pose (see the header). */
export function buildCreature(id, { t = 0, facing = "right", frame } = {}) {
  const model = CREATURE_MODELS[id];
  if (!model) throw new Error(`creatures: no model for ${id}`);
  const sc = new Scene(frame ?? battleFrame(model.size), FIGURE_MATERIALS);
  const rig = new Rig(sc, { facing, yaw: YAW[model.plan] });
  PLANS[model.plan](rig, model.cfg, t);
  return sc;
}

