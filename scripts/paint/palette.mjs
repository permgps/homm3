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
//     appended for paint-creatures.mjs (battle figures, war machines, siege pieces):
//       steel, darkSteel, leather, linen, wool, crimsonCloth, violetCloth, skin,
//       bone, ivory, greyFur, brownFur, tawnyFur, blackFur, chitin, chitinDark,
//       royalChitin, wing, feather, serpentScale, jadeScale, timber, canvas, mist,
//       glowGreen, arcane
//     appended for paint-portraits.mjs and paint-icons-game.mjs (gems, parchment):
//       amber, ruby, emerald, parchment
//     appended for paint-town.mjs, paint-heroes.mjs and paint-map-objects.mjs
//     (buildings, horses, owner flags; paint/architecture.mjs):
//       plaster, terracotta, slate, thatch, glass, horseBay, horseGrey, pennant
//   FACTION_COLORS  accent colour per faction key (order, forest); src/render/sprites.ts
//                   FACTION_COLORS repeats these values.
//   SCHOOL_COLORS   colour per magic school (air, earth, fire, water); src/render/sprites.ts
//                   SCHOOL_COLORS repeats these values.
//   PREVIEW_TINTS   two sample player colours (blue, red) that the --preview sheets of
//                   paint-heroes.mjs and paint-map-objects.mjs tint the owner-flag layers
//                   with; the atlases themselves keep the neutral `pennant` grey.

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
  // paint-creatures.mjs
  steel: [0x15181c, 0x2e343b, 0x4f5862, 0x7c8691, 0xadb6bf, 0xe2e8ee],
  darkSteel: [0x0d0e11, 0x1d2026, 0x30353d, 0x4c535d, 0x737b86, 0xa3abb5],
  leather: [0x1d0f07, 0x3a2112, 0x5c371e, 0x80542f, 0xa67748, 0xc99c6c],
  linen: [0x3a3226, 0x675a45, 0x958569, 0xbfb092, 0xe0d4b8, 0xf6eedd],
  wool: [0x17130f, 0x2d2620, 0x473d33, 0x645849, 0x847662, 0xa69683],
  crimsonCloth: [0x1e0506, 0x45090d, 0x781319, 0xa82a2a, 0xd0504a, 0xee8a7c],
  violetCloth: [0x130a1c, 0x2a1640, 0x452566, 0x663a8c, 0x8c5ab2, 0xb88fd4],
  skin: [0x2a140b, 0x5a2f1c, 0x8e5536, 0xbb7f57, 0xdcaa82, 0xf3d2b1],
  bone: [0x2c2619, 0x58503b, 0x88806a, 0xb5ad94, 0xd9d2bb, 0xf4efdf],
  ivory: [0x3e3424, 0x75664a, 0xab9a77, 0xd6c8a6, 0xf1e8d2, 0xfffbf0],
  greyFur: [0x141414, 0x2c2b29, 0x4b4945, 0x6f6b64, 0x989389, 0xc6c1b5],
  brownFur: [0x140b06, 0x2e1a0d, 0x4d2e17, 0x6f4724, 0x936638, 0xb88b58],
  tawnyFur: [0x2a1606, 0x5a3410, 0x8e5c1e, 0xc08a34, 0xe2b45a, 0xf6dc98],
  blackFur: [0x070707, 0x141312, 0x24211e, 0x37332e, 0x4e4943, 0x6b655c],
  chitin: [0x2a1702, 0x6a3f04, 0xb07008, 0xe0a414, 0xf6cf48, 0xfff09a],
  chitinDark: [0x060504, 0x141109, 0x262013, 0x3a311d, 0x524629, 0x6e6038],
  royalChitin: [0x1a0612, 0x420f2c, 0x761b48, 0xa8306a, 0xd25c92, 0xf29cc0],
  wing: [0x3a4450, 0x66727e, 0x95a1ad, 0xbfc9d2, 0xe0e7ee, 0xf8fbfd],
  feather: [0x1a1209, 0x3a2914, 0x5e4524, 0x856539, 0xab8955, 0xd2b384],
  serpentScale: [0x03140b, 0x0a3018, 0x14552a, 0x23803e, 0x46ad5a, 0x8fd88a],
  jadeScale: [0x041512, 0x0b302a, 0x165247, 0x267868, 0x46a08c, 0x86c9b4],
  timber: [0x1c1008, 0x3b2312, 0x5f3a1f, 0x845530, 0xa87444, 0xc9975f],
  canvas: [0x3a352a, 0x6a6150, 0x9a8f78, 0xc4b99f, 0xe4dbc3, 0xfaf4e4],
  mist: [0x3d5a78, 0x6a8fb3, 0x9dc0dc, 0xc8e2f2, 0xe8f5fc, 0xffffff],
  glowGreen: [0x0a3a10, 0x1f7a22, 0x4cc23a, 0x9cf06a, 0xe0ffb0, 0xffffff],
  arcane: [0x2a0a4a, 0x5a1a9a, 0x9a4ae0, 0xc890ff, 0xf0d8ff, 0xffffff],
  amber: [0x3a1a02, 0x7a3a06, 0xb8660e, 0xe09a2a, 0xf6c766, 0xfff0c0],
  ruby: [0x2a0208, 0x5e0814, 0x9a1426, 0xd0303e, 0xf07a80, 0xffd8d8],
  emerald: [0x02200e, 0x064a20, 0x0e7a36, 0x2aac56, 0x7ad890, 0xd8ffe0],
  parchment: [0x4a3a22, 0x7a6440, 0xa8905e, 0xcdb784, 0xe8d8ac, 0xfaf0d4],
  // paint-town.mjs, paint-heroes.mjs, paint-map-objects.mjs
  plaster: [0x3a3128, 0x6e6152, 0xa49580, 0xcfc1a8, 0xebdfc8, 0xfbf4e6],
  terracotta: [0x2a0d06, 0x5c1f0e, 0x93391a, 0xc25a2c, 0xe08a52, 0xf4bc8a],
  slate: [0x0f1218, 0x222833, 0x384252, 0x566377, 0x7d8a9e, 0xaab5c4],
  thatch: [0x241707, 0x4c3412, 0x7a5a22, 0xa88238, 0xcfa95a, 0xead08c],
  glass: [0x05070a, 0x0d1218, 0x18212c, 0x263444, 0x3a4c60, 0x5a7088],
  horseBay: [0x120804, 0x2c140a, 0x4e2814, 0x74401f, 0x9a5e30, 0xbe8452],
  horseGrey: [0x26262a, 0x4a4a50, 0x76767c, 0xa2a2a6, 0xcacacc, 0xececec],
  // Owner flags: a light neutral grey that a runtime tint turns into the player's colour.
  pennant: [0x6a6a6a, 0x8e8e8e, 0xb0b0b0, 0xcdcdcd, 0xe4e4e4, 0xf6f6f6],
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

/** Sample player colours (blue, red) for the owner-flag layers on the --preview sheets. */
export const PREVIEW_TINTS = [0x3b7bd8, 0xd0402f];
