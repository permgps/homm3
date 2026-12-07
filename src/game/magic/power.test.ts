// Spell power: the numbers of a spell's effects at each school level
// (docs/mechanics/battle-spells.md#tests, power 5 example).
import { describe, expect, it } from "vitest";
import type { BonusSpec, GameState, Hero } from "../core";
import { ARTIFACTS, CREATURES, type ArtifactDef, type CreatureDef } from "../content";
import { heroBonuses, total } from "../bonus";
import { addHero, battleOf, flatWorld } from "../testing";
import { spellEffectValue, spellPower, spellRounds, type CasterRef } from ".";

/** A hero of player 0 with spell power `power`, no secondary skill and no specialty bonus on the numbers checked. */
function caster(power = 5, skills: Hero["skills"] = []): { state: GameState; hero: Hero; ref: CasterRef } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 2, y: 2, book: true, spells: [] });
  hero.skills = skills;
  hero.primary.power = power;
  return { state, hero, ref: { kind: "hero", side: 0, heroId: hero.id } };
}

/** Runs `body` with a test artifact giving `bonuses` equipped on the hero. */
function withArtifact(hero: Hero, bonuses: BonusSpec[], body: () => void): void {
  const table = ARTIFACTS as Record<string, ArtifactDef>;
  table.testSpellCharm = { slot: "misc", class: "minor", value: 1, bonuses };
  hero.artifacts.equipped.misc1 = "testSpellCharm";
  try {
    body();
  } finally {
    delete hero.artifacts.equipped.misc1;
    delete table.testSpellCharm;
  }
}

const LEVELS = [0, 1, 2, 3] as const;

describe("spell effect values", () => {
  it("the test caster has spell power 5", () => {
    const { state, hero } = caster();
    expect(total(heroBonuses(state, hero.id), "spellPower")).toBe(5);
  });

  it("magicArrow at power 5 deals 60, 60, 70, 80, instant", () => {
    // brief: docs/mechanics/battle-spells.md#magicarrow-at-power-5
    const { state, ref } = caster();
    expect(LEVELS.map((l) => spellEffectValue(state, ref, "magicArrow", l))).toEqual([
      [{ kind: "damage", amount: 60, rounds: null }],
      [{ kind: "damage", amount: 60, rounds: null }],
      [{ kind: "damage", amount: 70, rounds: null }],
      [{ kind: "damage", amount: 80, rounds: null }],
    ]);
  });

  it("lightningBolt at power 5 deals 135, 135, 145, 175", () => {
    // brief: docs/mechanics/battle-spells-air.md#content-tables (10/10/20/50 + 25 × power)
    const { state, ref } = caster();
    expect(LEVELS.map((l) => spellEffectValue(state, ref, "lightningBolt", l)[0].amount)).toEqual([135, 135, 145, 175]);
  });

  it("haste at power 5: +3, +3, +5, +5 speed for 5 rounds", () => {
    // brief: docs/mechanics/battle-spells-air.md#content-tables (haste: speed 3/3/5/5, 0 + 1 × power rounds)
    const { state, ref } = caster();
    expect(LEVELS.map((l) => spellEffectValue(state, ref, "haste", l))).toEqual([3, 3, 5, 5].map((amount) => [{ kind: "bonus", amount, rounds: 5 }]));
  });

  it("a power-scaled buff with spellDuration +2 lasts 7 rounds; fireWall still lasts 2; disruptingRay and frenzy keep their own durations", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Duration with an artifact)
    const { state, hero, ref } = caster();
    withArtifact(hero, [{ type: "spellDuration", value: 2, mode: "add", duration: { kind: "permanent" } }], () => {
      expect(spellEffectValue(state, ref, "haste", 1)[0].rounds).toBe(7);
      expect(spellEffectValue(state, ref, "fireWall", 1)).toEqual([{ kind: "hexObstacle", amount: 0, rounds: 2 }]);
      expect(spellEffectValue(state, ref, "disruptingRay", 3)).toEqual([{ kind: "bonus", amount: -5, rounds: null }]);
      expect(spellEffectValue(state, ref, "frenzy", 3)).toEqual([{ kind: "bonus", amount: 200, rounds: 1 }]);
    });
  });

  it("Sorcery raises a damage of 100 to 105, 110, 115", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Sorcery at each level); magicArrow basic at power 9 = 100
    for (const [level, want] of [[1, 105], [2, 110], [3, 115]] as const) {
      const { state, ref } = caster(9, [{ id: "sorcery", level }]);
      expect(spellEffectValue(state, ref, "magicArrow", 1)[0].amount).toBeCloseTo(want, 9);
    }
  });

  it("a fire orb and expert Sorcery multiply: 100 → 172 on a fire spell", () => {
    // brief: docs/mechanics/battle-spells.md#tests (Orb and Sorcery multiply: floor(100 × 1.5 × 1.15) = 172)
    const { state, hero, ref } = caster(9, [{ id: "sorcery", level: 3 }]);
    withArtifact(hero, [{ type: "spellDamagePercent", subtype: "fire", value: 50, mode: "add", duration: { kind: "permanent" } }], () => {
      expect(Math.floor(spellEffectValue(state, ref, "magicArrow", 1)[0].amount)).toBe(172);
      // An air spell takes no fire orb.
      expect(spellEffectValue(state, ref, "lightningBolt", 0)[0].amount).toBeCloseTo((10 + 25 * 9) * 1.15, 9);
    });
  });

  it("spell power below 1 counts as 1", () => {
    // brief: docs/mechanics/battle-spells.md#config-ts-keys (SPELL_DURATION_MIN_ROUNDS row: "derived: power ≥ 1")
    const { state, ref } = caster(0);
    expect(spellEffectValue(state, ref, "magicArrow", 1)[0].amount).toBe(20);
  });

  it("summons and heals scale with power; other kinds carry no amount", () => {
    // brief: docs/mechanics/battle-spells-air.md#content-tables (summon 2/2/3/4 × power); battle-spells-water.md (cure heal 10/10/20/30 + 5 × power)
    const { state, ref } = caster();
    expect(LEVELS.map((l) => spellEffectValue(state, ref, "summonAirSpirit", l)[0].amount)).toEqual([10, 10, 15, 20]);
    expect(LEVELS.map((l) => spellEffectValue(state, ref, "cure", l)[1].amount)).toEqual([35, 35, 45, 55]);
    expect(spellEffectValue(state, ref, "teleport", 3)).toEqual([{ kind: "teleport", amount: 0, rounds: null }]);
  });

  it("reads the state without changing it; a creature caster needs its unit in the battle", () => {
    const { state, ref } = caster();
    const before = JSON.stringify(state);
    for (const l of LEVELS) spellEffectValue(state, ref, "chainLightning", l);
    expect(JSON.stringify(state)).toBe(before);
    expect(() => spellEffectValue(state, { kind: "creature", unitId: 1 }, "magicArrow", 1)).toThrow("No caster unit 1");
  });

  it("a creature caster's power is its spellcaster power, at least the minimum; no hero bonuses", () => {
    // brief: docs/mechanics/creature-abilities.md#formula (power = caster.power × (powerPerCreature ? count : 1))
    const { state } = caster(20);
    // A test-local on-hit caster without a power parameter (the content swarm now names its power).
    const table = CREATURES as Record<string, CreatureDef>;
    table.tOnHitNoPower = { ...CREATURES.royalSwarm, abilities: [{ id: "spellOnHit", params: { spell: ["weakness"], chance: 20, schoolLevel: 1 } }] };
    try {
      const b = battleOf([
        { side: 0, creature: "archdruid", count: 7, x: 1, y: 1 },
        { side: 0, creature: "tOnHitNoPower", count: 3, x: 1, y: 3 },
      ]);
      const druid: CasterRef = { kind: "creature", unitId: 1 };
      const swarm: CasterRef = { kind: "creature", unitId: 2 };
      expect(spellPower(state, druid, b)).toBe(6); // the archdruid row's power 6, no per-creature scaling
      expect(spellPower(state, swarm, b)).toBe(1); // no power parameter → SPELL_POWER_MIN
      expect(spellEffectValue(state, druid, "magicArrow", 1, b)[0].amount).toBe(10 + 10 * 6);
      expect(spellRounds(state, druid, 0, 1, b)).toBe(6);
    } finally {
      delete table.tOnHitNoPower;
    }
  });
});
