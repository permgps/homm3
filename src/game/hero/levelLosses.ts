// What a merge costs a stack: an increase of its level or the readiness for its next stage.
// docs/mechanics/creature-growth-paths.md#formula
import { addStack, appendStack, sameKind, stackLevel, type ArmySlot } from "../core";
import { stackReady } from "../content";
import { increasesReached } from "../bonus";

/** What a merge would cost: the stack ends at level `to` where the best of those merged into it had `from`. */
export interface LevelLoss {
  creature: string;
  from: number;
  to: number;
  /** The best of the merged stacks was ready for its next stage, and the whole is not. */
  readiness: boolean;
}

/**
 * What the levels lose when `incoming` joins the army (addStack for each): one entry for every stack that ends without
 * an increase, or without the readiness, that the best of those merged into it had. A lower level that costs neither is
 * no loss. Empty when there is no room: nothing would be merged. Pure.
 */
export function mergeLosses(army: readonly ArmySlot[], incoming: readonly ArmySlot[]): LevelLoss[] {
  const merged = army.map((s) => ({ ...s }));
  const best = new Map(merged.map((s) => [s, s.exp ?? 0]));
  for (const stack of incoming) {
    if (!addStack(merged, stack)) return [];
    const into = merged.find((s) => sameKind(s, stack))!;
    best.set(into, Math.max(best.get(into) ?? 0, stack.exp ?? 0));
  }
  return [...best]
    .map(([s, exp]) => ({
      loss: { creature: s.creature, from: stackLevel(exp), to: stackLevel(s.exp), readiness: stackReady({ ...s, exp }) && !stackReady(s) },
      increases: increasesReached(exp) - increasesReached(s.exp),
    }))
    .filter(({ loss, increases }) => increases > 0 || loss.readiness)
    .map(({ loss }) => loss);
}

/**
 * Creatures given as a reward, without a question to the player: into a free place of their own when a merge would cost a
 * stack an increase or the readiness, else into the stack of their kind or a free place. False and no change when there is
 * no place. Mutates the army.
 */
export function giveStack(army: ArmySlot[], stack: ArmySlot): boolean {
  if (mergeLosses(army, [stack]).length > 0 && appendStack(army, stack)) return true;
  return addStack(army, stack);
}
