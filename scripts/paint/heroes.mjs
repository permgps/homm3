// Hero models: sixteen people of our own design, one per HEROES id
// (src/game/content/heroes.ts), dressed and equipped for their hero class and
// faction. The mounted figures of the map and the battlefield
// (paint/mounted.mjs, paint/battleHeroes.mjs) take the class's look from this
// table; the interface portraits are painted pictures (scripts/pack-art.mjs).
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
