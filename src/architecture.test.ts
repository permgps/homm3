// Enforces the dependency rules from docs/architecture.md. If this test
// fails, fix the import, not the test: change the rules here only together
// with the architecture document.
import { describe, expect, it } from "vitest";

/** Allowed dependencies between core modules (a module may always import itself). */
const CORE_DEPS: Record<string, string[]> = {
  core: [],
  content: ["core"],
  config: ["core"],
  world: ["core", "content", "config"],
  bonus: ["core", "content", "config"],
  hero: ["core", "content", "config", "world", "bonus"],
  battle: ["core", "content", "config", "world", "bonus", "hero", "magic"],
  magic: ["core", "content", "config", "world", "bonus", "hero"],
  town: ["core", "content", "config", "world", "bonus", "hero", "magic"],
  adventure: ["core", "content", "config", "world", "battle", "bonus", "hero", "town", "magic"],
  mapgen: ["core", "content", "config", "world", "bonus", "hero", "town"],
  session: ["core", "content", "config", "world", "bonus", "hero", "magic", "battle", "town", "adventure", "mapgen"],
  lands: ["core", "content", "config", "world", "bonus", "hero", "magic", "battle", "town", "adventure", "mapgen", "session"],
  ai: ["core", "content", "config", "world", "bonus", "hero", "magic", "battle", "town", "adventure", "session", "lands"],
  // Counts and armies of the balance bench: read by the root file sim.ts only ("the balance bench stays outside the game").
  bench: ["core", "content", "config", "world", "battle", "bonus", "hero", "magic", "town", "adventure", "session", "lands"],
  testing: ["core", "content", "config", "world", "battle", "adventure", "mapgen", "bonus", "hero", "town", "magic", "session", "lands", "ai"],
};
/** Files at the root of src/game that compose the modules (nothing inside a module imports them). */
const CORE_ROOT = ["commands", "events", "save", "sim", "index"];

/** Allowed dependencies between top-level layers of src/. */
const LAYER_DEPS: Record<string, string[]> = {
  game: [],
  i18n: ["game"],
  render: ["game"],
  app: ["game", "i18n", "render"],
  ui: ["game", "i18n", "render", "app"],
  main: ["game", "i18n", "render", "app", "ui"],
};

/** Player-facing text belongs in src/i18n. Generated proper names (towns, heroes) are world data. */
const TEXT_ALLOWED = ["i18n/", "game/content/names.ts"];

const BROWSER_PACKAGES = ["react", "react-dom", "pixi.js", "zustand"];
const FORBIDDEN_IN_CORE: [RegExp, string][] = [
  [/\bMath\.random\s*\(/, "Math.random() (use createRng / rngStep)"],
  [/\bDate\.now\s*\(/, "Date.now()"],
  [/\bnew Date\s*\(/, "new Date()"],
  [/\b(window|document|localStorage|sessionStorage|performance)\./, "browser globals"],
  [/\bconsole\./, "console output"],
  [/\bimport\.meta\.env\b/, "build-time env (the shell passes flags in through state)"],
];

interface Source {
  /** Path relative to src/, e.g. "game/core/types.ts". */
  rel: string;
  code: string;
  imports: string[];
}

/** Every source file of src/ as raw text (Vite glob; no Node APIs needed). */
const FILES = import.meta.glob(["./**/*.ts", "./**/*.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const sources: Source[] = Object.entries(FILES).map(([path, text]) => {
  const code = stripComments(text);
  const imports = [...code.matchAll(/(?:import|export)\s[^"'`;]*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']/g)].map(
    (m) => m[1] ?? m[2],
  );
  return { rel: path.replace(/^\.\//, ""), code, imports };
});

const isTest = (s: Source) => /\.test\.tsx?$/.test(s.rel);
const layerOf = (rel: string) => (rel.startsWith("main") ? "main" : rel.split("/")[0]);
/** core module of a path inside src/game ("config" for config.ts, root files by name). */
const coreModuleOf = (relInGame: string) => relInGame.split("/")[0].replace(/(\.test)?\.tsx?$/, "");

/** Resolves a relative import to a path under src/ (without extension), or null for packages. */
function resolveImport(from: Source, spec: string): string | null {
  if (!spec.startsWith(".")) return null;
  const parts = from.rel.split("/").slice(0, -1);
  for (const seg of spec.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

describe("architecture", () => {
  it("found the sources", () => {
    expect(sources.length).toBeGreaterThan(20);
  });

  it("src/game is pure: no browser packages, globals or non-deterministic APIs", () => {
    const problems: string[] = [];
    for (const s of sources.filter((x) => x.rel.startsWith("game/"))) {
      for (const spec of s.imports) {
        if (BROWSER_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`))) problems.push(`${s.rel}: imports ${spec}`);
        const target = resolveImport(s, spec);
        if (target !== null && !target.startsWith("game")) problems.push(`${s.rel}: imports ${spec} outside src/game`);
      }
      if (isTest(s)) continue;
      for (const [re, what] of FORBIDDEN_IN_CORE) if (re.test(s.code)) problems.push(`${s.rel}: uses ${what}`);
    }
    expect(problems).toEqual([]);
  });

  it("core modules depend only downward and through each other's index", () => {
    const problems: string[] = [];
    for (const s of sources.filter((x) => x.rel.startsWith("game/"))) {
      const own = coreModuleOf(s.rel.slice("game/".length));
      if (CORE_ROOT.includes(own)) continue;
      for (const spec of s.imports) {
        const target = resolveImport(s, spec);
        if (target === null) continue;
        const parts = target.slice("game/".length).split("/");
        const mod = coreModuleOf(parts.join("/"));
        if (mod === own) continue;
        if (CORE_ROOT.includes(mod)) {
          problems.push(`${s.rel}: module "${own}" imports root file ${spec}`);
          continue;
        }
        // Tests may build fixtures with any module (e.g. mapgen), but still through its index.
        if (!isTest(s) && !CORE_DEPS[own]?.includes(mod)) problems.push(`${s.rel}: module "${own}" may not depend on "${mod}"`);
        const deep = parts.length > 1 && !(parts.length === 2 && parts[1] === "index");
        if (deep) problems.push(`${s.rel}: reaches into ${target} (import "../${mod}" instead)`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("test-only modules", () => {
    // src/game/testing is imported only by *.test.ts files under src/game/;
    // files inside it are checked by the rules above like any module.
    const problems: string[] = [];
    for (const s of sources.filter((x) => !x.rel.startsWith("game/testing/"))) {
      for (const spec of s.imports) {
        const target = resolveImport(s, spec);
        if (target === null || !(target === "game/testing" || target.startsWith("game/testing/"))) continue;
        if (!(isTest(s) && s.rel.startsWith("game/"))) problems.push(`${s.rel}: imports ${spec}; only *.test.ts files under src/game/ may`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("the balance bench stays outside the game", () => {
    // src/game/sim.ts is run by scripts/sim.mjs only: neither index.ts nor any other source file imports it, tests apart;
    // the files of src/game/bench/ belong to it and are imported by it and by each other alone.
    expect(sources.some((s) => s.rel === "game/sim.ts")).toBe(true);
    const importers = sources.filter((s) => !isTest(s) && s.imports.some((spec) => resolveImport(s, spec) === "game/sim"));
    expect(importers.map((s) => s.rel)).toEqual([]);
    const ofBench = (target: string | null) => target === "game/bench" || !!target?.startsWith("game/bench/");
    const users = sources.filter((s) => !isTest(s) && !s.rel.startsWith("game/bench/") && s.imports.some((spec) => ofBench(resolveImport(s, spec))));
    expect(users.map((s) => s.rel)).toEqual(["game/sim.ts"]);
  });

  it("layers outside the core follow the dependency direction and use the core's public API", () => {
    const problems: string[] = [];
    for (const s of sources.filter((x) => !x.rel.startsWith("game/") && x.rel !== "architecture.test.ts")) {
      const own = layerOf(s.rel);
      for (const spec of s.imports) {
        const target = resolveImport(s, spec);
        if (target === null) {
          if (own === "i18n" && BROWSER_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`)))
            problems.push(`${s.rel}: i18n imports ${spec}`);
          continue;
        }
        const layer = layerOf(target);
        if (layer === own) continue;
        if (!LAYER_DEPS[own]?.includes(layer)) problems.push(`${s.rel}: layer "${own}" may not depend on "${layer}"`);
        if (layer === "game" && target !== "game" && target !== "game/index")
          problems.push(`${s.rel}: imports ${spec}; use the core's public API ("../game")`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("player-facing text lives only in src/i18n", () => {
    const problems = sources
      .filter((s) => !isTest(s) && !TEXT_ALLOWED.some((p) => s.rel.startsWith(p)))
      .filter((s) => /[А-Яа-яЁё]/.test(s.code))
      .map((s) => `${s.rel}: contains Cyrillic text; move it to src/i18n/ru.ts`);
    expect(problems).toEqual([]);
  });
});
