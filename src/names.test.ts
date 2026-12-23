// The games our ideas come from are named only as sources in docs/mechanics/ and PROJECT.md section 2: no file of
// src/ or scripts/ (code, comments, tests, keys, texts, data) names them. The names are put together from parts
// here, so that this file passes its own scan.
import { describe, expect, it } from "vitest";

const NAMES = [["Brig", "andine"], ["Ho", "MM", "3"]].map((parts) => parts.join("").toLowerCase());

/** The two calls of node:fs used here. The files are read from disk: Vitest gives every stylesheet out empty, `?raw` or not. */
interface Files {
  readdirSync(folder: URL, options: { recursive: true; withFileTypes: true }): { name: string; parentPath: string; isFile(): boolean }[];
  readFileSync(path: string, encoding: "utf8"): string;
}
const { readdirSync, readFileSync } = (globalThis as unknown as { process: { getBuiltinModule(id: "node:fs"): Files } }).process.getBuiltinModule("node:fs");

/** Every file of src/ and scripts/: its path from the project folder and its text. */
const FILES = ["src", "scripts"].flatMap((folder) =>
  readdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = `${entry.parentPath}/${entry.name}`.replace(/\/+/g, "/");
      return { path: path.slice(path.lastIndexOf(`/${folder}/`) + 1), text: readFileSync(path, "utf8") };
    }),
);

describe("names of other games", () => {
  it("reads every kind of file of src/ and scripts/", () => {
    for (const path of ["src/names.test.ts", "src/main.tsx", "src/ui/styles.css", "src/i18n/ru.ts", "src/game/testing/saves/v10-siege.json", "scripts/sim.mjs", "scripts/sim/baseline.json"]) {
      expect(FILES.find((f) => f.path === path)?.text.length, path).toBeGreaterThan(0);
    }
  });

  it("no path and no text names them, whatever the letter case", () => {
    const found = FILES.flatMap(({ path, text }) => {
      const lines = [path, ...text.split("\n")].map((line) => line.toLowerCase());
      return NAMES.flatMap((name) => lines.flatMap((line, i) => (line.includes(name) ? [`${path}${i === 0 ? "" : `:${i}`} names "${name}"`] : [])));
    });
    expect(found).toEqual([]);
  });
});
