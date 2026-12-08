// Mounted heroes for the adventure map: a horse and its rider, dressed for the
// hero class after the class's people in heroes.mjs HERO_MODELS (their cloth,
// armour, headgear and gear), carrying a banner whose cloth is the light grey
// `pennant` a runtime tint turns into the owner's colour. Built from the
// creatures.mjs Rig primitives and lit by render3d.mjs `shade` from the top
// left; every direction is the model turned on the ground, never a mirrored
// image, so the light stays at the top left.
//
// Exports
//   DIRS               ["n", "ne", "e", "se", "s", "sw", "w", "nw"] (screen up is n).
//   DIR_YAW            the model's turn per direction (e = 0, s = +π/2 towards the viewer).
//   CLASS_RIDERS       one rider design per HERO_CLASSES id (marshal, chaplain, hunter,
//                      seer): { from (a HERO_MODELS id), horse, barding, torso, cloth,
//                      cape, head, headMat, plume, gear, gearMat }.
//   drawMounted(rig, classId, dir, t)
//                      the horse and rider of class `classId` facing `dir`, walking at
//                      phase t in [0, 1) (a trot: diagonal legs together), with the
//                      banner waving in step. Model units are internal px of a 256 px
//                      frame (the foot at the origin).
import { TAU } from "./lib.mjs";
import { Kit } from "./architecture.mjs";
import { HERO_MODELS } from "./heroes.mjs";

export const DIRS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];
export const DIR_YAW = { e: 0, se: Math.PI / 4, s: Math.PI / 2, sw: (3 * Math.PI) / 4, w: Math.PI, nw: (-3 * Math.PI) / 4, n: -Math.PI / 2, ne: -Math.PI / 4 };

/** A rider per class, dressed like the class's first hero of HERO_MODELS. */
function riderOf(classId, extra) {
  const id = Object.keys(HERO_MODELS).find((h) => HERO_MODELS[h].classId === classId);
  const c = HERO_MODELS[id].cfg;
  const torso = c.torso === "plate" ? c.plateMat ?? "steel" : c.torso === "leather" ? "leather" : c.cloth;
  return { from: id, torso, cloth: c.cloth, cape: c.cape ?? c.mantle ?? c.cloth, head: c.head, headMat: c.headMat ?? c.hair, hair: c.hair, plume: c.plume, gear: c.gear, gearMat: c.staffTop ?? c.orb ?? "steel", trim: c.trim ?? "gilt", ...extra };
}

export const CLASS_RIDERS = {
  marshal: riderOf("marshal", { horse: "horseGrey", barding: "orderCloth" }),
  chaplain: riderOf("chaplain", { horse: "ivory", barding: "orderCloth" }),
  hunter: riderOf("hunter", { horse: "horseBay", barding: "forestCloth" }),
  seer: riderOf("seer", { horse: "brownFur", barding: "mossCloth" }),
};

const S = 1.25;
const P = (x, y, d = 0) => [x * S, y * S, d * S];

/** The horse at gait phase t. */
function horse(rig, r, t) {
  const coat = r.horse;
  const bob = Math.sin(TAU * t * 2) * 2.5;
  const body = (x, y, d = 0) => P(x, y + bob, d);
  // Body: chest, barrel and quarters.
  rig.limb(body(-46, 92), 27 * S, body(40, 96), 28 * S, coat);
  rig.sphere(body(44, 98), 27 * S, coat);
  rig.sphere(body(-48, 96), 28 * S, coat);
  // Neck, head, ears, mane.
  rig.limb(body(52, 104), 17 * S, body(76, 146), 11 * S, coat);
  rig.limb(body(76, 150), 11 * S, body(102, 128), 7.5 * S, coat);
  for (const d of [-5, 5]) rig.limb(body(74, 158, d), 2.5 * S, body(72, 170, d), 1.2 * S, coat);
  for (let i = 0; i < 5; i++) rig.sphere(body(56 + i * 5, 112 + i * 9, 0), 7 * S, "blackFur");
  rig.sphere(body(101, 126, 4), 2 * S, "darkSteel");
  // Tail.
  const sway = Math.sin(TAU * t) * 6;
  rig.chain([body(-70, 104), body(-82, 80, sway * 0.5), body(-86, 52, sway)], [7 * S, 6 * S, 3 * S], "blackFur");
  // Saddle cloth and saddle.
  rig.box(body(-4, 112, 0), [24 * S, 3 * S, 30 * S], r.barding);
  rig.box(body(-4, 117, 0), [14 * S, 3 * S, 16 * S], "leather");
  // Legs: a trot, the diagonal pairs together.
  const legs = [
    [42, 10, 0],
    [42, -10, 0.5],
    [-46, 10, 0.5],
    [-46, -10, 0],
  ];
  for (const [x, d, ph] of legs) {
    const a = Math.sin(TAU * (t + ph)) * 0.42;
    const lift = Math.max(0, Math.cos(TAU * (t + ph))) * 0.7;
    const hip = body(x, 78, d);
    const knee = [hip[0] + Math.sin(a) * 32 * S, hip[1] - Math.cos(a) * 32 * S, hip[2]];
    const b = a - (x > 0 ? 1 : -1) * lift * 0.9;
    const hoof = [knee[0] + Math.sin(b) * 34 * S, Math.max(2, knee[1] - Math.cos(b) * 34 * S), knee[2]];
    rig.limb(hip, 9 * S, knee, 6 * S, coat);
    rig.limb(knee, 5 * S, hoof, 4 * S, coat);
    rig.sphere([hoof[0], hoof[1] + 1, hoof[2]], 4.5 * S, "darkSteel");
  }
  return bob;
}

/** The rider on the saddle, with the banner pole in the far hand. */
function rider(rig, r, t, bob) {
  const at = (x, y, d = 0) => P(x, y + bob, d);
  // Legs astride.
  for (const d of [-1, 1]) rig.chain([at(-4, 124, d * 12), at(12, 110, d * 26), at(8, 84, d * 26)], [8 * S, 6.5 * S, 5 * S], r.cloth === "linen" ? "wool" : r.cloth);
  for (const d of [-1, 1]) rig.sphere(at(10, 82, d * 26), 5 * S, "leather");
  // Cape behind.
  rig.limb(at(-8, 168, 0), 13 * S, at(-26, 124, 0), 17 * S, r.cape);
  // Torso and shoulders.
  rig.limb(at(-2, 126), 14 * S, at(2, 166), 13 * S, r.torso);
  for (const d of [-1, 1]) rig.sphere(at(1, 166, d * 12), 8.5 * S, r.torso === "steel" ? "steel" : r.cloth);
  rig.box(at(0, 132, 0), [12 * S, 2.5 * S, 13 * S], r.trim);
  // Head and headgear.
  rig.sphere(at(4, 184), 10 * S, "skin");
  if (r.head === "helm" || r.head === "kettle") {
    rig.sphere(at(3, 188), 11 * S, r.headMat ?? "steel");
    if (r.plume) rig.limb(at(0, 198), 3 * S, at(-12, 206), 2 * S, r.plume);
  } else if (r.head === "hood" || r.head === "wolfHood" || r.head === "furHat") {
    rig.sphere(at(1, 188), 11.5 * S, r.headMat ?? r.cloth);
    rig.limb(at(-6, 186), 9 * S, at(-12, 174), 7 * S, r.headMat ?? r.cloth);
  } else {
    rig.sphere(at(1, 189), 9.5 * S, r.hair ?? "brownFur");
    if (r.head === "circlet") rig.limb(at(-6, 192, -9), 1.5 * S, at(10, 192, 9), 1.5 * S, "gilt");
  }
  // Near arm: the reins, or the class's weapon.
  rig.chain([at(2, 162, 13), at(16, 144, 16), at(30, 138, 10)], [5 * S, 4.5 * S, 4 * S], r.torso === "steel" ? "steel" : r.cloth);
  if (r.gear === "sword" || r.gear === "shield") rig.limb(at(30, 138, 14), 2 * S, at(48, 172, 14), 1.4 * S, "steel");
  if (r.gear === "staff" || r.gear === "orb") {
    rig.limb(at(30, 112, 12), 2 * S, at(36, 186, 12), 2 * S, "stainedWood");
    rig.sphere(at(36, 190, 12), 5 * S, r.gearMat ?? "gilt");
  }
  if (r.gear === "spear") rig.limb(at(-10, 150, 14), 1.8 * S, at(70, 166, 14), 1.4 * S, "steel");
  // Far arm raises the banner pole.
  const hand = at(6, 168, -16);
  rig.chain([at(2, 164, -13), at(6, 152, -20), hand], [5 * S, 4.5 * S, 4 * S], r.torso === "steel" ? "steel" : r.cloth);
  const top = at(-2, 262, -18);
  rig.limb(at(10, 120, -18), 1.8 * S, top, 1.6 * S, "timber");
  rig.sphere([top[0], top[1] + 2 * S, top[2]], 2.6 * S, "gilt");
  // The banner trails behind the pole (towards −X) and waves in step with the walk.
  rig.at(top, { yaw: Math.PI }, () => new Kit(rig, S).cloth(top[0] / S, top[1] / S, top[2] / S, 44, 30, t, "pennant"));
}

/** The mounted hero of a class facing `dir` at walk phase t. */
export function drawMounted(rig, classId, dir, t) {
  const r = CLASS_RIDERS[classId];
  if (!r) throw new Error(`mounted: no rider for class ${classId}`);
  rig.at([0, 0, 0], { yaw: DIR_YAW[dir] }, () => {
    const bob = horse(rig, r, t);
    rider(rig, r, t, bob);
  });
}
