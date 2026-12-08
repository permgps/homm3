// Adventure-map objects: one design per MAP_OBJECTS type
// (src/game/content/mapObjects.ts), a creature dwelling per (faction, tier),
// an artifact per artifact class, the treasure chest and the owner flag pole,
// built from the architecture.mjs kit. Our own designs.
//
// Units: 1 design unit = MAP_K internal px of a map frame (a map tile is 64
// world px = 128 output px = 256 internal px = 128 units); artifacts and the
// chest use SMALL_K. The origin is the
// bottom centre of the visit tile; objects stand behind it (negative D) and
// reach their entrance towards it.
//
// Exports
//   MAP_K, SMALL_K              internal px per design unit on the map (small things: SMALL_K).
//   OBJECT_DESIGNS              { <MAP_OBJECTS key>: { draw(b, t), loop?: frames } }:
//                               `t` is the loop phase in [0, 1) (0 for still objects);
//                               `loop` is the number of frames of its looping animation.
//   NEUTRAL_DWELLINGS           { 1, 2, 3: draw(b) } the dwellings of neutral creatures.
//   ARTIFACT_DESIGNS            { treasure, minor, major, relic: draw(b) } an artifact
//                               lying on the ground, by ArtifactDef.class.
//   drawChest(b)                a treasure chest.
//   drawFlagPole(b, t)          an owner's flag on a pole, the cloth in `pennant`.
import { TAU } from "./lib.mjs";

export const MAP_K = 2;
/** Small things (artifacts, the chest) are drawn larger than life so they read on a tile. */
export const SMALL_K = 3;

// ---------------------------------------------------------------------------
// Pieces

function hut(b, x, z, w, d, h, { wall = "plaster", roof = "thatch", roofH = h * 0.8, door = true, along = "x" } = {}) {
  b.box(x, 0, z, w, h, d, wall);
  b.gable(x, h, z, w + 10, roofH, d + 10, roof, along);
  if (door) b.door(x, 0, z + d / 2 + 1, 16, 26);
}

function plinth(b, z, w, d, mat = "stone") {
  b.box(0, 0, z, w, 6, d, mat);
  b.box(0, 6, z, w - 10, 5, d - 10, mat, 0.05);
}

/** A shrine: steps, four columns, a roof and an emblem in `glow` on the altar. */
function shrine(b, roof, glow, emblem) {
  plinth(b, -40, 120, 90);
  for (const [dx, dz] of [[-40, -70], [40, -70], [-40, -14], [40, -14]]) b.cyl(dx, 11, dz, 5, 66, "ivory", 10);
  b.box(0, 77, -42, 100, 8, 74, "ivory");
  b.hip(0, 85, -42, 108, 30, 82, roof);
  b.box(0, 11, -42, 26, 24, 20, "stone");
  emblem(b, glow);
}

const sword = (b, glow) => {
  b.rig.limb([0, 35 * b.k, -42 * b.k], 1.6 * b.k, [0, 66 * b.k, -42 * b.k], 1.2 * b.k, glow);
  b.box(0, 40, -42, 16, 3, 3, "gilt");
};
const shield = (b, glow) => b.rig.disc([0, 50 * b.k, -34 * b.k], [0, 0.2, 1], 13 * b.k, 1.5 * b.k, glow);
const orb = (b, glow) => b.rig.sphere([0, 46 * b.k, -42 * b.k], 10 * b.k, glow);
const book = (b, glow) => {
  b.box(-7, 35, -42, 13, 3, 18, glow, 0.1);
  b.box(7, 35, -42, 13, 3, 18, glow, -0.1);
  b.box(0, 36, -42, 2, 4, 18, "gilt");
};

// ---------------------------------------------------------------------------
// MAP_OBJECTS

export const OBJECT_DESIGNS = {
  windmill: {
    loop: 6,
    draw(b, t) {
      b.cyl(0, 0, -50, 40, 24, "stone", 16);
      b.cyl(0, 24, -50, 34, 70, "plaster", 16);
      b.cone(0, 94, -50, 42, 40, "thatch", 14);
      b.door(0, 0, -10, 16, 26);
      // Sails turn about the hub facing the viewer; four blades, so a quarter turn loops.
      const hub = [0, 104 * b.k, -10 * b.k];
      b.rig.sphere(hub, 6 * b.k, "timber");
      b.rig.at(hub, { pitch: (t * TAU) / 4 }, () => {
        for (let i = 0; i < 4; i++)
          b.rig.at(hub, { pitch: (i * TAU) / 4 }, () => {
            b.rig.box([hub[0], hub[1] + 42 * b.k, hub[2]], [1.6 * b.k, 42 * b.k, 1.6 * b.k], "timber");
            b.rig.box([hub[0] + 8 * b.k, hub[1] + 50 * b.k, hub[2]], [7 * b.k, 30 * b.k, 0.8 * b.k], "canvas");
          });
      });
      b.box(-56, 0, -10, 16, 16, 16, "canvas");
      b.box(-40, 0, 4, 12, 12, 12, "canvas", 0.08);
    },
  },
  waterWheel: {
    loop: 6,
    draw(b, t) {
      hut(b, -10, -60, 110, 70, 56, { wall: "plaster", roof: "terracotta" });
      b.box(70, 0, -40, 40, 4, 100, "stone");
      b.water(70, 4, -40, 32, 96, t, "water");
      // The wheel stands in the stream at the mill's side and turns about X; 8 paddles, so 1/8 turn loops.
      const axle = [70 * b.k, 34 * b.k, -40 * b.k];
      b.rig.limb([46 * b.k, 34 * b.k, -40 * b.k], 3 * b.k, [90 * b.k, 34 * b.k, -40 * b.k], 3 * b.k, "darkSteel");
      b.rig.at(axle, { roll: (t * TAU) / 8 }, () => {
        for (const dx of [-10, 10]) b.rig.disc([axle[0] + dx * b.k, axle[1], axle[2]], [1, 0, 0], 32 * b.k, 1.5 * b.k, "timber", 0, 20);
        for (let i = 0; i < 8; i++)
          b.rig.at(axle, { roll: (i * TAU) / 8 }, () => b.rig.box([axle[0], axle[1] + 30 * b.k, axle[2]], [12 * b.k, 5 * b.k, 1.2 * b.k], "timber"));
      });
    },
  },
  learningStone: {
    draw(b) {
      b.rock(0, -30, 40, 30, 60, 11, "cliff");
      for (const [y, x] of [[26, -12], [38, 4], [50, -6]]) b.box(x, y, -2, 18, 3, 2, "glowGreen");
      b.stones(0, -10, 50, 5, 12, "stone");
    },
  },
  treeOfKnowledge: {
    draw(b) {
      b.tree(0, 0, -30, 2.2, "foliage", 21);
      for (const [x, y, z] of [[-30, 90, -10], [24, 104, -4], [6, 120, -20], [-14, 70, 4]]) b.rig.sphere([x * b.k, y * b.k, z * b.k], 5 * b.k, "gilt");
      b.box(0, 0, 0, 60, 3, 40, "turf");
    },
  },
  arena: {
    draw(b) {
      const r = 72;
      b.cyl(0, 0, -50, r, 34, "plaster", 28);
      b.cyl(0, 34, -50, r + 3, 5, "stone", 28);
      b.cyl(0, 34, -50, r - 8, 1.5, "dune", 28);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        b.box(Math.cos(a) * r, 0, -50 + Math.sin(a) * r * 1, 10, 46, 10, "stone");
      }
      b.box(0, 0, -50 + r + 2, 26, 24, 4, "basalt");
      for (const s of [-1, 1]) b.flag(s * 50, 40, -50 + 40, 0, 30, 0);
    },
  },
  attackShrine: { draw: (b) => shrine(b, "terracotta", "steel", sword) },
  defenseShrine: { draw: (b) => shrine(b, "slate", "orderCloth", shield) },
  powerShrine: { draw: (b) => shrine(b, "terracotta", "magma", orb) },
  knowledgeShrine: { draw: (b) => shrine(b, "slate", "violetCloth", book) },
  witchHut: {
    draw(b) {
      for (const [dx, dz] of [[-30, -70], [30, -70], [-30, -20], [30, -20]]) b.box(dx, 0, dz, 6, 24, 6, "bark");
      hut(b, 0, -45, 80, 60, 40, { wall: "bark", roof: "thatch", roofH: 50, door: false });
      b.box(0, 24, -14, 16, 26, 2, "darkSteel");
      b.box(0, 0, -6, 12, 24, 4, "timber", -0.1);
      b.cyl(46, 0, 10, 12, 12, "darkSteel", 12);
      b.tree(-70, 0, -60, 1, "foliage", 31);
    },
  },
  spellShrine: {
    draw(b) {
      b.cyl(0, 0, -30, 46, 8, "stone", 20);
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i / 4) * Math.PI;
        b.box(Math.cos(a) * 40, 8, -30 + Math.sin(a) * 30, 10, 48 + (i % 2) * 10, 8, "ivory");
      }
      b.cone(0, 8, -30, 9, 50, "crystal", 6);
      b.rig.sphere([0, 64 * b.k, -30 * b.k], 7 * b.k, "arcane");
    },
  },
  manaWell: {
    loop: 4,
    draw(b, t) {
      b.cyl(0, 0, -30, 40, 22, "stone", 20);
      b.cyl(0, 20, -30, 43, 4, "slate", 20);
      b.water(0, 18, -30, 54, 54, t, "arcane");
      for (const s of [-1, 1]) b.box(s * 38, 22, -30, 6, 46, 6, "timber");
      b.box(0, 66, -30, 86, 5, 6, "timber");
      b.gable(0, 70, -30, 96, 20, 30, "slate", "x");
    },
  },
  stables: {
    draw(b) {
      hut(b, 0, -60, 150, 60, 44, { wall: "timber", roof: "thatch", roofH: 34, door: false });
      for (let i = 0; i < 3; i++) b.box(-48 + i * 48, 0, -29, 30, 30, 2, "darkSteel");
      b.palisade(-90, 10, 90, 10, 14, 3);
      b.box(60, 0, -10, 24, 10, 14, "dune");
    },
  },
  temple: {
    draw(b) {
      plinth(b, -50, 140, 110);
      b.box(0, 11, -60, 100, 64, 80, "plaster");
      b.gable(0, 75, -60, 110, 30, 90, "slate", "d");
      b.box(0, 11, -20, 40, 90, 30, "plaster");
      b.hip(0, 101, -20, 44, 34, 34, "slate");
      b.rig.sphere([0, 140 * b.k, -20 * b.k], 5 * b.k, "gilt");
      b.door(0, 11, -4, 18, 30, "stainedWood");
      b.windowsX(51, 40, -60, 7, 2, 16, 26);
    },
  },
  fountain: {
    loop: 4,
    draw(b, t) {
      b.cyl(0, 0, -30, 56, 14, "stone", 24);
      b.water(0, 12, -30, 76, 76, t, "water");
      b.cyl(0, 14, -30, 10, 36, "ivory", 12);
      b.cyl(0, 50, -30, 24, 5, "ivory", 16);
      b.water(0, 54, -30, 32, 32, t + 0.5, "water");
      b.cyl(0, 55, -30, 5, 14, "ivory", 10);
      // Falling water: drops round the upper bowl, moving down with the phase.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const y = 48 - ((t * 4 + i * 0.37) % 1) * 30;
        b.rig.sphere([Math.cos(a) * 24 * b.k, y * b.k, (-30 + Math.sin(a) * 24) * b.k], 2.6 * b.k, "water");
      }
    },
  },
  prison: {
    draw(b) {
      b.box(0, 0, -50, 120, 60, 80, "stone");
      b.battlements(0, 60, -50, 120, 80, 8, "stone");
      b.box(0, 0, -9, 34, 42, 3, "darkSteel");
      for (let i = 0; i < 5; i++) b.box(-12 + i * 6, 2, -7, 2, 38, 2, "steel");
      b.box(54, 0, -50, 28, 100, 28, "stone");
      b.hip(54, 100, -50, 34, 30, 34, "slate");
    },
  },
};

// ---------------------------------------------------------------------------
// Neutral dwellings, artifacts, chest, flag pole

export const NEUTRAL_DWELLINGS = {
  1: (b) => {
    hut(b, 0, -40, 100, 60, 40, { wall: "plaster", roof: "thatch" });
    b.palisade(-70, 0, 70, 0, 12, 3);
  },
  2: (b) => {
    for (const [dx, dz, s] of [[-30, -50, 1], [40, -60, 0.8]]) b.cone(dx, 0, dz, 36 * s, 60 * s, "canvas", 10);
    b.box(10, 0, -10, 10, 4, 10, "timber");
    b.stones(0, -20, 30, 4, 41, "stone");
  },
  3: (b) => {
    b.box(0, 0, -50, 60, 110, 60, "stone");
    b.battlements(0, 110, -50, 66, 66, 8, "stone");
    b.box(0, 0, -19, 18, 28, 3, "darkSteel");
    hut(b, 60, -30, 50, 40, 30, { wall: "plaster", roof: "terracotta", door: false });
  },
};

const pedestal = (b) => {
  b.cyl(0, 0, -6, 18, 6, "stone", 14);
  b.cyl(0, 6, -6, 12, 4, "stone", 14);
};

export const ARTIFACT_DESIGNS = {
  treasure: (b) => {
    pedestal(b);
    b.rig.limb([-8 * b.k, 12 * b.k, -6 * b.k], 7 * b.k, [8 * b.k, 13 * b.k, -6 * b.k], 7 * b.k, "leather");
    b.rig.sphere([0, 22 * b.k, -6 * b.k], 5 * b.k, "gilt");
  },
  minor: (b) => {
    pedestal(b);
    b.rig.limb([0, 10 * b.k, -6 * b.k], 1.6 * b.k, [0, 46 * b.k, -6 * b.k], 1.2 * b.k, "steel");
    b.box(0, 38, -6, 14, 3, 3, "gilt");
    b.rig.sphere([0, 47 * b.k, -6 * b.k], 2.4 * b.k, "gilt");
  },
  major: (b) => {
    pedestal(b);
    b.cyl(0, 10, -6, 11, 9, "gilt", 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      b.cone(Math.cos(a) * 10, 19, -6 + Math.sin(a) * 10, 3, 7, "gilt", 6);
    }
    b.rig.sphere([0, 16 * b.k, 4 * b.k], 2.5 * b.k, "crimsonCloth");
  },
  relic: (b) => {
    pedestal(b);
    b.cone(0, 10, -6, 7, 16, "stone", 8);
    b.rig.sphere([0, 32 * b.k, -6 * b.k], 9 * b.k, "arcane");
  },
};

export function drawChest(b) {
  b.box(0, 0, -8, 40, 20, 26, "timber");
  b.rig.cylinder([0, 20 * b.k, -8 * b.k], [1, 0, 0], 13 * b.k, 20 * b.k, "timber", 0, 14);
  for (const dx of [-14, 14]) {
    b.box(dx, 0, -8, 4, 20.5, 26.5, "gilt");
    b.rig.cylinder([dx * b.k, 20 * b.k, -8 * b.k], [1, 0, 0], 13.5 * b.k, 2 * b.k, "gilt", 0, 14);
  }
  b.box(0, 12, 5.5, 7, 9, 1.5, "gilt");
}

export function drawFlagPole(b, t) {
  b.flag(0, 0, 0, 0, 70, 0);
  b.cloth(0, 70, 0, 34, 22, t, "pennant");
}
