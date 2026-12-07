// Spell targets, immunity and resistance (docs/mechanics/battle-spells.md#tests,
// #formula: Targets and mass casts, Immunity, Resistance).
import { describe, expect, it } from "vitest";
import type { BattleState, BattleUnit, GameState, Side } from "../core";
import { CREATURES, type CreatureDef } from "../content";
import { hexGeometry } from "../battle";
import { battleOf, flatWorld } from "../testing";
import { affectedUnits, isImmune, resistChance, validTargets, type CasterRef } from ".";

const HERO0: CasterRef = { kind: "hero", side: 0, heroId: -1 };

/** Runs `body` with a test creature (a copy of militia with `abilities`) injected into CREATURES. */
function withCreature(abilities: CreatureDef["abilities"], body: (id: string) => void): void {
  const id = "testWard";
  CREATURES[id] = { ...CREATURES.militia, abilities };
  try {
    body(id);
  } finally {
    delete CREATURES[id];
  }
}

/** One unit of `creature` on `side` (no battle around it needed by isImmune). */
function lone(creature: string, side: Side = 1): BattleUnit {
  return battleOf([{ side, creature, count: 5, x: 3, y: 3 }]).units[0];
}

const ids = (units: BattleUnit[]) => units.map((u) => u.id).sort((a, b) => a - b);

describe("immunity", () => {
  it("spellImmunity maxLevel 3 blocks fireball and not armageddon; schools [fire] blocks fire spells and magicArrow, not lightningBolt", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Immunity by spellImmunity.maxLevel, .schools)
    withCreature([{ id: "spellImmunity", params: { maxLevel: 3 } }], (id) => {
      expect(isImmune(lone(id), "fireball")).toBe(true);
      expect(isImmune(lone(id), "armageddon")).toBe(false);
    });
    withCreature([{ id: "spellImmunity", params: { schools: ["fire"] } }], (id) => {
      for (const spell of ["fireball", "curse", "magicArrow"]) expect(isImmune(lone(id), spell), spell).toBe(true);
      expect(isImmune(lone(id), "lightningBolt")).toBe(false);
    });
  });

  it("spellImmunity spells [chainLightning] blocks it and not lightningBolt; maxLevel 5 blocks a friendly haste", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Immunity by spellImmunity.spells, Immunity of friendly casts)
    withCreature([{ id: "spellImmunity", params: { spells: ["chainLightning"] } }], (id) => {
      expect(isImmune(lone(id), "chainLightning")).toBe(true);
      expect(isImmune(lone(id), "lightningBolt")).toBe(false);
    });
    withCreature([{ id: "spellImmunity", params: { maxLevel: 5 } }], (id) => {
      const b = battleOf([{ side: 0, creature: id, count: 5, x: 3, y: 3 }]);
      expect(isImmune(b.units[0], "haste")).toBe(true);
      expect(validTargets(b, hexGeometry(b), HERO0, "haste", 1)).toEqual([]);
      // dispel pierces creature immunity; an immunity effect naming it still blocks it.
      expect(isImmune(b.units[0], "dispel")).toBe(false);
      b.units[0].effects.push({ type: "immunity", subtype: "dispel", value: 1, mode: "add", source: { kind: "spell", id: "test" }, duration: { kind: "untilEndOfBattle" } });
      expect(isImmune(b.units[0], "dispel")).toBe(true);
    });
  });

  it("mind spells are refused by mindImmunity and by undead; haste is accepted; forgetfulness still takes undead", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Mind spells against mindImmunity and undead); battle-spells-water.md#what-we-change-and-why
    for (const creature of ["templar", "boneWarrior"]) {
      for (const spell of ["blind", "berserk", "hypnotize", "frenzy"]) expect(isImmune(lone(creature), spell), `${creature} ${spell}`).toBe(true);
      expect(isImmune(lone(creature), "haste"), creature).toBe(false);
    }
    expect(isImmune(lone("boneWarrior"), "forgetfulness")).toBe(false);
    expect(isImmune(lone("templar"), "forgetfulness")).toBe(true);
    expect(isImmune(lone("militia"), "blind")).toBe(false);
  });

  it("a spellLevelImmunity effect blocks spells up to its level", () => {
    // brief: docs/mechanics/battle-spells-earth.md#content-tables (antiMagic: spells of level ≤ 3/3/4/5)
    const unit = lone("militia");
    unit.effects.push({ type: "spellLevelImmunity", value: 3, mode: "add", source: { kind: "spell", id: "antiMagic" }, duration: { kind: "rounds", rounds: 5 } });
    expect(isImmune(unit, "fireball")).toBe(true);
    expect(isImmune(unit, "armageddon")).toBe(false);
  });
});

describe("targets", () => {
  /** Own archer next to enemies: militia (7,5), bone warrior (6,5), a two-hex lion with its head at (8,6); far enemy archer at (12,2). */
  function field(): BattleState {
    return battleOf([
      { side: 0, creature: "archer", count: 10, x: 8, y: 5 },
      { side: 1, creature: "militia", count: 10, x: 7, y: 5 },
      { side: 1, creature: "boneWarrior", count: 10, x: 6, y: 5 },
      { side: 1, creature: "sunLion", count: 1, x: 8, y: 6 },
      { side: 1, creature: "archer", count: 10, x: 12, y: 2 },
      { side: 0, creature: "militia", count: 10, x: 1, y: 1 },
    ]);
  }

  it("a one-unit enemy spell names the hexes of every enemy unit (both hexes of a two-hex unit) and no own unit", () => {
    const b = field();
    const g = hexGeometry(b);
    const hexes = validTargets(b, g, HERO0, "magicArrow", 1);
    const enemyHexes = b.units.filter((u) => u.side === 1).flatMap((u) => g.occupiedHexes(u));
    expect(hexes).toEqual(enemyHexes);
    // The lion's tail hex reaches the lion.
    const lion = b.units[3];
    const tail = g.occupiedHexes(lion)[1];
    expect(affectedUnits(b, g, HERO0, "magicArrow", tail, 1)).toEqual([lion]);
    expect(affectedUnits(b, g, HERO0, "magicArrow", { x: 8, y: 5 }, 1)).toEqual([]);
  });

  it("curse is refused on undead; destroyUndead takes only undead, both sides", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Undead-only and living-only)
    const b = field();
    const g = hexGeometry(b);
    expect(validTargets(b, g, HERO0, "curse", 1)).not.toContainEqual({ x: 6, y: 5 });
    b.units.push({ ...b.units[2], id: 7, side: 0, x: 2, y: 8 });
    expect(ids(affectedUnits(b, g, HERO0, "destroyUndead", null, 1))).toEqual([3, 7]);
  });

  it("a fireball takes every unit with a hex in radius 1, own units too, a two-hex unit once", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Area including own units)
    const b = field();
    const g = hexGeometry(b);
    expect(g.hexesInRadius({ x: 7, y: 5 }, 1)).toHaveLength(7);
    const hit = affectedUnits(b, g, HERO0, "fireball", { x: 7, y: 5 }, 1);
    expect(ids(hit)).toEqual([1, 2, 3, 4]);
    // A frost ring leaves out its centre.
    expect(ids(affectedUnits(b, g, HERO0, "frostRing", { x: 7, y: 5 }, 1))).toEqual([1, 3, 4]);
  });

  it("expert haste takes every own unit and no enemy; basic haste one own unit", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Mass at expert)
    const b = field();
    const g = hexGeometry(b);
    expect(ids(affectedUnits(b, g, HERO0, "haste", null, 3))).toEqual([1, 6]);
    expect(validTargets(b, g, HERO0, "haste", 3)).toEqual([]);
    expect(ids(affectedUnits(b, g, HERO0, "haste", { x: 1, y: 1 }, 1))).toEqual([6]);
  });

  it("chain lightning jumps to the nearest unit not yet hit, either side, 3 jumps below advanced and 4 from it", () => {
    // brief: docs/mechanics/battle-spells.md#formula (Chain)
    const b = field();
    const g = hexGeometry(b);
    const basic = affectedUnits(b, g, HERO0, "chainLightning", { x: 12, y: 2 }, 1);
    expect(basic).toHaveLength(4);
    expect(basic[0].id).toBe(5);
    expect(affectedUnits(b, g, HERO0, "chainLightning", { x: 12, y: 2 }, 3)).toHaveLength(5);
  });

  it("the target functions leave the state and battle unchanged", () => {
    const state: GameState = flatWorld(8, 8);
    const b = field();
    state.battle = b;
    const g = hexGeometry(b);
    const before = JSON.stringify(state);
    for (const spell of ["magicArrow", "fireball", "haste", "chainLightning", "fireWall", "removeObstacle", "dispel"]) {
      for (const l of [0, 1, 2, 3] as const) {
        validTargets(b, g, HERO0, spell, l);
        affectedUnits(b, g, HERO0, spell, { x: 7, y: 5 }, l);
      }
      resistChance(state, b, b.units[1], spell);
    }
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("resistance", () => {
  it("magicResistance 20 gives a 0.2 chance against a hostile spell, none against a friendly one", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Resistance, forced roll: total 20)
    const state = flatWorld(8, 8);
    const b = battleOf([
      { side: 1, creature: "ancientSerpent", count: 1, x: 6, y: 5 },
      { side: 1, creature: "militia", count: 5, x: 3, y: 3 },
    ]);
    expect(resistChance(state, b, b.units[0], "magicArrow")).toBeCloseTo(0.2, 9);
    expect(resistChance(state, b, b.units[0], "curse")).toBeCloseTo(0.2, 9);
    expect(resistChance(state, b, b.units[0], "haste")).toBe(0);
    expect(resistChance(state, b, b.units[1], "magicArrow")).toBe(0);
  });
});
