// Stacks of an army. Experience belongs to the stack, so a stack is made, merged and split here and nowhere else in the
// core: a merge written elsewhere would lose the experience silently (armyGuard.test.ts looks for one). An army is a
// dense list of at most MAX_ARMY_SLOTS stacks. docs/mechanics/stack-experience.md#formula
import type { ArmySlot } from "./types";

/** Stacks an army can hold: a hero's army or a town's garrison row. */
export const MAX_ARMY_SLOTS = 7; // brief: docs/mechanics/hero-screen.md#parts
/** The experience from which a stack has one, two and three stars. */
export const VETERAN_RANKS = [30, 80, 150] as const; // brief: docs/mechanics/stack-experience.md#what-we-change-and-why

/** A stack's veteran rank: the stars it shows. */
export type VeteranRank = 0 | 1 | 2 | 3;

/** A merge after which the stack has a lower rank (`to`) than the best of those that went into it had (`from`). */
export interface RankLoss {
  creature: string;
  from: VeteranRank;
  to: VeteranRank;
}

/** The veteran rank of a stack's experience; no experience is rank 0. */
export function veteranRank(exp: number | undefined): VeteranRank {
  return VETERAN_RANKS.filter((from) => (exp ?? 0) >= from).length as VeteranRank;
}

/** A stack; recruits have no `exp` field, so a 0 is never written. */
export function newStack(creature: string, count: number, exp: number = 0): ArmySlot {
  return exp > 0 ? { creature, count, exp } : { creature, count };
}

/** The two stacks as one: their experience is the average weighted by the numbers of creatures, rounded down. Pure. */
export function mergeStacks(into: ArmySlot, from: ArmySlot): ArmySlot {
  const count = into.count + from.count;
  const points = into.count * (into.exp ?? 0) + from.count * (from.exp ?? 0);
  return newStack(into.creature, count, count > 0 ? Math.floor(points / count) : 0);
}

/** Merges `from` into the stack `into`, which stays the same object. Mutates `into`. */
export function joinStack(into: ArmySlot, from: ArmySlot): void {
  const { count, exp } = mergeStacks(into, from);
  into.count = count;
  if (exp === undefined) delete into.exp;
  else into.exp = exp;
}

/** Whether creatures of the kind find a place: a stack of theirs or a free slot. */
export function stackFits(army: readonly ArmySlot[], creature: string): boolean {
  return army.length < MAX_ARMY_SLOTS || army.some((s) => s.creature === creature);
}

/** Merges the stack into the army's first one of its creature, else gives it a free slot; false and no change when there is neither. Mutates the army. */
export function addStack(army: ArmySlot[], stack: ArmySlot): boolean {
  const same = army.find((s) => s.creature === stack.creature);
  if (same) joinStack(same, stack);
  else return appendStack(army, stack);
  return true;
}

/** Puts a copy of the stack into a free slot, also beside another of its creature; false when the army is full. Mutates the army. */
export function appendStack(army: ArmySlot[], stack: ArmySlot): boolean {
  if (army.length >= MAX_ARMY_SLOTS) return false;
  army.push({ ...stack });
  return true;
}

/** Puts a copy of the stack in the place of the one in `slot`. Mutates the army. */
export function replaceStack(army: ArmySlot[], slot: number, stack: ArmySlot): void {
  army[slot] = { ...stack };
}

/** Takes `count` creatures off the stack as a stack of their own; both parts keep the experience. Mutates `stack`. */
export function splitOff(stack: ArmySlot, count: number): ArmySlot {
  stack.count -= count;
  return newStack(stack.creature, count, stack.exp);
}

/**
 * What the ranks lose when `incoming` joins the army (addStack for each): one entry for every stack that ends below the
 * best rank among those merged into it. Empty when there is no room: nothing would be merged. Pure.
 */
export function mergeLosses(army: readonly ArmySlot[], incoming: readonly ArmySlot[]): RankLoss[] {
  const merged = army.map((s) => ({ ...s }));
  const best = new Map(merged.map((s) => [s, veteranRank(s.exp)]));
  for (const stack of incoming) {
    if (!addStack(merged, stack)) return [];
    const into = merged.find((s) => s.creature === stack.creature)!;
    best.set(into, Math.max(best.get(into) ?? 0, veteranRank(stack.exp)) as VeteranRank);
  }
  return [...best].map(([s, from]) => ({ creature: s.creature, from, to: veteranRank(s.exp) })).filter((loss) => loss.to < loss.from);
}
