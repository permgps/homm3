// No rule reads a creature's attack, defense, speed or hit points, or a
// hero's primary skills, around the bonus system. Scans the non-test sources
// of every module that applies rules; modules that do not exist yet match
// nothing and are covered once they appear. bonus/ and content/ are the
// places where base values are read, so they are not scanned.
import { describe, expect, it } from "vitest";

const SOURCES = import.meta.glob(
  ["../battle/**/*.ts", "../hero/**/*.ts", "../magic/**/*.ts", "../town/**/*.ts", "../adventure/**/*.ts", "../ai/**/*.ts", "../session/**/*.ts"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

/** Files that may write a hero's primary skills (never read them). */
const PRIMARY_WRITERS = ["hero/create.ts", "hero/experience.ts", "hero/primary.ts"];

const CREATURE_STAT = /CREATURES\[[^\]]*\]\??\.(attack|defense|speed|hp)\b/g;
const PRIMARY = /\.primary\b/g;
/** An assignment to the primary skills, or to one of them, at the match position. */
const PRIMARY_WRITE = /\.primary(\.\w+|\[[^\]]+\])?\s*(=|\+=)(?!=)/y;

/** Every bypass in one source file; `path` is relative to src/game ("battle/rules.ts"). */
function scan(path: string, source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(CREATURE_STAT)) out.push(`${path}: reads ${m[0]} around the bonus system`);
  for (const m of source.matchAll(PRIMARY)) {
    PRIMARY_WRITE.lastIndex = m.index;
    const write = PRIMARY_WRITE.test(source);
    if (!(write && PRIMARY_WRITERS.includes(path))) out.push(`${path}: uses ${source.slice(m.index, m.index + 24).split("\n")[0]}`);
  }
  return out;
}

describe("bypass", () => {
  it("found the rule sources", () => {
    const paths = Object.keys(SOURCES);
    expect(paths.some((p) => p.startsWith("../battle/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("../hero/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("../adventure/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("../ai/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("../session/"))).toBe(true);
  });

  it("no rule reads creature stats or primary skills around the bonus system", () => {
    const problems = Object.entries(SOURCES)
      .filter(([path]) => !path.endsWith(".test.ts"))
      .flatMap(([path, source]) => scan(path.replace(/^\.\.\//, ""), source));
    expect(problems).toEqual([]);
  });

  it("reports a read of the primary skills even in a file that may write them", () => {
    expect(scan("hero/experience.ts", "const a = hero.primary.attack;")).toHaveLength(1);
  });

  it("reports a creature stat read in a rule file", () => {
    expect(scan("battle/rules.ts", "x = CREATURES[c].speed")).toHaveLength(1);
  });

  it("allows a write of one primary skill in a writer file", () => {
    expect(scan("hero/experience.ts", "hero.primary[skill] += 1;")).toEqual([]);
    expect(scan("hero/create.ts", "hero.primary = { ...start };")).toEqual([]);
  });

  it("reports a write outside the writer files", () => {
    expect(scan("battle/rules.ts", "hero.primary.attack += 1;")).toHaveLength(1);
  });
});
