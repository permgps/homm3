// Paints the game icons: every spell of SPELLS, every secondary skill of
// SKILLS, every artifact of ARTIFACTS (the spell book included), every war
// machine of WAR_MACHINES, every map-object type of MAP_OBJECTS plus the
// external dwelling and the treasure chest, and a town of every faction. Our
// own art, no third-party images.
//
// Every icon is an embossed height field (paint/emboss.mjs: a flat design in
// signed distance shapes, here with the glyphs of paint/glyphs.mjs, raised
// with rounded and bevelled profiles) rasterised into a paint/render3d.mjs
// Scene and lit by render3d `shade` like the 3D figures: one light from the
// top left, wrap-around diffuse, self-shadow marched through the height field,
// depth AO. Rendered at 2× the output size and downsampled by paint/atlas.mjs,
// on a transparent background; icons stand in interface slots, so there are
// no `_shadow` frames. Spells are medallions in their school's colour
// (palette.mjs SCHOOL_COLORS; the spells of every school are quartered in all
// four), skills are plaques with one sign per skill (the interface draws the
// level mark), artifacts, war machines, map objects and towns are bas-reliefs
// of the thing itself (towns with the faction's colour, palette.mjs
// FACTION_COLORS). The hero screen's marks: the four primary skills are signs
// on a round steel boss, the six specialty kinds signs on a small heater
// shield, and every empty paper-doll slot a faint, flat silhouette of what the
// slot holds (its alpha lowered, so the slot reads as empty). Colours come from
// palette.mjs; seeds are derived from the ids, so a second run writes the same
// json.
//
// Output: webp + json PixiJS spritesheet (scale 2, trimmed frames, 96 output
// px = 48 CSS px) in public/assets/icons/game.{webp,json} (pages over 4096 px
// are split by atlas.mjs and listed in meta.related_multi_packs). Frames:
// icon_<family>_<id> with family spell, skill, artifact, machine, object, town,
// primary (attack, defense, power, knowledge), slot (the paper-doll slot ids of
// SLOT_IDS) and specialty (the specialty kinds).
//
// Usage: npm run paint:icons
//        node scripts/paint-icons-game.mjs --preview <dir>
//        (game-preview.png: every icon in a slot on the painted wood panel beside
//        the gilt frame and the bronze button, and game-marks-preview.png: the
//        hero screen's marks alone, larger; nothing is written under public/)
// The content tables are read from src/game/content/*.ts (Node strips the types).
import { hex } from "./paint/lib.mjs";
import { FACTION_COLORS, MATERIALS as PALETTE, SCHOOL_COLORS } from "./paint/palette.mjs";
import { shade } from "./paint/render3d.mjs";
import { downsample, parseArgs, trim, writeAtlas } from "./paint/atlas.mjs";
import { FIGURE_MATERIALS, seedOf } from "./paint/creatures.mjs";
import { arc, box, circle, cut, ellipse, emboss, iconFrame, inter, move, poly, ring, scale, seg, star, turn, union } from "./paint/emboss.mjs";
import { G } from "./paint/glyphs.mjs";
import { writeUiPreview } from "./paint/preview.mjs";
import { SPELLS } from "../src/game/content/spells.ts";
import { SKILLS } from "../src/game/content/skills.ts";
import { ARTIFACTS } from "../src/game/content/artifacts.ts";
import { WAR_MACHINES } from "../src/game/content/warMachines.ts";
import { MAP_OBJECTS } from "../src/game/content/mapObjects.ts";

const OUT_DIR = "public/assets/icons";
/** Output size (docs/mechanics/visual-study.md § Frame sizes): icon 96. */
const ICON = 96;

// ---------------------------------------------------------------------------
// Materials

/** A ramp around an accent colour, dark to light (as creatures.mjs builds faction cloth). */
function accentRamp(color) {
  const c = hex(color);
  return [0.2, 0.42, 0.68, 0.92].map((k) => c.map((v) => v * k)).concat([0.25, 0.5].map((k) => c.map((v) => v + (1 - v) * k)));
}
const ramp = (key) => PALETTE[key].map(hex);

const MATERIALS = {
  ...FIGURE_MATERIALS,
  // The earth discs are taken a shade darker, so their ivory signs stand out.
  ...Object.fromEntries(Object.entries(SCHOOL_COLORS).map(([s, c]) => [`school_${s}`, { ramp: accentRamp(c).map((rgb) => (s === "earth" ? rgb.map((v) => v * 0.62) : rgb)), wrap: 0.35, stone: true }])),
  ...Object.fromEntries(Object.entries(SCHOOL_COLORS).map(([s, c]) => [`gem_${s}`, { ramp: accentRamp(c), wrap: 0.3, gem: true, hi: hex(0xffffff) }])),
  ...Object.fromEntries(Object.entries(FACTION_COLORS).map(([f, c]) => [`banner_${f}`, { ramp: accentRamp(c), wrap: 0.45 }])),
  amber: { ramp: ramp("amber"), wrap: 0.2, gem: true, hi: hex(0xfff4d0) },
  ruby: { ramp: ramp("ruby"), wrap: 0.2, gem: true, hi: hex(0xffffff) },
  emerald: { ramp: ramp("emerald"), wrap: 0.2, gem: true, hi: hex(0xffffff) },
  parchment: { ramp: ramp("parchment"), wrap: 0.45 },
  turf: { ramp: ramp("turf"), wrap: 0.4, stone: true },
  tile: { ramp: ramp("sandstone"), wrap: 0.25, stone: true },
  roof: { ramp: ramp("crimsonCloth"), wrap: 0.3, stone: true },
  thatch: { ramp: ramp("dune"), wrap: 0.35, stone: true },
};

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
// Spells: a medallion of the school with a raised sign

/** Sign of every spell: [base glyph, optional top glyph] (both raised; the top one in ivory). */
const SPELL_SIGNS = {
  magicArrow: [G.arrow()],
  visions: [G.eye(), G.iris()],
  // Air.
  haste: [G.wing()],
  disruptingRay: [cut(G.shield(), seg(-0.5, 0.5, 0.5, -0.5, 0.07)), seg(-0.46, 0.46, 0.46, -0.46, 0.03)],
  fortune: [G.clover()],
  lightningBolt: [G.bolt()],
  precision: [G.target()],
  protectionFromAir: [G.shield(), move(G.cloud(0.5), 0, -0.04)],
  airShield: [G.shield(0.85), G.arrow(0.8, Math.PI * 0.8)],
  destroyUndead: [G.burst(), G.skull(0.7)],
  hypnotize: [G.ripple(), move(G.eye(0.7), 0, 0)],
  chainLightning: [union(move(G.bolt(0.75), -0.16, 0), move(G.bolt(0.75), 0.18, 0.04))],
  counterstrike: [G.swords()],
  magicMirror: [G.mirror()],
  summonAirSpirit: [G.tornado()],
  disguise: [G.mask()],
  viewAir: [G.cloud(), move(G.eye(0.55), 0.02, 0.06)],
  fly: [G.wings()],
  dimensionDoor: [G.door()],
  // Fire.
  bloodlust: [G.fist()],
  curse: [G.cross()],
  protectionFromFire: [G.shield(), move(G.flame(0.5), 0, -0.02)],
  blind: [G.eye(), seg(-0.4, 0.3, 0.4, -0.3, 0.05)],
  fireWall: [move(G.wall(0.9), 0, 0.12), union(move(G.flame(0.45), -0.26, -0.24), move(G.flame(0.5), 0.02, -0.3), move(G.flame(0.45), 0.28, -0.24))],
  fireball: [G.burst()],
  landMine: [G.spikedBall()],
  misfortune: [turn(G.horseshoe(), Math.PI)],
  armageddon: [G.meteor()],
  berserk: [G.axes()],
  fireShield: [G.shield(), move(G.sun(0.45), 0, -0.04)],
  frenzy: [ring(circle(0, 0, 0.44), 0.05), G.flame(0.7)],
  fireBlast: [G.ripple(), G.star(0.6, 8, 0.12)],
  slayer: [G.sword(1.05, 0)],
  sacrifice: [G.heart()],
  summonFireSpirit: [G.flame(1.15)],
  // Earth.
  slow: [G.hourglass()],
  stoneSkin: [G.rock()],
  shield: [G.shield()],
  quicksand: [G.swirl()],
  deathRipple: [G.ripple(), G.skull(0.55)],
  animateDead: [G.ankh()],
  antiMagic: [G.star(0.75), union(ring(circle(0, 0, 0.42), 0.05), seg(-0.3, 0.3, 0.3, -0.3, 0.05))],
  earthquake: [cut(G.mountain(), poly([[-0.02, -0.5], [0.08, -0.2], [-0.06, 0.0], [0.06, 0.4], [0.0, 0.4], [-0.12, 0.0], [0.02, -0.2]]))],
  forceField: [G.hexagons()],
  protectionFromEarth: [G.shield(), move(G.mountain(0.45), 0, -0.02)],
  meteorShower: [union(move(G.meteor(0.55), -0.18, -0.16), move(G.meteor(0.5), 0.2, 0.0), move(G.meteor(0.45), -0.12, 0.24))],
  resurrection: [union(cut(G.sun(), box(0, 0.4, 0.6, 0.34)), box(0, 0.1, 0.46, 0.04))],
  sorrow: [G.tear()],
  implosion: [G.arrowsIn()],
  summonEarthSpirit: [G.figure()],
  viewEarth: [G.mountain(), move(G.eye(0.5), 0, 0.12)],
  townPortal: [G.tower()],
  // Water.
  bless: [G.star()],
  cure: [G.plus()],
  dispel: [G.rings()],
  protectionFromWater: [G.shield(), move(G.drop(0.5), 0, -0.02)],
  iceBolt: [G.icicle()],
  removeObstacle: [union(move(G.rock(0.5), -0.16, 0.24), move(G.hammer(0.8), 0.08, -0.06))],
  weakness: [G.brokenSword()],
  forgetfulness: [G.cloud(), G.crescent(0.35)],
  frostRing: [ring(circle(0, 0, 0.42), 0.05), G.snowflake(0.6)],
  mirth: [G.smile()],
  teleport: [ring(circle(0, 0, 0.42), 0.05), G.star(0.6, 4, 0.08)],
  clone: [union(move(G.figure(0.7), -0.17, 0.04), move(G.figure(0.7), 0.17, 0.04))],
  prayer: [G.chalice()],
  summonWaterSpirit: [G.waves()],
  waterWalk: [G.waves(0.9), move(G.boot(0.55), 0, -0.12)],
};

function spellIcon(id) {
  const sign = SPELL_SIGNS[id];
  if (!sign) throw new Error(`paint-icons-game: no sign for spell ${id}`);
  const schools = SPELLS[id].schools;
  const disc = circle(0, 0, 0.8);
  const quarters =
    schools.length === 1
      ? [[disc, `school_${schools[0]}`, { z: 0.03, h: 0.03, b: 0.1, grain: 0.08 }]]
      : // The spells of every school: the disc quartered in the four colours (air top left, then clockwise).
        [
          [inter(disc, (u, v) => Math.max(u, v)), "school_air", { z: 0.03, h: 0.03, b: 0.1, grain: 0.08 }],
          [inter(disc, (u, v) => Math.max(-u, v)), "school_fire", { z: 0.03, h: 0.03, b: 0.1, grain: 0.08 }],
          [inter(disc, (u, v) => Math.max(-u, -v)), "school_water", { z: 0.03, h: 0.03, b: 0.1, grain: 0.08 }],
          [inter(disc, (u, v) => Math.max(u, -v)), "school_earth", { z: 0.03, h: 0.03, b: 0.1, grain: 0.08 }],
        ];
  const layers = parts([
    [circle(0, 0, 0.94), "gilt", { z: 0, h: 0.09, b: 0.12 }],
    ...quarters,
    // Gilt signs, ivory on the earth discs (their colour is too close to the gilt).
    [scale(sign[0], 1.22), schools.length === 1 && schools[0] === "earth" ? "ivory" : "gilt", { z: 0.06, h: 0.07, b: 0.07 }],
    ...(sign[1] ? [[scale(sign[1], 1.22), "ivory", { z: 0.11, h: 0.05, b: 0.05 }]] : []),
  ]);
  return render(`icon_spell_${id}`, layers, seedOf(id));
}

// ---------------------------------------------------------------------------
// Skills: a plaque with one sign per skill

const SCHOOL_OF_SKILL = { fireMagic: "fire", airMagic: "air", waterMagic: "water", earthMagic: "earth" };

const SKILL_SIGNS = {
  pathfinding: [G.boot()],
  archery: [G.bow()],
  logistics: [G.wheel()],
  scouting: [G.spyglass()],
  diplomacy: [G.scroll(), circle(0.16, 0.2, 0.09)],
  navigation: [G.anchor()],
  leadership: [G.banner()],
  wisdom: [G.book()],
  mysticism: [G.crescent(), move(G.star(0.35), 0.18, -0.12)],
  luck: [G.clover()],
  ballistics: [union(arc(0.1, 0.4, 0.5, 0.03, -Math.PI * 0.95, -Math.PI * 0.45), circle(0.2, -0.1, 0.13), box(-0.28, 0.36, 0.18, 0.06, 0.02))],
  eagleEye: [G.wing(0.9), move(G.eye(0.45), 0.1, 0.04)],
  necromancy: [G.skull()],
  estates: [G.coins()],
  fireMagic: [G.flame()],
  airMagic: [G.tornado()],
  waterMagic: [G.drop()],
  earthMagic: [G.mountain()],
  scholar: [G.key()],
  tactics: [union(G.arrow(0.9, -Math.PI / 4), G.arrow(0.9, -Math.PI * 0.75))],
  artillery: [G.target()],
  learning: [G.lamp()],
  offense: [G.sword()],
  armorer: [G.shield()],
  intelligence: [G.gem()],
  sorcery: [G.star(1, 6, 0.18)],
  resistance: [G.hexagons()],
  firstAid: [G.plus()],
};

function skillIcon(id) {
  const sign = SKILL_SIGNS[id];
  if (!sign) throw new Error(`paint-icons-game: no sign for skill ${id}`);
  const school = SCHOOL_OF_SKILL[id];
  const layers = parts([
    [box(0, 0, 0.88, 0.88, 0.22), "darkSteel", { z: 0, h: 0.08, b: 0.1 }],
    [box(0, 0, 0.74, 0.74, 0.14), "stainedWood", { z: 0.03, h: 0.02, b: 0.08, grain: 0.25 }],
    [scale(sign[0], 1.2), school ? `gem_${school}` : "gilt", { z: 0.06, h: 0.07, b: 0.07 }],
    ...(sign[1] ? [[scale(sign[1], 1.2), "ivory", { z: 0.11, h: 0.05, b: 0.05 }]] : []),
  ]);
  return render(`icon_skill_${id}`, layers, seedOf(id));
}

// ---------------------------------------------------------------------------
// Artifacts: bas-reliefs of the things themselves

const robe = (w = 1) => poly([[-0.2 * w, -0.46], [0.2 * w, -0.46], [0.3 * w, -0.3], [0.48 * w, -0.18], [0.4 * w, 0.0], [0.3 * w, -0.06], [0.34 * w, 0.48], [-0.34 * w, 0.48], [-0.3 * w, -0.06], [-0.4 * w, 0.0], [-0.48 * w, -0.18], [-0.3 * w, -0.3]]);
const cloak = () => poly([[-0.16, -0.44], [0.16, -0.44], [0.3, -0.3], [0.46, 0.46], [-0.46, 0.46], [-0.3, -0.3]]);
const ringBand = (r = 0.3) => ring(ellipse(0, 0.08, r, r * 0.85), 0.07);
const chain = () => arc(0, -0.2, 0.36, 0.02, -Math.PI * 0.95, -Math.PI * 0.05);
const bootPair = () => union(move(G.boot(0.8), -0.14, 0.04), move(G.boot(0.8), 0.18, 0.08));
const casket = (w = 0.42, h = 0.26) => box(0, 0.12, w, h, 0.04);
const lid = (w = 0.42) => union(box(0, -0.18, w + 0.02, 0.08, 0.04), ellipse(0, -0.22, w, 0.12));
const starsOn = (pts, k = 0.08) => union(...pts.map(([x, y]) => star(x, y, k * 0.4, k, 5)));

const ARTIFACT_DESIGNS = {
  spellbook: () => [[box(0.02, 0.02, 0.4, 0.46, 0.04), "linen"], [box(-0.02, -0.02, 0.38, 0.46, 0.05), "violetCloth", { h: 0.05 }], [union(...[[-0.3, -0.38], [0.26, -0.38], [-0.3, 0.34], [0.26, 0.34]].map(([x, y]) => box(x, y, 0.08, 0.08, 0.02))), "gilt"], [G.star(0.5, 8, 0.12), "gilt"]],
  oakCudgel: () => [[seg(-0.3, 0.42, 0.26, -0.3, 0.06, 0.17), "bark"], [union(circle(0.1, -0.12, 0.06), circle(0.24, -0.3, 0.05), circle(0.0, 0.06, 0.05)), "bark", { tone: -0.1 }], [seg(-0.36, 0.48, -0.22, 0.3, 0.07), "leather"]],
  wickerShield: () => [[circle(0, 0, 0.46), "bark"], [union(ring(circle(0, 0, 0.36), 0.03), ring(circle(0, 0, 0.24), 0.03)), "timber"], [circle(0, 0, 0.12), "steel"]],
  scholarCap: () => [[ellipse(0, 0.1, 0.42, 0.14), "wool"], [ellipse(0, -0.06, 0.3, 0.24), "wool", { tone: 0.05 }], [box(0, -0.26, 0.4, 0.05, 0.02), "darkSteel"], [union(seg(0.3, -0.26, 0.38, 0.12, 0.02), circle(0.38, 0.16, 0.05)), "crimsonCloth"]],
  embroideredVest: () => [[cut(poly([[-0.36, -0.42], [-0.14, -0.42], [0, -0.2], [0.14, -0.42], [0.36, -0.42], [0.4, 0.44], [-0.4, 0.44]]), box(0, 0.1, 0.02, 0.4)), "linen"], [union(seg(-0.26, -0.3, -0.2, 0.36, 0.025), seg(0.26, -0.3, 0.2, 0.36, 0.025), circle(-0.2, 0.0, 0.05), circle(0.2, 0.0, 0.05)), "crimsonCloth"]],
  campPennant: () => [[seg(-0.3, -0.48, -0.3, 0.48, 0.035), "timber"], [poly([[-0.28, -0.44], [0.44, -0.3], [-0.28, -0.08]]), "crimsonCloth"], [circle(-0.3, -0.48, 0.05), "gilt"]],
  luckyHorseshoe: () => [[G.horseshoe(1.1), "steel"], [union(...[-1.0, -0.5, 0, 0.5, 1.0].map((k) => circle(Math.sin(k * 1.1) * 0.33, -0.04 - Math.cos(k * 1.1) * 0.33, 0.035))), "gilt"]],
  amberBead: () => [[chain(), "gilt"], [circle(0, 0.12, 0.3), "amber", { h: 0.14, b: 0.3 }]],
  sandglassPendant: () => [[chain(), "gilt"], [scale(G.hourglass(), 0.8, 0, 0.08), "gilt"], [union(poly([[-0.16, -0.16], [0.16, -0.16], [0.02, 0.08]]), poly([[-0.18, 0.4], [0.18, 0.4], [0, 0.22]])), "dune", { z: 0.03 }]],
  watchmanLantern: () => [[ring(circle(0, -0.36, 0.1), 0.03), "darkSteel"], [box(0, 0.08, 0.26, 0.34, 0.04), "darkSteel"], [box(0, 0.08, 0.18, 0.26, 0.02), "magma", { h: 0.05 }], [union(box(-0.09, 0.08, 0.02, 0.27), box(0.09, 0.08, 0.02, 0.27)), "darkSteel"]],
  marchingBoots: () => [[bootPair(), "leather"], [union(box(-0.15, -0.36, 0.12, 0.04), box(0.17, -0.32, 0.12, 0.04)), "brownFur"]],
  apprenticeRing: () => [[ringBand(), "gilt"], [circle(0, -0.22, 0.1), "crystal", { h: 0.08 }]],
  fletcherMantle: () => [[cloak(), "forestCloth"], [union(...[0, 1, 2, 3].map((i) => move(G.feather(0.35), -0.3 + i * 0.2, 0.3))), "feather"], [box(0, -0.4, 0.18, 0.05, 0.02), "gilt"]],
  steelMace: () => [[seg(-0.3, 0.44, 0.12, -0.1, 0.045), "leather"], [union(circle(0.2, -0.2, 0.16), star(0.2, -0.2, 0.16, 0.27, 8)), "steel"]],
  kiteShield: () => [[poly([[-0.34, -0.44], [0.34, -0.44], [0.3, 0.08], [0, 0.5], [-0.3, 0.08]]), "steel"], [poly([[-0.26, -0.36], [0.26, -0.36], [0.22, 0.06], [0, 0.38], [-0.22, 0.06]]), "orderCloth", { h: 0.04 }], [poly([[-0.2, -0.04], [0, -0.24], [0.2, -0.04], [0.2, 0.06], [0, -0.12], [-0.2, 0.06]]), "gilt"]],
  sageHood: () => [[union(circle(0, -0.08, 0.36), poly([[-0.36, -0.06], [0.36, -0.06], [0.42, 0.44], [-0.42, 0.44]])), "violetCloth"], [ellipse(0.04, 0.0, 0.2, 0.24), "darkSteel", { tone: -0.3, h: 0.02 }]],
  starRobe: () => [[robe(), "violetCloth"], [starsOn([[-0.16, 0.1], [0.14, 0.24], [0.0, -0.18], [-0.12, 0.34], [0.2, -0.02]]), "gilt"]],
  courierBoots: () => [[bootPair(), "leather"], [union(move(scale(G.wing(), 0.4), -0.32, -0.3), move(scale(G.wing(), 0.4), 0.0, -0.26)), "wing"]],
  minerRing: () => [[ringBand(), "darkSteel"], [G.rock(0.4), "gilt", { h: 0.08 }]],
  dawnAmulet: () => [[chain(), "gilt"], [move(G.sun(0.7), 0, 0.14), "gilt"], [circle(0, 0.14, 0.1), "amber"]],
  mossCloak: () => [[cloak(), "mossCloth", { grain: 0.3 }], [box(0, -0.4, 0.18, 0.05, 0.02), "bark"], [union(circle(-0.2, 0.2, 0.08), circle(0.16, 0.0, 0.07), circle(0.1, 0.32, 0.06)), "foliage"]],
  windRing: () => [[ringBand(), "steel"], [move(G.swirl(0.35), 0, -0.22), "gem_air", { h: 0.06 }]],
  heartstone: () => [[G.heart(1.05), "ruby", { h: 0.12, b: 0.25 }]],
  owlFeather: () => [[G.feather(1.2), "feather"], [move(circle(0, 0, 0.05), -0.08, -0.06), "ivory"]],
  scaleCoat: () => [[robe(0.9), "steel"], [union(...[-0.2, 0, 0.2].flatMap((x) => [-0.1, 0.06, 0.22, 0.38].map((y) => arc(x + (y > 0.1 ? 0.1 : 0), y, 0.1, 0.02, 0, Math.PI)))), "darkSteel"]],
  sunBlade: () => [[G.sword(1.15), "steel"], [move(G.sun(0.32), -0.36, 0.36), "gilt"]],
  towerShield: () => [[box(0, 0, 0.32, 0.48, 0.06), "steel"], [box(0, 0, 0.24, 0.4, 0.04), "timber", { grain: 0.3 }], [union(box(0, 0, 0.26, 0.03), box(0, 0, 0.03, 0.42)), "steel"]],
  oracleCirclet: () => [[ring(ellipse(0, 0.06, 0.4, 0.2), 0.05), "gilt"], [poly([[-0.1, -0.06], [0, -0.3], [0.1, -0.06]]), "gilt"], [circle(0, -0.12, 0.08), "crystal"]],
  stormVestment: () => [[robe(), "mossCloth", { tone: -0.1 }], [G.bolt(0.6), "gem_air"]],
  frostCharm: () => [[chain(), "steel"], [move(G.snowflake(0.75), 0, 0.12), "crystal", { h: 0.06 }]],
  wardingTorc: () => [[arc(0, 0, 0.36, 0.07, -Math.PI * 1.35, Math.PI * 0.35), "gilt"], [union(circle(-0.17, 0.32, 0.09), circle(0.17, 0.32, 0.09)), "gilt", { tone: 0.06 }]],
  truceCape: () => [[cloak(), "linen", { tone: 0.12 }], [box(0, -0.4, 0.18, 0.05, 0.02), "gilt"], [G.leaf(0.4), "mossCloth"]],
  tollCasket: () => [[casket(), "timber", { grain: 0.3 }], [lid(), "timber"], [union(box(-0.3, 0.08, 0.03, 0.3), box(0.3, 0.08, 0.03, 0.3), box(0, 0.0, 0.06, 0.06)), "gilt"]],
  stagGreaves: () => [[union(box(-0.14, 0.1, 0.12, 0.34, 0.06), box(0.16, 0.12, 0.12, 0.34, 0.06)), "steel"], [union(seg(-0.14, -0.2, -0.3, -0.46, 0.03), seg(-0.22, -0.32, -0.12, -0.44, 0.02), seg(0.16, -0.18, 0.32, -0.44, 0.03), seg(0.24, -0.3, 0.14, -0.42, 0.02)), "ivory"]],
  ravagerAxe: () => [[G.axe(1.2), "darkSteel"], [seg(0, 0.2, 0, 0.5, 0.05), "crimsonCloth", { z: 0.02 }]],
  dawnPlate: () => [[robe(0.85), "gilt"], [union(seg(0, -0.36, 0, 0.4, 0.03), arc(0, 0.0, 0.2, 0.03, Math.PI * 0.1, Math.PI * 0.9)), "gilt", { tone: 0.15 }]],
  kingsCoffer: () => [[casket(0.46, 0.28), "crimsonCloth"], [lid(0.46), "crimsonCloth"], [union(box(0, 0.12, 0.48, 0.04), box(0, -0.16, 0.48, 0.03)), "gilt"], [move(G.crown(0.45), 0, -0.4), "gilt"]],
  stargazerRegalia: () => [[robe(1.05), "violetCloth"], [union(seg(-0.36, -0.22, -0.34, 0.44, 0.08), seg(0.36, -0.22, 0.34, 0.44, 0.08)), "mossCloth"], [ellipse(0, -0.34, 0.2, 0.16), "violetCloth", { tone: 0.06 }], [starsOn([[-0.14, 0.1], [0.12, 0.26], [0.0, -0.08], [-0.08, 0.36]], 0.1), "gilt"]],
};

function artifactIcon(id) {
  const design = ARTIFACT_DESIGNS[id];
  if (!design) throw new Error(`paint-icons-game: no design for artifact ${id}`);
  return render(`icon_artifact_${id}`, parts(design().map(([s, m, o]) => [scale(s, 1.6), m, o])), seedOf(id));
}

// ---------------------------------------------------------------------------
// War machines

const wheelAt = (x, y, r) => union(ring(circle(x, y, r), r * 0.22), circle(x, y, r * 0.25), seg(x - r, y, x + r, y, r * 0.1), seg(x, y - r, x, y + r, r * 0.1));

const MACHINE_DESIGNS = {
  ballista: () => [[union(seg(-0.4, 0.36, 0.0, -0.02, 0.05), seg(0.4, 0.36, 0.0, -0.02, 0.05), seg(0, -0.02, 0, 0.4, 0.05)), "timber"], [union(seg(-0.44, -0.2, 0.44, -0.2, 0.05), box(0, -0.12, 0.08, 0.14)), "timber", { tone: 0.06 }], [arc(0, 0.1, 0.48, 0.035, -Math.PI * 0.82, -Math.PI * 0.18), "darkSteel"], [union(seg(0, -0.46, 0, 0.12, 0.025), poly([[-0.06, -0.42], [0, -0.54], [0.06, -0.42]])), "steel"]],
  ammoCart: () => [[box(0, -0.04, 0.42, 0.18, 0.03), "timber", { grain: 0.3 }], [union(box(-0.2, -0.26, 0.14, 0.1, 0.02), box(0.12, -0.28, 0.16, 0.12, 0.02)), "canvas"], [union(wheelAt(-0.26, 0.24, 0.17), wheelAt(0.26, 0.24, 0.17)), "darkSteel"], [seg(0.42, 0.0, 0.56, 0.2, 0.03), "timber"]],
  firstAidTent: () => [[poly([[-0.48, 0.4], [0, -0.38], [0.48, 0.4]]), "canvas"], [poly([[-0.12, 0.4], [0, 0.0], [0.12, 0.4]]), "canvas", { tone: -0.35, h: 0.02 }], [seg(0, -0.38, 0, -0.52, 0.025), "timber"], [poly([[0.0, -0.52], [0.22, -0.46], [0.0, -0.4]]), "banner_forest"], [move(G.leaf(0.3), -0.24, 0.12), "glowGreen"]],
  catapult: () => [[box(0, 0.26, 0.44, 0.07, 0.02), "timber"], [union(wheelAt(-0.3, 0.34, 0.13), wheelAt(0.3, 0.34, 0.13)), "darkSteel"], [union(seg(-0.08, 0.2, 0.0, -0.12, 0.05), seg(0.08, 0.2, 0.0, -0.12, 0.05)), "timber", { tone: 0.06 }], [seg(0.22, 0.14, -0.3, -0.42, 0.04), "timber"], [union(circle(-0.3, -0.42, 0.11), circle(-0.3, -0.48, 0.09)), "stone"]],
};

function machineIcon(id) {
  const design = MACHINE_DESIGNS[id];
  if (!design) throw new Error(`paint-icons-game: no design for war machine ${id}`);
  return render(`icon_machine_${id}`, parts(design().map(([s, m, o]) => [scale(s, 1.6), m, o])), seedOf(id));
}

// ---------------------------------------------------------------------------
// Map objects (with the external dwelling and the chest) and towns

const altar = () => union(box(0, 0.3, 0.34, 0.1, 0.02), box(0, 0.16, 0.24, 0.06, 0.02));
const ground = () => ellipse(0, 0.4, 0.5, 0.1);
const onAltar = (glyph, mat) => [[ground(), "turf"], [altar(), "stone"], [move(scale(glyph, 0.55), 0, -0.14), mat]];

const OBJECT_DESIGNS = {
  windmill: () => [[ground(), "turf"], [poly([[-0.16, 0.38], [-0.1, -0.2], [0.1, -0.2], [0.16, 0.38]]), "stone"], [poly([[-0.14, -0.18], [0, -0.34], [0.14, -0.18]]), "roof"], [union(...[0, 1, 2, 3].map((i) => turn(box(0, -0.42, 0.06, 0.18, 0.01), (i * Math.PI) / 2 + 0.3, 0, -0.24))), "canvas"], [circle(0, -0.24, 0.04), "timber"]],
  waterWheel: () => [[ellipse(0, 0.38, 0.5, 0.12), "water"], [box(0.18, 0.06, 0.22, 0.26, 0.02), "timber", { grain: 0.3 }], [poly([[-0.06, -0.2], [0.18, -0.38], [0.44, -0.2]]), "thatch"], [wheelAt(-0.18, 0.12, 0.26), "timber"]],
  learningStone: () => [[ground(), "turf"], [poly([[-0.16, 0.38], [-0.2, -0.24], [-0.06, -0.42], [0.14, -0.36], [0.2, 0.38]]), "stone"], [union(seg(-0.06, -0.2, 0.06, -0.08, 0.025), seg(0.06, -0.2, -0.06, -0.08, 0.025), seg(0, 0.0, 0, 0.18, 0.025)), "gem_air", { z: 0.08, h: 0.02 }]],
  treeOfKnowledge: () => [[ground(), "turf"], [G.tree(1.05), "foliage"], [box(0, 0.26, 0.07, 0.24), "bark"], [union(circle(-0.18, -0.1, 0.05), circle(0.14, -0.22, 0.05), circle(0.2, 0.02, 0.05), circle(-0.04, -0.3, 0.05)), "gilt"]],
  arena: () => [[ground(), "turf"], [ellipse(0, 0.1, 0.46, 0.3), "tile"], [ellipse(0, 0.1, 0.32, 0.18), "dune", { tone: -0.1, h: 0.01 }], [union(...[-0.36, -0.18, 0, 0.18, 0.36].map((x) => box(x, 0.32, 0.05, 0.08, 0.04))), "tile", { tone: -0.2 }]],
  attackShrine: () => onAltar(G.sword(1, 0), "steel"),
  defenseShrine: () => onAltar(G.shield(), "steel"),
  powerShrine: () => onAltar(circle(0, 0, 0.36), "arcane"),
  knowledgeShrine: () => onAltar(G.book(), "parchment"),
  witchHut: () => [[ground(), "turf"], [union(seg(-0.18, 0.38, -0.14, 0.06, 0.03), seg(0.18, 0.38, 0.14, 0.06, 0.03)), "bark"], [box(0, -0.06, 0.24, 0.14, 0.02), "timber", { grain: 0.3 }], [poly([[-0.34, -0.12], [0.04, -0.48], [0.34, -0.12]]), "thatch"], [box(0.08, -0.04, 0.05, 0.06), "magma"]],
  spellShrine: () => onAltar(G.star(), "gem_water"),
  manaWell: () => [[ground(), "turf"], [ellipse(0, 0.12, 0.36, 0.2), "stone"], [ellipse(0, 0.08, 0.26, 0.11), "arcane", { h: 0.02 }], [union(seg(-0.3, 0.12, -0.3, -0.34, 0.03), seg(0.3, 0.12, 0.3, -0.34, 0.03), seg(-0.34, -0.36, 0.34, -0.36, 0.03)), "timber"], [poly([[-0.4, -0.3], [0, -0.52], [0.4, -0.3]]), "roof"]],
  stables: () => [[ground(), "turf"], [box(0, 0.06, 0.4, 0.26, 0.02), "timber", { grain: 0.3 }], [poly([[-0.48, -0.16], [0, -0.46], [0.48, -0.16]]), "roof"], [move(scale(G.horseshoe(), 0.4), 0, 0.04), "steel"]],
  temple: () => [[box(0, 0.36, 0.46, 0.06, 0.02), "tile"], [union(...[-0.3, -0.1, 0.1, 0.3].map((x) => box(x, 0.06, 0.05, 0.26))), "tile", { tone: 0.08 }], [poly([[-0.46, -0.22], [0, -0.46], [0.46, -0.22]]), "tile"], [box(0, -0.2, 0.44, 0.04, 0.01), "tile", { tone: -0.1 }]],
  fountain: () => [[ellipse(0, 0.26, 0.46, 0.18), "stone"], [ellipse(0, 0.24, 0.36, 0.11), "water", { h: 0.02 }], [box(0, 0.04, 0.05, 0.2), "stone"], [union(arc(-0.16, -0.12, 0.16, 0.03, -Math.PI, -Math.PI * 0.1), arc(0.16, -0.12, 0.16, 0.03, -Math.PI * 0.9, 0), circle(0, -0.22, 0.06)), "water"]],
  prison: () => [[box(0, 0.02, 0.42, 0.42, 0.04), "stone"], [box(0, 0.0, 0.24, 0.24, 0.02), "darkSteel", { tone: -0.4, h: 0.01 }], [union(...[-0.12, 0, 0.12].map((x) => box(x, 0.0, 0.02, 0.26)), box(0, -0.08, 0.26, 0.02)), "steel"]],
  dwelling: () => [[ground(), "turf"], [box(0, 0.1, 0.32, 0.24, 0.02), "timber", { grain: 0.3 }], [poly([[-0.44, -0.08], [0, -0.42], [0.44, -0.08]]), "thatch"], [box(0, 0.2, 0.08, 0.14, 0.04), "darkSteel", { tone: -0.3 }], [union(seg(0.3, -0.16, 0.3, -0.5, 0.02), poly([[0.31, -0.5], [0.48, -0.44], [0.31, -0.38]])), "crimsonCloth"]],
  chest: () => [[casket(0.44, 0.24), "timber", { grain: 0.3 }], [lid(0.44), "timber"], [union(box(-0.3, 0.06, 0.04, 0.34), box(0.3, 0.06, 0.04, 0.34), box(0, 0.12, 0.46, 0.03)), "darkSteel"], [box(0, 0.02, 0.06, 0.07, 0.02), "gilt"], [union(circle(-0.12, -0.36, 0.05), circle(0.06, -0.38, 0.05), circle(0.18, -0.34, 0.04)), "gilt", { z: 0.0 }]],
};

function objectIcon(key) {
  const design = OBJECT_DESIGNS[key];
  if (!design) throw new Error(`paint-icons-game: no design for map object ${key}`);
  return render(`icon_object_${key}`, parts(design().map(([s, m, o]) => [scale(s, 1.6), m, o])), seedOf(key));
}

/** A town of each faction: the order's stone keep, the forest's timber stronghold under a great tree. */
const TOWN_DESIGNS = {
  order: () => [[ground(), "turf"], [box(0, 0.16, 0.42, 0.2, 0.02), "stone"], [union(...[-0.36, -0.18, 0, 0.18, 0.36].map((x) => box(x, -0.06, 0.05, 0.05))), "stone"], [union(box(-0.3, -0.02, 0.1, 0.36, 0.02), box(0.3, -0.02, 0.1, 0.36, 0.02), box(0, -0.12, 0.13, 0.42, 0.02)), "stone", { tone: 0.06 }], [union(poly([[-0.42, -0.36], [-0.3, -0.56], [-0.18, -0.36]]), poly([[0.18, -0.36], [0.3, -0.56], [0.42, -0.36]]), poly([[-0.16, -0.52], [0, -0.78], [0.16, -0.52]])), "banner_order"], [box(0, 0.24, 0.07, 0.12, 0.06), "darkSteel", { tone: -0.3 }]],
  forest: () => [[ground(), "turf"], [union(...[-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36].map((x) => box(x, 0.14, 0.055, 0.22, 0.04))), "timber", { grain: 0.3 }], [union(circle(0, -0.42, 0.24), circle(-0.24, -0.28, 0.18), circle(0.24, -0.28, 0.18)), "foliage"], [box(0, -0.06, 0.08, 0.3), "bark"], [union(seg(-0.36, -0.02, -0.36, -0.3, 0.02), poly([[-0.35, -0.3], [-0.16, -0.24], [-0.35, -0.18]])), "banner_forest"], [box(0, 0.24, 0.08, 0.12, 0.06), "darkSteel", { tone: -0.3 }]],
};

function townIcon(faction) {
  const design = TOWN_DESIGNS[faction];
  if (!design) throw new Error(`paint-icons-game: no town for faction ${faction}`);
  return render(`icon_town_${faction}`, parts(design().map(([s, m, o]) => [move(scale(s, 1.3), 0, 0.12), m, o])), seedOf(faction));
}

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
const frames = [
  ...Object.keys(SPELLS).map(spellIcon),
  ...Object.keys(SKILLS).map(skillIcon),
  ...Object.keys(ARTIFACTS).map(artifactIcon),
  ...Object.keys(WAR_MACHINES).map(machineIcon),
  ...[...Object.keys(MAP_OBJECTS), "dwelling", "chest"].map(objectIcon),
  ...Object.keys(FACTION_COLORS).map(townIcon),
  ...marks,
];

if (previewDir) {
  writeUiPreview(previewDir, "game", frames, { cols: 14 });
  writeUiPreview(previewDir, "game-marks", marks, { cols: 8 });
} else {
  for (const f of frames) {
    f.box = trim(f.px, f.out);
    f.anchor = { x: 0.5, y: 0.5 };
  }
  writeAtlas("game", frames, { dir: OUT_DIR });
}
