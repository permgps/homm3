// Battle AI (neutral stacks, and the hero's side in auto-battle). It only
// reads the state and returns an action; applying it is a command.
import type { BattleState, BattleUnit, Hex } from "../core";
import { CREATURES } from "../content";
import type { BattleAction, BattleEvent } from "./events";
import { hexDistance } from "./hex";
import { activeUnit, alive, applyAction, attackHexes, canShoot, damageRange, killsFor, reachable } from "./rules";

function expectedValue(attacker: BattleUnit, target: BattleUnit, ranged: boolean): number {
  const [lo, hi] = damageRange(attacker, target, ranged);
  const kills = killsFor(target, (lo + hi) / 2);
  const def = CREATURES[target.creature];
  // Value of killed creatures plus a little for wounding; prefer dangerous targets.
  return kills * def.aiValue + ((lo + hi) / 2 / def.hp) * def.aiValue * 0.25;
}

export function chooseAction(b: BattleState): BattleAction {
  const unit = activeUnit(b);
  const enemies = alive(b).filter((u) => u.side !== unit.side);

  if (canShoot(b, unit)) {
    let best = enemies[0];
    let bestScore = -Infinity;
    for (const e of enemies) {
      const s = expectedValue(unit, e, true);
      if (s > bestScore) {
        bestScore = s;
        best = e;
      }
    }
    return { type: "shoot", targetId: best.id };
  }

  const reach = reachable(b, unit);
  let bestAttack: BattleAction | null = null;
  let bestScore = -Infinity;
  for (const e of enemies) {
    for (const h of attackHexes(b, unit, e, reach)) {
      const s = expectedValue(unit, e, false) - hexDistance(unit, h) * 0.01;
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

/** Plays the battle to the end with both sides on AI. */
export function autoResolve(b: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (let guard = 0; b.winner === null && guard < 100_000; guard++) events.push(...applyAction(b, chooseAction(b)));
  return events;
}
