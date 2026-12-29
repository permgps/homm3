// What a strike or a shot is worth to the battle AI: every score is in AI value.
// docs/mechanics/battle-ai.md#formula
import type { BattleState, BattleUnit, GameState, Hex, Side } from "../core";
import { WAR_MACHINES, isWarMachineId, stackAiValue } from "../content";
import { total, unitBonuses } from "../bonus";
import { AI_BANNER_VALUE, AI_WOUND_VALUE_PERCENT } from "../config";
import { blowsPerAttack, extraMeleeTargets, extraShotTargets, retaliates, shotsPerAction } from "./abilities";
import { bannerBearer, withoutBannerOf } from "./banner";
import type { BattleAction } from "./events";
import { hexDistance, unitCentreX2 } from "./hex";
import { ballistaShots } from "./machines";
import { compareStanding } from "./relief";
import { damageRange, killsFor } from "./rules";
import { ownerSide } from "./spells";
import { standingAt, strikeStance } from "./stance";

/** The AI value of one creature of the unit, with what its path adds, or of its war machine. */
export function aiValueOf(unit: BattleUnit): number {
  if (unit.machine !== null && isWarMachineId(unit.machine)) return WAR_MACHINES[unit.machine].creatureStats.aiValue;
  return stackAiValue(unit.creature, unit.path);
}

/** The full health of one creature of the unit (its bonus total). */
export function hpOf(state: GameState, b: BattleState, unit: BattleUnit): number {
  return Math.max(1, total(unitBonuses(state, b, unit.id), "hp"));
}

export const mean = ([lo, hi]: [number, number]): number => (lo + hi) / 2;

/**
 * What `damage` takes from the unit in AI value: each creature killed counts
 * its AI value; damage that kills no further creature counts
 * AI_WOUND_VALUE_PERCENT of the creature fraction it takes.
 */
export function damageValue(state: GameState, b: BattleState, unit: BattleUnit, damage: number): number {
  if (damage <= 0 || unit.count <= 0) return 0;
  const hp = hpOf(state, b, unit);
  const av = aiValueOf(unit);
  const killed = killsFor(state, b, unit, damage);
  if (killed >= unit.count) return unit.count * av;
  const left = killed === 0 ? damage : damage - (unit.hp + (killed - 1) * hp);
  return killed * av + (left / hp) * av * (AI_WOUND_VALUE_PERCENT / 100);
}

/** A copy of the unit as `damage` leaves it (fewer creatures, a wounded top creature). */
export function afterDamage(state: GameState, b: BattleState, unit: BattleUnit, damage: number): BattleUnit {
  const hp = hpOf(state, b, unit);
  const left = Math.max(0, (unit.count - 1) * hp + unit.hp - damage);
  const count = Math.ceil(left / hp);
  return { ...unit, count, hp: count > 0 ? left - (count - 1) * hp : 0 };
}

/** The whole health the unit has left. */
export const healthLeft = (state: GameState, b: BattleState, unit: BattleUnit): number => (unit.count - 1) * hpOf(state, b, unit) + unit.hp;

/**
 * What the blows of one action at the enemy bearer are worth on top of their damage: AI_BANNER_VALUE × the share of its
 * remaining health each takes, the whole value once at the most; 0 for every other unit.
 */
export function bannerStake(state: GameState, b: BattleState, attacker: BattleUnit): (unit: BattleUnit, damage: number) => number {
  const bearer = bannerBearer(b, attacker.side === 0 ? 1 : 0);
  if (!bearer || bearer.count <= 0 || bearer.side === attacker.side) return () => 0;
  const health = healthLeft(state, b, bearer);
  let left = health;
  return (unit, damage) => {
    if (unit.id !== bearer.id) return 0;
    const taken = Math.min(left, damage);
    left -= taken;
    return (AI_BANNER_VALUE * taken) / health;
  };
}

/** +1 for a unit of the other side, −1 for one of `side` (own losses count in full). */
export const signFor = (unit: BattleUnit, side: Side): number => (ownerSide(unit) === side ? -1 : 1);

/**
 * The melee score of `a` striking `t` from head hex `from`: the value each blow
 * takes from the target, plus the extra targets of breath and attack-all-
 * adjacent (enemies +, own units −), minus what the target's retaliation would
 * take (none against noRetaliation); a double striker's second blow is scored
 * on the target as the first left it, after the retaliation it drew. A blow at the enemy bearer counts for its banner
 * too, and a bearer the blow should kill takes its banner from the blows after it.
 */
export function meleeScore(state: GameState, b: BattleState, a: BattleUnit, t: BattleUnit, from: Hex): number {
  const side = ownerSide(a);
  const approachX2 = unitCentreX2(a);
  // The strike is rated at the hex it is made from, with the run-up that leads there and both stacks turned to each other.
  const charge = hexDistance(a, from);
  let { attacker, target } = strikeStance(a, t, from);
  // Which other stacks a breath or a sweep reaches is judged as the attacker arrives, before anybody turns.
  const arriving = standingAt(a, from);
  const stake = bannerStake(state, b, a);
  let field = b;
  let score = 0;
  let retaliated = false;
  for (let blow = 0; blow < blowsPerAttack(a) && attacker.count > 0 && target.count > 0; blow++) {
    const d = mean(damageRange(state, field, attacker, target, false, false, { charge }));
    score += damageValue(state, field, target, d) + stake(target, d);
    target = afterDamage(state, field, target, d);
    if (target.count === 0) field = withoutBannerOf(field, target.id);
    for (const e of extraMeleeTargets(b, arriving, t, approachX2)) {
      if (e.id === a.id) continue;
      const de = mean(damageRange(state, field, attacker, e, false, false, { charge, secondary: true }));
      score += signFor(e, side) * damageValue(state, field, e, de) + stake(e, de);
      if (afterDamage(state, field, e, de).count === 0) field = withoutBannerOf(field, e.id);
    }
    if (!retaliated && target.count > 0 && retaliates(a, target)) {
      retaliated = true;
      const dr = mean(damageRange(state, field, target, attacker, false, false, { retaliation: true }));
      score -= damageValue(state, field, attacker, dr);
      attacker = afterDamage(state, field, attacker, dr);
    }
  }
  return score;
}

/** The shot score of `a` at `t`: each shot of the action (two for a double shooter, the ballista's by Artillery) on the target as the last left it, plus the area (enemies +, own units −) and the banner of an enemy bearer it hits. */
export function shootScore(state: GameState, b: BattleState, a: BattleUnit, t: BattleUnit): number {
  const side = ownerSide(a);
  const shots = a.machine === "ballista" ? ballistaShots(state, b, a) : shotsPerAction(a);
  const stake = bannerStake(state, b, a);
  let field = b;
  let target = t;
  let score = 0;
  for (let n = 0; n < shots && target.count > 0; n++) {
    const d = mean(damageRange(state, field, a, target, true));
    score += damageValue(state, field, target, d) + stake(target, d);
    const struck = target;
    target = afterDamage(state, field, target, d);
    if (target.count === 0) field = withoutBannerOf(field, target.id);
    for (const e of extraShotTargets(b, a, struck)) {
      const de = mean(damageRange(state, field, a, e, true));
      score += signFor(e, side) * damageValue(state, field, e, de) + stake(e, de);
      if (afterDamage(state, field, e, de).count === 0) field = withoutBannerOf(field, e.id);
    }
  }
  return score;
}

/**
 * One scored candidate; ties go to the better hex to stand on (melee strikes only), then to the one off a shared line of
 * an enemy breather, then to the lower target id, then
 * to the lower hex index (docs/mechanics/battle-ai.md#edge-cases).
 */
export interface Scored {
  action: BattleAction;
  score: number;
  targetId: number;
  hex: number;
  /** How good the attack hex is to stand on (relief.ts standing). */
  standing?: number[];
  /** 1 when the attack hex puts the stack on one line with another of its side before an enemy breather (aiBreath.ts). */
  lined?: number;
}

export function better(x: Scored, best: Scored | null): boolean {
  if (!best) return true;
  if (x.score !== best.score) return x.score > best.score;
  const stand = x.standing && best.standing ? compareStanding(x.standing, best.standing) : 0;
  if (stand !== 0) return stand > 0;
  if ((x.lined ?? 0) !== (best.lined ?? 0)) return (x.lined ?? 0) < (best.lined ?? 0);
  if (x.targetId !== best.targetId) return x.targetId < best.targetId;
  return x.hex < best.hex;
}
