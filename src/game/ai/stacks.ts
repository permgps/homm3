// What the computer player pours into which stack: experience gathers in separate stacks, so one that is close to its next
// stage takes nobody who would cost it experience. Only stacks and armies are asked here, no context. Pure.
// docs/mechanics/adventure-ai.md#growth-of-stacks
import { mergeStacks, sameKind, type ArmySlot } from "../core";
import { CREATURES, STAGES, freshStack, nextStage } from "../content";
import { AI_CLOSE_EXP, MAX_ARMY_SLOTS } from "../config";

/** Whether the stack has a stage ahead of it and is within AI_CLOSE_EXP experience of the limit of its own. */
export function aiClose(stack: ArmySlot): boolean {
  return nextStage(stack.creature) !== null && (stack.exp ?? 0) >= STAGES[CREATURES[stack.creature].stage].expLimit - AI_CLOSE_EXP;
}

/** Whether the two stacks of one kind may become one: neither is close to its next stage and would lose experience by it. */
export function aiMayMerge(a: ArmySlot, b: ArmySlot): boolean {
  const exp = mergeStacks(a, b).exp ?? 0;
  return [a, b].every((s) => !aiClose(s) || exp >= (s.exp ?? 0));
}

/** Whether the army takes the stack where the rules put one that joins by itself: into the first of its kind, else a free place. */
export function aiTakes(army: readonly ArmySlot[], stack: ArmySlot): boolean {
  const first = army.find((s) => sameKind(s, stack));
  return first ? aiMayMerge(first, stack) : army.length < MAX_ARMY_SLOTS;
}

/** Whether the army takes creatures hired into it. */
export const aiTakesRecruits = (army: readonly ArmySlot[], creature: string): boolean => aiTakes(army, freshStack(creature, 1));

/** The place a stack handed to the army goes to: the first of its kind it may join, else the first free one; null when there is neither. */
export function aiPlaceFor(army: readonly ArmySlot[], stack: ArmySlot): number | null {
  const same = army.findIndex((s) => sameKind(s, stack) && aiMayMerge(s, stack));
  if (same >= 0) return same;
  return army.length < MAX_ARMY_SLOTS ? army.length : null;
}
