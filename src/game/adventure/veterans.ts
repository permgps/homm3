// The experience a won battle gives to the stacks that won it, and the ranks it brings.
// docs/mechanics/stack-experience.md#formula
import { newStack, replaceStack, veteranRank, type ArmySlot, type BattleState, type BattleUnit, type GameState, type Side, type VeteranRank } from "../core";
import { VETERAN_EXP_HARD_WIN, VETERAN_EXP_WIN, VETERAN_MIN_ENEMY_PERCENT } from "../config";
import { armyStrength } from "../hero";
import type { AdventureEvent } from "./events";
import { findHero } from "./heroes";

/** Whether the unit is a stack of an army: no summoned stack, copy, war machine or part of a wandering stack. */
export function isArmyStack(u: BattleUnit): boolean {
  return !u.summoned && u.machine === null && u.cloneOf === undefined && u.slot >= 0;
}

/** The strength a side came to the battle with: its creature stacks at their starting numbers, with its hero. */
function startStrength(state: GameState, b: BattleState, side: Side): number {
  const stacks = b.units
    .filter((u) => u.side === side && !u.summoned && u.machine === null && u.cloneOf === undefined)
    .map((u) => newStack(u.creature, u.initialCount, u.exp));
  return armyStrength(state, stacks, b.sides[side].heroId);
}

/** Whether beating an enemy of strength `enemy` with one of strength `own` teaches the winner's stacks anything: not one below VETERAN_MIN_ENEMY_PERCENT of the own strength. */
export function winTeaches(own: number, enemy: number): boolean {
  return enemy * 100 >= own * VETERAN_MIN_ENEMY_PERCENT;
}

/** Whether a victory of the hero, as strong as it is now, over the wandering stack would bring experience to its stacks: the rule of battleGain before the battle. Pure. */
export function packExperience(state: GameState, heroId: number, monsterId: number): boolean {
  const hero = findHero(state, heroId);
  const pack = state.objects.find((o) => o.id === monsterId);
  if (!hero || pack?.kind !== "monster") return false;
  return winTeaches(armyStrength(state, hero.army, heroId), armyStrength(state, [newStack(pack.creature, pack.count)], null));
}

/**
 * The experience every living army stack of the winning side gets: VETERAN_EXP_HARD_WIN against an army at least as
 * strong at the start, nothing against one below VETERAN_MIN_ENEMY_PERCENT of the own strength, else VETERAN_EXP_WIN.
 * Neutrals gain nothing. Read before the result touches the armies and the heroes' effects. Pure.
 */
export function battleGain(state: GameState, b: BattleState, winner: Side): number {
  if (b.sides[winner].owner === null) return 0;
  const own = startStrength(state, b, winner);
  const enemy = startStrength(state, b, winner === 0 ? 1 : 0);
  if (!winTeaches(own, enemy)) return 0;
  return enemy >= own ? VETERAN_EXP_HARD_WIN : VETERAN_EXP_WIN;
}

/** A stack back in its army, with its rank before the battle and the one its gain reached. */
export interface ReturnedStack {
  stack: ArmySlot;
  before: VeteranRank;
  gained: VeteranRank;
}

/** Writes a stack back into the army it came from: the creatures left, its experience and, when it lives, the gain. Mutates the army. */
export function returnStack(army: ArmySlot[], unit: BattleUnit, gain: number): ReturnedStack {
  const came = army[unit.slot];
  const exp = (came.exp ?? 0) + (unit.count > 0 ? gain : 0);
  replaceStack(army, unit.slot, newStack(came.creature, unit.count, exp));
  return { stack: army[unit.slot], before: veteranRank(came.exp), gained: veteranRank(exp) };
}

/** The event naming the stacks that got a higher rank; `now` is read from the armies as they are at the call, after raised creatures joined. */
export function ranksWon(owner: number | null, returned: readonly ReturnedStack[]): AdventureEvent[] {
  const stacks = returned
    .filter((r) => r.gained > r.before)
    .map(({ stack, before, gained }) => ({ creature: stack.creature, before, gained, now: veteranRank(stack.exp) }));
  return owner === null || stacks.length === 0 ? [] : [{ type: "stacksRanked", owner, stacks }];
}
