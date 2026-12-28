// Every sound the game plays has its file, every file shipped under public/assets/{sfx,music} and public/sounds is
// credited in CREDITS.md, and every sound is CC0 except the first files, which
// keep the licence their row lists.
//
// The project has no Node type declarations, so node:fs and node:path are loaded with the few
// signatures this test uses.
import { describe, expect, it } from "vitest";
import { CREATURES, SPELLS, WAR_MACHINES, type School } from "../game";
import { TOWN_ART } from "../render/sprites";
import { CREATURE_SOUND_KINDS, SFX_FILES, castSfx, deathSfx, hitSfx, sfxPath, type CreatureSoundKind } from "./audio";

interface NodeFs {
  readdirSync(path: string): string[];
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: "utf8"): string;
}
interface NodePath {
  join(...parts: string[]): string;
}

const fs = (await import(/* @vite-ignore */ "node:fs" as string)) as NodeFs;
const path = (await import(/* @vite-ignore */ "node:path" as string)) as NodePath;
const ROOT = (globalThis as unknown as { process: { cwd(): string } }).process.cwd();
const SFX_DIR = path.join(ROOT, "public/assets/sfx");
const SOUNDS_DIR = path.join(ROOT, "public/sounds");
const MUSIC_DIR = path.join(ROOT, "public/assets/music");

/** The files under public/assets/{sfx,music} that keep a licence of their own, as their row lists it. */
const FIRST_FILES: Record<string, string> = Object.fromEntries(
  [
    ...["step00", "step01", "step02", "step03", "step04", "coins", "wood", "ore", "door", "page", "chest"],
    ...["click", "confirm", "error", "open", "close"],
    ...["monster", "battle", "magic", "pickup"],
  ]
    .map((f) => [`sfx/${f}.mp3`, "CC0 1.0"])
    .concat([["music/town-theme.mp3", "CC0 1.0"]]),
);

const KINDS: CreatureSoundKind[] = ["human", "beast", "flier", "large", "undead"];
const SCHOOLS: School[] = ["air", "earth", "fire", "water"];

/** The rows (cells split on `|`) of the table under a `##` heading of CREDITS.md. */
function creditRows(heading: string): string[][] {
  const lines = fs.readFileSync(path.join(ROOT, "CREDITS.md"), "utf8").split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  expect(start, `heading ## ${heading}`).toBeGreaterThanOrEqual(0);
  const rows: string[][] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    if (!line.startsWith("|") || /^\|[-| ]+\|$/.test(line)) continue;
    rows.push(line.split("|").slice(1, -1).map((c) => c.trim()));
  }
  return rows.slice(1); // the header row
}

describe("sound files", () => {
  it("every Sfx id has at least one file and the file exists", () => {
    const wanted = ["recruit", "build", "levelUp", ...SCHOOLS.map((s) => castSfx(s)), ...KINDS.flatMap((k) => [`hit_${k}`, `death_${k}`])];
    for (const id of wanted) expect(Object.keys(SFX_FILES), `Sfx ${id}`).toContain(id);
    for (const [id, files] of Object.entries(SFX_FILES)) {
      expect(files.length, `Sfx ${id}`).toBeGreaterThan(0);
      for (const file of files) expect(fs.existsSync(path.join(ROOT, "public", sfxPath(file))), `Sfx ${id}: ${sfxPath(file)}`).toBe(true);
    }
  });

  it("every school has its own cast sound and every kind its own hit and death sound", () => {
    expect(new Set(SCHOOLS.map((s) => SFX_FILES[castSfx(s)][0])).size).toBe(SCHOOLS.length);
    expect(new Set(KINDS.map((k) => SFX_FILES[`hit_${k}`][0])).size).toBe(KINDS.length);
    expect(new Set(KINDS.map((k) => SFX_FILES[`death_${k}`][0])).size).toBe(KINDS.length);
  });

  it("every creature and war machine has a sound kind", () => {
    for (const id of [...Object.keys(CREATURES), ...Object.keys(WAR_MACHINES)]) {
      expect(KINDS, `creature or machine ${id}`).toContain(CREATURE_SOUND_KINDS[id]);
      expect(hitSfx(id)).toBe(`hit_${CREATURE_SOUND_KINDS[id]}`);
      expect(deathSfx(id)).toBe(`death_${CREATURE_SOUND_KINDS[id]}`);
    }
    for (const id of Object.keys(CREATURE_SOUND_KINDS)) {
      expect(id in CREATURES || id in WAR_MACHINES, `sound kind of unknown id ${id}`).toBe(true);
    }
  });

  it("the undead and the winged sound as such", () => {
    expect(CREATURE_SOUND_KINDS.boneWarrior).toBe("undead");
    expect(CREATURE_SOUND_KINDS.hornetSwarm).toBe("flier");
    expect(CREATURE_SOUND_KINDS.catapult).toBe("large");
    expect(CREATURE_SOUND_KINDS.swordsman).toBe("human");
    expect(CREATURE_SOUND_KINDS.wolfhound).toBe("beast");
  });

  it("every school of a spell has a cast sound", () => {
    for (const def of Object.values(SPELLS)) for (const s of def.schools) expect(Object.keys(SFX_FILES), s).toContain(castSfx(s));
  });

  it("town music files named in TOWN_ART exist", () => {
    for (const [faction, art] of Object.entries(TOWN_ART)) {
      if (art.music) expect(fs.existsSync(path.join(MUSIC_DIR, `${art.music}.mp3`)), `music of ${faction}`).toBe(true);
    }
  });
});

describe("credits", () => {
  const rows = [...creditRows("Звук"), ...creditRows("Музыка")];
  const shipped = [...fs.readdirSync(SFX_DIR).map((f) => `sfx/${f}`), ...fs.readdirSync(SOUNDS_DIR).map((f) => `sounds/${f}`), ...fs.readdirSync(MUSIC_DIR).map((f) => `music/${f}`)].filter((f) => f.endsWith(".mp3"));

  /** The row that names a file in full, in backticks. */
  const rowOf = (file: string) => rows.find((cells) => cells[0].includes(`\`${file}\``));

  it("every file under public/assets/{sfx,music} and public/sounds is named in a row", () => {
    expect(shipped.length).toBeGreaterThan(0);
    for (const file of shipped) expect(rowOf(file), `CREDITS.md row of ${file}`).toBeDefined();
  });

  it("every row has an author, a source link and a licence", () => {
    for (const cells of rows) {
      expect(cells.length, cells[0]).toBe(4);
      expect(cells[1].length, `author of ${cells[0]}`).toBeGreaterThan(0);
      expect(cells[2], `source of ${cells[0]}`).toMatch(/https:\/\//);
      expect(cells[3].length, `licence of ${cells[0]}`).toBeGreaterThan(0);
    }
  });

  it("every file is CC0 except the first ones, which keep their listed licence", () => {
    for (const file of shipped) {
      const licence = rowOf(file)?.[3] ?? "";
      if (file in FIRST_FILES) expect(licence, file).toBe(FIRST_FILES[file]);
      else expect(licence, `${file} is not one of the first files`).toMatch(/\bCC0\b/);
    }
  });

  it("no row names a forbidden licence", () => {
    for (const cells of rows) expect(cells.join(" "), cells[0]).not.toMatch(/GPL|BY-SA/i);
  });

  it("no credited file is missing", () => {
    for (const cells of rows) {
      for (const [, file] of cells[0].matchAll(/`((?:sfx|music)\/[^`]+)`/g)) expect(shipped, `row names ${file}`).toContain(file);
    }
  });
});
