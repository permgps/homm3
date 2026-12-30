// When the guard of the shooters is over. A decision sees one moment of the battle; whether nobody comes shows only over
// more than one. So whoever plays a side (the battle screen for a human's auto-battle, `autoResolve` for a battle fought
// at once) keeps the watch between its decisions: it is no part of the game's state and of no save.
// docs/mechanics/battle-ai.md#tactics-of-auto-battle
import type { BattleState, BattleTactic, BattleUnit, GameState, Side } from "../core";
import { AI_GUARD_FORMING_ROUNDS, AI_GUARD_LAST_ROUND, AI_GUARD_NEAR_TURNS, MAX_BATTLE_ROUNDS } from "../config";
import { isShooter } from "./abilities";
import { besideShooters, type Guard } from "./aiFormation";
import { damageValue, shootScore } from "./aiScore";
import { isWalled } from "./aiSiege";
import { withUnit } from "./aiZones";
import type { BattleAction } from "./events";
import { hexDistance, occupiedHexes } from "./hex";
import { alive, canShoot, getUnit } from "./rules";
import { expectedVolley } from "./siege";
import { skipsTurn } from "./spells";
import { standingAt } from "./stance";
import { turnsLeft } from "./walk";

/** What a side played with a tactic remembers from one decision to the next. */
export interface GuardWatch {
  /** The tactic it was begun with: with another one a new watch begins. */
  readonly tactic: BattleTactic;
  /** The round of the first decision. */
  readonly since: number;
  /** The first round that can count as one in which nobody came: the present one as long as nobody has, else the next. */
  readonly quiet: number;
  /** The guard has ended; it does not begin again before a tactic is chosen anew. */
  readonly over: boolean;
  /** The stacks that have gone after the enemy's shooters. */
  readonly hunters: readonly number[];
}

/** The play of ai.ts for a creature stack: what a side without a tactic does with it. */
export type Play = (state: GameState, b: BattleState, unit: BattleUnit) => BattleAction;

export const foe = (side: Side): Side => (side === 0 ? 1 : 0);

/** A creature stack that shoots and has shots left. */
export const shootsOn = (u: BattleUnit): boolean => u.machine === null && isShooter(u) && u.shots > 0;

export const enemyStacks = (b: BattleState, side: Side): BattleUnit[] => alive(b).filter((u) => u.side !== side && u.machine === null);

/** The watch of a tactic just chosen. In a round in which stacks of the side have acted already, that round does not count. */
export function beginWatch(b: BattleState, side: Side, tactic: BattleTactic): GuardWatch {
  const acted = alive(b).some((u) => u.side === side && u.machine === null && u.id !== b.activeId && !b.queue.includes(u.id) && !b.waitQueue.includes(u.id));
  return { tactic, since: b.round, quiet: acted ? b.round + 1 : b.round, over: false, hunters: [] };
}

/** The first rounds of the guard, in which its stacks still take their places. */
export const isForming = (b: BattleState, watch: GuardWatch): boolean => b.round < watch.since + AI_GUARD_FORMING_ROUNDS;

/** What the shots of the side take from the other in a round, in AI value: every shooter and ballista at its best target, and a town's towers. */
function shotsWorth(state: GameState, b: BattleState, side: Side): number {
  const targets = enemyStacks(b, side);
  const shots = alive(b)
    .filter((u) => u.side === side && (u.machine === "ballista" || (u.machine === null && canShoot(b, u))))
    .reduce((sum, u) => sum + targets.reduce((m, t) => Math.max(m, shootScore(state, b, u, t)), 0), 0);
  const volley = side === 1 ? expectedVolley(state, b) : null;
  return shots + (volley ? damageValue(state, b, volley.target, volley.damage) : 0);
}

/**
 * Whether a stack of the enemies comes nearer to the shooters: its own next play, its waiting over, brings it nearer, a
 * blow at the end of the walk included; or it is there already: in blows with a stack that stands around the shooters, or
 * standing there itself within a turn of one of them. One that shoots, covers its shooters, keeps behind its walls,
 * cannot move or loses its turn does not come.
 */
function comes(state: GameState, b: BattleState, guard: Guard, e: BattleUnit, play: Play): boolean {
  const { shooters } = guard;
  const turns = shootsOn(e) ? Infinity : turnsLeft(state, b, e, shooters);
  if (turns <= AI_GUARD_NEAR_TURNS && besideShooters(b, guard, e, e)) return true;
  if (skipsTurn(e)) return false;
  const acting = { ...e, waited: true };
  const rest = (ids: number[]) => ids.filter((id) => id !== e.id);
  const action = play(state, { ...withUnit(b, e.id, acting), activeId: e.id, queue: rest(b.queue), waitQueue: rest(b.waitQueue) }, acting);
  if (action.type === "attack") {
    const target = getUnit(b, action.targetId);
    if (besideShooters(b, guard, target, target)) return true;
  } else if (action.type !== "move" || isWalled(b, e.side)) return false;
  const gap = (u: BattleUnit): number => Math.min(...shooters.flatMap((s) => occupiedHexes(s).flatMap((h) => occupiedHexes(u).map((own) => hexDistance(own, h)))));
  const there = standingAt(e, action.type === "attack" ? action.from : action.to);
  return gap(there) < gap(e) || (turns < Infinity && turnsLeft(state, withUnit(b, e.id, there), there, shooters) < turns);
}

/** Whether the guard is of use at this moment: the own shots are worth no less than the enemy's and take something, or an enemy comes. */
function isOfUse(state: GameState, b: BattleState, side: Side, guard: Guard, play: Play): boolean {
  const own = shotsWorth(state, b, side);
  return (own > 0 && own >= shotsWorth(state, b, foe(side))) || enemyStacks(b, side).some((e) => comes(state, b, guard, e, play));
}

/**
 * The watch after a look at the battle. The guard is over when it was of no use at every look of a whole round and is of
 * none in the next: a single quiet turn is not enough, for the end is for good. It is over, too, when
 * AI_GUARD_LAST_ROUND rounds of it have decided nothing, and in as many last rounds of a battle.
 */
export function lookOut(state: GameState, b: BattleState, side: Side, guard: Guard, watch: GuardWatch, play: Play): GuardWatch {
  if (watch.over) return watch;
  if (b.round >= watch.since + AI_GUARD_LAST_ROUND || b.round > MAX_BATTLE_ROUNDS - AI_GUARD_LAST_ROUND) return { ...watch, over: true };
  // This round does not count any more: nothing a further look could change.
  if (watch.quiet > b.round) return watch;
  if (isOfUse(state, b, side, guard, play)) return { ...watch, quiet: b.round + 1 };
  return b.round > watch.quiet ? { ...watch, over: true } : watch;
}
