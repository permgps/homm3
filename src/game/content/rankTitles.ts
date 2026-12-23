// The titles a hero picks at the levels of RANK_LEVELS: two of its class at each
// (docs/mechanics/rank-titles.md#content-tables). Pure data: the rule and the
// computer player read an entry's fields, never its id. Two titles of one class
// and level stand side by side in the window in this order, and a tie of the
// computer player goes to the first. Names are in i18n (ru.ranks).
import type { BonusSpec, BonusType } from "../core";
import type { HeroClassId } from "./heroClasses";
import type { SkillId } from "./skills";

/** When an addition to a title's weight holds for a hero; a closed set of kinds (ai/ranks.ts reads them). */
export type RankCondition =
  /** The hero has one of the skills, at any level. */
  | { kind: "skill"; anyOf: SkillId[] }
  /** Always; the addition is multiplied by the part (0…1) that shooters, or all others, have of the army's AI value. */
  | { kind: "armyShare"; of: "melee" | "shooters" }
  /** The hero is (`is` true) or is not (`is` false) its player's strongest by armyStrength. */
  | { kind: "strongest"; is: boolean }
  /** The hero knows at least `atLeast` and fewer than `below` spells, as far as they are given. */
  | { kind: "spells"; atLeast?: number; below?: number }
  /** The hero knows a battle spell that deals damage. */
  | { kind: "damagingSpell" };

export interface RankTitleDef {
  classId: HeroClassId;
  /** One of RANK_LEVELS. */
  level: number;
  /** What the title gives for good. */
  bonuses: BonusSpec[];
  /** How the computer player rates the title: `base` plus the additions whose condition holds. */
  weight: { base: number; more: { add: number; when: RankCondition }[] };
}

/** A permanent flat bonus. */
const plus = (type: BonusType, value: number): BonusSpec => ({ type, value, mode: "add", duration: { kind: "permanent" } });

const title = (classId: HeroClassId, level: number, bonuses: BonusSpec[], base: number, add: number, when: RankCondition): RankTitleDef => ({
  classId,
  level,
  bonuses,
  weight: { base, more: [{ add, when }] },
});

export const RANK_TITLES = {
  wallCommander: title("marshal", 5, [plus("damageReductionPercent", 5)], 10, 8, { kind: "skill", anyOf: ["armorer", "tactics"] }),
  breachCommander: title("marshal", 5, [plus("meleeDamagePercent", 10)], 10, 8, { kind: "armyShare", of: "melee" }),
  warlord: title("marshal", 10, [plus("morale", 1), plus("attack", 1)], 12, 4, { kind: "strongest", is: true }),
  quartermaster: title("marshal", 10, [plus("movementLandPercent", 10), plus("goldPerDay", 250)], 10, 7, { kind: "strongest", is: false }),

  protector: title("chaplain", 5, [plus("magicResistance", 10)], 10, 6, { kind: "spells", below: 3 }),
  bookman: title("chaplain", 5, [plus("manaMaxPercent", 25)], 10, 6, { kind: "spells", atLeast: 3 }),
  abbot: title("chaplain", 10, [plus("morale", 1), plus("spellDuration", 1)], 10, 5, { kind: "armyShare", of: "melee" }),
  luminary: title("chaplain", 10, [plus("spellDamagePercent", 15)], 10, 6, { kind: "damagingSpell" }),

  pathguide: title("hunter", 5, [plus("movementLandPercent", 10), plus("scoutingRadius", 1)], 10, 6, { kind: "strongest", is: false }),
  archerSergeant: title("hunter", 5, [plus("rangedDamagePercent", 10)], 8, 12, { kind: "armyShare", of: "shooters" }),
  houndmaster: title("hunter", 10, [{ ...plus("speed", 1), limiter: { side: "own" } }], 11, 4, { kind: "armyShare", of: "melee" }),
  thicketMaster: title("hunter", 10, [plus("luck", 1), plus("damageReductionPercent", 5)], 11, 4, { kind: "armyShare", of: "shooters" }),

  herbalist: title("seer", 5, [plus("manaRegen", 3)], 10, 4, { kind: "spells", atLeast: 3 }),
  stormcaller: title("seer", 5, [plus("spellDamagePercent", 10)], 10, 6, { kind: "damagingSpell" }),
  diviner: title("seer", 10, [plus("luck", 1), plus("scoutingRadius", 2)], 9, 6, { kind: "strongest", is: false }),
  circleKeeper: title("seer", 10, [plus("spellPower", 2)], 11, 4, { kind: "damagingSpell" }),
} satisfies Record<string, RankTitleDef>;

export type RankTitleId = keyof typeof RANK_TITLES;

/** The definition of a title id (the table is open: tests add their own), or undefined for an unknown id. */
export function rankTitle(id: string): RankTitleDef | undefined {
  const table = RANK_TITLES as Record<string, RankTitleDef>;
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;
}

/** The ids of the class's titles of the level, in the order of the table. */
export function rankTitlesOf(classId: string, level: number): string[] {
  const table: [string, RankTitleDef][] = Object.entries(RANK_TITLES);
  return table.filter(([, def]) => def.classId === classId && def.level === level).map(([id]) => id);
}
