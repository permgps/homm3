// Hero models: sixteen people of our own design, one per HEROES id
// (src/game/content/heroes.ts), dressed and equipped for their hero class and
// faction. Built from the creatures.mjs Rig primitives (spheres, tapered limbs,
// convex solids) and lit by render3d.mjs `shade` from the top left; the
// portrait painter (scripts/paint-portraits.mjs) renders the bust, and the
// design table can dress a mounted figure the same way.
//
// Exports
//   HERO_MODELS        one entry per HEROES id: { faction, classId, cfg } — cfg
//                      { skin (tone offset), eyes (material), hair (material),
//                      hairStyle ("short" | "long" | "bun" | "braid" | "bald" |
//                      "wild"), beard ("none" | "full" | "long" | "short" |
//                      "moustache" | "goatee"), head (headgear: "none" | "helm" |
//                      "kettle" | "hood" | "circlet" | "furHat" | "wreath" |
//                      "wolfHood"), headMat, trim, torso ("plate" | "robe" |
//                      "leather" | "padded"), cloth, cape, mantle, amulet, gear
//                      ("sword" | "shield" | "crossbow" | "staff" | "spear" |
//                      "bow" | "orb" | "falcon" | "none"), age (0 young … 1 old),
//                      female }.
//   HERO_MATERIALS     the Scene materials of the heroes (creatures.mjs
//                      FIGURE_MATERIALS; colours from palette.mjs).
//   BUST_YAW, BUST_ELEV the portrait camera: a three-quarter view turned right.
//   buildHeroBust(id, frame) -> Scene
//                      head and shoulders of hero `id` in `frame` (192 output px
//                      portraits: the foot point at the bottom centre, model units
//                      are internal px of that frame).
import { FIGURE_MATERIALS, Rig, drawFalcon } from "./creatures.mjs";
import { Scene } from "./render3d.mjs";

export const BUST_YAW = 1.02;
export const BUST_ELEV = 0.1;
export const HERO_MATERIALS = FIGURE_MATERIALS;

const M = (faction, classId, cfg) => ({ faction, classId, cfg: { skin: 0, eyes: "darkSteel", hair: "brownFur", hairStyle: "short", beard: "none", head: "none", torso: "robe", cloth: "linen", gear: "none", age: 0.3, female: false, ...cfg } });
const O = "orderCloth";
const F = "forestCloth";

/** Our own sixteen heroes. */
export const HERO_MODELS = {
  orderMarshalVane: M("order", "marshal", { female: true, hair: "tawnyFur", hairStyle: "braid", eyes: "water", head: "helm", headMat: "steel", crest: "gilt", plume: O, torso: "plate", trim: "gilt", cloth: O, cape: O, gear: "sword", age: 0.25 }),
  orderChaplainCrane: M("order", "chaplain", { hair: "greyFur", hairStyle: "bald", beard: "short", beardMat: "greyFur", torso: "robe", cloth: "linen", trim: O, mantle: O, amulet: "gilt", gear: "staff", staffTop: "gilt", age: 0.7, skin: 0.04 }),
  orderMarshalBrand: M("order", "marshal", { hair: "blackFur", hairStyle: "short", beard: "full", beardMat: "blackFur", eyes: "darkSteel", torso: "plate", trim: "steel", cloth: O, gear: "shield", age: 0.35, skin: -0.06 }),
  orderMarshalHolt: M("order", "marshal", { female: true, hair: "brownFur", hairStyle: "bun", eyes: "serpentScale", head: "kettle", headMat: "steel", torso: "padded", cloth: "wool", trim: O, tabard: O, gear: "crossbow", age: 0.3 }),
  orderMarshalCole: M("order", "marshal", { hair: "ivory", hairStyle: "short", beard: "moustache", beardMat: "ivory", eyes: "water", torso: "plate", trim: "gilt", plateMat: "gilt", cloth: "crimsonCloth", cape: "crimsonCloth", gear: "sword", age: 0.95, skin: 0.03 }),
  orderChaplainLark: M("order", "chaplain", { female: true, hair: "tawnyFur", hairStyle: "long", eyes: "water", head: "hood", headMat: O, torso: "robe", cloth: "linen", trim: "gilt", gear: "orb", orb: "arcane", age: 0.1, skin: 0.05 }),
  orderChaplainReed: M("order", "chaplain", { hair: "brownFur", hairStyle: "wild", beard: "moustache", beardMat: "brownFur", torso: "robe", cloth: "violetCloth", trim: O, apron: "leather", goggles: true, gear: "orb", orb: "magma", age: 0.45, skin: -0.03 }),
  orderChaplainHale: M("order", "chaplain", { female: true, hair: "blackFur", hairStyle: "bun", eyes: "darkSteel", head: "circlet", headMat: "gilt", torso: "robe", cloth: O, trim: "gilt", amulet: "gilt", gear: "none", age: 0.4, skin: 0.02 }),
  forestHunterCrane: M("forest", "hunter", { hair: "brownFur", hairStyle: "short", beard: "short", beardMat: "brownFur", torso: "leather", cloth: F, mantle: "brownFur", amulet: "ivory", gear: "spear", age: 0.4, skin: -0.04 }),
  forestSeerVane: M("forest", "seer", { hair: "greyFur", hairStyle: "long", beard: "long", beardMat: "greyFur", eyes: "water", head: "hood", headMat: "mossCloth", torso: "robe", cloth: "mossCloth", trim: F, amulet: "crystal", gear: "staff", staffTop: "crystal", age: 0.85 }),
  forestHunterThorn: M("forest", "hunter", { female: true, hair: "brownFur", hairStyle: "braid", eyes: "serpentScale", head: "hood", headMat: F, torso: "leather", cloth: F, mantle: "feather", gear: "falcon", age: 0.2, skin: 0.02 }),
  forestHunterFen: M("forest", "hunter", { hair: "blackFur", hairStyle: "wild", beard: "short", beardMat: "blackFur", eyes: "magma", head: "wolfHood", headMat: "greyFur", torso: "leather", cloth: "leather", mantle: "greyFur", gear: "none", age: 0.35, skin: -0.08 }),
  forestHunterBriar: M("forest", "hunter", { female: true, hair: "tawnyFur", hairStyle: "long", eyes: "serpentScale", head: "hood", headMat: "mossCloth", torso: "leather", cloth: F, gear: "bow", age: 0.25, skin: 0.03 }),
  forestSeerMoss: M("forest", "seer", { hair: "ivory", hairStyle: "long", beard: "long", beardMat: "ivory", eyes: "water", head: "furHat", headMat: "greyFur", torso: "robe", cloth: F, trim: "greyFur", mantle: "greyFur", gear: "staff", staffTop: "crystal", age: 1 }),
  forestSeerRowan: M("forest", "seer", { female: true, hair: "blackFur", hairStyle: "wild", eyes: "water", head: "circlet", headMat: "gilt", gem: "arcane", torso: "robe", cloth: F, trim: "gilt", gear: "orb", orb: "arcane", age: 0.3, skin: 0.01 }),
  forestSeerWren: M("forest", "seer", { hair: "brownFur", hairStyle: "short", beard: "goatee", beardMat: "brownFur", head: "wreath", headMat: "foliage", torso: "robe", cloth: "linen", trim: F, amulet: "glowGreen", gear: "staff", staffTop: "glowGreen", age: 0.5, skin: 0.02 }),
};

// Bust geometry, internal px of a 192 px portrait (384 internal).
const HEAD = [0, 250, 0];
const HR = 66;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const at = (x, y, d = 0) => add(HEAD, [x * HR, y * HR, d * HR]);

function drawTorso(rig, c) {
  const female = c.female ? 0.9 : 1;
  const main = c.torso === "plate" ? c.plateMat ?? "steel" : c.torso === "leather" ? "leather" : c.torso === "padded" ? c.cloth : c.cloth;
  // Chest and shoulders.
  rig.limb([0, -70, 0], 104 * female, [0, 70, 0], 92 * female, main);
  for (const d of [-1, 1]) rig.sphere([-6, 56, d * 44 * female], 86 * female, main);
  if (c.cape) {
    for (const d of [-1, 0, 1]) rig.limb([-70, 130, d * 80], 46, [-110, -80, d * 130], 60, c.cape);
  }
  if (c.torso === "plate") {
    // Breastplate ridge, gorget and pauldrons.
    rig.limb([-10, 118, 0], 58, [0, 140, 0], 50, c.trim ?? main);
    for (const d of [-1, 1]) {
      rig.sphere([-14, 100, d * 100 * female], 52, main, 0.04);
      rig.limb([-14, 74, d * 106 * female], 50, [-8, 60, d * 112 * female], 47, c.trim ?? main, -0.04);
    }
  } else if (c.torso === "robe") {
    // A collar of trim down the front.
    rig.limb([-6, 136, 0], 48, [0, 120, 0], 52, c.trim ?? c.cloth);
  } else if (c.torso === "padded") {
    for (let k = 0; k < 4; k++) rig.limb([80, -40 + k * 34, -50], 7, [84, -40 + k * 34, 50], 7, c.cloth, -0.12);
    rig.limb([-6, 134, 0], 48, [0, 120, 0], 50, c.cloth);
  } else {
    // Leather jerkin: laces and a belt-like strap across.
    rig.limb([-6, 134, 0], 46, [0, 120, 0], 50, c.cloth);
  }
  if (c.tabard) rig.limb([82 * female, 90, 0], 40, [94 * female, -70, 0], 44, c.tabard);
  if (c.apron) rig.limb([86, 40, 0], 44, [96, -70, 0], 50, c.apron);
  if (c.mantle) {
    for (const d of [-1, 1]) rig.sphere([-20, 108, d * 82 * female], 56, c.mantle, -0.02);
    rig.limb([-30, 128, -60], 48, [-30, 128, 60], 48, c.mantle);
  }
  if (c.amulet) {
    rig.limb([60, 140, -26], 3, [92, 80, 0], 3, "gilt");
    rig.limb([60, 140, 26], 3, [92, 80, 0], 3, "gilt");
    rig.sphere([95, 72, 0], 14, c.amulet);
  }
}

function drawGear(rig, c) {
  switch (c.gear) {
    case "sword":
      // The hilt over the far shoulder.
      rig.limb([-40, 120, -110], 7, [-58, 210, -120], 7, "leather");
      rig.limb([-36, 118, -150], 8, [-44, 116, -70], 8, "gilt");
      rig.sphere([-62, 222, -122], 12, "gilt");
      break;
    case "shield":
      rig.disc([-60, 40, -150], [-0.3, 0.1, -1], 130, 10, "timber");
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        rig.sphere([-60 + Math.cos(a) * 20, 40 + Math.sin(a) * 124, -150 + Math.cos(a) * 120], 12, "steel");
      }
      break;
    case "crossbow":
      rig.limb([-70, 40, -120], 10, [-40, 240, -150], 9, "timber");
      rig.limb([-58, 196, -200], 5, [-26, 196, -100], 5, "darkSteel");
      break;
    case "staff": {
      rig.limb([10, -80, 170], 9, [20, 330, 176], 8, "stainedWood");
      rig.sphere([20, 348, 176], 20, c.staffTop ?? "gilt");
      break;
    }
    case "spear":
      rig.limb([-60, -60, -140], 8, [-20, 330, -130], 7, "timber");
      rig.prism([-16, 356, -130], [1, 0, 0], [0, 1, 0], [0, 0, 1], [[-12, -26], [12, -26], [0, 34]], 3, "steel");
      break;
    case "bow":
      rig.chain([[-70, -40, -140], [-90, 120, -150], [-70, 300, -140]], [7, 9, 7], "bark");
      rig.limb([-70, -40, -136], 1.5, [-70, 300, -136], 1.5, "linen");
      break;
    case "orb":
      rig.sphere([70, 30, 130], 28, c.orb ?? "arcane");
      break;
    case "falcon":
      drawFalcon(rig, [-20, 150, -110], { scale: 2.6, wing: 0.1, dir: 1 });
      break;
    default:
      break;
  }
}

function drawHair(rig, c, behind) {
  const h = c.hair;
  if (behind) {
    if (c.hairStyle === "long" || c.hairStyle === "braid" || c.hairStyle === "wild") {
      for (const d of [-1, 1]) rig.chain([at(-0.25, 0.2, d * 0.8), at(-0.5, -0.8, d * 0.95), at(-0.6, -1.6, d * 1.0)], [HR * 0.45, HR * 0.42, HR * 0.3], h);
    }
    if (c.hairStyle === "braid") rig.chain([at(-0.3, -0.5, -0.95), at(0.1, -1.4, -1.15), at(0.3, -2.1, -1.2)], [HR * 0.22, HR * 0.2, HR * 0.14], h, -0.05);
    return;
  }
  switch (c.hairStyle) {
    case "bald":
      rig.sphere(at(-0.5, -0.05), HR * 0.7, h, -0.05);
      break;
    case "bun":
      rig.sphere(at(-0.18, 0.18), HR * 1.02, h);
      rig.sphere(at(-0.9, 0.55), HR * 0.42, h);
      break;
    case "wild":
      rig.sphere(at(-0.14, 0.22), HR * 1.04, h);
      for (let k = 0; k < 7; k++) {
        const a = -1.2 + k * 0.4;
        rig.sphere(at(-0.3 + 0.35 * Math.cos(a), 0.55 + 0.45 * Math.sin(k), 0.75 * Math.sin(a)), HR * 0.36, h, (k % 2) * 0.05);
      }
      break;
    default:
      rig.sphere(at(-0.16, 0.2), HR * 1.01, h);
      break;
  }
}

function drawBeard(rig, c) {
  const b = c.beardMat ?? c.hair;
  switch (c.beard) {
    case "full":
      rig.sphere(at(0.42, -0.6), HR * 0.68, b);
      rig.limb(at(0.5, -0.8), HR * 0.5, at(0.62, -1.25), HR * 0.32, b);
      break;
    case "long":
      rig.sphere(at(0.45, -0.6), HR * 0.64, b);
      rig.chain([at(0.55, -0.9), at(0.7, -1.6), at(0.8, -2.2)], [HR * 0.5, HR * 0.38, HR * 0.16], b);
      break;
    case "short":
      rig.sphere(at(0.48, -0.55), HR * 0.6, b, -0.08);
      break;
    case "goatee":
      rig.limb(at(0.86, -0.6), HR * 0.2, at(0.9, -0.95), HR * 0.12, b);
      rig.limb(at(0.98, -0.25, -0.3), HR * 0.08, at(0.98, -0.25, 0.3), HR * 0.08, b);
      break;
    case "moustache":
      for (const d of [-1, 1]) rig.chain([at(1.0, -0.28, 0), at(0.95, -0.36, d * 0.3), at(0.85, -0.6, d * 0.45)], [HR * 0.1, HR * 0.11, HR * 0.05], b);
      break;
    default:
      break;
  }
}

function drawFace(rig, c) {
  const tone = c.skin;
  // Skull, jaw and cheeks.
  rig.sphere(HEAD, HR, "skin", tone);
  rig.sphere(at(0.28, -0.42), HR * 0.74 * (c.female ? 0.92 : 1), "skin", tone);
  for (const d of [-1, 1]) rig.sphere(at(0.5, -0.1, d * 0.42), HR * 0.42, "skin", tone + 0.02);
  // Ears.
  for (const d of [-1, 1]) rig.sphere(at(-0.08, 0.02, d * 0.98), HR * 0.22, "skin", tone - 0.04);
  // Nose.
  rig.limb(at(0.86, 0.12), HR * 0.12, at(1.06, -0.18), HR * 0.17, "skin", tone);
  // Eyes in their sockets, lids and brows.
  for (const d of [-1, 1]) {
    const e = at(0.8, 0.1, d * 0.38);
    rig.sphere(e, HR * 0.17, "ivory", 0.1);
    rig.sphere(add(e, [HR * 0.1, 0, 0]), HR * 0.1, c.eyes);
    rig.sphere(add(e, [HR * 0.15, 0, 0]), HR * 0.045, "darkSteel", -0.4);
    rig.limb(add(e, [HR * 0.02, HR * 0.12, -HR * 0.16]), HR * 0.08, add(e, [HR * 0.02, HR * 0.12, HR * 0.16]), HR * 0.08, "skin", tone - 0.06);
    const brow = c.hairStyle === "bald" ? c.beardMat ?? c.hair : c.hair;
    rig.limb(add(e, [HR * 0.06, HR * 0.27, -d * HR * 0.08]), HR * (c.female ? 0.045 : 0.07), add(e, [-HR * 0.02, HR * (0.3 - 0.06 * c.age), d * HR * 0.24]), HR * 0.05, brow, -0.05);
  }
  // Mouth.
  rig.limb(at(0.9, -0.45, -0.22), HR * 0.05, at(0.9, -0.45, 0.22), HR * 0.05, "skin", tone - 0.32);
  if (c.female) rig.limb(at(0.88, -0.52, -0.16), HR * 0.06, at(0.88, -0.52, 0.16), HR * 0.06, "crimsonCloth", 0.15);
  // Age: furrows on the brow.
  if (c.age > 0.6) for (const y of [0.5, 0.62]) rig.limb(at(0.78, y, -0.3), HR * 0.025, at(0.78, y, 0.3), HR * 0.025, "skin", tone - 0.25);
  if (c.goggles) for (const d of [-1, 1]) rig.disc(at(0.62, 0.72, d * 0.34), [0.6, 0.6, 0.2], HR * 0.2, HR * 0.06, "gilt");
}

function drawHeadgear(rig, c) {
  const m = c.headMat;
  switch (c.head) {
    case "helm":
      rig.sphere(at(-0.22, 0.32), HR * 1.12, m);
      for (const d of [-1, 1]) rig.limb(at(0.1, 0.1, d * 0.98), HR * 0.16, at(0.42, -0.62, d * 0.86), HR * 0.12, m);
      rig.limb(at(0.6, 0.66, -0.7), HR * 0.1, at(0.6, 0.66, 0.7), HR * 0.1, c.crest ?? m);
      if (c.crest) rig.limb(at(-0.9, 1.06), HR * 0.12, at(0.5, 1.18), HR * 0.1, c.crest);
      if (c.plume) rig.chain([at(-0.2, 1.2), at(-0.8, 1.75), at(-1.6, 1.6), at(-2.1, 0.9)], [HR * 0.16, HR * 0.3, HR * 0.24, HR * 0.08], c.plume);
      break;
    case "kettle":
      rig.sphere(at(-0.14, 0.42), HR * 1.05, m);
      rig.disc(at(-0.1, 0.48), [0.08, 1, 0], HR * 1.6, HR * 0.07, m);
      break;
    case "hood":
      rig.sphere(at(-0.3, 0.18), HR * 1.3, m);
      for (const d of [-1, 1]) rig.limb(at(-0.1, 0.1, d * 1.0), HR * 0.34, at(-0.2, -1.4, d * 1.4), HR * 0.5, m);
      rig.limb(at(-0.7, -0.6), HR * 0.9, at(-0.9, -1.6), HR * 1.1, m);
      break;
    case "circlet":
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        rig.sphere(at(Math.cos(a) * 0.98 - 0.05, 0.5 + 0.1 * Math.cos(a), Math.sin(a) * 1.0), HR * 0.1, m);
      }
      rig.sphere(at(0.96, 0.62), HR * 0.16, c.gem ?? "crystal");
      break;
    case "furHat":
      rig.limb(at(-0.1, 0.55), HR * 1.08, at(-0.14, 1.05), HR * 1.0, m);
      rig.limb(at(-0.1, 0.5), HR * 1.12, at(-0.1, 0.62), HR * 1.12, m, -0.1);
      break;
    case "wreath":
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        rig.sphere(at(Math.cos(a) * 0.96 - 0.12, 0.62 + 0.08 * Math.sin(a * 3), Math.sin(a) * 0.98), HR * (0.16 + 0.05 * (k % 3)), m);
      }
      break;
    case "wolfHood":
      rig.sphere(at(-0.32, 0.26), HR * 1.28, m);
      rig.limb(at(0.0, 0.95), HR * 0.5, at(0.8, 0.75), HR * 0.3, m, 0.04);
      for (const d of [-1, 1]) rig.limb(at(-0.5, 1.0, d * 0.6), HR * 0.3, at(-0.7, 1.65, d * 0.7), HR * 0.04, m);
      for (const d of [-1, 1]) rig.limb(at(-0.1, 0.1, d * 1.0), HR * 0.36, at(-0.3, -1.5, d * 1.45), HR * 0.5, m);
      break;
    default:
      break;
  }
}

/** The bust of a hero (see the header). */
export function buildHeroBust(id, frame) {
  const model = HERO_MODELS[id];
  if (!model) throw new Error(`heroes: no model for ${id}`);
  const c = model.cfg;
  const sc = new Scene(frame, HERO_MATERIALS);
  const rig = new Rig(sc, { facing: "right", yaw: BUST_YAW, elev: BUST_ELEV });
  rig.clip = false;
  drawHair(rig, c, true);
  drawTorso(rig, c);
  // Neck.
  rig.limb([10, 120, 0], HR * 0.5, at(0.05, -0.55), HR * 0.46, "skin", c.skin - 0.04);
  drawFace(rig, c);
  drawHair(rig, c, false);
  drawBeard(rig, c);
  drawHeadgear(rig, c);
  drawGear(rig, c);
  return sc;
}
