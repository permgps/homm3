// The tactics of auto-battle: how the computer moves the stacks of a human who lets it. `guard` keeps the stacks that do
// not shoot around the shooters, `hunt` sends the fast ones after the enemy's shooters, `rush` is the play of ai.ts and
// needs nothing here. Nothing is remembered between two decisions: each is read off the field.
// docs/mechanics/battle-ai.md#tactics-of-auto-battle
import type { BattleState, BattleTactic, BattleUnit, GameState, Hex, Side } from "../core";
import { AI_GUARD_LAST_ROUND, AI_GUARD_NEAR_TURNS, AI_GUARD_SHOTS_PERCENT, AI_HUNT_STEPS, AI_HUNT_TURNS, LONG_SHOT_DISTANCE } from "../config";
import { isShooter, retaliates } from "./abilities";
import { bestBreath, linedUp, sharedLines } from "./aiBreath";
import { bestCreatureCast } from "./aiCast";
import { besideShooters, compareTurns, guardPlaces, guardRater, wayToPlace, type Guard } from "./aiFormation";
import { better, damageValue, healthLeft, mean, meleeScore, shootScore, type Scored } from "./aiScore";
import { flies, hasShots, insideWalls, onGate, salliesOut } from "./aiSiege";
import { withUnit } from "./aiZones";
import type { BattleAction } from "./events";
import { hexDistance, hexIndex } from "./hex";
import { standing } from "./relief";
import { alive, attackHexes, canShoot, damageRange, getUnit, hasAdjacentEnemy, isLegal, reachable } from "./rules";
import { expectedVolley } from "./siege";
import { ownerSide } from "./spells";
import { standingAt, strikeStance } from "./stance";
import { battleSteps } from "./steps";
import { strikeAction, strikeChoices, strikeHead, striker, type Striker } from "./strikes";
import { stepToward, turnsLeft } from "./walk";

/** A creature stack that shoots and has shots left. */
const shootsOn = (u: BattleUnit): boolean => u.machine === null && isShooter(u) && u.shots > 0;

const foe = (side: Side): Side => (side === 0 ? 1 : 0);

/** The stacks of the side that go for the enemy's shooters under `hunt`. */
function hunters(state: GameState, b: BattleState, own: BattleUnit[], prey: BattleUnit[]): BattleUnit[] {
  if (prey.length === 0) return [];
  return own.filter((u) => (flies(u) || battleSteps(state, b, u) >= AI_HUNT_STEPS) && turnsLeft(state, b, u, prey) <= AI_HUNT_TURNS);
}

/** Who guards whom against whom, or null when there is nothing to guard or nobody to guard against. */
function guardOf(state: GameState, b: BattleState, side: Side, tactic: BattleTactic): (Guard & { prey: BattleUnit[] }) | null {
  const own = alive(b).filter((u) => u.side === side && ownerSide(u) === side && u.machine === null);
  const enemies = alive(b).filter((u) => u.side !== side && u.machine === null);
  const shooters = own.filter(shootsOn);
  const threats = enemies.filter((u) => !shootsOn(u));
  if (shooters.length === 0 || threats.length === 0) return null;
  const prey = enemies.filter(shootsOn);
  const rest = own.filter((u) => !shootsOn(u));
  const walled = !!b.siege && side === 1 && !salliesOut(b);
  const away = tactic === "hunt" && !walled ? hunters(state, b, rest, prey) : [];
  return { shooters, threats, prey, leaving: away, guards: rest.filter((u) => !away.includes(u)), walled };
}

/** What the shots of the side take from the other in a round, in AI value: every shooter and ballista at its best target, and a town's towers. */
function shotsWorth(state: GameState, b: BattleState, side: Side): number {
  const targets = alive(b).filter((u) => u.side !== side && u.machine === null);
  const shots = alive(b)
    .filter((u) => u.side === side && (u.machine === "ballista" || (u.machine === null && canShoot(b, u))))
    .reduce((sum, u) => sum + targets.reduce((m, t) => Math.max(m, shootScore(state, b, u, t)), 0), 0);
  const volley = side === 1 ? expectedVolley(state, b) : null;
  return shots + (volley ? damageValue(state, b, volley.target, volley.damage) : 0);
}

/** Whether the enemy's stacks come near by themselves: they do when no shooter of theirs is worth holding back for and no wall keeps them in. */
const comes = (b: BattleState, side: Side): boolean => !hasShots(b, foe(side)) && !(b.siege && side === 0 && !salliesOut(b));

/** Whether most of the guards have crossed the middle of the field. */
function sallied(b: BattleState, guard: Guard): boolean {
  const out = guard.guards.filter((u) => (u.side === 0 ? u.x > (b.width - 1) / 2 : u.x < (b.width - 1) / 2));
  return out.length * 2 > guard.guards.length;
}

/** Whether the guard is over though there are shooters and enemies: it lasted too long, or nobody comes and the shots do not pay. */
function guardEnds(state: GameState, b: BattleState, side: Side, guard: Guard): boolean {
  if (b.round > AI_GUARD_LAST_ROUND) return true;
  if (comes(b, side)) return false;
  if (guardRater(state, b, guard)().turns[0] <= AI_GUARD_NEAR_TURNS) return false;
  return sallied(b, guard) || shotsWorth(state, b, side) * 100 <= shotsWorth(state, b, foe(side)) * AI_GUARD_SHOTS_PERCENT;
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

/** Whether an enemy still to act this round comes near enough for a better shot than `score`, and none can strike the shooter by then. */
function betterLater(state: GameState, b: BattleState, unit: BattleUnit, guard: Guard, score: number): boolean {
  if (unit.waited || !comes(b, unit.side)) return false;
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
    if (!besideShooters(b, guard, unit, from)) return !inPlace && !(guard.walled && !insideWalls(b, from) && !onGate(b, from)) && hexDistance(from, place) <= hexDistance(goal, place);
    return compareTurns(at(from), kept) >= 0;
  });
  const best = strike && strike.score > 0 ? strike : null;
  const other = insteadOf(state, b, me, best);
  if (other) return other;
  if (best) return best.action;
  return goal.x === unit.x && goal.y === unit.y ? hold(b, unit) : { type: "move", to: goal };
}

/** The turn of a hunter: the best strike at a shooter of the enemy, else the way to the nearest. */
function hunterAction(state: GameState, b: BattleState, unit: BattleUnit, prey: BattleUnit[]): BattleAction {
  const me = striker(state, b, unit);
  const strike = bestStrike(state, b, me, (target) => prey.includes(target));
  const other = insteadOf(state, b, me, strike);
  if (other) return other;
  if (strike) return strike.action;
  const to = stepToward(state, b, unit, me.reach(), prey, sharedLines(state, b, unit));
  return to ? { type: "move", to } : bestStrike(state, b, me, () => true)?.action ?? hold(b, unit);
}

/**
 * The turn of a creature stack of a side that is played with the tactic, or null when the tactic leaves it to the play of
 * ai.ts: `rush`, a subjugated stack, and every stack once the guard is over.
 */
export function tacticAction(state: GameState, b: BattleState, unit: BattleUnit, tactic: BattleTactic): BattleAction | null {
  if (tactic === "rush" || ownerSide(unit) !== unit.side) return null;
  const guard = guardOf(state, b, unit.side, tactic);
  if (!guard || guardEnds(state, b, unit.side, guard)) return null;
  if (guard.leaving.some((u) => u.id === unit.id)) return hunterAction(state, b, unit, guard.prey);
  return shootsOn(unit) ? shooterAction(state, b, unit, guard) : guardAction(state, b, unit, guard);
}

/**
 * The next placement of a guard in the tactics phase: the first guard with a hex of the strip that makes the formation
 * better, on the best such hex. Every placement is worth more than the one before, so they come to an end. Null: all
 * stand well, or there is nothing to guard.
 */
export function tacticPlacement(state: GameState, b: BattleState, side: Side, tactic: BattleTactic): BattleAction | null {
  const guard = guardOf(state, b, side, tactic);
  if (!guard) return null;
  for (const unit of guard.guards) {
    const move = (to: Hex): BattleAction => ({ type: "tacticsMove", unitId: unit.id, to: { x: to.x, y: to.y } });
    const place = guardPlaces(state, b, { ...guard, guards: [unit] }, undefined, (_, head) => isLegal(state, b, move(head))).get(unit.id)!;
    if (place.x !== unit.x || place.y !== unit.y) return move(place);
  }
  return null;
}
