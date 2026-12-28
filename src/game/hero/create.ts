// The single constructor of a Hero, from its definition in HEROES.
import { newStack, type ArmySlot, type Hero, type Point } from "../core";
import { HERO_CLASSES, HERO_DEF_NAMES, HEROES } from "../content";
import { MANA_PER_KNOWLEDGE, STARTING_SPELLBOOK_CLASS_KINDS } from "../config";

/**
 * A new level-1 hero of definition `defId`: class, starting primary skills
 * and secondary skills from content, no title, no effects, no pending visit, an empty backpack (and a spell book for a class kind that starts with one), no route, no pending
 * level-up; a hero with a book knows its definition's starting spells
 * (docs/mechanics/spell-book.md#what-we-adopt), no spell is used today; spell points are the class's starting knowledge ×
 * MANA_PER_KNOWLEDGE (the hero's bonuses are not known here). Movement points
 * are 0; the caller sets them. Pure.
 */
export function createHero(spec: { id: number; defId: string; owner: number; at: Point; army: ArmySlot[] }): Hero {
  const def = HEROES[spec.defId];
  if (!def) throw new Error(`Unknown hero definition ${spec.defId}`);
  const { attack, defense, power, knowledge } = HERO_CLASSES[def.classId].startPrimary;
  const book = STARTING_SPELLBOOK_CLASS_KINDS.includes(HERO_CLASSES[def.classId].kind);
  return {
    id: spec.id,
    name: HERO_DEF_NAMES[spec.defId],
    owner: spec.owner,
    classId: def.classId,
    defId: spec.defId,
    primary: { attack, defense, power, knowledge },
    skills: def.startingSkills.map((s) => ({ id: s.id, level: s.level })),
    ranks: [],
    effects: [],
    artifacts: {
      equipped: book ? { spellbook: "spellbook" } : {},
      locked: [],
      backpack: [],
    },
    mana: knowledge * MANA_PER_KNOWLEDGE,
    levelUps: [],
    pendingVisit: null,
    lastWisdomOffer: 0,
    lastSchoolOffer: 0,
    spells: book ? [...(def.startingSpells ?? [])] : [],
    spellUsesToday: {},
    x: spec.at.x,
    y: spec.at.y,
    mp: 0,
    maxMp: 0,
    level: 1,
    exp: 0,
    sprite: def.portrait,
    army: spec.army.map((s) => newStack(s.creature, s.count, s.exp, s.path)),
    path: [],
  };
}
