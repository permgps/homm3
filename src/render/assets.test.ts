// Guards the shipped art under public/assets: painted art is webp (only the
// raster files listed below are allowed in another format), and every atlas page
// fits the 4096 px a side that phones' GPUs take.
//
// The project has no Node type declarations, so node:fs and node:path are loaded
// with the few signatures this test uses.
import { describe, expect, it } from "vitest";
import { CREATURES } from "../game";
import { CREATURE_ATLASES } from "./creatureAtlases";
import { lineBase } from "./sprites";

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
  "portraits/portraits": 560,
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
  it("the figures keep their sizes: a creature on one hex 450 KB, on two 700 KB, all creature files 60 MB, the new figures of a battle 8 MB", () => {
    const kb = (file: string) => fs.readFileSync(path.join(ROOT, "creatures", file)).length / 1024;
    const weight: Record<string, number> = {};
    for (const id of Object.keys(CREATURE_ATLASES)) {
      const page0 = JSON.parse(fs.readFileSync(path.join(ROOT, "creatures", `${id}.json`), "utf8")) as { frames: Record<string, { sourceSize: { w: number } }>; meta: { related_multi_packs?: string[] } };
      const pages = [`${id}.json`, ...(page0.meta.related_multi_packs ?? [])];
      weight[id] = pages.reduce((sum, page) => sum + kb(page) + kb(page.replace(/json$/, "webp")), 0);
      const limit = Object.values(page0.frames)[0].sourceSize.w === 192 ? 450 : 700;
      expect(weight[id], `${id}: ${weight[id].toFixed(0)} KB of ${limit}`).toBeLessThanOrEqual(limit);
    }
    const all = files.filter((f) => f.startsWith("public/assets/creatures/")).reduce((sum, f) => sum + fs.readFileSync(path.join(CWD, f)).length, 0);
    expect(all / 1024 / 1024).toBeLessThanOrEqual(60);
    // Seven stacks a side, one of each line: the heaviest figure of every line, the fourteen heaviest of them.
    const heaviest: Record<string, number> = {};
    for (const id of Object.keys(weight)) if (CREATURES[id]) heaviest[lineBase(id)] = Math.max(heaviest[lineBase(id)] ?? 0, weight[id]);
    const battle = Object.values(heaviest).sort((a, b) => b - a).slice(0, 14).reduce((a, b) => a + b, 0);
    expect(battle / 1024).toBeLessThanOrEqual(8);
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
