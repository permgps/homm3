// Creature abilities: the library of parameterised mechanics
// (docs/mechanics/creature-abilities.md#coverage). A creature lists the ids it
// has with their parameters (CreatureDef.abilities); rules read them only
// through hasAbility and abilityParam, never by creature id. `modifier` and
// `adventure` abilities reach the rules as bonus rows (bonus/collect.ts).
// No display text here: names and descriptions are in src/i18n/ru.ts.
import type { BonusSpec } from "../core";
import type { CreatureDef } from "./creatures";

/** Kind of an ability parameter; `count` is a number or "unlimited". */
export type ParamKind = "number" | "string" | "string[]" | "boolean" | "count";

/** A template value read from the creature's parameter `param`, multiplied by `factor` (default 1). */
export type ParamRef = { param: string; factor?: number };

/**
 * A bonus row an ability produces. Numbers (and the subtype) may come from the
 * creature's parameters. Scope says who receives it: the carrier itself, every
 * unit of its side or of the other side, or the hero leading its army; a
 * `{ param }` scope reads a parameter whose value "own" means the carrier's
 * side and "enemy" the other side (with `hero`, the hero of that side).
 */
export interface BonusTemplate {
  spec: Omit<BonusSpec, "value" | "subtype"> & { value: number | ParamRef; subtype?: string | ParamRef };
  scope: "self" | "ownSide" | "enemySide" | "hero" | { param: string; hero?: boolean };
}

/** One ability of the library: its parameter schema, its effect kind and, for modifier and adventure abilities, its bonus rows. */
export interface AbilityDef {
  params: Record<string, ParamKind>;
  /** Parameters a creature may omit. */
  optional?: readonly string[];
  effect: "battle" | "modifier" | "adventure";
  bonuses?: BonusTemplate[];
}

const PERMANENT = { kind: "permanent" } as const;

/** Every ability of the coverage table, in its order (docs/mechanics/creature-abilities.md#coverage). */
const ABILITY_TABLE = {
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
  spellImmunity: { params: { schools: "string[]", maxLevel: "number", spells: "string[]" }, optional: ["schools", "maxLevel", "spells"], effect: "battle" },
  magicResistance: {
    params: { percent: "number" },
    effect: "modifier",
    bonuses: [{ spec: { type: "magicResistance", value: { param: "percent" }, mode: "add", duration: PERMANENT }, scope: "self" }],
  },
  magicResistanceAura: {
    params: { percent: "number" },
    effect: "modifier",
    bonuses: [
      { spec: { type: "magicResistance", value: { param: "percent" }, mode: "add", duration: PERMANENT, limiter: { radius: { hexes: 1, self: false } } }, scope: "ownSide" },
    ],
  },
  moraleAura: {
    params: { value: "number", side: "string" },
    effect: "modifier",
    bonuses: [{ spec: { type: "morale", value: { param: "value" }, mode: "add", duration: PERMANENT }, scope: { param: "side" } }],
  },
  luckAura: {
    params: { value: "number", side: "string" },
    effect: "modifier",
    bonuses: [{ spec: { type: "luck", value: { param: "value" }, mode: "add", duration: PERMANENT }, scope: { param: "side" } }],
  },
  minimumMorale: {
    params: { value: "number" },
    effect: "modifier",
    bonuses: [{ spec: { type: "moraleMinimum", value: { param: "value" }, mode: "add", duration: PERMANENT }, scope: "self" }],
  },
  defenseReduction: { params: { percent: "number" }, effect: "battle" },
  regeneration: { params: {}, effect: "battle" },
  lifeDrain: { params: {}, effect: "battle" },
  deathBlow: { params: { chance: "number" }, effect: "battle" },
  deathStare: { params: { percent: "number" }, effect: "battle" },
  spellOnHit: {
    params: { spell: "string[]", chance: "number", schoolLevel: "number", power: "number", onRetaliation: "boolean" },
    optional: ["power", "onRetaliation"],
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
    optional: ["powerPerCreature", "mass", "cooldown", "freeAction"],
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
  spellCostModifier: {
    params: { amount: "number", side: "string" },
    effect: "modifier",
    // The reduction falls by the amount (+2 makes spells dearer); the enemy form needs an enemy hero.
    bonuses: [{ spec: { type: "spellCostReduction", value: { param: "amount", factor: -1 }, mode: "add", duration: PERMANENT }, scope: { param: "side", hero: true } }],
  },
  manaDrain: { params: { points: "number" }, effect: "battle" },
  manaChannel: { params: { percent: "number" }, effect: "battle" },
  damageReflect: { params: { percent: "number" }, effect: "battle" },
  rebirth: { params: { percent: "number" }, effect: "battle" },
  binding: { params: {}, effect: "battle" },
  reviveAlly: { params: { hpPerCreature: "number", casts: "count", into: "string" }, optional: ["into"], effect: "battle" },
  immuneTargetPenalty: { params: { immunity: "string", percent: "number" }, effect: "battle" },
  resourcePerWeek: {
    params: { resource: "string", amount: "number" },
    effect: "adventure",
    bonuses: [{ spec: { type: "resourcePerWeek", subtype: { param: "resource" }, value: { param: "amount" }, mode: "add", duration: PERMANENT }, scope: "hero" }],
  },
  terrainPenaltyRemoval: {
    params: { terrain: "string" },
    effect: "adventure",
    // A flag: the value 1 marks the terrain whose extra step cost the army ignores.
    bonuses: [{ spec: { type: "terrainPenaltyRemoval", subtype: { param: "terrain" }, value: 1, mode: "add", duration: PERMANENT }, scope: "hero" }],
  },
  spying: { params: {}, effect: "adventure" },
} satisfies Record<string, AbilityDef>;

/** An ability id: a key of ABILITIES. */
export type AbilityId = keyof typeof ABILITY_TABLE;

/** The ability library, one entry per coverage row. */
export const ABILITIES: Record<AbilityId, AbilityDef> = ABILITY_TABLE;

/** Every ability id, in table order. */
export const ABILITY_IDS = Object.keys(ABILITIES) as AbilityId[];

/** One ability of a creature: the id and its parameter values. */
export type AbilitySpec = { id: AbilityId; params?: Record<string, unknown> };

export function isAbilityId(id: string): id is AbilityId {
  return Object.prototype.hasOwnProperty.call(ABILITIES, id);
}

/** Does the creature have the ability? The only way rules ask a creature about its abilities. */
export function hasAbility(def: CreatureDef, id: AbilityId): boolean {
  return def.abilities.some((a) => a.id === id);
}

/** A parameter of one of the creature's abilities, or undefined when it lacks the ability or the parameter. */
export function abilityParam(def: CreatureDef, id: AbilityId, key: string): unknown | undefined {
  return def.abilities.find((a) => a.id === id)?.params?.[key];
}

/**
 * Abilities strong enough to let one stat leave its tier corridor by up to
 * STAT_TOLERANCE. docs/mechanics/creature-balance.md#strong-abilities, with the
 * brief's "breath attack" spelled `breath` and its "double attack" split into
 * `doubleShot` and `doubleStrike` (docs/mechanics/creature-abilities.md#edge-cases).
 */
export const STRONG_ABILITIES: readonly AbilityId[] = [
  "noRetaliation",
  "attackAllAdjacent",
  "breath",
  "doubleShot",
  "doubleStrike",
  "regeneration",
  "spellcaster",
  "binding",
  "strikeAndReturn",
  "deathBlow",
];
