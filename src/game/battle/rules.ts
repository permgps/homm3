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
  LUCK_CHANCE,
  LUCK_DAMAGE_INCREASER,
  MAX_BATTLE_ROUNDS,
  MORALE_CHANCE,
  SHOOTER_MELEE_FACTOR,
} from "../config";
import type { BattleAction, BattleEvent } from "./events";
import { centreX2, hexDistance, hexIndex, hexNeighbors, hexesAdjacent, inField, occupiedHexes, tailHex } from "./hex";
import { luckOf, moraleOf } from "./morale";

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

/** The living unit occupying the hex (by its head or, for a two-hex unit, its tail). */
export function unitAt(b: BattleState, x: number, y: number): BattleUnit | undefined {
  return b.units.find((u) => u.count > 0 && occupiedHexes(u).some((h) => h.x === x && h.y === y));
}

/** Inside the field, no obstacle and no living unit other than `self`. */
function isFree(b: BattleState, x: number, y: number, self?: BattleUnit): boolean {
  if (!inField(b, x, y) || b.obstacles.includes(hexIndex(b, x, y))) return false;
  const u = unitAt(b, x, y);
  return !u || u === self;
}

/** The hexes the unit would occupy with its head on `head` (same size and facing). */
function footprintAt(unit: BattleUnit, head: Hex): Hex[] {
  return occupiedHexes({ x: head.x, y: head.y, size: unit.size, facing: unit.facing });
}

/** Can the unit stand with its head on `head`: every hex it would occupy inside the field and free? */
function fits(b: BattleState, unit: BattleUnit, head: Hex): boolean {
  return footprintAt(unit, head).every((h) => isFree(b, h.x, h.y, unit));
}

/**
 * Head positions the unit can walk to this turn: index → previous index (for
 * paths). A step moves the head to a neighbouring hex; every position on the
 * way must fit the whole unit, and the path length counts head steps.
 * docs/mechanics/two-hex-creatures.md#formula
 */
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
        if (prev.has(i) || !fits(b, unit, n)) continue;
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

/** Do the two units touch (some occupied hex of one next to some occupied hex of the other)? */
export function unitsAdjacent(a: BattleUnit, b: BattleUnit): boolean {
  return hexesAdjacent(occupiedHexes(a), occupiedHexes(b));
}

export function hasAdjacentEnemy(b: BattleState, unit: BattleUnit): boolean {
  return alive(b).some((e) => e.side !== unit.side && unitsAdjacent(e, unit));
}

export function canShoot(b: BattleState, unit: BattleUnit): boolean {
  return unit.shots > 0 && !hasAdjacentEnemy(b, unit);
}

/**
 * Head positions from which `unit` can strike `target` in melee this turn: its
 * own position or a reachable one where some hex it occupies is next to some
 * hex of the target. docs/mechanics/two-hex-creatures.md#formula
 */
export function attackHexes(
  state: GameState,
  b: BattleState,
  unit: BattleUnit,
  target: BattleUnit,
  reach = reachable(state, b, unit),
): Hex[] {
  const targetHexes = occupiedHexes(target);
  const out: Hex[] = [];
  const seen = new Set<number>();
  // A head next to the target, or (two-hex) a head one hex ahead of a tail next to it.
  const ahead = unit.facing === 1 ? 1 : -1;
  for (const t of targetHexes) {
    for (const n of hexNeighbors(b, t)) {
      for (const h of unit.size === 2 ? [n, { x: n.x + ahead, y: n.y }] : [n]) {
        if (!inField(b, h.x, h.y)) continue;
        const i = hexIndex(b, h.x, h.y);
        if (seen.has(i)) continue;
        seen.add(i);
        const here = h.x === unit.x && h.y === unit.y;
        if (!here && !reach.has(i)) continue;
        if (hexesAdjacent(footprintAt(unit, h), targetHexes)) out.push(h);
      }
    }
  }
  return out;
}

/**
 * Turns the unit around when `other` stands behind it (its centre on the side
 * the unit looks away from): the facing flips and a two-hex unit swaps head and
 * tail, keeping its two hexes. docs/mechanics/two-hex-creatures.md#formula
 */
function faceToward(unit: BattleUnit, other: BattleUnit): void {
  const centre = (u: BattleUnit) => {
    const hs = occupiedHexes(u);
    return hs.reduce((s, h) => s + centreX2(h), 0) / hs.length;
  };
  const d = centre(other) - centre(unit);
  if (unit.facing === 1 ? d >= 0 : d <= 0) return;
  const tail = tailHex(unit);
  if (tail) {
    unit.x = tail.x;
    unit.y = tail.y;
  }
  unit.facing = unit.facing === 1 ? 0 : 1;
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
 * base × (1 + attack bonus + luck) × (1 − defense reduction) × penalties, rounded down.
 * A lucky strike adds +100 % of the base damage to the increasers.
 * docs/mechanics/core-numbers.md#damage-formula, docs/mechanics/morale-luck.md#formula
 */
export function damageRange(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  ranged: boolean,
  lucky = false,
): [number, number] {
  const a = CREATURES[attacker.creature];
  const diff = stat(state, b, attacker, "attack") - effectiveDefense(state, b, target);
  const increase = (diff >= 0 ? Math.min(ATTACK_BONUS_CAP, diff * ATTACK_BONUS_PER_POINT) : 0) + (lucky ? LUCK_DAMAGE_INCREASER : 0);
  const reduce = diff < 0 ? Math.min(DEFENSE_REDUCTION_CAP, -diff * DEFENSE_REDUCTION_PER_POINT) : 0;
  let mult = (1 + increase) * (1 - reduce);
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
    u.retaliationsLeft = 1;
    u.waited = false;
    u.goodMoraleUsed = false;
  }
  b.queue = speedOrder(state, b, alive(b)).map((u) => u.id);
  b.waitQueue = [];
  events.push({ type: "roundStarted", round: b.round });
}

/** A chance roll on the battle RNG; a chance of 0 draws nothing. */
function roll(b: BattleState, chance: number): boolean {
  return chance > 0 && random(b) < chance;
}

/**
 * Activates the next unit. A unit with negative morale rolls at the start of
 * its turn in the round (not again after waiting) and, frozen, loses the turn.
 * docs/mechanics/morale-luck.md#formula
 */
export function nextTurn(state: GameState, b: BattleState, events: BattleEvent[]): void {
  for (;;) {
    const fromQueue = b.queue.length > 0;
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
    if (fromQueue) {
      const morale = moraleOf(state, b, u);
      if (morale < 0 && roll(b, MORALE_CHANCE[morale] ?? 0)) continue;
    }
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
  // Luck is rolled before the damage (docs/mechanics/morale-luck.md#formula).
  const lucky = roll(b, LUCK_CHANCE[luckOf(state, b, attacker)] ?? 0);
  const [lo, hi] = damageRange(state, b, attacker, target, ranged, lucky);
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
      // A target behind the attacker, or an attacker behind the target, turns the unit around.
      faceToward(unit, target);
      faceToward(target, unit);
      events.push(...strike(state, b, unit, target, false, false));
      if (target.count > 0 && target.retaliationsLeft > 0) {
        target.retaliationsLeft--;
        events.push(...strike(state, b, target, unit, false, true));
      }
      break;
    }
  }

  if (checkEnd(b, events)) return events;
  // Good morale: one more action right after this one, once per round (docs/mechanics/morale-luck.md#formula).
  if (unit.count > 0 && !unit.goodMoraleUsed) {
    const morale = moraleOf(state, b, unit);
    if (morale > 0 && roll(b, MORALE_CHANCE[morale] ?? 0)) {
      unit.goodMoraleUsed = true;
      events.push({ type: "turnStarted", unitId: unit.id });
      return events;
    }
  }
  nextTurn(state, b, events);
  return events;
}
