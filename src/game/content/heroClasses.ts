// Hero classes: starting primary skills, primary growth chances and secondary
// skill weights. Each class takes all its numbers from one reference class of
// the same archetype (docs/mechanics/primary-skills.md#our-classes-and-their-source-classes).
// Names are in i18n (ru.heroClasses).
import type { PrimarySkills } from "../core";
import type { FactionId } from "./factions";
import type { SkillId } from "./skills";

/** A key of HERO_CLASSES. */
export type HeroClassId = string;

export interface HeroClassDef {
  faction: FactionId;
  kind: "might" | "magic";
  startPrimary: PrimarySkills;
  /** Percent chance of each primary skill growing at a level-up: low for levels 2–9, high from PRIMARY_CHANCE_HIGH_FROM_LEVEL. */
  primaryChances: { low: PrimarySkills; high: PrimarySkills };
  /** Weight of each secondary skill in level-up offers (0 = never offered). */
  skillWeights: Record<SkillId, number>;
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  marshal: {
    faction: "order",
    kind: "might",
    startPrimary: { attack: 2, defense: 2, power: 1, knowledge: 1 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    primaryChances: {
      low: { attack: 35, defense: 45, power: 10, knowledge: 10 }, // brief: docs/mechanics/primary-skills.md#hero-classes
      high: { attack: 30, defense: 30, power: 20, knowledge: 20 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    },
    // brief: docs/mechanics/primary-skills.md#skill-weights
    skillWeights: {
      pathfinding: 4, archery: 5, logistics: 5, scouting: 4, diplomacy: 4, navigation: 8, leadership: 10,
      wisdom: 3, mysticism: 2, luck: 3, ballistics: 8, eagleEye: 2, necromancy: 0, estates: 6,
      fireMagic: 1, airMagic: 3, waterMagic: 4, earthMagic: 2, scholar: 1, tactics: 7, artillery: 5,
      learning: 4, offense: 7, armorer: 5, intelligence: 1, sorcery: 1, resistance: 5, firstAid: 2,
    },
  },
  chaplain: {
    faction: "order",
    kind: "magic",
    startPrimary: { attack: 1, defense: 0, power: 2, knowledge: 2 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    primaryChances: {
      low: { attack: 20, defense: 15, power: 30, knowledge: 35 }, // brief: docs/mechanics/primary-skills.md#hero-classes
      high: { attack: 20, defense: 20, power: 30, knowledge: 30 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    },
    // brief: docs/mechanics/primary-skills.md#skill-weights
    skillWeights: {
      pathfinding: 2, archery: 3, logistics: 4, scouting: 3, diplomacy: 7, navigation: 5, leadership: 2,
      wisdom: 7, mysticism: 4, luck: 5, ballistics: 4, eagleEye: 6, necromancy: 0, estates: 3,
      fireMagic: 2, airMagic: 4, waterMagic: 4, earthMagic: 3, scholar: 6, tactics: 2, artillery: 2,
      learning: 4, offense: 4, armorer: 3, intelligence: 6, sorcery: 5, resistance: 2, firstAid: 10,
    },
  },
  hunter: {
    faction: "forest",
    kind: "might",
    startPrimary: { attack: 1, defense: 3, power: 1, knowledge: 1 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    primaryChances: {
      low: { attack: 35, defense: 45, power: 10, knowledge: 10 }, // brief: docs/mechanics/primary-skills.md#hero-classes
      high: { attack: 30, defense: 30, power: 20, knowledge: 20 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    },
    // brief: docs/mechanics/primary-skills.md#skill-weights
    skillWeights: {
      pathfinding: 7, archery: 8, logistics: 5, scouting: 7, diplomacy: 4, navigation: 3, leadership: 6,
      wisdom: 3, mysticism: 3, luck: 6, ballistics: 4, eagleEye: 2, necromancy: 0, estates: 2,
      fireMagic: 0, airMagic: 1, waterMagic: 3, earthMagic: 3, scholar: 1, tactics: 5, artillery: 6,
      learning: 4, offense: 5, armorer: 8, intelligence: 2, sorcery: 2, resistance: 9, firstAid: 3,
    },
  },
  seer: {
    faction: "forest",
    kind: "magic",
    startPrimary: { attack: 0, defense: 2, power: 1, knowledge: 2 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    primaryChances: {
      low: { attack: 10, defense: 20, power: 35, knowledge: 35 }, // brief: docs/mechanics/primary-skills.md#hero-classes
      high: { attack: 20, defense: 20, power: 30, knowledge: 30 }, // brief: docs/mechanics/primary-skills.md#hero-classes
    },
    // brief: docs/mechanics/primary-skills.md#skill-weights
    skillWeights: {
      pathfinding: 5, archery: 5, logistics: 5, scouting: 2, diplomacy: 4, navigation: 2, leadership: 2,
      wisdom: 8, mysticism: 6, luck: 9, ballistics: 4, eagleEye: 7, necromancy: 0, estates: 3,
      fireMagic: 1, airMagic: 2, waterMagic: 4, earthMagic: 4, scholar: 8, tactics: 1, artillery: 1,
      learning: 4, offense: 1, armorer: 3, intelligence: 7, sorcery: 6, resistance: 1, firstAid: 7,
    },
  },
};
