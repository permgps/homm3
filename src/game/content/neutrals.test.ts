// The neutral line-up: the prototype creatures as neutral stacks with abilities
// of the stage-2 library, and the stacks the generator places.
import { describe, expect, it } from "vitest";
import { NEUTRAL_DISPOSITIONS } from "../core";
import { generateGame } from "../mapgen";
import { gameOptions } from "../testing";
import { ABILITIES, CREATURES, NEUTRAL_CREATURES, hasAbility, type AbilityId } from ".";

const PROTOTYPES = ["militia", "archer", "swordsman", "bandit", "cultist", "sentinel", "marauder", "warden"];

// brief: docs/mechanics/creature-abilities.md#coverage — the rows whose Needs is 4 or 5.
const LATER_STAGE_ABILITIES = [
  "noObstaclePenalty",
  "mindImmunity",
  "spellImmunity",
  "magicResistance",
  "magicResistanceAura",
  "spellOnHit",
  "spellcaster",
  "wallBreaker",
  "spellDamageReduction",
  "elementVulnerability",
  "spellReflection",
  "spellCostModifier",
  "manaDrain",
  "manaChannel",
  "damageReflect",
];

describe("neutral content", () => {
  it("neutral abilities", () => {
    for (const id of PROTOTYPES) {
      const def = CREATURES[id];
      expect(def, id).toBeDefined();
      expect(def.faction, id).toBe("neutral");
      expect([1, 2, 3, 4, 5, 6, 7], id).toContain(def.tier);
      expect(def.abilities.length, `${id} abilities`).toBeGreaterThanOrEqual(1);
      expect(def.abilities.length, `${id} abilities`).toBeLessThanOrEqual(2);
      for (const a of def.abilities) {
        expect(Object.keys(ABILITIES), `${id}: ${a.id}`).toContain(a.id);
        expect(LATER_STAGE_ABILITIES, `${id}: ${a.id}`).not.toContain(a.id);
        expect(hasAbility(def, a.id as AbilityId), `${id}: ${a.id}`).toBe(true);
      }
    }
  });

  it("nine neutral creatures, each with a tier and 1–2 abilities; boneWarrior is an undead of tier 1", () => {
    const neutrals = Object.entries(CREATURES).filter(([, d]) => d.faction === "neutral" && !d.summonOnly);
    expect(neutrals.map(([id]) => id).sort()).toEqual([...PROTOTYPES, "boneWarrior"].sort());
    expect(neutrals).toHaveLength(9);
    for (const [id, def] of neutrals) {
      expect([1, 2, 3, 4, 5, 6, 7], id).toContain(def.tier);
      expect(def.abilities.length, `${id} abilities`).toBeGreaterThanOrEqual(1);
      expect(def.abilities.length, `${id} abilities`).toBeLessThanOrEqual(2);
    }
    expect(CREATURES.boneWarrior.tier).toBe(1);
    expect(hasAbility(CREATURES.boneWarrior, "undead")).toBe(true);
  });

  it("no neutral field", () => {
    for (const [id, def] of Object.entries(CREATURES)) expect("neutral" in def, id).toBe(false);
  });

  it("neutral list", () => {
    // The neutral stacks are the prototypes and boneWarrior; a summon-only creature is never neutral (S-4.2).
    expect([...NEUTRAL_CREATURES]).toEqual([...PROTOTYPES, "boneWarrior"]);
    expect(NEUTRAL_CREATURES).toContain("boneWarrior");
    for (const id of PROTOTYPES) expect(NEUTRAL_CREATURES).toContain(id);
    for (const [id, def] of Object.entries(CREATURES)) if (def.summonOnly) expect(NEUTRAL_CREATURES, id).not.toContain(id);
  });

  it("generated dispositions", () => {
    for (const seed of [1, 7]) {
      const monsters = generateGame(gameOptions(seed)).objects.filter((o) => o.kind === "monster");
      expect(monsters.length, `seed ${seed}`).toBeGreaterThan(0);
      for (const m of monsters) {
        if (m.kind !== "monster") continue;
        expect(NEUTRAL_DISPOSITIONS, `seed ${seed}, stack ${m.id}`).toContain(m.disposition);
        expect(m.pendingReaction, `seed ${seed}, stack ${m.id}`).toBeNull();
      }
    }
  });
});
