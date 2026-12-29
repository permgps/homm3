// The ability library against its brief: every coverage row is one ABILITIES
// entry with the same parameters and effect kind, and every creature's
// ability list is valid data.
import { describe, expect, it } from "vitest";
import { ABILITIES, CREATURES, NEUTRAL_CREATURES, STRONG_ABILITIES, abilityParam, hasAbility, type AbilityId, type ParamKind } from ".";

type Row = { params: Record<string, ParamKind>; optional?: string[]; effect: "battle" | "modifier" | "adventure" };

// brief: docs/mechanics/creature-abilities.md#coverage
const BRIEF: Record<string, Row> = {
  flying: { params: {}, effect: "battle" },
  shooter: { params: {}, effect: "battle" },
  noMeleePenalty: { params: {}, effect: "battle" },
  noRangePenalty: { params: {}, effect: "battle" },
  noObstaclePenalty: { params: {}, effect: "battle" },
  doubleShot: { params: {}, effect: "battle" },
  doubleStrike: { params: {}, effect: "battle" },
  strikeAndReturn: { params: {}, effect: "battle" },
  noRetaliation: { params: {}, effect: "battle" },
  retaliations: { params: { count: "count" }, effect: "battle" },
  attackAllAdjacent: { params: {}, effect: "battle" },
  frontArcAttack: { params: {}, effect: "battle" },
  breath: { params: {}, effect: "battle" },
  lineBreath: { params: { element: "string", length: "number", percent: "number", uses: "number" }, effect: "battle" },
  areaShot: { params: { radius: "number", livingOnly: "boolean" }, effect: "battle" },
  fearless: { params: {}, effect: "battle" },
  undead: { params: {}, effect: "battle" },
  nonLiving: { params: {}, effect: "battle" },
  mindImmunity: { params: {}, effect: "battle" },
  spellImmunity: { params: { schools: "string[]", maxLevel: "number", spells: "string[]" }, optional: ["maxLevel", "schools", "spells"], effect: "battle" },
  magicResistance: { params: { percent: "number" }, effect: "modifier" },
  magicResistanceAura: { params: { percent: "number" }, effect: "modifier" },
  moraleAura: { params: { value: "number", side: "string" }, effect: "modifier" },
  luckAura: { params: { value: "number", side: "string" }, effect: "modifier" },
  minimumMorale: { params: { value: "number" }, effect: "modifier" },
  defenseReduction: { params: { percent: "number" }, effect: "battle" },
  regeneration: { params: {}, effect: "battle" },
  lifeDrain: { params: {}, effect: "battle" },
  deathBlow: { params: { chance: "number" }, effect: "battle" },
  deathStare: { params: { percent: "number" }, effect: "battle" },
  spellOnHit: {
    params: { spell: "string[]", chance: "number", schoolLevel: "number", power: "number", onRetaliation: "boolean" },
    optional: ["onRetaliation", "power"],
    effect: "battle",
  },
  spellcaster: {
    params: {
      spells: "string[]",
      casts: "count",
      schoolLevel: "number",
      power: "number",
      powerPerCreature: "boolean",
      target: "string",
      choice: "string",
      mass: "boolean",
      cooldown: "number",
      freeAction: "boolean",
    },
    optional: ["cooldown", "freeAction", "mass", "powerPerCreature"],
    effect: "battle",
  },
  hatred: { params: { creatures: "string[]", percent: "number" }, effect: "battle" },
  chargeBonus: { params: {}, effect: "battle" },
  chargeImmunity: { params: {}, effect: "battle" },
  wallBreaker: { params: { attacks: "number" }, effect: "battle" },
  fear: { params: { chance: "number" }, effect: "battle" },
  spellDamageReduction: { params: { percent: "number" }, effect: "battle" },
  elementVulnerability: { params: { spells: "string[]", percent: "number" }, effect: "battle" },
  spellReflection: { params: { chance: "number" }, effect: "battle" },
  spellCostModifier: { params: { amount: "number", side: "string" }, effect: "modifier" },
  manaDrain: { params: { points: "number" }, effect: "battle" },
  manaChannel: { params: { percent: "number" }, effect: "battle" },
  damageReflect: { params: { percent: "number" }, effect: "battle" },
  rebirth: { params: { percent: "number" }, effect: "battle" },
  binding: { params: {}, effect: "battle" },
  reviveAlly: { params: { hpPerCreature: "number", casts: "count", into: "string" }, optional: ["into"], effect: "battle" },
  immuneTargetPenalty: { params: { immunity: "string", percent: "number" }, effect: "battle" },
  resourcePerWeek: { params: { resource: "string", amount: "number" }, effect: "adventure" },
  terrainPenaltyRemoval: { params: { terrain: "string" }, effect: "adventure" },
  spying: { params: {}, effect: "adventure" },
};

/** Does a parameter value have the declared kind? */
function ofKind(value: unknown, kind: ParamKind): boolean {
  switch (kind) {
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "string":
      return typeof value === "string";
    case "string[]":
      return Array.isArray(value) && value.every((v) => typeof v === "string");
    case "boolean":
      return typeof value === "boolean";
    case "count":
      return (typeof value === "number" && Number.isInteger(value) && value >= 0) || value === "unlimited";
  }
}

describe("ability library", () => {
  it("brief id list equals ABILITIES", () => {
    expect(Object.keys(ABILITIES).sort()).toEqual(Object.keys(BRIEF).sort());
    // brief: docs/mechanics/creature-abilities.md#coverage — 50 rows
    expect(Object.keys(ABILITIES)).toHaveLength(51);
    for (const [id, row] of Object.entries(BRIEF)) {
      const def = ABILITIES[id as AbilityId];
      expect({ params: def.params, optional: [...(def.optional ?? [])].sort(), effect: def.effect }, id).toEqual({
        params: row.params,
        optional: row.optional ?? [],
        effect: row.effect,
      });
    }
  });

  it("creature specs valid", () => {
    for (const [creature, def] of Object.entries(CREATURES)) {
      for (const spec of def.abilities) {
        expect(Object.keys(ABILITIES), `${creature}: unknown ability ${spec.id}`).toContain(spec.id);
        const lib = ABILITIES[spec.id];
        const params = spec.params ?? {};
        for (const key of Object.keys(params)) expect(Object.keys(lib.params), `${creature}.${spec.id}: unknown parameter ${key}`).toContain(key);
        for (const [key, kind] of Object.entries(lib.params)) {
          if (!(key in params)) {
            expect(lib.optional ?? [], `${creature}.${spec.id}: missing ${key}`).toContain(key);
            continue;
          }
          expect(ofKind(params[key], kind), `${creature}.${spec.id}.${key} is not ${kind}`).toBe(true);
          // An aura for each side is two abilities of one id: abilityParam answers for the first.
          if (def.abilities.find((a) => a.id === spec.id) === spec) expect(abilityParam(def, spec.id, key)).toEqual(params[key]);
        }
      }
    }
  });

  it("strong abilities exist", () => {
    for (const id of STRONG_ABILITIES) expect(Object.keys(ABILITIES), `strong ability ${id}`).toContain(id);
  });

  it("shooter iff shots", () => {
    for (const [creature, def] of Object.entries(CREATURES)) expect(hasAbility(def, "shooter"), `${creature}: shots ${def.shots}`).toBe(def.shots > 0);
  });

  it("neutral creatures are the creatures of no faction", () => {
    for (const id of NEUTRAL_CREATURES) expect(CREATURES[id].faction, id).toBe("neutral");
    for (const [id, def] of Object.entries(CREATURES)) if (def.summonOnly) expect(NEUTRAL_CREATURES, id).not.toContain(id);
  });
});
