// Battle rules: queries over a BattleState and the actions that mutate it.
// Pure and deterministic: the RNG state lives inside BattleState.
import type { BattleState, BattleUnit, BonusType, GameState, Hex, Side } from "../core";
import { rngStep } from "../core";
import { CREATURES } from "../content";
import { tickRounds, total, unitBonuses } from "../bonus";
import {
  ATTACK_BONUS_CAP,
  ATTACK_BONUS_PER_POINT,
  DEFEND_BONUS,
  DEFENSE_REDUCTION_CAP,
  DEFENSE_REDUCTION_PER_POINT,
  LONG_SHOT_DISTANCE,
  LONG_SHOT_FACTOR,
  MAX_BATTLE_ROUNDS,
  SHOOTER_MELEE_FACTOR,
} from "../config";
import type { BattleAction, BattleEvent } from "./events";
import { hexDistance, hexIndex, hexNeighbors, inField, isAdjacent } from "./hex";

/** Next random number in [0, 1) from the battle's own RNG state. */
export function random(b: BattleState): number {
  const r = rngStep(b.rngState);
  b.rngState = r.state;
  return r.value;
}

/**
 * A unit's effective attack, defense, speed or hit points: the total of the
 * bonuses acting on it (its creature, its hero, effects, terrain).
 */
function stat(state: GameState, b: BattleState, unit: BattleUnit, type: BonusType): number {
  return total(unitBonuses(state, b, unit.id), type);
}

// ---------------------------------------------------------------------------
// Queries

export function getUnit(b: BattleState, id: number): BattleUnit {
  const u = b.units.find((x) => x.id === id);
  if (!u) throw new Error(`No unit ${id}`);
  return u;
}

export function activeUnit(b: BattleState): BattleUnit {
  return getUnit(b, b.activeId);
}

export function alive(b: BattleState): BattleUnit[] {
  return b.units.filter((u) => u.count > 0);
}

export function unitAt(b: BattleState, x: number, y: number): BattleUnit | undefined {
  return b.units.find((u) => u.count > 0 && u.x === x && u.y === y);
}

function isFree(b: BattleState, x: number, y: number): boolean {
  return inField(b, x, y) && !b.obstacles.includes(hexIndex(b, x, y)) && !unitAt(b, x, y);
}

/** Hexes the unit can walk to this turn: index → previous index (for paths). */
export function reachable(state: GameState, b: BattleState, unit: BattleUnit): Map<number, number> {
  const speed = stat(state, b, unit, "speed");
  const start = hexIndex(b, unit.x, unit.y);
  const prev = new Map<number, number>([[start, -1]]);
  let frontier: Hex[] = [{ x: unit.x, y: unit.y }];
  for (let step = 0; step < speed; step++) {
    const next: Hex[] = [];
    for (const h of frontier) {
      for (const n of hexNeighbors(b, h)) {
        const i = hexIndex(b, n.x, n.y);
        if (prev.has(i) || !isFree(b, n.x, n.y)) continue;
        prev.set(i, hexIndex(b, h.x, h.y));
        next.push(n);
      }
    }
    frontier = next;
  }
  prev.delete(start);
  return prev;
}

function pathTo(b: BattleState, unit: BattleUnit, reach: Map<number, number>, to: Hex): Hex[] {
  const start = hexIndex(b, unit.x, unit.y);
  const path: Hex[] = [];
  for (let i = hexIndex(b, to.x, to.y); i !== start && i !== -1; i = reach.get(i) ?? -1) {
    path.push({ x: i % b.width, y: Math.floor(i / b.width) });
  }
  return path.reverse();
}

export function hasAdjacentEnemy(b: BattleState, unit: BattleUnit): boolean {
  return alive(b).some((e) => e.side !== unit.side && isAdjacent(e, unit));
}

export function canShoot(b: BattleState, unit: BattleUnit): boolean {
  return unit.shots > 0 && !hasAdjacentEnemy(b, unit);
}

/** Hexes from which `unit` can strike `target` in melee this turn. */
export function attackHexes(
  state: GameState,
  b: BattleState,
  unit: BattleUnit,
  target: BattleUnit,
  reach = reachable(state, b, unit),
): Hex[] {
  return hexNeighbors(b, target).filter(
    (h) => (h.x === unit.x && h.y === unit.y) || reach.has(hexIndex(b, h.x, h.y)),
  );
}

/** Absorbs floating-point noise before rounding down (damage is a product of small decimals). */
const EPSILON = 1e-9;

/** Defense of a stack, with the Defend bonus (rounded down) while it is defending. */
function effectiveDefense(state: GameState, b: BattleState, unit: BattleUnit): number {
  const d = stat(state, b, unit, "defense");
  return unit.defending ? d + Math.floor(d * DEFEND_BONUS + EPSILON) : d;
}

/**
 * Damage bounds of one strike (before the random roll):
 * base × (1 + attack bonus) × (1 − defense reduction) × penalties, rounded down.
 * docs/mechanics/core-numbers.md#damage-formula
 */
export function damageRange(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean): [number, number] {
  const a = CREATURES[attacker.creature];
  const diff = stat(state, b, attacker, "attack") - effectiveDefense(state, b, target);
  let mult =
    diff >= 0
      ? 1 + Math.min(ATTACK_BONUS_CAP, diff * ATTACK_BONUS_PER_POINT)
      : 1 - Math.min(DEFENSE_REDUCTION_CAP, -diff * DEFENSE_REDUCTION_PER_POINT);
  if (!ranged && a.shots > 0) mult *= SHOOTER_MELEE_FACTOR;
  if (ranged && hexDistance(attacker, target) > LONG_SHOT_DISTANCE) mult *= LONG_SHOT_FACTOR;
  const lo = Math.max(1, Math.floor(attacker.count * a.minDamage * mult + EPSILON));
  const hi = Math.max(lo, Math.floor(attacker.count * a.maxDamage * mult + EPSILON));
  return [lo, hi];
}

/** How many creatures `damage` would kill in `target`. */
export function killsFor(state: GameState, b: BattleState, target: BattleUnit, damage: number): number {
  const hp = stat(state, b, target, "hp");
  if (damage < target.hp) return 0;
  return Math.min(target.count, 1 + Math.floor((damage - target.hp) / hp));
}

// ---------------------------------------------------------------------------
// Turn order

function speedOrder(state: GameState, b: BattleState, units: BattleUnit[]): BattleUnit[] {
  const speed = new Map(units.map((u) => [u.id, stat(state, b, u, "speed")]));
  return [...units].sort((x, y) => speed.get(y.id)! - speed.get(x.id)! || x.side - y.side || x.id - y.id);
}

export function startRound(state: GameState, b: BattleState, events: BattleEvent[]): void {
  b.round++;
  // Round-counted effects run down at the start of every round from the second
  // (docs/mechanics/bonus-system.md#durations).
  if (b.round > 1) for (const u of b.units) tickRounds(u.effects);
  for (const u of b.units) {
    u.retaliations = 1;
    u.waited = false;
  }
  b.queue = speedOrder(state, b, alive(b)).map((u) => u.id);
  b.waitQueue = [];
  events.push({ type: "roundStarted", round: b.round });
}

export function nextTurn(state: GameState, b: BattleState, events: BattleEvent[]): void {
  for (;;) {
    const id = b.queue.shift() ?? b.waitQueue.shift();
    if (id === undefined) {
      if (b.round >= MAX_BATTLE_ROUNDS) {
        finish(b, 1, events);
        return;
      }
      startRound(state, b, events);
      continue;
    }
    const u = getUnit(b, id);
    if (u.count <= 0) continue;
    u.defending = false;
    b.activeId = id;
    events.push({ type: "turnStarted", unitId: id });
    return;
  }
}

/** The next `n` units to act, starting with the active one (rounds wrap). */
export function turnOrder(state: GameState, b: BattleState, n: number): BattleUnit[] {
  if (b.winner !== null) return [];
  const ids = [b.activeId, ...b.queue, ...b.waitQueue];
  const out = ids.map((id) => getUnit(b, id)).filter((u) => u.count > 0);
  const next = speedOrder(state, b, alive(b));
  while (out.length < n && next.length > 0) out.push(...next);
  return out.slice(0, n);
}

function finish(b: BattleState, winner: Side, events: BattleEvent[]): void {
  b.winner = winner;
  b.activeId = -1;
  b.queue = [];
  b.waitQueue = [];
  events.push({ type: "battleEnded", winner });
}

function checkEnd(b: BattleState, events: BattleEvent[]): boolean {
  const sides = new Set(alive(b).map((u) => u.side));
  if (sides.size === 2) return false;
  finish(b, sides.has(0) ? 0 : 1, events);
  return true;
}

// ---------------------------------------------------------------------------
// Actions

function strike(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  ranged: boolean,
  retaliation: boolean,
): BattleEvent[] {
  const [lo, hi] = damageRange(state, b, attacker, target, ranged);
  const damage = lo + Math.floor(random(b) * (hi - lo + 1));
  const hp = stat(state, b, target, "hp");
  const before = target.count;
  const total = Math.max(0, (target.count - 1) * hp + target.hp - damage);
  target.count = Math.ceil(total / hp);
  target.hp = target.count > 0 ? total - (target.count - 1) * hp : 0;
  const events: BattleEvent[] = [
    { type: "strike", attackerId: attacker.id, targetId: target.id, damage, killed: before - target.count, ranged, retaliation },
  ];
  if (target.count === 0) events.push({ type: "unitDied", unitId: target.id });
  return events;
}

/** True if the action is legal for the active unit. */
export function isLegal(state: GameState, b: BattleState, action: BattleAction): boolean {
  if (b.winner !== null) return false;
  const unit = activeUnit(b);
  switch (action.type) {
    case "wait":
      return !unit.waited;
    case "defend":
      return true;
    case "move":
      return reachable(state, b, unit).has(hexIndex(b, action.to.x, action.to.y));
    case "shoot": {
      const t = b.units.find((u) => u.id === action.targetId);
      return !!t && t.count > 0 && t.side !== unit.side && canShoot(b, unit);
    }
    case "attack": {
      const t = b.units.find((u) => u.id === action.targetId);
      if (!t || t.count <= 0 || t.side === unit.side) return false;
      return attackHexes(state, b, unit, t).some((h) => h.x === action.from.x && h.y === action.from.y);
    }
  }
}

/** Performs the active unit's action and advances to the next turn. */
export function applyAction(state: GameState, b: BattleState, action: BattleAction): BattleEvent[] {
  if (!isLegal(state, b, action)) return [];
  const unit = activeUnit(b);
  const events: BattleEvent[] = [];

  switch (action.type) {
    case "wait":
      unit.waited = true;
      b.waitQueue.push(unit.id);
      events.push({ type: "unitWaited", unitId: unit.id });
      nextTurn(state, b, events);
      return events;
    case "defend":
      unit.defending = true; // until the unit's next turn
      events.push({ type: "unitDefended", unitId: unit.id });
      nextTurn(state, b, events);
      return events;
    case "move": {
      const path = pathTo(b, unit, reachable(state, b, unit), action.to);
      unit.x = action.to.x;
      unit.y = action.to.y;
      events.push({ type: "unitMoved", unitId: unit.id, path });
      break;
    }
    case "shoot": {
      const target = getUnit(b, action.targetId);
      unit.shots--;
      events.push(...strike(state, b, unit, target, true, false));
      break;
    }
    case "attack": {
      const target = getUnit(b, action.targetId);
      if (action.from.x !== unit.x || action.from.y !== unit.y) {
        const path = pathTo(b, unit, reachable(state, b, unit), action.from);
        unit.x = action.from.x;
        unit.y = action.from.y;
        events.push({ type: "unitMoved", unitId: unit.id, path });
      }
      events.push(...strike(state, b, unit, target, false, false));
      if (target.count > 0 && target.retaliations > 0) {
        target.retaliations--;
        events.push(...strike(state, b, target, unit, false, true));
      }
      break;
    }
  }

  if (!checkEnd(b, events)) nextTurn(state, b, events);
  return events;
}
