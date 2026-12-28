// Army strength: the one estimate of what an army is worth, with the hero who
// leads it. Neutral reactions, the threat shown for a stack and the adventure
// AI all read it. docs/mechanics/neutral-creatures.md#army-strength
import { type ArmySlot, type GameState } from "../core";
import { stackAiValue } from "../content";
import { ARMY_STRENGTH_SKILL_STEP, INCREASE_STRENGTH_PERCENT } from "../config";
import { heroBonuses, increasesReached, total } from "../bonus";

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

/** The strength of one stack by itself: its AI value, more by INCREASE_STRENGTH_PERCENT per increase of its level reached, rounded down. */
export function slotStrength(slot: ArmySlot): number {
  const percent = 100 + INCREASE_STRENGTH_PERCENT * increasesReached(slot.exp);
  return Math.floor((stackAiValue(slot.creature, slot.path) * slot.count * percent) / 100);
}

/**
 * The army's strength: Σ aiValue × count over its non-empty stacks, each by slotStrength
 * (docs/mechanics/creature-growth-paths.md#formula); a leading
 * hero (heroId not null) multiplies it by
 * sqrt((1 + step × attack) × (1 + step × defense)) of its own attack and
 * defense totals, rounded down. An unknown creature counts 0. Pure.
 */
export function armyStrength(state: GameState, army: ArmySlot[], heroId: number | null): number {
  let sum = 0;
  for (const slot of army) {
    if (slot.count <= 0) continue;
    sum += slotStrength(slot);
  }
  if (heroId === null) return sum;
  const bonuses = heroBonuses(state, heroId);
  const attack = Math.max(0, total(bonuses, "attack", undefined, { side: "own" }));
  const defense = Math.max(0, total(bonuses, "defense", undefined, { side: "own" }));
  const factor = Math.sqrt((1 + ARMY_STRENGTH_SKILL_STEP * attack) * (1 + ARMY_STRENGTH_SKILL_STEP * defense));
  return Math.floor(sum * factor + EPSILON);
}
