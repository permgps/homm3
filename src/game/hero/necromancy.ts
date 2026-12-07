// Raising the dead after a won battle. docs/mechanics/secondary-skills.md#raising-the-dead
import type { ArmySlot, GameState } from "../core";
import { SKILLS, type SkillId } from "../content";
import { MAX_ARMY_SLOTS, NECROMANCY_MAX_PERCENT } from "../config";
import { creatureBonuses, heroBonuses, total } from "../bonus";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";

/**
 * After a won battle, a hero owning a raising skill raises a share of the
 * killed enemy creatures (`killed`: creature and count killed, one entry per
 * stack) as the creature the skill names: per stack floor(k × min(h, H) × P /
 * (H × 100)), with P the necromancyPercent total capped at
 * NECROMANCY_MAX_PERCENT, h the killed creature's own hit points and H the
 * raised creature's. They join the army's stack of that creature or a free
 * slot; with neither, nothing rises. Run before the battle's experience, so
 * the skill level held at the battle's start counts. Mutates.
 */
export function applyNecromancy(state: GameState, heroId: number, killed: ArmySlot[]): HeroEvent[] {
  const hero = heroById(state, heroId);
  const skill = hero.skills.map((s) => s.id).find((id) => SKILLS[id as SkillId]?.raises);
  const creature = skill ? SKILLS[skill as SkillId].raises : undefined;
  if (!creature) return [];
  const P = Math.min(NECROMANCY_MAX_PERCENT, total(heroBonuses(state, heroId), "necromancyPercent"));
  const H = total(creatureBonuses(creature), "hp");
  if (P <= 0 || H <= 0) return [];
  let count = 0;
  for (const k of killed) {
    if (k.count <= 0) continue;
    const h = total(creatureBonuses(k.creature), "hp");
    count += Math.floor((k.count * Math.min(h, H) * P) / (H * 100));
  }
  if (count <= 0) return [];
  const stack = hero.army.find((s) => s.creature === creature);
  if (stack) stack.count += count;
  else if (hero.army.length < MAX_ARMY_SLOTS) hero.army.push({ creature, count });
  else return [];
  return [{ type: "creaturesRaised", heroId, creature, count }];
}
