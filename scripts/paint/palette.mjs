// Shared colours of the procedural painters: our own palette.
//
// Every value is an integer 0xRRGGBB; a ramp is an array of them, ordered dark
// to light as in the script it came from. A painter converts a ramp itself with
// `hex()` of lib.mjs (`MATERIALS.bark.map(hex)`). Ramps of different scripts
// are never merged, even when they describe the same material, so no painter's
// output changes. Later painters append new entries; the entries below never
// change.
//
// Exports
//   MATERIALS       ramps by material key:
//     from paint-nature.mjs (its MATERIALS[key].ramp; the material flags and
//     the foliage and fruit ramps stay in that script):
//       bark, stone, sandstone, stoneSnow, moss, cliff, turf, scree, snowcap,
//       dune, basalt, ash, magma, cave, crystal
//     from paint-terrain.mjs (the base ramp of each terrain function):
//       grassGround (grass() stops), dirtGround (dirt() stops),
//       sandGround (sand() stops), roughGround (rough() earth),
//       snowGround (snow() stops), swampGround (swamp() ground),
//       swampWater (swamp() water), waterGround (water() stops),
//       lavaCrust (lava() crust), subterraneanGround (subterranean() stone),
//       roadGround (road() stone)
//     from paint-ui.mjs:
//       stainedWood (its WOOD), gilt (its GOLD)
//   FACTION_COLORS  accent colour per faction key (order, forest); src/render/sprites.ts
//                   FACTION_COLORS repeats these values.
//   SCHOOL_COLORS   colour per magic school (air, earth, fire, water); src/render/sprites.ts
//                   SCHOOL_COLORS repeats these values.

export const MATERIALS = {
  // paint-nature.mjs
  bark: [0x1c120b, 0x3a2617, 0x5e3f25, 0x87603a, 0xa98256],
  stone: [0x1a1918, 0x353130, 0x57514c, 0x7f776d, 0xaba190, 0xd8cfbd],
  sandstone: [0x2a1209, 0x5a2a13, 0x8e4b24, 0xc07a42, 0xe2aa6e, 0xf6d6a2],
  stoneSnow: [0x3c4152, 0x565c70, 0x767c8e, 0x989caa, 0xbcbfc9, 0xdfe1e8],
  moss: [0x0e1a0c, 0x1f3417, 0x3a5526, 0x5e7a34, 0x8ea252],
  cliff: [0x1c1916, 0x3a332c, 0x5f554a, 0x877a69, 0xb1a28b, 0xd9ccb4],
  turf: [0x081505, 0x132f0c, 0x224d15, 0x386d20, 0x55902c, 0x86b347],
  scree: [0x241a10, 0x45341f, 0x6b5434, 0x927852, 0xb89f78, 0xdcc8a4],
  snowcap: [0x5d73a6, 0x8aa2d2, 0xbfd1f0, 0xe8f0fc, 0xffffff, 0xffffff],
  dune: [0x6e3f15, 0xa86a2c, 0xd39a4c, 0xebc072, 0xf8dd9c, 0xfff0c8],
  basalt: [0x0b0908, 0x1d1714, 0x332822, 0x4d3d32, 0x6c5848, 0x8c7764],
  ash: [0x161210, 0x2b2420, 0x463a33, 0x625249, 0x7e6c60, 0x9c8a7c],
  magma: [0x4a0800, 0x9a1a02, 0xe04a08, 0xff8a1a, 0xffd050, 0xfff4b0],
  cave: [0x15110f, 0x2c2420, 0x4a3d35, 0x6c5c50, 0x928070, 0xb6a592],
  crystal: [0x10183a, 0x22357a, 0x3f63c4, 0x6fa0f0, 0xb4d8ff, 0xffffff],
  // paint-terrain.mjs
  grassGround: [0x24561a, 0x347624, 0x4b942b, 0x6cae35],
  dirtGround: [0x55331a, 0x6f4524, 0x8a5a31, 0xa5713f],
  sandGround: [0xc88d3c, 0xdba651, 0xe8bf6c, 0xf3d690, 0xf9e7b2],
  roughGround: [0x6e5a40, 0x87704f, 0x9d8660, 0xae9870],
  snowGround: [0x7f9bd0, 0xaec5ec, 0xdde9fa, 0xffffff, 0xfffaf0],
  swampGround: [0x283e1f, 0x3a5527, 0x4f6c33, 0x637d3a],
  swampWater: [0x1b3533, 0x24463f, 0x2f5a50],
  waterGround: [0x164784, 0x1d5aa0, 0x2569b5, 0x3480cc, 0x6fb3e6],
  lavaCrust: [0x17110e, 0x271d18, 0x3a2c24, 0x4f3d31],
  subterraneanGround: [0x3a302a, 0x52453b, 0x6a5b4e, 0x806f60],
  roadGround: [0x8c7a60, 0xa89272, 0xbea886, 0xd2c09c],
  // paint-ui.mjs
  stainedWood: [0x120a06, 0x1f130b, 0x2d1c10, 0x3b2616, 0x4a311c],
  gilt: [0x1c1106, 0x3d280e, 0x684719, 0x93692d, 0xbd954d, 0xe2c784],
};

/** Accent colour of each faction (banners, badges). */
export const FACTION_COLORS = {
  order: 0xd8b04a,
  forest: 0x4f8f3a,
};

/** Colour of each magic school: saturated, to sit on the bright painted terrain. */
export const SCHOOL_COLORS = {
  air: 0x58c8f2,
  earth: 0xb8862c,
  fire: 0xf0461c,
  water: 0x2f6fe0,
};
