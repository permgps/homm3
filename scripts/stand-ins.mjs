// Writes src/render/map/standIns.ts: how the figure that stands in for a wandering stack is drawn, so that the stack does not
// jump when the stance of its creature has come (docs/mechanics/visual-study.md, "Loading per screen").
//
// The stand-in is the figure of the line's base in the map's own atlas; the stance lies in public/assets/creatures/map/<id>.
// Both atlases know the box of the drawn points of every frame, and the numbers come from these boxes alone, the mean of the loop:
// - the lowest drawn points of both meet;
// - a figure that stands upright gets exactly the height of the stance. To the sides a stance reaches with weapons, flags and
//   cloaks, which a thicker body cannot stand for, so its width follows only as far as STRETCH.upright lets it;
// - a beast on four legs or a serpent, wider than high, was painted long and low: it may be pulled further (STRETCH.lying), and what
//   then remains is shared, so that the top moves as far as each of the sides.
//
// Usage: node scripts/stand-ins.mjs [--check]     (--check writes nothing and fails when the file does not fit the atlases)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "../..");
const ASSETS = join(ROOT, "public/assets");
const FILE = join(ROOT, "src/render/map/standIns.ts");
/** How far height and width may be scaled apart before the figure looks squashed or drawn out. */
const STRETCH = { upright: 1.25, lying: 1.7 };

const read = (file) => JSON.parse(readFileSync(join(ASSETS, file), "utf8"));

/** The drawn box round the point of support, the mean of a loop, in pixels of the map at scale 1. */
function box(atlas, loop) {
  const boxes = atlas.animations[loop].map((name) => {
    const { spriteSourceSize: s, sourceSize: z, anchor: a } = atlas.frames[name];
    return { left: a.x * z.w - s.x, right: s.x + s.w - a.x * z.w, top: a.y * z.h - s.y, bottom: s.y + s.h - a.y * z.h };
  });
  const mean = (side) => boxes.reduce((n, b) => n + b[side], 0) / boxes.length / Number(atlas.meta.scale);
  const [left, right, top, bottom] = ["left", "right", "top", "bottom"].map(mean);
  return { bottom, w: left + right, h: top + bottom };
}

function fit(standIn, stance) {
  const across = stance.w / standIn.w, up = stance.h / standIn.h;
  let [kx, ky] = [across, up];
  if (standIn.w <= standIn.h) kx = Math.min(Math.max(across, up / STRETCH.upright), up * STRETCH.upright);
  else {
    const most = STRETCH.lying, pull = Math.min(Math.max(up / across, 1 / most), most);
    if (pull !== up / across) {
      // ky = pull · kx, and the top is as far from its place as each side: |H − ky·h| = |W − kx·w| / 2 with opposite signs.
      kx = (stance.h + stance.w / 2) / (pull * standIn.h + standIn.w / 2);
      ky = pull * kx;
    }
  }
  return [kx, ky, stance.bottom - standIn.bottom * ky];
}

const own = read("map-objects/map-objects.json");
const bases = Object.keys(own.animations).flatMap((name) => /^monster_(.+)_idle$/.exec(name)?.[1] ?? []);
/** The line of every creature, from the table of the game. */
const lineOf = (() => {
  const text = readFileSync(join(ROOT, "src/render/creatureAtlases.ts"), "utf8");
  const of = {};
  for (const row of text.matchAll(/^ {2}(\w+: \{.*)$/gm)) {
    const ids = [...row[1].matchAll(/(\w+): \{/g)].map((m) => m[1]);
    // A row of a line begins with its base; the neutral creatures stand each for itself.
    for (const id of ids) of[id] = bases.includes(id) ? id : ids[0];
  }
  return of;
})();
const rows = readdirSync(join(ASSETS, "creatures/map"))
  .flatMap((f) => /^(\w+)\.json$/.exec(f)?.[1] ?? [])
  .sort()
  .map((id) => {
    const [x, y, foot] = fit(box(own, `monster_${lineOf[id]}_idle`), box(read(`creatures/map/${id}.json`), `${id}_idle`));
    return `  ${id}: { x: ${+x.toFixed(2)}, y: ${+y.toFixed(2)}, foot: ${+foot.toFixed(1)} },`;
  });
const text = `// Written by scripts/stand-ins.mjs from the boxes of the atlases; do not edit: run it again after a stance has changed.

/**
 * How the figure of the line's base stands in for a creature on the map until its stance is there: its scale across and up, and how
 * far below the point of support its feet are moved, in pixels of the map at scale 1, so that they stand where those of the stance do.
 */
export const STAND_INS: Record<string, { x: number; y: number; foot: number }> = {
${rows.join("\n")}
};
`;
if (!process.argv.includes("--check")) writeFileSync(FILE, text);
else if (readFileSync(FILE, "utf8") !== text) {
  console.error("src/render/map/standIns.ts does not fit the atlases: run node scripts/stand-ins.mjs");
  process.exit(1);
}
