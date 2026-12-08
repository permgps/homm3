// Town buildings of our two factions: one design per building id of
// TOWN_BUILDINGS (src/game/content/buildings.ts), built from the
// architecture.mjs kit, plus the small town that stands for a faction on the
// adventure map. Our own designs: the order builds in plaster and stone under
// terracotta and slate roofs with golden banners; the forest builds in timber,
// thatch and living wood under green banners. Each level of a chain (halls,
// fort levels, guild levels, a dwelling and its upgrade) is its own, larger
// design standing on the same spot, so the higher level replaces the lower.
//
// Exports
//   TOWN_DESIGNS       { order: { <building id>: design }, forest: { … } } where a
//                      design is { big?: true, draw(b, live) }: `b` is a Kit in design
//                      units (1 unit = 2 internal px of a panorama frame), `live(fn)`
//                      runs fn only when the moving parts (flags, smoke, water) are drawn.
//   drawMapTown(b, faction, live)
//                      the faction's town as it stands on the adventure map (a keep,
//                      towers, walls and houses about three tiles wide); its owner flags
//                      are drawn by live() in the `pennant` cloth.
//   BANNER             the banner material of each faction (a loop material).
import { mulberry32 } from "./lib.mjs";

export const BANNER = { order: "bannerOrder", forest: "bannerForest" };

// ---------------------------------------------------------------------------
// Shared pieces

/** A house: plinth, walls, gable roof, windows, door; optional timber framing and a smoking chimney. */
function house(b, live, o) {
  const { x = 0, z = 0, w, d, h, wall = "plaster", roof = "terracotta", base = "stone", roofH = h * 0.7, along = "x" } = o;
  b.box(x, 0, z, w + 4, 8, d + 4, base);
  b.box(x, 0, z, w, h, d, wall);
  if (o.timber) b.timber(x, 8, z + d / 2 + 0.5, w, h - 8);
  const over = 6;
  b.gable(x, h, z, along === "x" ? w + over * 2 : w + over * 2, roofH, d + over * 2, roof, along);
  const wins = o.windows ?? Math.max(1, Math.round(w / 34));
  if (wins > 0 && !o.noWindows) {
    b.windowsD(x + (o.door === false ? 0 : -w * 0.12), h * 0.45, z + d / 2 + 0.5, 9, wins, 13, 12);
    b.windowsX(x + w / 2 + 0.5, h * 0.45, z, 9, Math.max(1, Math.round(d / 36)), 13, 12);
  }
  if (o.door !== false) b.door(x + w * 0.3, 0, z + d / 2 + 1, 14, 24);
  if (o.chimney) {
    const cx = x + w * 0.28;
    const top = h + roofH * 0.85;
    b.box(cx, h, z - d * 0.12, 10, roofH * 0.85 + 10, 10, o.chimneyMat ?? "stone");
    live(() => b.smoke(cx, top + 10, z - d * 0.12, 1, live.t));
  }
}

/** A round tower with an optional cone roof or battlements; a flag on top when `flag` names a banner. */
function tower(b, live, o) {
  const { x = 0, z = 0, r, h, wall = "stone", roof = "slate", roofH = r * 2.2 } = o;
  b.cyl(x, 0, z, r, h, wall, 18);
  if (o.crenel) {
    b.cyl(x, h, z, r * 1.08, 5, wall, 18);
    b.ringBattlements(x, h + 5, z, r * 1.08, Math.max(5, r * 0.3), wall);
  } else b.cone(x, h, z, r * 1.25, roofH, roof, 14);
  b.windowsD(x, h * 0.55, z + r * 0.92, 6, 1, 12, 0);
  const top = o.crenel ? h + 12 : h + roofH;
  if (o.flag) {
    b.flag(x, top, z, 0, 22, 0);
    live(() => b.cloth(x, top + 22, z, 22, 13, live.t, o.flag));
  }
  return top;
}

/** A square tower with battlements (and an optional hip roof). */
function keep(b, live, o) {
  const { x = 0, z = 0, w, d = w, h, wall = "stone", roof } = o;
  b.box(x, 0, z, w, h, d, wall);
  b.box(x, h - 4, z, w + 6, 6, d + 6, wall);
  if (roof) b.hip(x, h + 2, z, w + 4, w * 0.9, d + 4, roof);
  else b.battlements(x, h + 2, z, w + 6, d + 6, Math.max(5, w * 0.12), wall);
  b.windowsD(x, h * 0.5, z + d / 2 + 0.5, 7, Math.max(1, Math.round(w / 30)), 14, 12);
  b.windowsX(x + w / 2 + 0.5, h * 0.5, z, 7, 1, 14, 0);
  const top = roof ? h + 2 + w * 0.9 : h + 9;
  if (o.flag) {
    b.flag(x, top, z, 0, 26, 0);
    live(() => b.cloth(x, top + 26, z, 26, 15, live.t, o.flag));
  }
  return top;
}

/** A straight curtain wall between two towers, with battlements and an optional gate. */
function curtain(b, o) {
  const { x, z, w, h, d = 12, wall = "stone" } = o;
  b.box(x, 0, z, w, h, d, wall);
  b.battlements(x, h, z, w, d, 6, wall);
  if (o.gate) {
    b.box(x, 0, z + d / 2 + 1, o.gate, h * 0.62, 3, "darkSteel");
    b.box(x, h * 0.62, z + d / 2 + 1, o.gate + 6, 5, 4, wall);
  }
}

/** A banner pole whose cloth waves (the pole is static). */
function banner(b, live, x, z, h, len, mat, y = 0) {
  b.flag(x, y, z, 0, h, 0);
  live(() => b.cloth(x, y + h, z, len, len * 0.6, live.t, mat));
}

/** Low fence round a yard. */
function fence(b, x, z, w, d, h = 12, mat = "timber") {
  const posts = (x0, z0, x1, z1) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 14));
    for (let i = 0; i <= n; i++) b.box(x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, 3, h, 3, mat);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (x0 === x1) b.box(cx, h * 0.6, cz, 2, 2.5, len, mat);
    else b.box(cx, h * 0.6, cz, len, 2.5, 2, mat);
  };
  posts(x - w / 2, z + d / 2, x + w / 2, z + d / 2);
  posts(x + w / 2, z - d / 2, x + w / 2, z + d / 2);
  posts(x - w / 2, z - d / 2, x - w / 2, z + d / 2);
}

/** A crate or barrel pile. */
function crates(b, x, z, n, seed) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const px = x + (rnd() - 0.5) * 30;
    const pz = z + (rnd() - 0.5) * 16;
    if (rnd() < 0.5) b.box(px, 0, pz, 10, 10, 10, "timber", (rnd() - 0.5) * 0.1);
    else b.cyl(px, 0, pz, 5, 11, "timber", 10);
  }
}

/** A mage tower of `levels` storeys tapering upwards, crowned with an orb. */
function mageTower(b, live, levels, o) {
  const { wall, trim, roof, orb } = o;
  let y = 0;
  let r = 34;
  for (let i = 0; i < levels; i++) {
    const h = 44;
    b.cyl(0, y, 0, r, h, wall, 18);
    b.cyl(0, y + h - 4, 0, r + 3, 5, trim, 18);
    b.windowsD(0, y + h * 0.35, r * 0.93, 7, 1, 16, 0, "violetCloth");
    y += h;
    r *= 0.86;
  }
  b.cone(0, y, 0, r * 1.3, 46 + levels * 6, roof, 14);
  const top = y + 46 + levels * 6;
  b.rig.sphere([0, (top + 8) * b.k, 0], 8 * b.k, orb);
  return top;
}

// ---------------------------------------------------------------------------
// Order: plaster and stone, terracotta and slate, golden banners

const OB = "bannerOrder";

function orderHall(level) {
  return (b, live) => {
    if (level === 1) {
      house(b, live, { w: 120, d: 70, h: 62, timber: true, chimney: true });
      return;
    }
    const w = [0, 0, 150, 190, 210][level];
    house(b, live, { w, d: 80, h: 70 + level * 6, door: false, windows: level + 1, roof: level >= 3 ? "slate" : "terracotta" });
    b.door(0, 0, 41, 22, 34, "stainedWood");
    if (level >= 2) keep(b, live, { x: 0, z: -10, w: 40, h: 120 + level * 12, wall: "plaster", roof: "terracotta", flag: OB });
    if (level >= 3) {
      for (const s of [-1, 1]) house(b, live, { x: s * (w / 2 + 30), z: 10, w: 60, d: 60, h: 56, door: false, windows: 1 });
      b.box(0, 0, 52, 70, 6, 20, "stone");
    }
    if (level >= 4) {
      for (let i = 0; i < 6; i++) b.cyl(-50 + i * 20, 6, 52, 4, 60, "ivory", 10);
      b.box(0, 66, 52, 130, 8, 16, "ivory");
      b.gable(0, 74, 52, 134, 22, 20, "ivory", "x");
      b.cyl(0, 175, -10, 30, 20, "ivory", 20);
      b.rig.sphere([0, 195 * b.k, -10 * b.k], 30 * b.k, "gilt");
    }
  };
}

function orderFort(level) {
  return (b, live) => {
    const w = [0, 200, 240, 290][level];
    curtain(b, { x: 0, z: 0, w, h: 56 + level * 6, gate: 34 });
    for (const s of [-1, 1]) {
      if (level === 1) keep(b, live, { x: (s * w) / 2, z: 0, w: 42, h: 92, flag: s < 0 ? OB : null });
      else tower(b, live, { x: (s * w) / 2, z: 4, r: 26 + level * 2, h: 96 + level * 12, roof: "slate", flag: OB });
    }
    if (level >= 2) keep(b, live, { x: 0, z: -40, w: 74, h: 150 + level * 14, flag: OB, roof: level === 3 ? "slate" : undefined });
    if (level >= 3) {
      for (const s of [-1, 1]) tower(b, live, { x: s * 62, z: -70, r: 22, h: 190, roof: "slate", flag: OB });
      curtain(b, { x: 0, z: -95, w: 160, h: 70 });
    }
  };
}

function orderGuild(level) {
  return (b, live) => {
    mageTower(b, live, level, { wall: "plaster", trim: "stone", roof: "slate", orb: "arcane" });
    if (level >= 3) house(b, live, { x: -58, z: 10, w: 50, d: 44, h: 40, door: false, windows: 1, roof: "slate" });
  };
}

function orderDwelling(tier, up) {
  return (b, live) => {
    const big = up ? 1.15 : 1;
    switch (tier) {
      case 1: // Stone-throwers' cottages.
        house(b, live, { w: 90 * big, d: 60, h: 48, timber: true, chimney: true });
        house(b, live, { x: -80, z: -26, w: 60, d: 50, h: 40, roof: up ? "slate" : "thatch", windows: 1 });
        if (up) fence(b, 20, 36, 160, 40);
        break;
      case 2: // Shield barracks.
        house(b, live, { w: 170 * big, d: 64, h: 54, wall: up ? "stone" : "plaster", windows: 4 });
        for (let i = 0; i < 3; i++) b.cyl(-50 + i * 40, 26, 34, 11, 2, "timber", 12);
        if (up) keep(b, live, { x: 100, z: -6, w: 40, h: 110, flag: OB });
        break;
      case 3: // Kennels.
        house(b, live, { w: 110, d: 60, h: 44, wall: up ? "stone" : "timber", roof: up ? "slate" : "thatch", windows: 1 });
        fence(b, 0, 40, 150, 50);
        if (up) tower(b, live, { x: -70, z: -10, r: 20, h: 90, roof: "slate" });
        break;
      case 4: // Crossbow tower.
        if (up) {
          keep(b, live, { w: 64, h: 170, flag: OB });
          house(b, live, { x: 66, z: 10, w: 60, d: 50, h: 48, windows: 1 });
        } else {
          for (const [dx, dz] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) b.box(dx, 0, dz, 6, 120, 6, "timber");
          b.box(0, 120, 0, 66, 8, 66, "timber");
          b.hip(0, 128, 0, 70, 36, 70, "thatch");
          b.box(0, 60, 0, 52, 4, 52, "timber");
        }
        break;
      case 5: // Guardhouse with standards.
        house(b, live, { w: 130 * big, d: 74, h: 66, wall: "stone", roof: up ? "slate" : "terracotta", windows: 3 });
        banner(b, live, -80, 30, 110, 30, OB);
        if (up) {
          banner(b, live, 80, 30, 110, 30, OB);
          keep(b, live, { x: 0, z: -40, w: 50, h: 130 });
        }
        break;
      case 6: // Chapel of the warrior monks.
        house(b, live, { w: 100, d: 110 * big, h: 70, wall: up ? "ivory" : "plaster", roof: "slate", along: "d", windows: 2 });
        keep(b, live, { x: 0, z: 46, w: 36, h: 120, wall: up ? "ivory" : "plaster", roof: "slate" });
        b.rig.sphere([0, (120 + 2 + 36 * 0.9 + 6) * b.k, 46 * b.k], 5 * b.k, "gilt");
        if (up) for (const s of [-1, 1]) tower(b, live, { x: s * 64, z: 40, r: 16, h: 100, wall: "ivory", roof: "slate" });
        break;
      case 7: // Lion den under a rock, a golden pavilion when upgraded.
        b.rock(-50, -20, 60, 40, 70, 73, "dune");
        b.rock(50, -26, 60, 40, 80, 74, "dune");
        for (const s of [-1, 1]) b.box(s * 34, 0, 30, 18, 60, 18, "stone");
        b.box(0, 60, 30, 90, 14, 22, "stone");
        b.box(0, 0, 32, 50, 58, 4, "basalt");
        if (up) {
          for (const [dx, dz] of [[-40, -40], [40, -40], [-40, -90], [40, -90]]) b.cyl(dx, 0, dz, 5, 70, "gilt", 10);
          b.cone(0, 70, -65, 70, 50, "bannerOrder", 12);
          banner(b, live, 0, -65, 30, 24, OB, 120);
        }
        break;
    }
  };
}

const ORDER = {
  villageHall: { draw: orderHall(1) },
  townHall: { draw: orderHall(2) },
  cityHall: { big: true, draw: orderHall(3) },
  capitol: { big: true, draw: orderHall(4) },
  fort: { big: true, draw: orderFort(1) },
  citadel: { big: true, draw: orderFort(2) },
  castle: { big: true, draw: orderFort(3) },
  tavern: { draw: (b, live) => {
    house(b, live, { w: 120, d: 70, h: 60, timber: true, chimney: true, roof: "terracotta" });
    b.box(-72, 30, 30, 2, 2, 20, "darkSteel");
    b.box(-72, 18, 40, 16, 12, 2, "timber");
    crates(b, 74, 30, 4, 11);
  } },
  marketplace: { draw: (b, live) => {
    for (const [dx, dz, mat] of [[-55, 0, "crimsonCloth"], [10, -20, "bannerOrder"], [70, 10, "canvas"]]) {
      for (const [px, pz] of [[-20, -16], [20, -16], [-20, 16], [20, 16]]) b.box(dx + px, 0, dz + pz, 3, 36, 3, "timber");
      b.box(dx, 18, dz + 10, 40, 10, 14, "timber");
      b.gable(dx, 36, dz, 50, 16, 42, mat === "bannerOrder" ? "violetCloth" : mat, "x");
    }
    crates(b, 0, 40, 6, 21);
  } },
  resourceSilo: { draw: (b) => {
    b.cyl(0, 0, 0, 34, 90, "timber", 18);
    for (let i = 1; i < 4; i++) b.cyl(0, i * 22, 0, 35.5, 3, "darkSteel", 18);
    b.cone(0, 90, 0, 42, 44, "terracotta", 14);
    house(b, () => {}, { x: 64, z: 14, w: 60, d: 46, h: 36, wall: "timber", roof: "thatch", windows: 0, door: false });
    b.stones(-60, 30, 22, 6, 33, "stone");
    for (let i = 0; i < 4; i++) b.rig.limb([(40 + i * 6) * b.k, (4 + (i % 2) * 6) * b.k, 40 * b.k], 4 * b.k, [(40 + i * 6) * b.k, (4 + (i % 2) * 6) * b.k, 60 * b.k], 4 * b.k, "bark");
  } },
  blacksmith: { draw: (b, live) => {
    house(b, live, { w: 110, d: 70, h: 50, wall: "stone", roof: "slate", windows: 1, door: false });
    b.box(-30, 0, 36, 30, 34, 3, "basalt");
    b.box(40, 50, -10, 18, 70, 18, "stone");
    live(() => b.smoke(40, 122, -10, 1.3, live.t));
    b.box(-10, 0, 56, 18, 8, 10, "darkSteel");
    b.box(-10, 8, 56, 26, 6, 10, "darkSteel");
  } },
  mageGuild1: { draw: orderGuild(1) },
  mageGuild2: { draw: orderGuild(2) },
  mageGuild3: { draw: orderGuild(3) },
  mageGuild4: { draw: orderGuild(4) },
  drillYard: { draw: (b) => {
    fence(b, 0, 0, 180, 90);
    for (const [dx, dz] of [[-40, 0], [10, 10], [60, -10]]) {
      b.rig.limb([dx * b.k, 0, dz * b.k], 2.5 * b.k, [dx * b.k, 46 * b.k, dz * b.k], 2.5 * b.k, "timber");
      b.rig.limb([(dx - 14) * b.k, 34 * b.k, dz * b.k], 2 * b.k, [(dx + 14) * b.k, 34 * b.k, dz * b.k], 2 * b.k, "timber");
      b.rig.sphere([dx * b.k, 50 * b.k, dz * b.k], 7 * b.k, "linen");
      b.rig.limb([dx * b.k, 26 * b.k, dz * b.k], 8 * b.k, [dx * b.k, 40 * b.k, dz * b.k], 9 * b.k, "linen");
    }
    house(b, () => {}, { x: -70, z: -50, w: 60, d: 40, h: 36, wall: "timber", roof: "thatch", windows: 0 });
  } },
  knightsCourt: { draw: (b, live) => {
    for (const s of [-1, 1]) curtain(b, { x: s * 60, z: 0, w: 80, h: 40, d: 10 });
    curtain(b, { x: 0, z: -60, w: 200, h: 40, d: 10 });
    house(b, live, { x: 0, z: -40, w: 110, d: 50, h: 60, wall: "plaster", roof: "slate", windows: 3 });
    for (const s of [-1, 1]) banner(b, live, s * 104, 4, 96, 30, OB);
    b.box(0, 0, 10, 40, 4, 40, "stone");
  } },
};
for (let t = 1; t <= 7; t++) {
  ORDER[`dwelling${t}`] = { draw: orderDwelling(t, false) };
  ORDER[`upgradedDwelling${t}`] = { draw: orderDwelling(t, true) };
}

// ---------------------------------------------------------------------------
// Forest: timber, thatch and living wood, green banners

const FB = "bannerForest";

function forestHall(level) {
  return (b, live) => {
    if (level <= 2) {
      house(b, live, { w: 110 + level * 30, d: 70, h: 52 + level * 6, wall: "timber", roof: "thatch", roofH: 60, chimney: true, chimneyMat: "stone" });
      b.tree(-90, 0, -30, 1.1 + level * 0.2, "foliage", 5 + level);
      if (level === 2) banner(b, live, 100, 20, 90, 26, FB);
      return;
    }
    // A great tree with platforms and a hall at its roots.
    const s = level === 3 ? 1 : 1.25;
    b.rig.limb([0, 0, -20 * b.k], 36 * s * b.k, [0, 170 * s * b.k, -20 * b.k], 22 * s * b.k, "bark");
    for (const [dx, dy] of [[-60, 120], [60, 140]]) b.rig.limb([0, dy * s * 0.8 * b.k, -20 * b.k], 10 * s * b.k, [dx * s * b.k, (dy + 30) * s * b.k, -20 * b.k], 6 * s * b.k, "bark");
    b.tree(0, 110 * s, -20, 1.8 * s, "foliage", 9);
    b.cyl(0, 110 * s, -20, 60 * s, 6, "timber", 18);
    house(b, live, { w: 130 * s, d: 64, h: 54, wall: "timber", roof: "moss", roofH: 44, z: 30, windows: 2 });
    banner(b, live, -80 * s, 30, 100, 28, FB);
    if (level === 4) banner(b, live, 80 * s, 30, 100, 28, FB);
  };
}

function forestFort(level) {
  return (b, live) => {
    const w = [0, 220, 260, 300][level];
    b.palisade(-w / 2, 20, w / 2, 20, 60 + level * 8, 7);
    b.box(0, 0, 26, 40, 44, 4, "stainedWood");
    for (const s of [-1, 1]) {
      if (level === 1) {
        for (const [dx, dz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) b.box((s * w) / 2 + dx, 0, 20 + dz, 5, 96, 5, "timber");
        b.box((s * w) / 2, 96, 20, 44, 6, 44, "timber");
        b.hip((s * w) / 2, 102, 20, 48, 30, 48, "thatch");
      } else tower(b, live, { x: (s * w) / 2, z: 20, r: 24 + level * 2, h: 100 + level * 10, wall: level === 3 ? "stone" : "timber", roof: "moss", flag: FB });
    }
    b.palisade(-w / 2, 20, -w / 2, -70, 60, 7);
    b.palisade(w / 2, 20, w / 2, -70, 60, 7);
    if (level >= 2) {
      b.tree(0, 0, -50, 2.2 + level * 0.3, "foliage", 31 + level);
      banner(b, live, 0, -50, 160 + level * 30, 34, FB);
    }
    if (level >= 3) for (const s of [-1, 1]) tower(b, live, { x: s * 70, z: -40, r: 22, h: 170, wall: "stone", roof: "moss", flag: FB });
  };
}

function forestGuild(level) {
  return (b, live) => {
    // A ring of standing stones round a glowing crystal; each level raises more stones and a taller crystal.
    const n = 3 + level;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, n - 1)) + Math.PI;
      const x = Math.cos(a) * 70;
      const z = Math.sin(a) * 40 + 10;
      b.box(x, 0, z, 18, 50 + level * 10 + (i % 2) * 14, 12, "cliff", -0.05);
      b.box(x, 50 + level * 10 + (i % 2) * 14 - 8, z + 3, 19, 8, 9, "moss");
    }
    b.cyl(0, 0, 0, 26, 12, "stone", 16);
    b.cone(0, 12, 0, 10, 40 + level * 14, "crystal", 6);
    b.rig.sphere([0, (40 + level * 16) * b.k, 0], (8 + level) * b.k, "glowGreen");
    if (level >= 3) b.tree(80, 0, -30, 1.3, "foliage", 40 + level);
  };
}

function forestDwelling(tier, up) {
  return (b, live) => {
    const big = up ? 1.2 : 1;
    switch (tier) {
      case 1: // Hive tree.
        b.tree(0, 0, -10, 1.8 * big, "foliage", 51);
        b.rig.sphere([20 * b.k, 70 * big * b.k, 30 * b.k], 16 * big * b.k, up ? "royalChitin" : "chitin");
        b.rig.sphere([-30 * b.k, 90 * big * b.k, 26 * b.k], 12 * big * b.k, "chitin");
        if (up) b.rig.sphere([10 * b.k, 120 * b.k, 34 * b.k], 10 * b.k, "chitin");
        break;
      case 2: // Falconers' perch.
        for (const [dx, dz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) b.box(dx, 0, dz, 6, 110 * big, 6, "bark");
        b.box(0, 110 * big, 0, 60, 6, 60, "timber");
        b.hip(0, 116 * big, 0, 66, 34, 66, "thatch");
        for (let i = 0; i < (up ? 4 : 2); i++) b.rig.limb([(-30 + i * 20) * b.k, 70 * b.k, 32 * b.k], 2 * b.k, [(-30 + i * 20) * b.k, 70 * b.k, 46 * b.k], 2 * b.k, "bark");
        house(b, live, { x: 60, z: 20, w: 50, d: 40, h: 34, wall: "timber", roof: "thatch", windows: 1, door: false });
        break;
      case 3: // Boar wallow.
        house(b, live, { w: 90 * big, d: 60, h: 34, wall: "bark", roof: "thatch", roofH: 40, windows: 0 });
        fence(b, 0, 36, 150, 56, 14, "bark");
        b.box(30, 0, 50, 50, 2, 26, "leather");
        break;
      case 4: // Bear cave.
        b.rock(-30, -10, 60 * big, 40, 70 * big, 81);
        b.rock(40, -20, 55 * big, 40, 60 * big, 84);
        b.rock(0, -40, 50, 30, 90 * big, 85);
        b.box(0, 0, 24, 34, 36, 4, "basalt");
        b.tree(-70, 0, -40, 1.2, "foliage", 82);
        if (up) b.tree(70, 0, -40, 1.4, "foliage", 83);
        break;
      case 5: // Druid grove.
        for (let i = 0; i < 5; i++) {
          const a = Math.PI + (Math.PI * (i + 0.5)) / 5;
          b.box(Math.cos(a) * 70, 0, Math.sin(a) * 34, 16, 60 + (i % 2) * 14, 12, "cliff");
        }
        b.tree(0, 0, -40, 2 * big, "foliage", 91);
        b.box(0, 0, 20, 30, 14, 18, "stone");
        b.rig.sphere([0, 24 * b.k, 20 * b.k], 6 * b.k, "glowGreen");
        if (up) for (const s of [-1, 1]) banner(b, live, s * 60, 30, 80, 24, FB);
        break;
      case 6: // Wolf den in the rocks.
        b.rock(-40, -10, 50, 36, 50 * big, 61);
        b.rock(30, -16, 60, 40, 60 * big, 63);
        b.rock(80, 10, 30, 24, 30, 64);
        b.box(0, 0, 20, 30, 28, 4, "basalt");
        b.tree(-60, 0, -50, 1.3, "foliage", 62);
        for (let i = 0; i < 3; i++) b.rig.limb([(-30 + i * 14) * b.k, 2 * b.k, 40 * b.k], 2 * b.k, [(-20 + i * 14) * b.k, 2 * b.k, 48 * b.k], 2 * b.k, "bone");
        if (up) banner(b, live, 70, 30, 90, 26, FB);
        break;
      case 7: // Serpent pool.
        for (const [dx, dz, r] of [[-100, -20, 26], [100, -10, 22], [-60, -40, 18], [60, -44, 20]]) b.rock(dx, dz, r, r * 0.7, r * 0.8, 70 + dx, "cliff");
        b.box(0, 0, 10, 180 * big, 5, 70, "stone");
        b.water(0, 5, 10, 170 * big, 60, 0, "water");
        live(() => b.water(0, 6, 10, 170 * big, 60, live.t));
        b.tree(-110, 0, -40, 1.6, "foliage", 72);
        if (up) for (const s of [-1, 1]) b.box(s * 100, 0, -20, 20, 90, 14, "cliff");
        break;
    }
  };
}

const FOREST = {
  villageHall: { draw: forestHall(1) },
  townHall: { draw: forestHall(2) },
  cityHall: { draw: forestHall(3) },
  capitol: { big: true, draw: forestHall(4) },
  fort: { big: true, draw: forestFort(1) },
  citadel: { big: true, draw: forestFort(2) },
  castle: { big: true, draw: forestFort(3) },
  tavern: { draw: (b, live) => {
    house(b, live, { w: 110, d: 70, h: 50, wall: "timber", roof: "thatch", roofH: 56, chimney: true });
    b.tree(80, 0, -20, 1.3, "foliage", 101);
    crates(b, -60, 40, 3, 13);
  } },
  marketplace: { draw: (b) => {
    b.tree(0, 0, -30, 2.2, "foliage", 111);
    for (const [dx, dz, mat] of [[-60, 20, "forestCloth"], [60, 20, "canvas"]]) {
      for (const [px, pz] of [[-18, -14], [18, -14], [-18, 14], [18, 14]]) b.box(dx + px, 0, dz + pz, 3, 32, 3, "bark");
      b.box(dx, 14, dz + 8, 36, 10, 12, "timber");
      b.gable(dx, 32, dz, 46, 14, 38, mat, "x");
    }
    crates(b, 0, 46, 5, 23);
  } },
  resourceSilo: { draw: (b) => {
    // The gem store: a stone hut over a crystal seam.
    house(b, () => {}, { w: 80, d: 56, h: 40, wall: "stone", roof: "moss", windows: 0 });
    for (const [dx, dz, h] of [[-60, 30, 30], [-44, 40, 20], [-70, 46, 16], [56, 40, 22]]) b.cone(dx, 0, dz, 8, h, "crystal", 6);
  } },
  blacksmith: { draw: (b, live) => {
    house(b, live, { w: 100, d: 64, h: 44, wall: "timber", roof: "thatch", windows: 1, door: false });
    b.box(-24, 0, 33, 30, 30, 3, "basalt");
    b.box(36, 44, -10, 16, 60, 16, "stone");
    live(() => b.smoke(36, 106, -10, 1.2, live.t));
    b.box(-6, 0, 52, 22, 12, 10, "darkSteel");
  } },
  sanctuaryOfGrowth: { draw: (b, live) => {
    b.box(0, 0, 10, 120, 4, 70, "turf");
    for (let i = 0; i < 6; i++) b.tree(-50 + i * 20, 4, -10 + (i % 2) * 30, 0.55, "foliage", 120 + i);
    b.cyl(0, 4, 40, 18, 8, "stone", 14);
    b.water(0, 12, 40, 26, 22, 0, "water");
    live(() => b.water(0, 13, 40, 26, 22, live.t));
    b.cyl(0, 12, 40, 4, 22, "stone", 10);
  } },
  springOfLuck: { draw: (b, live) => {
    for (const [dx, dz, r] of [[-60, 10, 18], [60, 14, 16], [40, -40, 20]]) b.rock(dx, dz, r, r * 0.7, r * 0.8, 130 + dx, "cliff");
    b.cyl(0, 0, 0, 50, 8, "stone", 20);
    b.water(0, 8, 0, 80, 60, 0, "water");
    live(() => b.water(0, 9, 0, 80, 60, live.t));
    b.box(0, 0, -40, 24, 60, 14, "cliff");
    b.rig.sphere([0, 66 * b.k, -40 * b.k], 7 * b.k, "gilt");
    b.tree(-70, 0, -40, 1.3, "foliage", 132);
  } },
};
for (let lv = 1; lv <= 5; lv++) FOREST[`mageGuild${lv}`] = { draw: forestGuild(lv) };
for (let t = 1; t <= 7; t++) {
  FOREST[`dwelling${t}`] = { draw: forestDwelling(t, false) };
  FOREST[`upgradedDwelling${t}`] = { draw: forestDwelling(t, true) };
}

export const TOWN_DESIGNS = { order: ORDER, forest: FOREST };

// ---------------------------------------------------------------------------
// The town on the adventure map

/** The faction's town on the map: walls, a keep, towers and roofs; owner flags in `pennant` (drawn by live). */
export function drawMapTown(b, faction, live) {
  if (faction === "order") {
    curtain(b, { x: 0, z: 40, w: 220, h: 40, gate: 30 });
    for (const s of [-1, 1]) {
      curtain(b, { x: s * 110, z: -10, w: 10, h: 40, d: 100 });
      tower(b, live, { x: s * 110, z: 40, r: 18, h: 66, roof: "slate", flag: s < 0 ? "pennant" : null });
      tower(b, live, { x: s * 110, z: -60, r: 16, h: 60, roof: "slate" });
    }
    curtain(b, { x: 0, z: -60, w: 220, h: 40 });
    house(b, live, { x: -55, z: -5, w: 60, d: 50, h: 40, windows: 1 });
    house(b, live, { x: 60, z: 0, w: 50, d: 44, h: 36, windows: 1, roof: "slate" });
    const top = keep(b, live, { x: 0, z: -25, w: 56, h: 110 });
    b.flag(0, top, -25, 0, 30, 0);
    live(() => b.cloth(0, top + 30, -25, 34, 20, live.t, "pennant"));
    return;
  }
  b.palisade(-110, 40, 110, 40, 46, 6);
  b.palisade(-110, 40, -110, -60, 44, 6);
  b.palisade(110, 40, 110, -60, 44, 6);
  b.palisade(-110, -60, 110, -60, 44, 6);
  b.box(0, 0, 46, 30, 32, 4, "stainedWood");
  for (const s of [-1, 1]) tower(b, live, { x: s * 110, z: 40, r: 18, h: 70, wall: "timber", roof: "moss", flag: s < 0 ? "pennant" : null });
  b.tree(0, 0, -20, 1.6, "foliage", 141);
  house(b, live, { x: -60, z: 0, w: 60, d: 44, h: 34, wall: "timber", roof: "thatch", roofH: 34, windows: 1 });
  house(b, live, { x: 62, z: -4, w: 54, d: 44, h: 32, wall: "timber", roof: "thatch", roofH: 32, windows: 1 });
  b.flag(0, 0, 10, 0, 175, 0);
  live(() => b.cloth(0, 175, 10, 34, 20, live.t, "pennant"));
}
