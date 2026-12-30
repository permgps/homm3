// Authority: the limit of the summed weight of the advanced stacks a hero leads, and the one way a joining army takes its
// place under it. Every place that gives a hero an advanced stack asks here (authorityGuard.test.ts looks for others).
// docs/mechanics/creature-growth-paths.md#formula
import { MAX_ARMY_SLOTS, addStack, appendStack, joinStack, newStack, sameKind, splitOff, stackFits, type ArmySlot, type Hero, type Rejection } from "../core";
import { CREATURES, STAGES } from "../content";
import { AUTHORITY_BASE, AUTHORITY_PER_LEVEL, AUTHORITY_PER_LEVEL_SQUARED, AUTHORITY_WEIGHT_BY_TIER } from "../config";

/** What one creature weighs: nothing for a base creature, one of no faction and an unknown one. */
function creatureWeight(creature: string): number {
  const def = CREATURES[creature];
  return !def || def.faction === "neutral" ? 0 : AUTHORITY_WEIGHT_BY_TIER[def.tier] * STAGES[def.stage].weightFactor;
}

/** The weight of a stack: its creatures by their level and stage. */
export function stackWeight(stack: ArmySlot): number {
  return creatureWeight(stack.creature) * Math.max(0, stack.count);
}

/** The summed weight of the stacks. */
export function armyWeight(army: readonly ArmySlot[]): number {
  return army.reduce((sum, stack) => sum + stackWeight(stack), 0);
}

/** The Authority of a hero of the level. */
export function heroAuthority(level: number): number {
  return AUTHORITY_BASE + AUTHORITY_PER_LEVEL * level + AUTHORITY_PER_LEVEL_SQUARED * level ** 2;
}

/** The weight of the army once the creatures of `added` stand in it, in place of those of `taken` when given. */
export function weightAfter(army: readonly ArmySlot[], added: ArmySlot, taken?: ArmySlot): number {
  return armyWeight(army) + stackWeight(added) - (taken ? stackWeight(taken) : 0);
}

/** Whether a hero of the level may lead the army `after` instead of `before`: it is within Authority or no heavier than before. */
export function fitsAuthority(before: readonly ArmySlot[], after: readonly ArmySlot[], level: number): boolean {
  const weight = armyWeight(after);
  return weight <= heroAuthority(level) || weight <= armyWeight(before);
}

/** How many times `unit` may be added to the weight of the army, at most `count`. */
export function mostOfWeight(army: readonly ArmySlot[], unit: number, count: number, level: number): number {
  if (unit <= 0) return count;
  return Math.min(count, Math.max(0, Math.floor((heroAuthority(level) - armyWeight(army)) / unit)));
}

/** How many creatures of the stack may join the army of a hero of the level by Authority; places are not asked. */
export function mostThatFits(army: readonly ArmySlot[], stack: ArmySlot, level: number): number {
  return mostOfWeight(army, creatureWeight(stack.creature), stack.count, level);
}

/**
 * The army with the stack merged into its equal one or in a free place; with `toSlot`: merged into the equal stack there, or a
 * stack of its own when that place is free. The army itself is not changed.
 */
export function armyWith(army: readonly ArmySlot[], stack: ArmySlot, toSlot?: number): ArmySlot[] {
  const joined = army.map((s) => ({ ...s }));
  if (toSlot === undefined) addStack(joined, stack);
  else if (joined[toSlot]) joinStack(joined[toSlot], stack);
  else appendStack(joined, stack);
  return joined;
}

/**
 * The army with a hired stack, by one rule for a town and a map dwelling: in its equal one or a free place, with `toSlot` in the
 * place named. Or why not: "invalid" for what is no place, "rule" without room or for the place of another creature,
 * "authority" for more than a hero of `level` may lead (nobody leads a garrison without a hero). Pure.
 */
export function armyWithHired(army: readonly ArmySlot[], hired: ArmySlot, toSlot?: number, level?: number): ArmySlot[] | Rejection {
  if (toSlot !== undefined && (!Number.isInteger(toSlot) || toSlot < 0 || toSlot >= MAX_ARMY_SLOTS)) return "invalid";
  // A place past the army's end is free.
  const occupant = toSlot === undefined ? undefined : army[toSlot];
  if (occupant ? !sameKind(occupant, hired) : toSlot === undefined && !stackFits(army, hired)) return "rule";
  const after = armyWith(army, hired, toSlot);
  return level === undefined || fitsAuthority(army, after, level) ? after : "authority";
}

/** What came of an army that joined another one: the whole, the stacks that were taken and those that were not. */
export interface TakenStacks {
  army: ArmySlot[];
  taken: ArmySlot[];
  left: ArmySlot[];
}

/**
 * An army that joins a hero of the level without a question: its stacks in order, each into the equal stack or else a free
 * place, as many of it as Authority allows; the next ones are still tried. No creature is lost: `army` and `left`
 * together hold all of both. Pure.
 */
export function takeStacks(army: readonly ArmySlot[], incoming: readonly ArmySlot[], level: number): TakenStacks {
  const joined = army.map((s) => ({ ...s }));
  const taken: ArmySlot[] = [];
  const left: ArmySlot[] = [];
  for (const stack of incoming) {
    const rest = newStack(stack.creature, stack.count, stack.exp, stack.path);
    const most = stackFits(joined, rest) ? mostThatFits(joined, rest, level) : 0;
    if (most > 0) {
      const part = splitOff(rest, most);
      addStack(joined, part);
      appendStack(taken, part);
    }
    if (rest.count > 0) appendStack(left, rest);
  }
  return { army: joined, taken, left };
}

/** Gives the hero the army it leads from now on. Throws for one past its Authority: whoever calls has asked before. Mutates. */
export function leadArmy(hero: Hero, army: ArmySlot[]): void {
  if (!fitsAuthority(hero.army, army, hero.level)) throw new Error(`Hero ${hero.id} may not lead this army`);
  hero.army = army;
}
