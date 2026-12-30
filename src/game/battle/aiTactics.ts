// The tactics of auto-battle: how the computer moves the stacks of a human who lets it. `guard` keeps the stacks that do
// not shoot around the shooters, `hunt` sends the fast ones after the enemy's shooters, `rush` is the play of ai.ts and
// needs nothing here. Nothing is remembered between two decisions: each is read off the field, so whoever has gone over to
// the charge is known by where it stands.
// docs/mechanics/battle-ai.md#tactics-of-auto-battle
import type { BattleState, BattleTactic, BattleUnit, GameState, Hex, Side } from "../core";
import { AI_GUARD_LAST_ROUND, AI_GUARD_NEAR_TURNS, AI_HUNT_STEPS, AI_HUNT_TURNS, LONG_SHOT_DISTANCE } from "../config";
import { isShooter, retaliates } from "./abilities";
import { bestBreath, linedUp, sharedLines } from "./aiBreath";
import { bestCreatureCast } from "./aiCast";
import { besideShooters, compareTurns, guardPlaces, guardRater, mayEnd, wayToPlace, type Guard } from "./aiFormation";
import { better, damageValue, healthLeft, mean, meleeScore, shootScore, type Scored } from "./aiScore";
import { flies, hasShots, insideWalls, onGate, salliesOut } from "./aiSiege";
import { withUnit } from "./aiZones";
import type { BattleAction } from "./events";
import { hexDistance, hexIndex } from "./hex";
import { standing } from "./relief";
import { alive, attackHexes, canShoot, damageRange, getUnit, hasAdjacentEnemy, isLegal, reachable } from "./rules";
import { expectedVolley } from "./siege";
import { ownerSide, skipsTurn } from "./spells";
import { standingAt, strikeStance } from "./stance";
import { battleSteps } from "./steps";
import { strikeAction, strikeChoices, strikeHead, striker, type Striker } from "./strikes";
import { stepToward, turnsLeft } from "./walk";

/** A creature stack that shoots and has shots left. */
const shootsOn = (u: BattleUnit): boolean => u.machine === null && isShooter(u) && u.shots > 0;

const foe = (side: Side): Side => (side === 0 ? 1 : 0);

/** The play of ai.ts for a creature stack: what a side without a tactic does with it. */
export type Play = (state: GameState, b: BattleState, unit: BattleUnit) => BattleAction;

const ownStacks = (b: BattleState, side: Side): BattleUnit[] => alive(b).filter((u) => u.side === side && ownerSide(u) === side && u.machine === null);
const enemyStacks = (b: BattleState, side: Side): BattleUnit[] => alive(b).filter((u) => u.side !== side && u.machine === null);

/** The defenders of a town keep behind its walls: they do not hunt either. */
const isWalled = (b: BattleState, side: Side): boolean => !!b.siege && side === 1 && !salliesOut(b);

/** The enemy's shooters the stack goes for under `hunt`; empty when it is no hunter: slow, too far, or a shooter itself. */
function preyOf(state: GameState, b: BattleState, unit: BattleUnit, tactic: BattleTactic): BattleUnit[] {
  if (tactic !== "hunt" || shootsOn(unit) || isWalled(b, unit.side)) return [];
  if (!flies(unit) && battleSteps(state, b, unit) < AI_HUNT_STEPS) return [];
  const prey = enemyStacks(b, unit.side).filter(shootsOn);
  return prey.length > 0 && turnsLeft(state, b, unit, prey) <= AI_HUNT_TURNS ? prey : [];
}

/** Who guards whom against whom, or null when there is no shooter to guard or no enemy. */
function guardOf(state: GameState, b: BattleState, side: Side, tactic: BattleTactic, play: Play): Guard | null {
  const own = ownStacks(b, side);
  const enemies = enemyStacks(b, side);
  const shooters = own.filter(shootsOn);
  if (shooters.length === 0 || enemies.length === 0) return null;
  // The enemy's shooters stay where they are; when it has nobody else, it is they who could come.
  const walkers = enemies.filter((u) => !shootsOn(u));
  const rest = own.filter((u) => !shootsOn(u));
  const charging = new Set(charge(state, b, side, shooters, rest, play));
  const away = rest.filter((u) => charging.has(u) || preyOf(state, b, u, tactic).length > 0);
  return { shooters, threats: walkers.length > 0 ? walkers : enemies, leaving: away, guards: rest.filter((u) => !away.includes(u)), walled: isWalled(b, side) };
}

/**
 * The stacks that have gone over to the charge: they stand neither around the shooters nor in the columns the side began
 * in, and no guard ends its turn elsewhere (`wayToPlace`). They go on with the charge, whatever becomes of the shots, so
 * nobody is called to and fro. Round 1 has none: whoever stands out there was put there before the battle. Nor has a
 * battle in which the guard cannot have ended: the enemy never had shots, and it comes.
 */
function charge(state: GameState, b: BattleState, side: Side, shooters: BattleUnit[], rest: BattleUnit[], play: Play): BattleUnit[] {
  const walled = isWalled(b, side);
  if (b.round <= 1 || walled) return [];
  const around = { shooters, guards: [], threats: [], leaving: [], walled };
  const out = rest.filter((u) => !mayEnd(b, around, u, u));
  if (out.length === 0) return [];
  // The fallen are still in the list of the units.
  const shot = (!!b.siege && side === 0) || b.units.some((u) => ownerSide(u) !== side && (u.machine === "ballista" || (u.machine === null && isShooter(u))));
  return shot || !comesNearer(state, b, shooters, enemyStacks(b, side), play) ? out : [];
}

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
 * Whether any stack of the enemies that does not shoot comes nearer to the shooters: it is near already, or it has a way
 * and its own play, its waiting over, ends its turn nearer than it stands. One that covers its shooters, keeps behind its
 * walls or cannot move does not come.
 */
function comesNearer(state: GameState, b: BattleState, shooters: BattleUnit[], enemies: BattleUnit[], play: Play): boolean {
  const gap = (hex: Hex): number => Math.min(...shooters.map((s) => hexDistance(s, hex)));
  return enemies.some((e) => {
    if (shootsOn(e) || skipsTurn(e)) return false;
    const turns = turnsLeft(state, b, e, shooters);
    if (turns <= AI_GUARD_NEAR_TURNS) return true;
    if (turns === Infinity) return false;
    const acting = { ...e, waited: true };
    const rest = (ids: number[]) => ids.filter((id) => id !== e.id);
    const action = play(state, { ...withUnit(b, e.id, acting), activeId: e.id, queue: rest(b.queue), waitQueue: rest(b.waitQueue) }, acting);
    // A blow at a stack that has gone out is no step toward the shooters.
    if (action.type !== "move") return false;
    const { to } = action;
    const there = standingAt(e, to);
    return gap(to) < gap(e) || turnsLeft(state, withUnit(b, e.id, there), there, shooters) < turns;
  });
}

/**
 * Whether the guard is over though there are shooters to guard. Nobody comes nearer, and the enemy's shots are worth more
 * than the own or the own take nothing. Or AI_GUARD_LAST_ROUND rounds have decided nothing: whoever has not come by then
 * does not come, and both sides only wait. The rounds only grow, so that end holds.
 */
function guardEnds(state: GameState, b: BattleState, side: Side, guard: Guard, play: Play): boolean {
  if (b.round > AI_GUARD_LAST_ROUND) return true;
  const own = shotsWorth(state, b, side);
  if (own > 0 && own >= shotsWorth(state, b, foe(side))) return false;
  return !comesNearer(state, b, guard.shooters, enemyStacks(b, side), play);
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
const goesForward = (b: BattleState, side: Side): boolean => !hasShots(b, side) && !(b.siege && side === 1 && !salliesOut(b));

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
  const reach = me.reach();
  const goal = inPlace ? place : wayToPlace(state, b, guard, unit, places, reach);
  const at = (hex: Hex) => rate(new Map(guard.guards.map((u) => [u.id, u.id === unit.id ? hex : { x: u.x, y: u.y }])));
  const kept = at(place);
  const strike = bestStrike(state, b, me, (target, from) => {
    if (shotDown(state, b, guard, unit, target)) return false;
    // On its way: no hex further from the place than where the turn would end.
    if (!besideShooters(b, guard, unit, from)) return !inPlace && (guard.walled ? insideWalls(b, from) || onGate(b, from) : mayEnd(b, guard, unit, from)) && hexDistance(from, place) <= hexDistance(goal, place);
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
 * and no shooter in reach it strikes whom it can: round a shooter that steps back in a crowd it would step to and fro.
 */
function hunterAction(state: GameState, b: BattleState, unit: BattleUnit, prey: BattleUnit[]): BattleAction {
  const me = striker(state, b, unit);
  const strike = bestStrike(state, b, me, (target) => prey.includes(target));
  const other = insteadOf(state, b, me, strike);
  if (other) return other;
  if (strike) return strike.action;
  const to = stepToward(state, b, unit, me.reach(), prey, sharedLines(state, b, unit));
  const any = !to || hasAdjacentEnemy(b, unit) ? bestStrike(state, b, me, () => true) : null;
  if (any && (!to || any.score > 0)) return any.action;
  return to ? { type: "move", to } : hold(b, unit);
}

/**
 * The turn of a creature stack of a side that is played with the tactic, or null when the tactic leaves it to the play of
 * ai.ts: `rush`, a subjugated stack, one that has gone over to the charge, and all but the hunters once the guard is over.
 */
export function tacticAction(state: GameState, b: BattleState, unit: BattleUnit, tactic: BattleTactic, play: Play): BattleAction | null {
  if (tactic === "rush" || ownerSide(unit) !== unit.side) return null;
  // The hunt asks neither for own shooters nor for the guard.
  const prey = preyOf(state, b, unit, tactic);
  if (prey.length > 0) return hunterAction(state, b, unit, prey);
  const guard = guardOf(state, b, unit.side, tactic, play);
  if (!guard || guard.leaving.some((u) => u.id === unit.id) || guardEnds(state, b, unit.side, guard, play)) return null;
  return shootsOn(unit) ? shooterAction(state, b, unit, guard) : guardAction(state, b, unit, guard);
}

/**
 * The next placement of a guard in the tactics phase: the first guard with a hex of the strip that makes the formation
 * better, on the best such hex. Every placement is worth more than the one before, so they come to an end. Null: all
 * stand well, or there is nothing to guard.
 */
export function tacticPlacement(state: GameState, b: BattleState, side: Side, tactic: BattleTactic, play: Play): BattleAction | null {
  const guard = guardOf(state, b, side, tactic, play);
  if (!guard) return null;
  for (const unit of guard.guards) {
    const move = (to: Hex): BattleAction => ({ type: "tacticsMove", unitId: unit.id, to: { x: to.x, y: to.y } });
    const place = guardPlaces(state, b, { ...guard, guards: [unit] }, undefined, (_, head) => isLegal(state, b, move(head))).get(unit.id)!;
    if (place.x !== unit.x || place.y !== unit.y) return move(place);
  }
  return null;
}
