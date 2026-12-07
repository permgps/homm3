// Battle AI (neutral stacks, and the hero's side in auto-battle). It only
// reads the state and returns an action; applying it is a command.
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { CREATURES, WAR_MACHINES, isWarMachineId } from "../content";
import { total, unitBonuses } from "../bonus";
import type { BattleAction, BattleEvent } from "./events";
import { hexDistance } from "./hex";
import { activeUnit, alive, applyAction, attackHexes, canShoot, damageRange, killsFor, reachable } from "./rules";
import { canHeal, missingHp, tentHealMax } from "./machines";
import { autoCatapultTarget } from "./siege";
import { ownerSide } from "./spells";

/** The AI value of a unit's kind: its creature's, or a war machine's (docs/mechanics/war-machines.md#content-tables). */
function aiValueOf(unit: BattleUnit): number {
  if (unit.machine !== null && isWarMachineId(unit.machine)) return WAR_MACHINES[unit.machine].creatureStats.aiValue;
  return CREATURES[unit.creature]?.aiValue ?? 0;
}

/**
 * A war machine's turn: the ballista shoots the enemy with the best expected
 * value; the first aid tent heals the own creature stack with the highest
 * restorable value — min(mean heal, missing health) / creature health × AI
 * value (docs/mechanics/battle-ai.md#formula), ties to the lower id; the
 * catapult takes the automatic aim of siege.md. A machine with nothing to do
 * defends. Always a legal action.
 */
function machineAction(state: GameState, b: BattleState, unit: BattleUnit): BattleAction {
  const side = ownerSide(unit);
  if (unit.machine === "ballista" && canShoot(b, unit)) {
    let best: BattleUnit | null = null;
    let bestScore = -Infinity;
    for (const e of alive(b).filter((u) => ownerSide(u) !== side)) {
      const score = expectedValue(state, b, unit, e, true);
      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (best) return { type: "shoot", targetId: best.id };
  }
  if (unit.machine === "firstAidTent") {
    const mean = (1 + tentHealMax(state, b, unit)) / 2;
    let best: BattleUnit | null = null;
    let bestScore = -Infinity;
    for (const u of b.units) {
      if (!canHeal(state, b, unit, u)) continue;
      const hp = total(unitBonuses(state, b, u.id), "hp");
      const score = (Math.min(mean, missingHp(state, b, u)) / hp) * aiValueOf(u);
      if (score > bestScore) {
        bestScore = score;
        best = u;
      }
    }
    if (best) return { type: "heal", targetId: best.id };
  }
  if (unit.machine === "catapult") {
    const aim = autoCatapultTarget(state, b, side);
    if (aim !== null) return { type: "catapultShot", segment: aim };
  }
  return { type: "defend" };
}

function expectedValue(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean): number {
  const [lo, hi] = damageRange(state, b, attacker, target, ranged);
  const kills = killsFor(state, b, target, (lo + hi) / 2);
  const value = aiValueOf(target);
  const hp = total(unitBonuses(state, b, target.id), "hp");
  // Value of killed creatures plus a little for wounding; prefer dangerous targets.
  return kills * value + ((lo + hi) / 2 / hp) * value * 0.25;
}

export function chooseAction(state: GameState, b: BattleState): BattleAction {
  // Tactics phase: the AI keeps its opening placement and starts the fight.
  if (b.phase === "tactics") return { type: "endTactics" };
  const unit = activeUnit(b);
  if (unit.machine !== null) return machineAction(state, b, unit);
  const enemies = alive(b).filter((u) => u.side !== unit.side);

  if (canShoot(b, unit)) {
    let best = enemies[0];
    let bestScore = -Infinity;
    for (const e of enemies) {
      const s = expectedValue(state, b, unit, e, true);
      if (s > bestScore) {
        bestScore = s;
        best = e;
      }
    }
    return { type: "shoot", targetId: best.id };
  }

  const reach = reachable(state, b, unit);
  let bestAttack: BattleAction | null = null;
  let bestScore = -Infinity;
  for (const e of enemies) {
    for (const h of attackHexes(state, b, unit, e, reach)) {
      const s = expectedValue(state, b, unit, e, false) - hexDistance(unit, h) * 0.01;
      if (s > bestScore) {
        bestScore = s;
        bestAttack = { type: "attack", targetId: e.id, from: h };
      }
    }
  }
  if (bestAttack) return bestAttack;

  // Shooters out of ammo still walk in; everyone closes the distance.
  const distTo = (h: Hex) => Math.min(...enemies.map((e) => hexDistance(h, e)));
  let bestHex: Hex | null = null;
  let bestDist = distTo(unit);
  for (const i of reach.keys()) {
    const h = { x: i % b.width, y: Math.floor(i / b.width) };
    const d = distTo(h);
    if (d < bestDist) {
      bestDist = d;
      bestHex = h;
    }
  }
  return bestHex ? { type: "move", to: bestHex } : { type: "defend" };
}

/** Plays the battle to the end with both sides on AI (a tactics phase included). */
export function autoResolve(state: GameState, b: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (let guard = 0; b.winner === null && guard < 100_000; guard++) events.push(...applyAction(state, b, chooseAction(state, b)));
  return events;
}
