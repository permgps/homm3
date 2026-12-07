// The single constructor of a Hero, from its definition in HEROES.
import type { ArmySlot, Hero, Point } from "../core";
import { HERO_CLASSES, HERO_DEF_NAMES, HEROES } from "../content";

/**
 * A new level-1 hero of definition `defId`: class, starting primary skills
 * and secondary skills from content, no effects, no route. Movement points
 * are 0; the caller sets them. Pure.
 */
export function createHero(spec: { id: number; defId: string; owner: number; at: Point; army: ArmySlot[] }): Hero {
  const def = HEROES[spec.defId];
  if (!def) throw new Error(`Unknown hero definition ${spec.defId}`);
  const { attack, defense, power, knowledge } = HERO_CLASSES[def.classId].startPrimary;
  return {
    id: spec.id,
    name: HERO_DEF_NAMES[spec.defId],
    owner: spec.owner,
    classId: def.classId,
    defId: spec.defId,
    primary: { attack, defense, power, knowledge },
    skills: def.startingSkills.map((s) => ({ id: s.id, level: s.level })),
    effects: [],
    x: spec.at.x,
    y: spec.at.y,
    mp: 0,
    maxMp: 0,
    level: 1,
    exp: 0,
    sprite: def.portrait,
    army: spec.army.map((s) => ({ creature: s.creature, count: s.count })),
    path: [],
  };
}
