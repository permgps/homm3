// Guards the shipped art under public/assets: painted art is webp (only the
// raster files listed below are allowed in another format), and every atlas page
// fits the 4096 px a side that phones' GPUs take.
//
// The project has no Node type declarations, so node:fs and node:path are loaded
// with the few signatures this test uses.
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS } from "../game";
import { CREATURE_ATLASES } from "./creatureAtlases";
import { BATTLEFIELD_ATLAS, BATTLE_BANNER_ATLAS, BATTLE_PAINTED_ATLAS, BATTLE_RELIEF_ATLAS, lineBase, mapStance } from "./sprites";

interface DirEntry {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}
interface NodeFs {
  readdirSync(path: string, options: { withFileTypes: true }): DirEntry[];
  readFileSync(path: string): Uint8Array;
  readFileSync(path: string, encoding: "utf8"): string;
}
interface NodePath {
  join(...parts: string[]): string;
  relative(from: string, to: string): string;
  extname(path: string): string;
}

const fs = (await import(/* @vite-ignore */ "node:fs" as string)) as NodeFs;
const path = (await import(/* @vite-ignore */ "node:path" as string)) as NodePath;
const CWD = (globalThis as unknown as { process: { cwd(): string } }).process.cwd();
const ROOT = path.join(CWD, "public/assets");

/** Raster files allowed outside webp: the cursors and the painted interface PNGs. */
const ALLOWED_RASTER = [
  "public/assets/ui/cursor-gauntlet.png",
  "public/assets/ui/cursor-hand.png",
  "public/assets/ui/cursor-sword.png",
  "public/assets/ui/painted/button.png",
  "public/assets/ui/painted/button-down.png",
  "public/assets/ui/painted/frame.png",
  "public/assets/ui/painted/slot.png",
  "public/assets/ui/painted/thin.png",
];

/**
 * Weight budget of the painted picture atlases, all pages together (KB): pictures are
 * sized for their slots and packed at a painted-art webp quality (scripts/pack-art.mjs),
 * so a heavier atlas means an oversized or badly compressed frame. ~20 % headroom.
 */
const PAINTED_BUDGET_KB: Record<string, number> = {
  // 127 portraits and four class emblems, 8.6 KB a picture as before the stages of the lines had theirs.
  "portraits/portraits": 1130,
  "icons/painted": 560,
  "icons/ranks": 120,
  // Three medals of 144 px on a clear ground (about 15 KB).
  "icons/medals": 24,
  // Fifteen battlefield hexes of 168 px: a hex is up to 60 px wide on a phone of three times the density.
  "battle/relief": 200,
  // The banner in two layers and its icon (about 10 KB).
  "battle/banner": 16,
  "map/painted": 520,
  "nature/painted": 400,
  "relief/painted": 440,
  "battle/painted": 64,
};

const RASTER_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tif", ".tiff", ".avif"]);
const MAX_SIDE = 4096;

/** Every file under the directory, as paths relative to the repository root with forward slashes. */
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(path.relative(CWD, full).split("\\").join("/"));
  }
  return out;
}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
/** Unsigned little-endian integer of `n` bytes at `at`. */
const le = (b: Uint8Array, at: number, n: number) => {
  let v = 0;
  for (let i = n - 1; i >= 0; i--) v = v * 256 + b[at + i];
  return v;
};

/** Canvas size of a WebP file from its RIFF header (first chunk: VP8X, VP8L or VP8). */
function webpSize(bytes: Uint8Array): { w: number; h: number } | string {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 12) !== "WEBP") return "not a RIFF WEBP file";
  const fourcc = ascii(bytes, 12, 16);
  if (fourcc === "VP8X") return { w: le(bytes, 24, 3) + 1, h: le(bytes, 27, 3) + 1 };
  if (fourcc === "VP8L") {
    if (bytes[20] !== 0x2f) return "VP8L without its signature";
    const b = le(bytes, 21, 4);
    return { w: (b % 0x4000) + 1, h: (Math.floor(b / 0x4000) % 0x4000) + 1 };
  }
  if (fourcc === "VP8 ") {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return "VP8 without its start code";
    return { w: le(bytes, 26, 2) & 0x3fff, h: le(bytes, 28, 2) & 0x3fff };
  }
  return `unknown first chunk ${JSON.stringify(fourcc)}`;
}

describe("assets", () => {
  const files = walk(ROOT);

  it("no new raster files", () => {
    const allowed = new Set(ALLOWED_RASTER);
    const offending = files.filter((f) => RASTER_EXT.has(path.extname(f).toLowerCase()) && !allowed.has(f));
    expect(offending, `raster files outside the allow-list: ${offending.join(", ")}`).toEqual([]);
  });

  it("painted picture atlases stay within their weight budget", () => {
    for (const [atlas, budget] of Object.entries(PAINTED_BUDGET_KB)) {
      const json = path.join(ROOT, `${atlas}.json`);
      const page0 = JSON.parse(fs.readFileSync(json, "utf8")) as { meta: { image: string; related_multi_packs?: string[] } };
      const dir = path.join(ROOT, atlas, "..");
      const pages = [page0, ...(page0.meta.related_multi_packs ?? []).map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as typeof page0)];
      const kb = pages.reduce((sum, page) => sum + fs.readFileSync(path.join(dir, page.meta.image)).length, 0) / 1024;
      expect(Math.round(kb), `${atlas}: ${Math.round(kb)} KB of ${budget} KB`).toBeLessThanOrEqual(budget);
    }
  });

  // docs/mechanics/visual-study.md#budget
  describe("the figures keep their sizes", () => {
    const creatureFiles = files.filter((f) => f.startsWith("public/assets/creatures/"));
    const weightKB = (names: string[]) => names.reduce((sum, f) => sum + fs.readFileSync(path.join(CWD, f)).length, 0) / 1024;
    interface Page {
      frames: Record<string, { sourceSize: { w: number } }>;
      meta: { related_multi_packs?: string[] };
    }
    /** The pages of an atlas under public/assets, each as its json and its picture. */
    const filesOf = (atlas: string): string[] => {
      const file = `public/assets/${atlas}.json`;
      const first = JSON.parse(fs.readFileSync(path.join(CWD, file), "utf8")) as Page;
      const pages = [file, ...(first.meta.related_multi_packs ?? []).map((name) => file.slice(0, file.lastIndexOf("/") + 1) + name)];
      return pages.flatMap((page) => [page, page.replace(/json$/, "webp")]);
    };
    const frameSide = (atlas: string) => Object.values((JSON.parse(fs.readFileSync(path.join(ROOT, `${atlas}.json`), "utf8")) as Page).frames)[0].sourceSize.w;
    const ids = Object.keys(CREATURE_ATLASES);

    it("a creature on one hex 450 KB, on two 700 KB", () => {
      for (const id of ids) {
        const kb = weightKB(filesOf(`creatures/${id}`));
        const limit = CREATURES[id].size === 2 ? 700 : 450;
        expect(frameSide(`creatures/${id}`), `${id}: side of a frame`).toBe(CREATURES[id].size === 2 ? 256 : 192);
        expect(kb, `${id}: ${kb.toFixed(0)} KB of ${limit}`).toBeLessThanOrEqual(limit);
      }
    });

    it("a stance for the map 60 KB", () => {
      for (const id of ids.filter((one) => !CREATURES[one].summonOnly)) {
        const kb = weightKB(filesOf(mapStance(id).atlas));
        expect(kb, `${id}: ${kb.toFixed(0)} KB of 60`).toBeLessThanOrEqual(60);
      }
    });

    it("all creature files 60 MB, and none that nothing loads", () => {
      expect(weightKB(creatureFiles) / 1024).toBeLessThanOrEqual(60);
      const used = [BATTLEFIELD_ATLAS, ...ids.map((id) => `creatures/${id}`), ...ids.filter((id) => !CREATURES[id].summonOnly).map((id) => mapStance(id).atlas)];
      expect([...creatureFiles].sort()).toEqual(used.flatMap(filesOf).sort());
    });

    it("everything a battle loads 8 MB: seven stacks a side, the heaviest creature of each line", () => {
      const heaviest: Record<string, number> = {};
      for (const id of ids) heaviest[lineBase(id)] = Math.max(heaviest[lineBase(id)] ?? 0, weightKB(filesOf(`creatures/${id}`)));
      const lines = Object.values(FACTIONS).flatMap((faction) => Object.values(faction.creatures).map((line) => heaviest[line.base]));
      expect(lines).toHaveLength(14);
      const field = [BATTLEFIELD_ATLAS, BATTLE_PAINTED_ATLAS, BATTLE_RELIEF_ATLAS, BATTLE_BANNER_ATLAS].reduce((sum, atlas) => sum + weightKB(filesOf(atlas)), 0);
      const mb = (lines.reduce((sum, kb) => sum + kb, 0) + field) / 1024;
      expect(mb, `${mb.toFixed(2)} MB of 8`).toBeLessThanOrEqual(8);
    });
  });

  it("the credits name every creature's figure, whose work it is and its license", () => {
    const credits = fs.readFileSync(path.join(CWD, "CREDITS.md"), "utf8");
    const rows = credits.split("\n").map((line) => line.split("|").map((cell) => cell.trim()));
    for (const id of Object.keys(CREATURES)) {
      const row = rows.find((cells) => cells[1] === `\`${id}\``);
      expect(row?.length, `${id}: a row of five columns in CREDITS.md`).toBe(7);
      for (const cell of row!.slice(2, -1)) expect(cell, id).not.toBe("");
      expect(row![5], `${id}: license`).toMatch(/^(принадлежит проекту|CC0|CC BY( \d\.0)?)$/);
    }
  });

  it("atlas pages fit 4096", () => {
    const problems: string[] = [];
    for (const f of files) {
      const ext = path.extname(f).toLowerCase();
      if (ext === ".webp") {
        const size = webpSize(fs.readFileSync(f));
        if (typeof size === "string") problems.push(`${f}: ${size}`);
        else if (size.w > MAX_SIDE || size.h > MAX_SIDE) problems.push(`${f}: ${size.w}×${size.h}`);
      } else if (ext === ".json") {
        const data = JSON.parse(fs.readFileSync(f, "utf8")) as { meta?: { size?: { w: number; h: number } } };
        const size = data?.meta?.size;
        if (size && (size.w > MAX_SIDE || size.h > MAX_SIDE)) problems.push(`${f}: meta.size ${size.w}×${size.h}`);
      }
    }
    expect(problems, problems.join("; ")).toEqual([]);
  });
});
