// Hero definitions: faction, class, specialty, starting skills and army.
// Four provisional heroes for stage 1 (two starting heroes of the generator,
// two tavern candidates); names are in names.ts (HERO_DEF_NAMES), biographies
// in i18n (ru.heroes.bio).
import type { ResourceId } from "../core";
import type { FactionId } from "./factions";
import type { HeroClassId } from "./heroClasses";
import type { SkillId } from "./skills";

/** A key of HEROES. */
export type HeroDefId = string;

/** A hero's own bonus kind (docs/mechanics/specialties.md#specialty-spec). Spell and war-machine ids stay strings until their tables exist. */
export type SpecialtySpec =
  | { kind: "creature"; creature: string }
  | { kind: "resource"; resource: ResourceId; perDay: number }
  | { kind: "skill"; skill: SkillId }
  | { kind: "spell"; spell: string }
  | { kind: "speed"; value: number }
  | { kind: "warMachine"; machine: string };

export interface HeroDef {
  faction: FactionId;
  classId: HeroClassId;
  specialty: SpecialtySpec;
  startingSkills: { id: SkillId; level: 1 | 2 | 3 }[];
  /** Army of a hero hired later (tavern): a random count in [min, max] of each creature. */
  startingArmy: { creature: string; min: number; max: number }[];
  /** Semantic sprite name (render/sprites.ts). */
  portrait: string;
  /** Spells (SpellId values) a new hero of this definition knows when it starts with a spell book (docs/mechanics/spell-book.md#what-we-adopt). */
  startingSpells?: string[];
}

export const HEROES: Record<HeroDefId, HeroDef> = {
  orderMarshalVane: {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "warMachine", machine: "ballista" },
    startingSkills: [
      { id: "leadership", level: 1 },
      { id: "offense", level: 1 },
    ],
    startingArmy: [
      { creature: "militia", min: 10, max: 20 },
      { creature: "swordsman", min: 2, max: 4 },
    ],
    portrait: "unitBlueKing",
  },
  orderChaplainCrane: {
    faction: "order",
    classId: "chaplain",
    specialty: { kind: "skill", skill: "firstAid" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "firstAid", level: 1 },
    ],
    startingArmy: [
      { creature: "militia", min: 10, max: 20 },
      { creature: "archer", min: 4, max: 7 },
    ],
    portrait: "unitBlueMage",
    startingSpells: ["bless"], // our value: docs/mechanics/spell-book.md#what-we-adopt
  },
  forestHunterCrane: {
    faction: "forest",
    classId: "hunter",
    specialty: { kind: "speed", value: 2 },
    startingSkills: [
      { id: "archery", level: 1 },
      { id: "pathfinding", level: 1 },
    ],
    startingArmy: [
      { creature: "archer", min: 5, max: 9 },
      { creature: "warden", min: 2, max: 4 },
    ],
    portrait: "unitGreenWarden",
  },
  forestSeerVane: {
    faction: "forest",
    classId: "seer",
    specialty: { kind: "resource", resource: "crystal", perDay: 1 },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "luck", level: 1 },
    ],
    startingArmy: [{ creature: "bandit", min: 8, max: 14 }],
    portrait: "unitRedMage",
    startingSpells: ["slow"], // our value: docs/mechanics/spell-book.md#what-we-adopt
  },
};
