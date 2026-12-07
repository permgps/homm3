// War machines in battle: who controls them, the ballista's damage and shots,
// the ammo cart's supply and the first aid tent's heal.
// docs/mechanics/war-machines.md#what-we-adopt
import { rngStep, type BattleState, type BattleUnit, type GameState, type Side } from "../core";
import { WAR_MACHINES, isWarMachineId, type WarMachineId } from "../content";
import { heroBonuses, total, unitBonuses } from "../bonus";
import {
  ARTILLERY_DOUBLE_CHANCE_PERCENT,
  BALLISTA_ATTACK_OFFSET,
  BALLISTA_DAMAGE,
  BALLISTA_SHOTS_PER_TURN,
  TENT_HEAL_MAX,
  TENT_HEAL_MIN,
} from "../config";
import type { BattleEvent } from "./events";
import { random } from "./rng";
import { ownerSide } from "./spells";

/** A secondary skill level 0…3. */
type Level = 0 | 1 | 2 | 3;

/** The machine id of the unit (null for a creature stack). */
export function machineOf(unit: BattleUnit): WarMachineId | null {
  return unit.machine !== null && isWarMachineId(unit.machine) ? unit.machine : null;
}

/** The level 0…3 of a secondary skill of the hero leading the side (0 without a hero or the skill). Pure. */
export function sideSkillLevel(state: GameState, b: BattleState, side: Side, skill: string): Level {
  const heroId = b.sides[side].heroId;
  const hero = heroId === null ? undefined : state.heroes.find((h) => h.id === heroId);
  return (hero?.skills.find((s) => s.id === skill)?.level ?? 0) as Level;
}

/** The level of the skill that controls the machine, for its owner's hero (0: no such skill, or the machine has none). */
function controlLevel(state: GameState, b: BattleState, unit: BattleUnit): Level {
  const id = machineOf(unit);
  const skill = id === null ? null : WAR_MACHINES[id].controlledBy;
  return skill === null ? 0 : sideSkillLevel(state, b, ownerSide(unit), skill);
}

/**
 * Whether the machine's side directs it: its controlling skill exists and the
 * side's hero has it (level ≥ 1). An uncontrolled machine — no controlling
 * skill (the ammo cart), the skill missing, or no hero — is played by the core
 * through chooseAction. A creature stack is never "uncontrolled". Pure.
 * docs/mechanics/war-machines.md#what-we-adopt
 */
export function machineControlled(state: GameState, b: BattleState, unit: BattleUnit): boolean {
  return machineOf(unit) === null || controlLevel(state, b, unit) > 0;
}

/** A war machine whose turns the core plays itself (machineControlled is false). */
export function isAutoMachine(state: GameState, b: BattleState, unit: BattleUnit): boolean {
  return machineOf(unit) !== null && !machineControlled(state, b, unit);
}

// ---------------------------------------------------------------------------
// Ballista and ammo cart

/** Artillery level of the ballista's side (0: none; then the computer aims it and no double damage is rolled). */
export function artilleryLevel(state: GameState, b: BattleState, unit: BattleUnit): Level {
  return machineOf(unit) === "ballista" ? controlLevel(state, b, unit) : 0;
}

/** Shots of one ballista action: BALLISTA_SHOTS_PER_TURN by Artillery level. */
export function ballistaShots(state: GameState, b: BattleState, unit: BattleUnit): number {
  return BALLISTA_SHOTS_PER_TURN[artilleryLevel(state, b, unit)];
}

/**
 * The base damage range of a machine's shot: the ballista's BALLISTA_DAMAGE ×
 * (its hero's attack total, at least 0, + BALLISTA_ATTACK_OFFSET); other
 * machines deal none. docs/mechanics/war-machines.md#formula
 */
export function machineBaseDamage(state: GameState, b: BattleState, unit: BattleUnit): [number, number] {
  if (machineOf(unit) !== "ballista") return [0, 0];
  const heroId = b.sides[ownerSide(unit)].heroId;
  const attack = heroId === null ? 0 : Math.max(0, total(heroBonuses(state, heroId), "attack"));
  const scale = attack + BALLISTA_ATTACK_OFFSET;
  return [BALLISTA_DAMAGE[0] * scale, BALLISTA_DAMAGE[1] * scale];
}

/** Rolls the Artillery double for one ballista shot (true: the base damage doubles, like a lucky strike). */
export function rollArtilleryDouble(state: GameState, b: BattleState, unit: BattleUnit): boolean {
  const chance = ARTILLERY_DOUBLE_CHANCE_PERCENT[artilleryLevel(state, b, unit)];
  return chance > 0 && random(b) * 100 < chance;
}

/** Whether the side's ammo cart still stands: its shooters and ballista spend no shot. */
export function suppliedByCart(b: BattleState, side: Side): boolean {
  return b.units.some((u) => u.count > 0 && u.machine === "ammoCart" && ownerSide(u) === side);
}

// ---------------------------------------------------------------------------
// First aid tent

/** The most one heal of the tent restores: TENT_HEAL_MAX by its side's First Aid level. */
export function tentHealMax(state: GameState, b: BattleState, tent: BattleUnit): number {
  return TENT_HEAL_MAX[controlLevel(state, b, tent)];
}

/** The full health of one creature of the stack. */
function fullHp(state: GameState, b: BattleState, unit: BattleUnit): number {
  return total(unitBonuses(state, b, unit.id), "hp");
}

/** The hit points the top creature of the stack is missing. */
export function missingHp(state: GameState, b: BattleState, unit: BattleUnit): number {
  return unit.count > 0 ? Math.max(0, fullHp(state, b, unit) - unit.hp) : 0;
}

/**
 * Can the tent heal the target now: the tent is the active, living first aid
 * tent and the target is a living, wounded creature stack (not a machine, not
 * a copy) of the tent's side. Pure.
 */
export function canHeal(state: GameState, b: BattleState, tent: BattleUnit, target: BattleUnit | undefined): boolean {
  if (b.winner !== null || b.phase !== "fight" || tent.id !== b.activeId || tent.count <= 0 || machineOf(tent) !== "firstAidTent") return false;
  if (!target || target.count <= 0 || target.machine !== null || target.cloneOf !== undefined) return false;
  return ownerSide(target) === ownerSide(tent) && missingHp(state, b, target) > 0;
}

/** The roll of a heal drawn with the RNG value r: [TENT_HEAL_MIN, H]. */
function healRoll(r: number, max: number): number {
  return TENT_HEAL_MIN + Math.floor(r * (max - TENT_HEAL_MIN + 1));
}

/**
 * The hit points the tent `unitId` would restore on `targetId` if `heal` were
 * applied now: the same roll (the battle RNG's next draw, read without
 * drawing) capped at the top creature's missing health; 0 when the heal would
 * be refused. Pure. docs/mechanics/war-machines.md#formula
 */
export function healPreview(state: GameState, b: BattleState, unitId: number, targetId: number): number {
  const tent = b.units.find((u) => u.id === unitId);
  const target = b.units.find((u) => u.id === targetId);
  if (!tent || !canHeal(state, b, tent, target)) return 0;
  return Math.min(healRoll(rngStep(b.rngState).value, tentHealMax(state, b, tent)), missingHp(state, b, target!));
}

/**
 * The tent heals the top creature of the target: a roll in [TENT_HEAL_MIN, H],
 * never above its full health; no creature comes back. Emits unitHealedByTent.
 * The caller checked canHeal. docs/mechanics/war-machines.md#formula
 */
export function tentHeal(state: GameState, b: BattleState, tent: BattleUnit, target: BattleUnit): BattleEvent[] {
  const healed = Math.min(healRoll(random(b), tentHealMax(state, b, tent)), missingHp(state, b, target));
  target.hp += healed;
  return [{ type: "unitHealedByTent", unitId: target.id, healed }];
}
