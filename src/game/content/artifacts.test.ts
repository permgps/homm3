// Our 36 artifacts and the combination (T-63): counts per class, slot coverage,
// and each artifact's gold value and bonuses inside the corridors of the brief.
import { describe, expect, it } from "vitest";
import type { BonusSpec } from "../core";
import { ARTIFACTS, type ArtifactDef } from ".";

type Class = ArtifactDef["class"];

// brief: docs/mechanics/artifacts.md#class-corridor-table — gold min / max per class; combinations are relics
const CLASS_GOLD: Record<Class | "combination", [number, number]> = {
  treasure: [500, 5000],
  minor: [3000, 6000],
  major: [2000, 10000],
  relic: [6000, 50000],
  combination: [3000, 84000],
};

/** One row of the value corridor: gold per unit min / max and the classes it occurs in. */
type Corridor = { perUnit: [number, number]; classes: Class[] };
const T_TO_MAJOR: Class[] = ["treasure", "minor", "major"];
const T_TO_RELIC: Class[] = ["treasure", "minor", "major", "relic"];

// brief: docs/mechanics/artifacts.md#value-corridor-per-bonus-type — gold per unit min / max and classes, keyed by the
// sorted bonus types of the artifact ("attack+defense" is a pair counted by the sum of its points)
const VALUE_CORRIDORS: Record<string, Corridor> = {
  attack: { perUnit: [1000, 1000], classes: T_TO_MAJOR },
  defense: { perUnit: [1000, 1000], classes: T_TO_MAJOR },
  spellPower: { perUnit: [1000, 1500], classes: T_TO_MAJOR },
  knowledge: { perUnit: [1000, 1500], classes: T_TO_MAJOR },
  "attack+defense": { perUnit: [1000, 1000], classes: T_TO_RELIC },
  "knowledge+spellPower": { perUnit: [1000, 1000], classes: T_TO_RELIC },
  "attack+defense+knowledge+spellPower": { perUnit: [1000, 1000], classes: ["minor", "major", "relic"] },
  morale: { perUnit: [1000, 1000], classes: ["treasure"] },
  luck: { perUnit: [1000, 1000], classes: ["treasure"] },
  "luck+morale": { perUnit: [1000, 1167], classes: T_TO_MAJOR },
  speed: { perUnit: [5000, 5000], classes: T_TO_MAJOR },
  hp: { perUnit: [5000, 5000], classes: T_TO_MAJOR },
  movementLand: { perUnit: [10, 10], classes: ["minor"] },
  movementSea: { perUnit: [10, 10], classes: ["major"] },
  manaRegen: { perUnit: [500, 500], classes: ["treasure"] },
  spellDuration: { perUnit: [500, 500], classes: ["treasure"] },
  spellDamagePercent: { perUnit: [120, 120], classes: ["major"] },
  magicResistance: { perUnit: [400, 400], classes: ["major", "relic"] },
  necromancyPercent: { perUnit: [400, 400], classes: T_TO_MAJOR },
  eagleEyeChance: { perUnit: [200, 200], classes: ["treasure", "minor"] },
  rangedDamagePercent: { perUnit: [400, 400], classes: T_TO_MAJOR },
  surrenderCostPercent: { perUnit: [500, 500], classes: ["major"] },
  scoutingRadius: { perUnit: [1000, 1000], classes: ["treasure"] },
  goldPerDay: { perUnit: [10, 10], classes: ["major", "relic"] },
  resourcePerDay: { perUnit: [5000, 5000], classes: ["minor", "major"] },
};
// brief: docs/mechanics/artifacts.md#value-corridor-per-bonus-type — one primary skill up, another down: per net point, relic
const UP_AND_DOWN: Corridor = { perUnit: [1111, 1250], classes: ["relic"] };

/** The corridor row an artifact's bonuses fall under, and the bonus units its gold is divided by. */
function corridorOf(bonuses: BonusSpec[]): { key: string; row: Corridor | undefined; units: number } {
  const types = [...new Set(bonuses.map((b) => b.type))].sort();
  const key = types.join("+");
  const values = bonuses.map((b) => b.value);
  if (types.length === 2 && values.some((v) => v < 0) && values.some((v) => v > 0)) {
    return { key: "up and down", row: UP_AND_DOWN, units: values.reduce((a, b) => a + b, 0) };
  }
  if (types.length > 1) {
    // An even pair or the four primary skills: equal amounts, counted by their sum.
    const equal = values.every((v) => v === values[0]);
    return { key, row: equal ? VALUE_CORRIDORS[key] : undefined, units: values.reduce((a, b) => a + b, 0) };
  }
  return { key, row: VALUE_CORRIDORS[key], units: Math.abs(values.reduce((a, b) => a + b, 0)) };
}

const TABLE: Record<string, ArtifactDef> = ARTIFACTS;
const ours = Object.entries(TABLE).filter(([id]) => id !== "spellbook");
const ordinary = ours.filter(([, a]) => !a.parts);
const combinations = ours.filter(([, a]) => a.parts);

describe("artifacts", () => {
  it("36 ordinary artifacts: 12 treasures, 12 minor, 9 major, 3 relics; exactly one combination", () => {
    // brief: docs/mechanics/artifacts.md — our 36 artifacts and the combination are stage-6 content (T-63)
    expect(ordinary).toHaveLength(36);
    const count = (c: Class) => ordinary.filter(([, a]) => a.class === c).length;
    expect({ treasure: count("treasure"), minor: count("minor"), major: count("major"), relic: count("relic") }).toEqual({ treasure: 12, minor: 12, major: 9, relic: 3 });
    expect(combinations).toHaveLength(1);
    expect(TABLE.spellbook?.slot).toBe("spellbook");
  });

  it("every slot kind but the spell book holds at least one of our artifacts", () => {
    const kinds = new Set(ordinary.map(([, a]) => a.slot));
    for (const kind of ["head", "neck", "shoulders", "torso", "hand", "ring", "feet", "misc"]) expect(kinds, kind).toContain(kind);
  });

  it("each artifact's gold value is inside its class corridor", () => {
    for (const [id, a] of ours) {
      const [min, max] = CLASS_GOLD[a.parts ? "combination" : a.class];
      expect(a.value, `${id} (${a.class})`).toBeGreaterThanOrEqual(min);
      expect(a.value, `${id} (${a.class})`).toBeLessThanOrEqual(max);
    }
  });

  it("each artifact's bonuses are a corridor row of its class, with gold per unit inside the row", () => {
    for (const [id, a] of ordinary) {
      expect(a.bonuses.length, id).toBeGreaterThan(0);
      for (const b of a.bonuses) {
        expect(b.mode, id).toBe("add");
        expect(b.duration, id).toEqual({ kind: "permanent" });
      }
      const { key, row, units } = corridorOf(a.bonuses);
      expect(row, `${id}: no corridor row for ${key}`).toBeDefined();
      expect(row!.classes, `${id}: ${key} in class ${a.class}`).toContain(a.class);
      const perUnit = a.value / units;
      expect(perUnit, `${id}: ${a.value} gold / ${units} = ${perUnit} per unit of ${key}`).toBeGreaterThanOrEqual(row!.perUnit[0] - 0.5);
      expect(perUnit, `${id}: ${a.value} gold / ${units} = ${perUnit} per unit of ${key}`).toBeLessThanOrEqual(row!.perUnit[1] + 0.5);
    }
  });

  it("the combination: a relic of 3 existing ordinary parts, its slot the main part's kind, its own extra bonuses", () => {
    // brief: docs/mechanics/artifacts.md#shapes — slot = the main part's kind, bonuses = only its own extras
    for (const [id, a] of combinations) {
      expect(a.class, id).toBe("relic");
      expect(a.parts, id).toHaveLength(3);
      expect(new Set(a.parts).size, id).toBe(3);
      for (const part of a.parts!) {
        expect(TABLE[part], `${id}: ${part}`).toBeDefined();
        expect(TABLE[part].parts, `${id}: ${part} is ordinary`).toBeUndefined();
      }
      expect(a.slot, id).toBe(TABLE[a.parts![0]].slot);
      expect(a.bonuses.length, `${id}: own bonuses`).toBeGreaterThan(0);
      for (const b of a.bonuses) expect(b.value, `${id}: ${b.type}`).toBeGreaterThan(0);
    }
  });

  it("a part belongs to at most one combination", () => {
    const parts = combinations.flatMap(([, a]) => a.parts!);
    expect(new Set(parts).size).toBe(parts.length);
  });
});
