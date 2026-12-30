// The tactics of auto-battle: how the computer moves the stacks of a human who lets it. `guard` keeps the stacks that do
// not shoot around the shooters, `hunt` sends the fast ones after the enemy's shooters, `rush` is the play of ai.ts and
// needs nothing here. What a decision has to remember of those before it is the watch of aiWatch.ts.
// docs/mechanics/battle-ai.md#tactics-of-auto-battle
import type { BattleState, BattleTactic, BattleUnit, GameState, Hex, Side } from "../core";
import { AI_HUNT_STEPS, AI_HUNT_TURNS, LONG_SHOT_DISTANCE } from "../config";
import { isShooter, retaliates } from "./abilities";
import { bestBreath, linedUp, sharedLines } from "./aiBreath";
import { bestCreatureCast } from "./aiCast";
import { besideShooters, compareTurns, guardPlaces, guardRater, wayToPlace, type Guard, type GuardWorth } from "./aiFormation";
import { better, healthLeft, mean, meleeScore, shootScore, type Scored } from "./aiScore";
import { flies, hasShots, isWalled } from "./aiSiege";
import { beginWatch, enemyStacks, foe, isForming, lookOut, shootsOn, type GuardWatch, type Play } from "./aiWatch";
import { withUnit } from "./aiZones";
import type { BattleAction } from "./events";
import { hexDistance, hexIndex } from "./hex";
import { standing } from "./relief";
import { alive, attackHexes, canShoot, damageRange, getUnit, hasAdjacentEnemy, isLegal, reachable } from "./rules";
import { ownerSide } from "./spells";
import { standingAt, strikeStance } from "./stance";
import { battleSteps } from "./steps";
import { strikeAction, strikeChoices, strikeHead, striker, type Striker } from "./strikes";
import { stepToward, turnsLeft } from "./walk";

const ownStacks = (b: BattleState, side: Side): BattleUnit[] => alive(b).filter((u) => u.side === side && ownerSide(u) === side && u.machine === null);

/**
 * The enemy's shooters the stack goes for under `hunt`; empty when it is no hunter: slow, too far, or a shooter itself.
 * Whoever has begun the hunt (`hunters`) goes on with it: held up on its way it would turn back and set out again.
 */
function preyOf(state: GameState, b: BattleState, unit: BattleUnit, tactic: BattleTactic, hunters: readonly number[]): BattleUnit[] {
  if (tactic !== "hunt" || shootsOn(unit) || isWalled(b, unit.side)) return [];
  const begun = hunters.includes(unit.id);
  if (!begun && !flies(unit) && battleSteps(state, b, unit) < AI_HUNT_STEPS) return [];
  const prey = enemyStacks(b, unit.side).filter(shootsOn);
  if (prey.length === 0) return [];
  const turns = turnsLeft(state, b, unit, prey);
  return turns <= AI_HUNT_TURNS || (begun && turns < Infinity) ? prey : [];
}

/** Who guards whom against whom, or null when there is no shooter to guard or no enemy. Whoever does not shoot and does not hunt guards, wherever it stands. */
function guardOf(state: GameState, b: BattleState, side: Side, tactic: BattleTactic, watch: GuardWatch | null): Guard | null {
  const own = ownStacks(b, side);
  const enemies = enemyStacks(b, side);
  const shooters = own.filter(shootsOn);
  if (shooters.length === 0 || enemies.length === 0) return null;
  // The enemy's shooters stay where they are; when it has nobody else, it is they who could come.
  const walkers = enemies.filter((u) => !shootsOn(u));
  const rest = own.filter((u) => !shootsOn(u));
  const away = rest.filter((u) => preyOf(state, b, u, tactic, watch?.hunters ?? []).length > 0);
  return { shooters, threats: walkers.length > 0 ? walkers : enemies, leaving: away, guards: rest.filter((u) => !away.includes(u)), walled: isWalled(b, side), forming: !watch || isForming(b, watch) };
}

/** The stacks still to act before the unit's next turn, by what is left of this round. */
function before(b: BattleState, unit: BattleUnit): number[] {
  const order = [...b.queue, ...b.waitQueue];
  const at = order.indexOf(unit.id);
  return at < 0 ? order : order.slice(0, at);
}

/** Whether a blow at the enemy costs blood for nothing: it would live to strike back, and the shots due before its next turn should kill it. */
function shotDown(state: GameState, b: BattleState, guard: Guard, unit: BattleUnit, enemy: BattleUnit): boolean {
  if (!retaliates(unit, enemy) || mean(damageRange(state, b, unit, enemy, false)) >= healthLeft(state, b, enemy)) return false;
  const due = before(b, enemy);
  const damage = guard.shooters.filter((s) => due.includes(s.id) && canShoot(b, s)).reduce((sum, s) => sum + mean(damageRange(state, b, s, enemy, true)), 0);
  return damage >= healthLeft(state, b, enemy);
}

/** The best strike among those the test lets through. */
function bestStrike(state: GameState, b: BattleState, me: Striker, open: (target: BattleUnit, from: Hex) => boolean): Scored | null {
  const { unit } = me;
  const shared = sharedLines(state, b, unit);
  let best: Scored | null = null;
  for (const choice of strikeChoices(me, "melee")) {
    const [target, from] = [getUnit(b, choice.targetId), strikeHead(unit, choice)];
    const c: Scored = {
      action: strikeAction(choice),
      score: meleeScore(state, b, unit, target, from),
      targetId: target.id,
      hex: hexIndex(b, from.x, from.y),
      standing: standing(b, strikeStance(unit, target, from).attacker, isShooter(unit)),
      lined: linedUp(b, unit, from, shared),
    };
    // The test costs more than the score: it is asked only for a strike that would be the best.
    if (better(c, best) && open(target, from)) best = c;
  }
  return best;
}

/** The cast of the creature or its breath, when it is worth more than its strike or shot. */
function insteadOf(state: GameState, b: BattleState, me: Striker, best: Scored | null): BattleAction | null {
  const breath = bestBreath(me);
  const cast = bestCreatureCast(state, b, me.unit);
  if (cast && cast.score > Math.max(best?.score ?? 0, breath?.score ?? 0)) return cast.action;
  return breath && breath.score > (best?.score ?? 0) ? breath.action : null;
}

/** Standing in place: waiting while an enemy has still to act this round, else on guard. */
function hold(b: BattleState, unit: BattleUnit): BattleAction {
  const enemyToAct = [...b.queue, ...b.waitQueue].some((id) => b.units.some((u) => u.id === id && u.count > 0 && u.side !== unit.side));
  return !unit.waited && enemyToAct ? { type: "wait" } : { type: "defend" };
}

/** Whether the enemy's stacks leave their side of the field: they do when no shooter of theirs is worth holding back for and no wall keeps them in. */
const goesForward = (b: BattleState, side: Side): boolean => !hasShots(b, side) && !isWalled(b, side);

/** Whether an enemy still to act this round comes near enough for a better shot than `score`, and none can strike the shooter by then. */
function betterLater(state: GameState, b: BattleState, unit: BattleUnit, guard: Guard, score: number): boolean {
  if (unit.waited || !goesForward(b, foe(unit.side))) return false;
  const own = alive(b).filter((u) => u.side === unit.side);
  let later = false;
  for (const e of guard.threats) {
    if (!b.queue.includes(e.id) && !b.waitQueue.includes(e.id)) continue;
    const reach = reachable(state, b, e);
    if (attackHexes(state, b, e, unit, reach).length > 0) return false;
    const to = stepToward(state, b, e, reach, own);
    if (later || !to || hexDistance(unit, to) > LONG_SHOT_DISTANCE) continue;
    const there = standingAt(e, to);
    later = shootScore(state, withUnit(b, e.id, there), unit, there) > score;
  }
  return later;
}

/** The turn of a shooter under guard: its shot, now or later this round; with an enemy beside it, null: the play of ai.ts decides. */
function shooterAction(state: GameState, b: BattleState, unit: BattleUnit, guard: Guard): BattleAction | null {
  if (hasAdjacentEnemy(b, unit)) return null;
  const me = striker(state, b, unit);
  let shot: Scored | null = null;
  for (const choice of strikeChoices(me, "shoot")) {
    const target = getUnit(b, choice.targetId);
    const c: Scored = { action: strikeAction(choice), score: shootScore(state, b, unit, target), targetId: target.id, hex: 0 };
    if (better(c, shot)) shot = c;
  }
  const other = insteadOf(state, b, me, shot);
  if (other) return other;
  if (!shot || shot.score <= 0) return hold(b, unit);
  return betterLater(state, b, unit, guard, shot.score) ? { type: "wait" } : shot.action;
}

/** The turn of a guard: a strike that keeps the guard, the way to its place, or standing there. */
function guardAction(state: GameState, b: BattleState, unit: BattleUnit, guard: Guard): BattleAction {
  const me = striker(state, b, unit);
  const rate = guardRater(state, b, guard);
  const places = guardPlaces(state, b, guard, rate);
  const place = places.get(unit.id)!;
  const inPlace = place.x === unit.x && place.y === unit.y;
  const index = (hex: Hex) => hexIndex(b, hex.x, hex.y);
  const reach = me.reach();
  const { goal, left, ends } = wayToPlace(state, b, guard, unit, places, reach);
  const at = (hex: Hex): GuardWorth => rate(new Map(guard.guards.map((u) => [u.id, u.id === unit.id ? hex : { x: u.x, y: u.y }])))!;
  const kept = at(place);
  const strike = bestStrike(state, b, me, (target, from) => {
    if (shotDown(state, b, guard, unit, target)) return false;
    // On its way: no hex with a longer way left to the place than where the turn would end.
    if (!besideShooters(b, guard, unit, from)) return !inPlace && ends(index(from)) && left[index(from)] <= left[index(goal)];
    return compareTurns(at(from), kept) >= 0;
  });
  const best = strike && strike.score > 0 ? strike : null;
  const other = insteadOf(state, b, me, best);
  if (other) return other;
  if (best) return best.action;
  return goal.x === unit.x && goal.y === unit.y ? hold(b, unit) : { type: "move", to: goal };
}

/**
 * The turn of a hunter: the best strike at a shooter of the enemy, else the way to the nearest. With an enemy beside it
 * and no shooter in reach it strikes whom it can, be the strike a poor one: round a shooter that steps back in a crowd,
 * or held up by the zone of a guard that follows it, it would step to and fro and be struck all the while.
 */
function hunterAction(state: GameState, b: BattleState, unit: BattleUnit, prey: BattleUnit[]): BattleAction {
  const me = striker(state, b, unit);
  const strike = bestStrike(state, b, me, (target) => prey.includes(target));
  const other = insteadOf(state, b, me, strike);
  if (other) return other;
  if (strike) return strike.action;
  const to = stepToward(state, b, unit, me.reach(), prey, sharedLines(state, b, unit));
  const any = !to || hasAdjacentEnemy(b, unit) ? bestStrike(state, b, me, () => true) : null;
  if (any) return any.action;
  return to ? { type: "move", to } : hold(b, unit);
}

/** What the tactic does with a creature stack, null when it leaves it to the play of ai.ts, and the watch for the next decision. */
export interface TacticTurn {
  action: BattleAction | null;
  watch: GuardWatch | null;
}

/**
 * The turn of a creature stack of a side that is played with the tactic. The play of ai.ts has it under `rush`, when it is
 * subjugated, and all but the hunters once the guard is over. `watch`: what the last decision of the side gave back; null
 * for the first one after the tactic was chosen.
 */
export function tacticAction(state: GameState, b: BattleState, unit: BattleUnit, tactic: BattleTactic, before: GuardWatch | null, play: Play): TacticTurn {
  if (tactic === "rush") return { action: null, watch: null };
  if (ownerSide(unit) !== unit.side) return { action: null, watch: before };
  let watch = before?.tactic === tactic ? before : beginWatch(b, unit.side, tactic);
  // The hunt asks neither for own shooters nor for the guard.
  const prey = preyOf(state, b, unit, tactic, watch.hunters);
  if (prey.length > 0) {
    if (!watch.hunters.includes(unit.id)) watch = { ...watch, hunters: [...watch.hunters, unit.id] };
    return { action: hunterAction(state, b, unit, prey), watch };
  }
  if (watch.over) return { action: null, watch };
  const guard = guardOf(state, b, unit.side, tactic, watch);
  if (!guard) return { action: null, watch };
  watch = lookOut(state, b, unit.side, guard, watch, play);
  if (watch.over) return { action: null, watch };
  return { action: shootsOn(unit) ? shooterAction(state, b, unit, guard) : guardAction(state, b, unit, guard), watch };
}

/**
 * The next placement of a guard in the tactics phase: the first guard with a hex of the strip that makes the formation
 * better, on the best such hex. Every placement is worth more than the one before, so they come to an end. Null: all
 * stand well, or there is nothing to guard.
 */
export function tacticPlacement(state: GameState, b: BattleState, side: Side, tactic: BattleTactic): BattleAction | null {
  const guard = guardOf(state, b, side, tactic, null);
  if (!guard) return null;
  for (const unit of guard.guards) {
    const move = (to: Hex): BattleAction => ({ type: "tacticsMove", unitId: unit.id, to: { x: to.x, y: to.y } });
    const place = guardPlaces(state, b, { ...guard, guards: [unit] }, undefined, (_, head) => isLegal(state, b, move(head))).get(unit.id)!;
    if (place.x !== unit.x || place.y !== unit.y) return move(place);
  }
  return null;
}
