// Where the numbers of the rules stand: in config.ts, or in a table by id in content/. A constant with a number in any
// other file is one of an algorithm, a format or a grid, and is named here with its reason (.ai-factory/ARCHITECTURE.md).
import { describe, expect, it } from "vitest";
import * as config from "./config";
import * as content from "./content";
import * as core from "./core";

const FILES = import.meta.glob("./**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/** The tables themselves, the tests with their helpers, and the bench, which measures the game and is no part of it. */
const APART = /^(?:config\.ts|sim\.ts|content\/|testing\/|bench\/)|\.test\.ts$/;

const ALLOWED: Record<string, string> = {
  "battle/aiFormation.ts PASSES": "how long a search goes on",
  "battle/damage.ts EPSILON": "rounding",
  "battle/lineBreath.ts BREATH_DIRECTIONS": "the sides of a hex",
  "battle/rehearsal.ts HALVINGS": "how long a search goes on",
  "battle/relief.ts LAYOUT_TRIES": "how long a search goes on",
  "battle/relief.ts PLAIN": "the relief of plain ground: nothing",
  "battle/rng.ts NEVER": "the largest chance below 1",
  "battle/rules.ts MACHINE_TURN_ORDER": "an order of equal turns",
  "battle/spells.ts EPSILON": "rounding",
  "battle/strikes.ts BREATH": "a kind of strike: what it does, no number of the balance",
  "battle/strikes.ts STRIKE_TYPES": "the kinds of strikes: what they do, no number of the balance",
  "battle/walk.ts NO_WAY": "a mark of a path search",
  "battle/walk.ts SIDES": "the sides of a hex",
  "bonus/total.ts EPSILON": "rounding",
  "core/army.ts EXP_OF_LEVEL": "computed from LEVEL_STEPS",
  "core/army.ts LEVEL_STEPS": "core reads nothing: config.ts passes it on",
  "core/army.ts MAX_ARMY_SLOTS": "core reads nothing: config.ts passes it on",
  "core/grid.ts DIRS8": "the neighbours on a grid",
  "core/hex.ts EVEN_DIRS": "the neighbours on the field",
  "core/hex.ts ODD_DIRS": "the neighbours on the field",
  "core/types.ts SAVE_VERSION": "the format of a save",
  "hero/experience.ts EPSILON": "rounding",
  "hero/mana.ts EPSILON": "rounding",
  "hero/movement.ts EPSILON": "rounding",
  "hero/strength.ts EPSILON": "rounding",
  "adventure/movement.ts GUARD_PENALTY": "an order of ways: any way without a guard first",
  "lands/generate.ts LEFT": "columns of a grid",
  "lands/generate.ts STREAM": "the seed of a stream",
  "lands/outline.ts CORNER_SHIFT": "how a border is drawn",
  "lands/outline.ts ON_SIDE": "how a border is drawn",
  "lands/outline.ts SIDE_BEND": "how a border is drawn",
  "lands/setup.ts STREAM": "the seed of a stream",
  "mapgen/density.ts DENSITY_STREAM": "the seed of a stream",
  "mapgen/density.ts RING_OF_NINE": "the neighbours of a square",
  "mapgen/objects.ts TIERS": "the list of the creature levels",
  "mapgen/scenery.ts ROAD_RANK": "an order of roads",
  "mapgen/scenery.ts SHORE_BEND": "how a shore is drawn",
  "mapgen/terrain.ts RELIEF_KEEP": "how scenery is thinned",
  "save.ts MIGRATIONS": "the format of a save: a migration keeps the numbers of its day",
  "town/growth.ts TIERS": "the list of the creature levels",
  "world/occupancy.ts CELL_BLOCKED": "a mark of a tile",
  "world/occupancy.ts CELL_FREE": "a mark of a tile",
  "world/occupancy.ts CELL_MONSTER": "a mark of a tile",
  "world/occupancy.ts CELL_VISIT": "a mark of a tile",
  "world/packs.ts ALL_TIERS": "the list of the creature levels",
};

/** The constants of a file whose value is written with a number, comments and quoted words apart. */
function numbered(code: string): string[] {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, '""');
  return [...bare.matchAll(/^(?:export )?(?:const|let) ([A-Z][A-Z0-9_]*)\b[^=]*=(?!>)([\s\S]*?);\s*$/gm)].filter(([, , value]) => /(?<![\w.$])\d/.test(value)).map(([, name]) => name);
}

describe("the numbers of the rules", () => {
  const found = Object.entries(FILES).flatMap(([path, code]) => {
    const file = path.replace(/^\.\//, "");
    return APART.test(file) ? [] : numbered(code).map((name) => `${file} ${name}`);
  });

  it("no file but config.ts and the tables of content/ keeps one", () => {
    expect(numbered("const A_B = 1;\nexport const C: number[] = [\n  2,\n];\nconst D = SAID;\nconst E2 = \"3\"; // 4\n")).toEqual(["A_B", "C"]);
    expect(found.filter((name) => !(name in ALLOWED))).toEqual([]);
  });

  it("the list of the others holds only constants that are there", () => {
    expect(Object.keys(ALLOWED).filter((name) => !found.includes(name))).toEqual([]);
  });

  it("config.ts passes on what core has to keep", () => {
    const shown = config as Record<string, unknown>;
    expect(shown.MAX_ARMY_SLOTS).toBe(core.MAX_ARMY_SLOTS);
    expect(shown.LEVEL_STEPS).toEqual([{ to: 10, exp: 30 }, { to: 20, exp: 80 }, { to: 30, exp: 150 }]);
    expect(shown.GUARD_MAX_STAGE).toBe(1);
    expect([shown.DENSITY_PLACES_TRIED, shown.DENSITY_EDGE]).toEqual([4, 2]);
  });

  it("the tables by id stand in content/", () => {
    expect("VALUE_BY_BATTLES" in content).toBe(true);
    expect("VALUE_BY_BATTLES" in config).toBe(false);
    expect(Object.entries(content.BREATH_ELEMENTS).map(([id, def]) => [id, (def as { leaves?: string }).leaves])).toEqual([["fire", "fire"], ["ice", "speed"], ["acid", "defense"]]);
    expect(Object.entries(FILES).filter(([path, code]) => path.startsWith("./battle/") && !path.endsWith(".test.ts") && /^\s*acid: \{/m.test(code)).map(([path]) => path)).toEqual([]);
  });
});
