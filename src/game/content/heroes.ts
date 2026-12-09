// Hero definitions: faction, class, specialty, starting skills and army.
// 16 heroes, 8 per faction (4 of each class). Per faction the specialties are
// 3 creature, 2 skill, 1 resource and 2 spell specialties (the user's T-62);
// their kinds and numbers follow docs/mechanics/specialties.md. Names are in
// names.ts (HERO_DEF_NAMES), biographies in i18n (ru.heroes.bio). The
// generator's starting heroes are the first heroes of the player's faction in
// table order.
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
  /** Default army of a new hero of this definition, a map's starting hero or a tavern hire (town rollHeroArmy): row k present with HERO_ARMY_STACK_CHANCE_PERCENT[k], a random count in [min, max]. */
  startingArmy: { creature: string; min: number; max: number }[];
  /** Semantic sprite name (render/sprites.ts). */
  portrait: string;
  /** Spells (SpellId values) a new hero of this definition knows when it starts with a spell book (docs/mechanics/spell-book.md#what-we-adopt). */
  startingSpells?: string[];
}

/** Default army of every hero: the faction's tier-1, tier-2 and tier-3 basic creatures. brief: docs/mechanics/tavern.md#content-tables */
const ORDER_ARMY: HeroDef["startingArmy"] = [
  { creature: "slinger", min: 10, max: 20 },
  { creature: "shieldbearer", min: 4, max: 7 },
  { creature: "wolfhound", min: 2, max: 3 },
];
const FOREST_ARMY: HeroDef["startingArmy"] = [
  { creature: "hornetSwarm", min: 10, max: 20 },
  { creature: "falconer", min: 4, max: 7 },
  { creature: "boar", min: 2, max: 3 },
];

/**
 * Specialties: a creature specialist names a basic creature of tiers 1–6 of its
 * faction (no tier-7 specialist, docs/mechanics/specialties.md#reference-values-for-content-design-t-62);
 * a skill specialist starts with its skill and a spell specialist with its spell
 * (docs/mechanics/specialties.md#how-the-reference-game-does-it); a gold specialist
 * gets 350 a day, a rare-resource one 1 a day (specialties.md#reference-values-for-content-design-t-62).
 * A magic-class hero starts with a book and one spell of levels 1–3 its faction's guild
 * can hold (docs/mechanics/spell-book.md#what-we-adopt).
 */
export const HEROES: Record<HeroDefId, HeroDef> = {
  orderMarshalVane: {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "creature", creature: "templar" },
    startingSkills: [
      { id: "leadership", level: 1 },
      { id: "offense", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderMarshalVane",
  },
  orderChaplainCrane: {
    faction: "order",
    classId: "chaplain",
    specialty: { kind: "skill", skill: "firstAid" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "firstAid", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderChaplainCrane",
    startingSpells: ["bless"],
  },
  orderMarshalBrand: {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "creature", creature: "shieldbearer" },
    startingSkills: [
      { id: "armorer", level: 1 },
      { id: "leadership", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderMarshalBrand",
  },
  orderMarshalHolt: {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "creature", creature: "crossbowman" },
    startingSkills: [
      { id: "archery", level: 1 },
      { id: "offense", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderMarshalHolt",
  },
  orderMarshalCole: {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "skill", skill: "tactics" },
    startingSkills: [
      { id: "tactics", level: 1 },
      { id: "leadership", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderMarshalCole",
  },
  orderChaplainLark: {
    faction: "order",
    classId: "chaplain",
    specialty: { kind: "spell", spell: "magicArrow" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "airMagic", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderChaplainLark",
    startingSpells: ["magicArrow"],
  },
  orderChaplainReed: {
    faction: "order",
    classId: "chaplain",
    specialty: { kind: "spell", spell: "fireball" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "fireMagic", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderChaplainReed",
    startingSpells: ["fireball"],
  },
  orderChaplainHale: {
    faction: "order",
    classId: "chaplain",
    specialty: { kind: "resource", resource: "gold", perDay: 350 },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "estates", level: 1 },
    ],
    startingArmy: ORDER_ARMY,
    portrait: "heroOrderChaplainHale",
    startingSpells: ["cure"],
  },
  forestHunterCrane: {
    faction: "forest",
    classId: "hunter",
    specialty: { kind: "creature", creature: "boar" },
    startingSkills: [
      { id: "archery", level: 1 },
      { id: "pathfinding", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestHunterCrane",
  },
  forestSeerVane: {
    faction: "forest",
    classId: "seer",
    specialty: { kind: "resource", resource: "crystal", perDay: 1 },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "luck", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestSeerVane",
    startingSpells: ["slow"],
  },
  forestHunterThorn: {
    faction: "forest",
    classId: "hunter",
    specialty: { kind: "creature", creature: "falconer" },
    startingSkills: [
      { id: "archery", level: 1 },
      { id: "scouting", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestHunterThorn",
  },
  forestHunterFen: {
    faction: "forest",
    classId: "hunter",
    specialty: { kind: "creature", creature: "werewolf" },
    startingSkills: [
      { id: "offense", level: 1 },
      { id: "resistance", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestHunterFen",
  },
  forestHunterBriar: {
    faction: "forest",
    classId: "hunter",
    specialty: { kind: "skill", skill: "logistics" },
    startingSkills: [
      { id: "logistics", level: 1 },
      { id: "pathfinding", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestHunterBriar",
  },
  forestSeerMoss: {
    faction: "forest",
    classId: "seer",
    specialty: { kind: "spell", spell: "iceBolt" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "waterMagic", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestSeerMoss",
    startingSpells: ["iceBolt"],
  },
  forestSeerRowan: {
    faction: "forest",
    classId: "seer",
    specialty: { kind: "spell", spell: "lightningBolt" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "airMagic", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestSeerRowan",
    startingSpells: ["lightningBolt"],
  },
  forestSeerWren: {
    faction: "forest",
    classId: "seer",
    specialty: { kind: "skill", skill: "mysticism" },
    startingSkills: [
      { id: "wisdom", level: 1 },
      { id: "mysticism", level: 1 },
    ],
    startingArmy: FOREST_ARMY,
    portrait: "heroForestSeerWren",
    startingSpells: ["haste"],
  },
};
