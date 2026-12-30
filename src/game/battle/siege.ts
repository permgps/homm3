// Siege: the walls, gate and arrow towers of a besieged town, the catapult's
// shots, the towers' volley, the wall's effect on movement and shots, and the
// quake. The SiegeState lives in BattleState.siege for one battle.
// docs/mechanics/siege.md#what-we-adopt
import type { BattleState, BattleUnit, GameState, SiegeState, Side, WallSegmentId } from "../core";
import { CREATURES, SIEGE_MISS_REDIRECT, SIEGE_RING, TOWN_BUILDINGS, WAR_MACHINES, dwellingStage, stackAiValue, type SiegeLayoutDef } from "../content";
import { total, unitBonuses } from "../bonus";
import {
  CATAPULT_DAMAGE_PERCENT,
  CATAPULT_HIT_PERCENT,
  CATAPULT_SHOTS,
  GATE_HP,
  SIEGE_WALL_SHOT_FACTOR,
  TOWER_BASE_DAMAGE,
  TOWER_DAMAGE_PER_STRUCTURE,
  TOWER_HP,
  TOWER_TARGET_CLASS_PERCENT,
  WALL_BREAKER_BALLISTICS_LEVEL,
  WALL_SEGMENT_HP,
} from "../config";
import type { BattleEvent } from "./events";
import { unitFell } from "./banner";
import { hexDistance } from "./hex";
import { random } from "./rng";
import { onUnitDied } from "./abilities";
import { onUnitKilled, ownerSide } from "./spells";
import { battleSteps } from "./steps";
import { sideSkillLevel } from "./machines";

type Level = 0 | 1 | 2 | 3;

/**
 * The fortifications of a town of fort level 1 (fort), 2 (citadel) or 3
 * (castle) on the layout: every wall segment and the gate with their hit
 * points for that level, the layout's towers (alive) from level 2 on, none
 * below, and the moat hexes. Pure. docs/mechanics/siege.md#formula
 */
export function buildSiege(layout: SiegeLayoutDef, fortLevel: 1 | 2 | 3): SiegeState {
  const wallHp = WALL_SEGMENT_HP[fortLevel];
  return {
    walls: layout.walls.map((w) => ({ id: w.id, hexes: [...w.hexes], hp: wallHp, maxHp: wallHp })),
    gate: { hexes: [...layout.gate], hp: GATE_HP, maxHp: GATE_HP },
    towers: fortLevel >= 2 ? layout.towers.map((t) => ({ id: t.id, hp: TOWER_HP, alive: true })) : [],
    moat: [...layout.moat],
  };
}

// ---------------------------------------------------------------------------
// Targets: one id space — a wall segment id, "gate" or a tower id

/** The kind of a catapult target id in this siege (null: no such target). The main tower is "keep", any other tower "tower". */
export function siegeTargetKind(siege: SiegeState, id: unknown): "wall" | "gate" | "keep" | "tower" | null {
  if (typeof id !== "string") return null;
  if (id === "gate") return "gate";
  if (siege.walls.some((w) => w.id === id)) return "wall";
  if (siege.towers.some((t) => t.id === id)) return id === "keep" ? "keep" : "tower";
  return null;
}

/** Whether the target still stands (hit points left; a tower alive). */
export function siegeTargetStanding(siege: SiegeState, id: WallSegmentId): boolean {
  if (id === "gate") return siege.gate.hp > 0;
  const wall = siege.walls.find((w) => w.id === id);
  if (wall) return wall.hp > 0;
  const tower = siege.towers.find((t) => t.id === id);
  return !!tower && tower.alive && tower.hp > 0;
}

/** Takes `damage` points off the target (never below 0); a tower at 0 dies. */
function damagePart(siege: SiegeState, id: WallSegmentId, damage: number): void {
  if (id === "gate") siege.gate.hp = Math.max(0, siege.gate.hp - damage);
  const wall = siege.walls.find((w) => w.id === id);
  if (wall) wall.hp = Math.max(0, wall.hp - damage);
  const tower = siege.towers.find((t) => t.id === id);
  if (tower) {
    tower.hp = Math.max(0, tower.hp - damage);
    if (tower.hp === 0) tower.alive = false;
  }
}

/** Every target id of the siege in ring order (ids outside the standard ring follow in layout order). */
function ringOrder(siege: SiegeState): WallSegmentId[] {
  const ids = ["gate", ...siege.walls.map((w) => w.id), ...siege.towers.map((t) => t.id)];
  const inRing = SIEGE_RING.filter((id) => ids.includes(id));
  return [...inRing, ...ids.filter((id) => !SIEGE_RING.includes(id))];
}

/** The standing target nearest to `from` along the ring (distance 1, 2, …; the earlier one first), `from` excluded; null when none passes `ok`. */
function nearestAlongRing(siege: SiegeState, from: WallSegmentId, ok: (id: WallSegmentId) => boolean): WallSegmentId | null {
  const ring = ringOrder(siege);
  const i = Math.max(0, ring.indexOf(from));
  for (let d = 1; d < ring.length; d++) {
    for (const j of [i - d, i + d]) {
      const id = ring[j];
      if (id !== undefined && id !== from && siegeTargetStanding(siege, id) && ok(id)) return id;
    }
  }
  return null;
}

/** Whether every wall segment is down (the gate and towers are then hit for sure). */
function wallsDown(siege: SiegeState): boolean {
  return siege.walls.every((w) => w.hp <= 0);
}

/** The hit chance in percent of a shot at a standing target at Ballistics level `level`; 0 for a target that is gone or unknown. */
function hitPercent(siege: SiegeState, id: WallSegmentId, level: Level): number {
  const kind = siegeTargetKind(siege, id);
  if (kind === null || !siegeTargetStanding(siege, id)) return 0;
  return wallsDown(siege) ? 100 : CATAPULT_HIT_PERCENT[kind][level];
}

/** The Ballistics level a side's catapult shoots with: its hero's skill level (0 when uncontrolled). */
function catapultLevel(state: GameState, b: BattleState, side: Side): Level {
  return sideSkillLevel(state, b, side, WAR_MACHINES.catapult.controlledBy ?? "ballistics");
}

/**
 * The probability (0…1) that the catapult of `side` hits `segment` with its
 * next shot: by the side's hero's Ballistics level (none when uncontrolled)
 * and the target's kind; 1 for the gate and towers once every wall segment is
 * down; 0 for an id the shot would refuse, a destroyed target, or a side with
 * no living catapult. Pure. docs/mechanics/siege.md#formula
 */
export function catapultHitChance(state: GameState, b: BattleState, side: Side, segment: WallSegmentId): number {
  if (!b.siege || !b.units.some((u) => u.count > 0 && u.machine === "catapult" && ownerSide(u) === side)) return 0;
  return hitPercent(b.siege, segment, catapultLevel(state, b, side)) / 100;
}

/** Where a missed shot at `aim` lands: its redirect (the gate: one of two at even chance) or, when that is down, the nearest standing segment; the aim itself when no segment stands. */
function missTarget(b: BattleState, siege: SiegeState, aim: WallSegmentId): WallSegmentId {
  const options = SIEGE_MISS_REDIRECT[aim] ?? [];
  let to: WallSegmentId | undefined = options.length > 1 ? options[random(b) < 0.5 ? 0 : 1] : options[0];
  const isSegment = (id: WallSegmentId) => siege.walls.some((w) => w.id === id);
  if (to === undefined || !siege.walls.some((w) => w.id === to) || !siegeTargetStanding(siege, to)) {
    to = nearestAlongRing(siege, to ?? aim, (id) => isSegment(id) && id !== aim) ?? undefined;
  }
  return to ?? aim;
}

/** Points of damage of one shot: 0, 1 or 2 by CATAPULT_DAMAGE_PERCENT of the level. */
function drawDamage(b: BattleState, level: Level): number {
  const [p0, p1] = CATAPULT_DAMAGE_PERCENT[level];
  const r = random(b) * 100;
  return r < p0 ? 0 : r < p0 + p1 ? 1 : 2;
}

/**
 * Shots at `aim` at Ballistics level `level`: each rolls its hit (a miss turns
 * to the redirect), then its damage; a later shot at a target already down
 * goes to the nearest standing target along the ring, and stops when nothing
 * stands. Emits catapultFired per shot. Mutates. docs/mechanics/siege.md#formula
 */
function shoot(b: BattleState, aim: WallSegmentId, level: Level, shots: number): BattleEvent[] {
  const siege = b.siege!;
  const events: BattleEvent[] = [];
  let target: WallSegmentId | null = aim;
  for (let n = 0; n < shots && target !== null; n++) {
    if (!siegeTargetStanding(siege, target)) target = nearestAlongRing(siege, target, () => true);
    if (target === null) break;
    const hit = random(b) * 100 < hitPercent(siege, target, level);
    const struck = hit ? target : missTarget(b, siege, target);
    const damage = drawDamage(b, level);
    damagePart(siege, struck, damage);
    events.push({ type: "catapultFired", segment: target, hit, struck, damage });
  }
  return events;
}

/** The catapult's action: CATAPULT_SHOTS of its side's Ballistics level at `aim`. The caller checked legality. */
export function catapultShot(state: GameState, b: BattleState, unit: BattleUnit, aim: WallSegmentId): BattleEvent[] {
  const level = catapultLevel(state, b, ownerSide(unit));
  return shoot(b, aim, level, CATAPULT_SHOTS[level]);
}

/** A wall-breaker creature's throws at a wall segment: `attacks` shots at WALL_BREAKER_BALLISTICS_LEVEL (creature-abilities.md, siege.md). */
export function wallBreakerThrow(b: BattleState, aim: WallSegmentId, attacks: number): BattleEvent[] {
  return shoot(b, aim, WALL_BREAKER_BALLISTICS_LEVEL as Level, Math.max(1, attacks));
}

/**
 * The automatic aim of the side's catapult (docs/mechanics/siege.md#formula):
 * without Ballistics the wall segment with the fewest hit points (the first
 * in layout order among equals), then the gate, then the towers; with it the
 * gate while it stands, then a segment while all stand, then the keep (any
 * tower), then the weakest segment. Null when nothing stands. Pure.
 */
export function autoCatapultTarget(state: GameState, b: BattleState, side: Side): WallSegmentId | null {
  const siege = b.siege;
  if (!siege) return null;
  const standingWalls = siege.walls.filter((w) => w.hp > 0);
  const weakest = standingWalls.length > 0 ? standingWalls.reduce((m, w) => (w.hp < m.hp ? w : m)).id : null;
  const tower = siege.towers.find((t) => t.alive && t.hp > 0)?.id ?? null;
  const gate = siege.gate.hp > 0 ? "gate" : null;
  if (catapultLevel(state, b, side) === 0) return weakest ?? gate ?? tower;
  if (gate) return gate;
  if (standingWalls.length === siege.walls.length && weakest) return weakest;
  return tower ?? weakest;
}

// ---------------------------------------------------------------------------
// The wall on the field

/** Does a standing wall part block `unit` (any unit when absent) on field hex `i`: a segment with hit points, or the intact gate for everyone but the defenders? */
export function siegeBlocks(b: BattleState, i: number, unit?: Pick<BattleUnit, "side" | "effects">): boolean {
  const siege = b.siege;
  if (!siege) return false;
  if (siege.walls.some((w) => w.hp > 0 && w.hexes.includes(i))) return true;
  if (siege.gate.hp > 0 && siege.gate.hexes.includes(i)) return !unit || ownerSide(unit) !== 1;
  return false;
}

/** The wall hex of row `y` (a segment, the gate or an indestructible piece — the field's only obstacles in a siege) and whether it stands. */
function wallInRow(b: BattleState, y: number): { x: number; standing: boolean } | null {
  const siege = b.siege!;
  const rowOf = (i: number) => Math.floor(i / b.width) === y;
  for (const w of siege.walls) {
    const i = w.hexes.find(rowOf);
    if (i !== undefined) return { x: i % b.width, standing: w.hp > 0 };
  }
  const g = siege.gate.hexes.find(rowOf);
  if (g !== undefined) return { x: g % b.width, standing: siege.gate.hp > 0 };
  const fixed = b.obstacles.find(rowOf);
  return fixed === undefined ? null : { x: fixed % b.width, standing: true };
}

/**
 * The factor on a shot of `attacker` at `target` across the town wall:
 * SIEGE_WALL_SHOT_FACTOR when the shooter stands outside the walls (a column
 * before the wall hex of its row), the target inside (a column after the wall
 * hex of its row) and the wall part of the target's row stands; else 1. The
 * caller skips it for a shooter with noObstaclePenalty. Pure.
 * docs/mechanics/siege.md#formula
 */
export function wallShotFactor(b: BattleState, attacker: BattleUnit, target: BattleUnit): number {
  if (!b.siege) return 1;
  const own = wallInRow(b, attacker.y);
  const theirs = wallInRow(b, target.y);
  if (!own || !theirs || attacker.x >= own.x || target.x <= theirs.x) return 1;
  return theirs.standing ? SIEGE_WALL_SHOT_FACTOR : 1;
}

// ---------------------------------------------------------------------------
// Arrow towers (docs/mechanics/siege.md#what-we-adopt)

/**
 * The town's structures for the tower's strength: each active building counts
 * once, except the fort chain, growth buildings, upgrades of dwellings and the
 * hall and guild steps beyond the first (each chain counts once). Pure.
 */
export function townStructures(state: GameState, townId: number | null): number {
  const town = state.objects.find((o) => o.id === townId);
  if (town?.kind !== "town") return 0;
  const tree = TOWN_BUILDINGS[town.faction] ?? {};
  let n = 0;
  for (const id of town.built) {
    const def = tree[id];
    if (!def || def.kind === "fort" || def.kind === "growth" || dwellingStage(def) > 0) continue;
    if ((def.kind === "hall" || def.kind === "mageGuild") && (def.level ?? 1) > 1) continue;
    n++;
  }
  return n;
}

function rollIn(b: BattleState, [lo, hi]: readonly [number, number]): number {
  return lo + Math.floor(random(b) * (hi - lo + 1));
}

/**
 * The automatic tower target: the living attacker creature stack with the
 * highest class weight (100 % a shooter that can shoot or a stack within
 * reach of a defender this turn, 50 % within two turns, 33 % otherwise) ×
 * its AI value per hit point × min(the tower's mean damage, its total
 * health); ties go to the higher army slot, then the lower id. Pure.
 */
function towerTarget(state: GameState, b: BattleState, meanDamage: number): BattleUnit | null {
  const defenders = b.units.filter((u) => u.count > 0 && ownerSide(u) === 1);
  let best: BattleUnit | null = null;
  let bestScore = -Infinity;
  for (const u of b.units) {
    if (u.count <= 0 || ownerSide(u) !== 0 || u.machine !== null || u.cloneOf !== undefined) continue;
    const def = CREATURES[u.creature];
    const hp = total(unitBonuses(state, b, u.id), "hp");
    const health = (u.count - 1) * hp + u.hp;
    const steps = battleSteps(state, b, u);
    const gap = Math.min(...defenders.map((d) => hexDistance(u, d)), Infinity);
    const shooter = (def?.shots ?? 0) > 0 && u.shots > 0;
    const cls = shooter || gap <= steps + 1 ? 0 : gap <= 2 * steps + 1 ? 1 : 2;
    const score = (TOWER_TARGET_CLASS_PERCENT[cls] / 100) * ((stackAiValue(u.creature, u.path) * u.count) / Math.max(1, health)) * Math.min(meanDamage, health);
    if (score > bestScore || (score === bestScore && best !== null && (u.slot > best.slot || (u.slot === best.slot && u.id < best.id)))) {
      best = u;
      bestScore = score;
    }
  }
  return best;
}

/** The mean damage of one shot of a tower of the besieged town. */
function towerMean(state: GameState, b: BattleState): number {
  const structures = townStructures(state, b.sides[1].townId);
  return (TOWER_BASE_DAMAGE[0] + TOWER_BASE_DAMAGE[1]) / 2 + (structures * (TOWER_DAMAGE_PER_STRUCTURE[0] + TOWER_DAMAGE_PER_STRUCTURE[1])) / 2;
}

/** What the towers' next volley is expected to deal, all of it at the stack they would aim at now; null without a tower or a target. Pure. */
export function expectedVolley(state: GameState, b: BattleState): { target: BattleUnit; damage: number } | null {
  const towers = b.siege?.towers.filter((t) => t.alive && t.hp > 0).length ?? 0;
  const mean = towers > 0 ? towerMean(state, b) : 0;
  const target = towers > 0 ? towerTarget(state, b, mean) : null;
  return target && { target, damage: towers * mean };
}

/**
 * Every living tower shoots once: a roll in TOWER_BASE_DAMAGE plus the town's
 * structures × a roll in TOWER_DAMAGE_PER_STRUCTURE, applied to the target
 * with no defense, luck or other modifier. Emits towerShot (and unitDied with
 * the death hooks). Mutates.
 */
export function towerVolley(state: GameState, b: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  if (!b.siege) return events;
  b.siege.volleyRound = b.round;
  const structures = townStructures(state, b.sides[1].townId);
  const mean = towerMean(state, b);
  for (const tower of b.siege.towers) {
    if (!tower.alive || tower.hp <= 0) continue;
    const target = towerTarget(state, b, mean);
    if (!target) break;
    const damage = rollIn(b, TOWER_BASE_DAMAGE) + structures * rollIn(b, TOWER_DAMAGE_PER_STRUCTURE);
    const hp = total(unitBonuses(state, b, target.id), "hp");
    const before = target.count;
    const left = Math.max(0, (target.count - 1) * hp + target.hp - damage);
    target.count = Math.ceil(left / hp);
    target.hp = target.count > 0 ? left - (target.count - 1) * hp : 0;
    events.push({ type: "towerShot", tower: tower.id, targetId: target.id, damage, killed: before - target.count });
    if (target.count === 0) events.push(...unitFell(b, target), ...onUnitDied(state, b, target), ...onUnitKilled(b, target));
  }
  return events;
}

/**
 * Whether the towers shoot now: `unit`, just taken from the round's queue, is
 * the round's first defender unit (the volley of this round not fired yet).
 * The towers shoot at this point, before that unit acts; a round with no
 * defender unit has no volley.
 */
export function volleyDue(b: BattleState, unit: BattleUnit): boolean {
  return !!b.siege && ownerSide(unit) === 1 && b.siege.volleyRound !== b.round;
}

// ---------------------------------------------------------------------------
// The quake (wallDamage, docs/mechanics/battle-spells-earth.md#earthquake)

/** The parts a quake may hit: standing wall segments, the intact gate and the living towers. */
function quakeParts(siege: SiegeState): WallSegmentId[] {
  return ringOrder(siege).filter((id) => siegeTargetStanding(siege, id));
}

/** Whether a wallDamage spell may be cast: a siege with a wall segment still standing. */
export function quakeAllowed(b: BattleState): boolean {
  return !!b.siege && b.siege.walls.some((w) => w.hp > 0);
}

/** `count` distinct parts drawn at random from the standing ones each lose 1 point (all of them when fewer stand). Mutates. */
export function quake(b: BattleState, count: number): void {
  const siege = b.siege;
  if (!siege) return;
  const parts = quakeParts(siege);
  for (let n = 0; n < count && parts.length > 0; n++) {
    const [id] = parts.splice(Math.floor(random(b) * parts.length), 1);
    damagePart(siege, id, 1);
  }
}
