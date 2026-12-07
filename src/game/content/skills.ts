// Secondary skills: 28 skills at three levels. Each level is a list of
// permanent bonuses; a level's bonuses replace the lower level's. Numbers are
// transcribed from docs/mechanics/secondary-skills.md#effect-table. Names and
// descriptions are in i18n (ru.skills).
import type { BonusSpec, BonusType } from "../core";

export interface SkillLevelDef {
  bonuses: BonusSpec[];
}

export interface SkillDef {
  /** Basic, advanced, expert. */
  levels: [SkillLevelDef, SkillLevelDef, SkillLevelDef];
  /** Whether level-up offers may contain the skill. */
  offeredOnLevelUp: boolean;
  /** Creature id the skill raises from the dead (raising skill only). */
  raises?: string;
}

/** One permanent flat bonus without a limiter: the shape of every effect-table row. */
const row = (type: BonusType, value: number, subtype?: string): BonusSpec => ({
  type,
  ...(subtype === undefined ? {} : { subtype }),
  value,
  mode: "add",
  duration: { kind: "permanent" },
});

/** Three levels of one effect: basic, advanced, expert values. */
const levels = (type: BonusType, values: [number, number, number], subtype?: string): SkillDef["levels"] => [
  { bonuses: [row(type, values[0], subtype)] },
  { bonuses: [row(type, values[1], subtype)] },
  { bonuses: [row(type, values[2], subtype)] },
];

const SKILL_TABLE = {
  pathfinding: { levels: levels("terrainPenaltyReduction", [25, 50, 75]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  archery: { levels: levels("rangedDamagePercent", [10, 25, 50]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  logistics: { levels: levels("movementLandPercent", [10, 20, 30]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  scouting: { levels: levels("scoutingRadius", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  diplomacy: {
    // brief: docs/mechanics/secondary-skills.md#effect-table
    levels: [
      { bonuses: [row("neutralJoin", 1), row("surrenderCostPercent", -20)] },
      { bonuses: [row("neutralJoin", 2), row("surrenderCostPercent", -40)] },
      { bonuses: [row("neutralJoin", 3), row("surrenderCostPercent", -60)] },
    ],
    offeredOnLevelUp: true,
  },
  // Built, but never offered while there are no boats.
  navigation: { levels: levels("movementSea", [750, 1500, 2250]), offeredOnLevelUp: false }, // brief: docs/mechanics/secondary-skills.md#effect-table
  leadership: { levels: levels("morale", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  wisdom: { levels: levels("learnSpellLevel", [3, 4, 5]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  mysticism: { levels: levels("manaRegen", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  luck: { levels: levels("luck", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  ballistics: { levels: levels("ballisticsControl", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  eagleEye: {
    // brief: docs/mechanics/secondary-skills.md#effect-table
    levels: [
      { bonuses: [row("eagleEyeChance", 40), row("eagleEyeSpellLevel", 2)] },
      { bonuses: [row("eagleEyeChance", 50), row("eagleEyeSpellLevel", 3)] },
      { bonuses: [row("eagleEyeChance", 60), row("eagleEyeSpellLevel", 4)] },
    ],
    offeredOnLevelUp: true,
  },
  // Never offered on a level-up (our classes do not get it); learnt only from a map object.
  necromancy: { levels: levels("necromancyPercent", [10, 20, 30]), offeredOnLevelUp: false, raises: "boneWarrior" }, // brief: docs/mechanics/secondary-skills.md#effect-table
  estates: { levels: levels("goldPerDay", [125, 250, 500]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  fireMagic: { levels: levels("schoolLevel", [1, 2, 3], "fire"), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  airMagic: { levels: levels("schoolLevel", [1, 2, 3], "air"), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  waterMagic: { levels: levels("schoolLevel", [1, 2, 3], "water"), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  earthMagic: { levels: levels("schoolLevel", [1, 2, 3], "earth"), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  scholar: { levels: levels("scholarSpellLevel", [2, 3, 4]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  tactics: { levels: levels("tacticsColumns", [3, 5, 7]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  artillery: { levels: levels("artilleryControl", [1, 2, 3]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  learning: { levels: levels("experiencePercent", [5, 10, 15]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  offense: { levels: levels("meleeDamagePercent", [10, 20, 30]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  armorer: { levels: levels("damageReductionPercent", [5, 10, 15]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  intelligence: { levels: levels("manaMaxPercent", [25, 50, 100]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  sorcery: { levels: levels("spellDamagePercent", [5, 10, 15]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  resistance: { levels: levels("magicResistance", [5, 10, 20]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
  firstAid: { levels: levels("firstAidHeal", [50, 75, 100]), offeredOnLevelUp: true }, // brief: docs/mechanics/secondary-skills.md#effect-table
} satisfies Record<string, SkillDef>;

/** One of the 28 secondary skills: a key of SKILLS. */
export type SkillId = keyof typeof SKILL_TABLE;

export const SKILLS: Record<SkillId, SkillDef> = SKILL_TABLE;

export function isSkillId(id: string): id is SkillId {
  return Object.prototype.hasOwnProperty.call(SKILLS, id);
}
