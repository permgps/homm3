// Stacks of an army and their levels. Experience and the path through the stages belong to the stack, so a stack is made,
// merged and split here and nowhere else in the core: a merge written elsewhere would lose them silently
// (armyGuard.test.ts looks for one). An army is a dense list of at most MAX_ARMY_SLOTS stacks.
// docs/mechanics/creature-growth-paths.md#formula
import type { ArmySlot } from "./types";

/** Stacks an army can hold: a hero's army or a town's garrison row. */
export const MAX_ARMY_SLOTS = 7; // brief: docs/mechanics/hero-screen.md#parts
/**
 * The way through the stack levels: up to level `to` a stack goes in equal steps, rounded up, until it has the
 * experience `exp`. The first level is 1 with no experience; the last row holds the highest level.
 */
export const LEVEL_STEPS = [
  { to: 10, exp: 30 },
  { to: 20, exp: 80 },
  { to: 30, exp: 150 },
] as const; // brief: docs/mechanics/creature-growth-paths.md#formula

/** The experience every level needs; index = level − 1. */
const EXP_OF_LEVEL: readonly number[] = LEVEL_STEPS.reduce<number[]>(
  (all, { to, exp }) => {
    const [from, start] = [all.length, all[all.length - 1]];
    return [...all, ...Array.from({ length: to - from }, (_, i) => start + Math.ceil(((exp - start) * (i + 1)) / (to - from)))];
  },
  [0],
);

/** The highest stack level. */
export const MAX_STACK_LEVEL = EXP_OF_LEVEL.length;

/** The experience a stack level begins with; that of the highest level for one above it. */
export function expOfLevel(level: number): number {
  return EXP_OF_LEVEL[Math.min(MAX_STACK_LEVEL, Math.max(1, level)) - 1];
}

/** The level of a stack by its experience, 1…MAX_STACK_LEVEL; no experience is level 1. */
export function stackLevel(exp: number | undefined): number {
  return EXP_OF_LEVEL.filter((from) => (exp ?? 0) >= from).length;
}

/** A stack; no experience and an empty path are not written. */
export function newStack(creature: string, count: number, exp: number = 0, path: readonly string[] = []): ArmySlot {
  return { creature, count, ...(exp > 0 && { exp }), ...(path.length > 0 && { path: [...path] }) };
}

/** What tells two stacks apart that may not become one: the creature, and the way it went through the stages. */
type StackKind = Pick<ArmySlot, "creature" | "path">;

/** Whether the two stacks may become one: the same creature reached by the same path. */
export function sameKind(a: StackKind, b: StackKind): boolean {
  const [p, q] = [a.path ?? [], b.path ?? []];
  return a.creature === b.creature && p.length === q.length && p.every((id, i) => id === q[i]);
}

/** The kind of a stack as one word: equal for two stacks that may become one. */
export const kindKey = ({ creature, path = [] }: StackKind): string => [creature, ...path].join(",");

/** The stack as one word, by which it is found again as long as nobody joins or leaves it and it learns nothing. */
export const stackMark = (stack: ArmySlot): string => `${kindKey(stack)}:${stack.count}:${stack.exp ?? 0}`;

/** The two stacks as one: their experience is the average weighted by the numbers of creatures, rounded down. Pure. */
export function mergeStacks(into: ArmySlot, from: ArmySlot): ArmySlot {
  const count = into.count + from.count;
  const points = into.count * (into.exp ?? 0) + from.count * (from.exp ?? 0);
  return newStack(into.creature, count, count > 0 ? Math.floor(points / count) : 0, into.path);
}

/** Merges `from` into the stack `into`, which stays the same object. Mutates `into`. */
export function joinStack(into: ArmySlot, from: ArmySlot): void {
  const { count, exp } = mergeStacks(into, from);
  into.count = count;
  if (exp === undefined) delete into.exp;
  else into.exp = exp;
}

/** Whether creatures of the kind find a place: a stack of theirs with the same path or a free slot. */
export function stackFits(army: readonly ArmySlot[], stack: StackKind): boolean {
  return army.length < MAX_ARMY_SLOTS || army.some((s) => sameKind(s, stack));
}

/** Merges the stack into the army's first one of its kind, else gives it a free slot; false and no change when there is neither. Mutates the army. */
export function addStack(army: ArmySlot[], stack: ArmySlot): boolean {
  const same = army.find((s) => sameKind(s, stack));
  if (same) joinStack(same, stack);
  else return appendStack(army, stack);
  return true;
}

/** A copy that shares nothing with the stack. */
function copyStack(stack: ArmySlot): ArmySlot {
  return stack.path ? { ...stack, path: [...stack.path] } : { ...stack };
}

/** Puts a copy of the stack into a free slot, also beside another of its kind; false when the army is full. Mutates the army. */
export function appendStack(army: ArmySlot[], stack: ArmySlot): boolean {
  if (army.length >= MAX_ARMY_SLOTS) return false;
  army.push(copyStack(stack));
  return true;
}

/** Puts a copy of the stack in the place of the one in `slot`. Mutates the army. */
export function replaceStack(army: ArmySlot[], slot: number, stack: ArmySlot): void {
  army[slot] = copyStack(stack);
}

/** Takes `count` creatures off the stack as a stack of their own; both parts keep the experience and the path. Mutates `stack`. */
export function splitOff(stack: ArmySlot, count: number): ArmySlot {
  stack.count -= count;
  return newStack(stack.creature, count, stack.exp, stack.path);
}
