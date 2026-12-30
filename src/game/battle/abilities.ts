// Creature abilities in battle: the only home of battle-ability rule code
// (docs/mechanics/creature-abilities.md#formula). battle/rules.ts calls these
// hooks at fixed points — movement and reachability, legality, the damage of a
// strike, after a blow, the retaliation decision, turn start, round start and
// a unit's death — and holds no ability-specific logic itself. Abilities are
// read only through hasAbility and abilityParam of the definition of the
// whole stack (stackDef: with the traits of its path), never by creature id; their
// numbers come from the creature's parameters or from config.ts. Stats are bonus
// totals (unitBonuses), as everywhere in the battle rules.
import type { ArmySlot, BattleState, BattleUnit, Bonus, GameState, Hero, Hex, Side } from "../core";
import { abilityParam, hasAbility, isWarMachineId, stackAiValue, stackDef, type AbilityId, type CreatureDef } from "../content";
import { levelBonuses, total, unitBonuses } from "../bonus";
import { CHARGE_BONUS_PERCENT_PER_HEX, DEATH_BLOW_MULTIPLIER, LIFE_DRAIN_PERCENT, REGENERATION_HP, RETALIATIONS_PER_ROUND } from "../config";
import { unitFell } from "./banner";
import type { BattleEvent } from "./events";
import { hexDirection, hexDistance, hexIndex, hexStep, hexesAdjacent, inField, isAdjacent, occupiedHexes, unitCentreX2 } from "./hex";
import { roll } from "./rng";
// A function-level cycle (spells.ts imports this module's hooks too): only called at run time.
import { castOnHit } from "./spells";

// ---------------------------------------------------------------------------
// Reading abilities

export function has(unit: BattleUnit, id: AbilityId): boolean {
  const def = stackDef(unit.creature, unit.path);
  return !!def && hasAbility(def, id);
}

function param(unit: BattleUnit, id: AbilityId, key: string): unknown {
  const def = stackDef(unit.creature, unit.path);
  return def ? abilityParam(def, id, key) : undefined;
}

/** A number parameter, 0 when absent. */
function num(unit: BattleUnit, id: AbilityId, key: string): number {
  const v = param(unit, id, key);
  return typeof v === "number" ? v : 0;
}

/** Hit points of one creature of the stack (its bonus total). */
function maxHp(state: GameState, b: BattleState, unit: BattleUnit): number {
  return total(unitBonuses(state, b, unit.id), "hp");
}

/** The stack's total health: the full creatures below the top one plus the top one's hit points. */
export function stackHealth(state: GameState, b: BattleState, unit: BattleUnit): number {
  return unit.count > 0 ? (unit.count - 1) * maxHp(state, b, unit) + unit.hp : 0;
}

/** The living unit standing on a hex. */
function unitOn(b: BattleState, h: Hex): BattleUnit | undefined {
  return b.units.find((u) => u.count > 0 && occupiedHexes(u).some((o) => o.x === h.x && o.y === h.y));
}

/**
 * Alive for the life tests (life drain, death stare, the living-only area
 * shot, revival): not undead, not non-living, not a war machine.
 * docs/mechanics/creature-abilities.md#death-and-revival
 */
function isLiving(unit: BattleUnit): boolean {
  return unit.machine === null && !has(unit, "undead") && !has(unit, "nonLiving");
}

/**
 * Adds `amount` health to a stack's pool, up to `cap`: dead members rise first,
 * then the top creature heals (the life-drain pool rule).
 * docs/mechanics/creature-abilities.md#on-hit-effects
 */
function restore(state: GameState, b: BattleState, unit: BattleUnit, amount: number, cap: number): BattleEvent[] {
  const hp = maxHp(state, b, unit);
  const before = stackHealth(state, b, unit);
  const pool = Math.min(before + amount, cap);
  if (pool <= before) return [];
  const count = Math.ceil(pool / hp);
  const resurrected = count - unit.count;
  unit.count = count;
  unit.hp = pool - (count - 1) * hp;
  return [{ type: "unitHealed", unitId: unit.id, hp: pool - before, resurrected }];
}

// ---------------------------------------------------------------------------
// Creature kinds and counters read by other battle files

/**
 * Morale does nothing to the creature (fearless, or undead which acts as
 * fearless): its morale is 0 and it never rolls. docs/mechanics/creature-abilities.md#turn-and-round-effects
 */
export function ignoresMorale(def: CreatureDef): boolean {
  return hasAbility(def, "undead") || hasAbility(def, "fearless");
}

/** What its level gives a stack: one that knows no morale takes none of it. */
export function actingLevelBonuses({ creature, exp, path }: Pick<ArmySlot, "creature" | "exp" | "path">): Bonus[] {
  const def = stackDef(creature, path);
  return levelBonuses(exp).filter((bonus) => bonus.type !== "morale" || !def || !ignoresMorale(def));
}

/** An undead creature: living units of an army holding it lose morale (docs/mechanics/morale-luck.md#formula). */
export function isUndeadKind(def: CreatureDef): boolean {
  return hasAbility(def, "undead");
}

/** A non-living creature, which the undead-in-army morale penalty does not reach. */
export function isNonLivingKind(def: CreatureDef): boolean {
  return hasAbility(def, "nonLiving");
}

/** Casts per battle of a stack of spellcasters (its `casts` parameter; "unlimited" as the largest safe integer), 0 for others. */
export function castsOf(creature: string, path?: readonly string[]): number {
  const def = stackDef(creature, path);
  const casts = def ? abilityParam(def, "spellcaster", "casts") : undefined;
  if (typeof casts === "number") return casts;
  return casts === "unlimited" ? Number.MAX_SAFE_INTEGER : 0;
}

// ---------------------------------------------------------------------------
// Shooting (docs/mechanics/creature-abilities.md#attack-sequence-and-retaliation)

/** Does the unit attack from a distance? Its ammunition is the creature's `shots` stat; the ballista shoots too (war-machines.md). */
export function isShooter(unit: BattleUnit): boolean {
  return unit.machine === "ballista" || has(unit, "shooter");
}

// ---------------------------------------------------------------------------
// Walls (docs/mechanics/creature-abilities.md#coverage, docs/mechanics/siege.md#what-we-adopt)

/** A shot of this unit across a town wall loses nothing (noObstaclePenalty). */
export function ignoresWallPenalty(unit: BattleUnit): boolean {
  return has(unit, "noObstaclePenalty");
}

/** Throws one wall-breaker action makes at a wall segment (its `attacks` parameter), 0 for a unit without wallBreaker. */
export function wallBreakerAttacks(unit: BattleUnit): number {
  return has(unit, "wallBreaker") ? Math.max(1, num(unit, "wallBreaker", "attacks")) : 0;
}

/** Shots fired by one ranged action: 2 for a double shooter, else 1 (each spends ammunition). */
export function shotsPerAction(unit: BattleUnit): number {
  return has(unit, "doubleShot") ? 2 : 1;
}

/** Blows of one melee attack: 2 for a double striker (the second after the retaliation), else 1. */
export function blowsPerAttack(unit: BattleUnit): number {
  return has(unit, "doubleStrike") ? 2 : 1;
}

/** Does the unit fly back to the hex it started from after a melee attack? */
export function returnsAfterAttack(unit: BattleUnit): boolean {
  return has(unit, "strikeAndReturn");
}

// ---------------------------------------------------------------------------
// Movement (docs/mechanics/creature-abilities.md#movement)

/** Is the unit held by a binder that is still alive (a bond ends when the binder moves or dies)? */
export function isBound(b: BattleState, unit: BattleUnit): boolean {
  return unit.boundBy !== undefined && b.units.some((u) => u.id === unit.boundBy && u.count > 0);
}

/** The unit moved or died: every bond it holds ends. */
export function releaseBonds(b: BattleState, binder: BattleUnit): void {
  for (const u of b.units) if (u.boundBy === binder.id) delete u.boundBy;
}

/**
 * Head positions reachable by ability, as reachable() returns them (index →
 * previous index): a bound unit reaches none; a flier reaches every head
 * position within its steps by hex distance where it fits, whatever stands in
 * between (the path is the destination alone). Null: the unit walks.
 */
export function abilityReach(b: BattleState, unit: BattleUnit, steps: number, fits: (head: Hex) => boolean): Map<number, number> | null {
  if (isBound(b, unit)) return new Map();
  if (!has(unit, "flying")) return null;
  const start = hexIndex(b, unit.x, unit.y);
  const out = new Map<number, number>();
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (x === unit.x && y === unit.y) continue;
      if (hexDistance(unit, { x, y }) <= steps && fits({ x, y })) out.set(hexIndex(b, x, y), start);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Damage terms (docs/mechanics/creature-abilities.md#damage-terms)

/** What the strike's situation adds to the ability terms. */
export interface StrikeContext {
  ranged: boolean;
  retaliation: boolean;
  /** The death blow fired on this strike. */
  deathBlow: boolean;
  /** Hexes between the start and the end of the attacker's move before this attack (0 without a move). */
  charge: number;
}

/** The ability terms of one strike's damage formula. */
export interface AbilityTerms {
  /** Added to the sum of increasers ΣI (hatred, death blow, charge). */
  increase: number;
  /** Extra reducers R, each applied as × (1 − R). */
  reducers: number[];
  /** Percent of the target's total defense ignored for this attack. */
  defenseIgnoredPercent: number;
  /** The melee penalty of a shooter applies. */
  meleePenalty: boolean;
  /** The range penalty of a long shot applies. */
  rangePenalty: boolean;
}

/** Does the target carry the immunity an immuneTargetPenalty attacker is weak against? */
function hasImmunity(target: BattleUnit, immunity: unknown): boolean {
  if (immunity === "mind") return has(target, "mindImmunity") || has(target, "undead");
  if (immunity === "magic") return num(target, "spellImmunity", "maxLevel") >= 5;
  return false;
}

/** The ability terms of one strike of `attacker` on `target`. Pure. */
export function abilityTerms(attacker: BattleUnit, target: BattleUnit, ctx: StrikeContext): AbilityTerms {
  let increase = 0;
  const hated = param(attacker, "hatred", "creatures");
  if (Array.isArray(hated) && hated.includes(target.creature)) increase += num(attacker, "hatred", "percent") / 100;
  if (ctx.deathBlow) increase += DEATH_BLOW_MULTIPLIER - 1;
  if (has(attacker, "chargeBonus") && !ctx.retaliation && !ctx.ranged && !has(target, "chargeImmunity")) {
    increase += (CHARGE_BONUS_PERCENT_PER_HEX * ctx.charge) / 100;
  }
  const reducers: number[] = [];
  if (has(attacker, "immuneTargetPenalty") && hasImmunity(target, param(attacker, "immuneTargetPenalty", "immunity"))) {
    reducers.push(num(attacker, "immuneTargetPenalty", "percent") / 100);
  }
  return {
    increase,
    reducers,
    defenseIgnoredPercent: num(attacker, "defenseReduction", "percent"),
    meleePenalty: !has(attacker, "noMeleePenalty"),
    rangePenalty: !has(attacker, "noRangePenalty"),
  };
}

/** The target's defense for this attack: the total, less the share ignored (the reduction rounded down). */
export function defenseUsed(defense: number, ignoredPercent: number): number {
  return defense - Math.floor((defense * ignoredPercent) / 100);
}

/** Rolls the attacker's death blow for one blow (no draw for a unit without it); pushes the event when it fires. */
export function rollDeathBlow(b: BattleState, attacker: BattleUnit, target: BattleUnit, events: BattleEvent[]): boolean {
  if (!has(attacker, "deathBlow") || !roll(b, num(attacker, "deathBlow", "chance") / 100)) return false;
  events.push({ type: "abilityTriggered", unitId: attacker.id, ability: "deathBlow", targetId: target.id });
  return true;
}

// ---------------------------------------------------------------------------
// Retaliation (docs/mechanics/creature-abilities.md#attack-sequence-and-retaliation)

/** Retaliations per round of a stack: its `retaliations` count when a number, else RETALIATIONS_PER_ROUND (also for "unlimited", which the rule never spends). */
export function retaliationsOf(creature: string, path?: readonly string[]): number {
  if (isWarMachineId(creature)) return 0;
  const def = stackDef(creature, path);
  const count = def ? abilityParam(def, "retaliations", "count") : undefined;
  return typeof count === "number" ? count : RETALIATIONS_PER_ROUND;
}

function unlimitedRetaliations(unit: BattleUnit): boolean {
  return param(unit, "retaliations", "count") === "unlimited";
}

/** Does `defender` strike back at this melee attack? Not against a no-retaliation attacker, which leaves the defender's retaliation unspent. */
export function retaliates(attacker: BattleUnit, defender: BattleUnit): boolean {
  // War machines never strike back (docs/mechanics/war-machines.md#what-we-adopt).
  if (defender.count <= 0 || defender.machine !== null || has(attacker, "noRetaliation")) return false;
  return unlimitedRetaliations(defender) || defender.retaliationsLeft > 0;
}

/** Spends one retaliation (never for "unlimited"). */
export function spendRetaliation(defender: BattleUnit): void {
  if (!unlimitedRetaliations(defender)) defender.retaliationsLeft--;
}

// ---------------------------------------------------------------------------
// Area attacks (docs/mechanics/creature-abilities.md#area-attacks)

/** The first pair of an attacker hex and a target hex that touch (the attacker's head first). */
function contact(attacker: BattleUnit, target: BattleUnit): { a: Hex; t: Hex } | null {
  for (const a of occupiedHexes(attacker)) for (const t of occupiedHexes(target)) if (isAdjacent(a, t)) return { a, t };
  return null;
}

/**
 * The hex a breath also hits: the hex behind the target on the line from the
 * attacker through it. A two-hex attacker striking vertically (both its hexes
 * next to the target hex) picks the rear hex on the side it came from, or, for
 * a straight vertical approach, the rear hex opposite its army's facing (an
 * army of side 0 faces right). `approachX2` is twice the centre x the attacker
 * started its move from. docs/mechanics/creature-abilities.md#area-attacks
 */
function breathHex(attacker: BattleUnit, target: BattleUnit, approachX2: number): Hex | null {
  const c = contact(attacker, target);
  if (!c) return null;
  const mine = occupiedHexes(attacker);
  if (mine.length === 2 && mine.every((h) => isAdjacent(h, c.t))) {
    const above = mine[0].y < c.t.y;
    // Rear hexes of the target hex, away from the attacker: lower left / right when it attacks from above.
    const left = hexStep(c.t, above ? 4 : 2);
    const right = hexStep(c.t, above ? 5 : 1);
    const now = unitCentreX2(attacker);
    const fromLeft = approachX2 === now ? attacker.side === 0 : approachX2 < now;
    return fromLeft ? left : right;
  }
  return hexStep(c.t, hexDirection(c.a, c.t));
}

/**
 * The other units one melee blow of `attacker` on `target` also hits, each
 * once, each with its own damage roll: every adjacent enemy (attackAllAdjacent),
 * the enemies on the two hexes flanking the target hex (frontArcAttack: the hexes
 * next to both the attacking hex and the target hex), and the unit, ally or
 * enemy, on the hex behind the target (breath). A two-hex unit counts once.
 */
export function extraMeleeTargets(b: BattleState, attacker: BattleUnit, target: BattleUnit, approachX2: number): BattleUnit[] {
  const out = new Set<BattleUnit>();
  const other = (u: BattleUnit | undefined): u is BattleUnit => !!u && u !== target && u !== attacker;
  if (has(attacker, "attackAllAdjacent")) {
    const mine = occupiedHexes(attacker);
    for (const u of b.units) if (u.count > 0 && u.side !== attacker.side && other(u) && hexesAdjacent(mine, occupiedHexes(u))) out.add(u);
  }
  if (has(attacker, "frontArcAttack")) {
    const c = contact(attacker, target);
    if (c) {
      const dir = hexDirection(c.a, c.t);
      for (const h of [hexStep(c.a, dir - 1), hexStep(c.a, dir + 1)]) {
        const u = inField(b, h.x, h.y) ? unitOn(b, h) : undefined;
        if (other(u) && u.side !== attacker.side) out.add(u);
      }
    }
  }
  if (has(attacker, "breath")) {
    const h = breathHex(attacker, target, approachX2);
    const u = h && inField(b, h.x, h.y) ? unitOn(b, h) : undefined;
    if (other(u)) out.add(u);
  }
  return [...out].sort((x, y) => x.id - y.id);
}

/**
 * The other units one shot of `attacker` at `target` also hits: every unit,
 * allies included, with a hex within the area-shot radius of the target's hex
 * (a two-hex unit once); a living-only shot skips undead, non-living units and
 * war machines. docs/mechanics/creature-abilities.md#area-attacks
 */
export function extraShotTargets(b: BattleState, attacker: BattleUnit, target: BattleUnit): BattleUnit[] {
  if (!has(attacker, "areaShot")) return [];
  const radius = num(attacker, "areaShot", "radius");
  const livingOnly = param(attacker, "areaShot", "livingOnly") === true;
  const centre = { x: target.x, y: target.y };
  return b.units.filter(
    (u) =>
      u.count > 0 &&
      u !== target &&
      u !== attacker &&
      occupiedHexes(u).some((h) => hexDistance(h, centre) <= radius) &&
      (!livingOnly || isLiving(u)),
  );
}

// ---------------------------------------------------------------------------
// After a blow (docs/mechanics/creature-abilities.md#on-hit-effects)

/**
 * The on-hit effects of one blow (an attack or a retaliation), in the brief's
 * order: life drain, death stare, binding. `damage` is the damage dealt and
 * `healthBefore` the target's total health before the blow.
 */
export function afterBlow(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  damage: number,
  healthBefore: number,
  retaliation = false,
): BattleEvent[] {
  const events: BattleEvent[] = [];
  if (attacker.count <= 0) return events;
  if (has(attacker, "lifeDrain") && isLiving(target)) {
    const drained = Math.floor((Math.min(damage, healthBefore) * LIFE_DRAIN_PERCENT) / 100);
    // The stack never rises above its starting count (our value).
    events.push(...restore(state, b, attacker, drained, attacker.initialCount * maxHp(state, b, attacker)));
  }
  if (has(attacker, "deathStare") && target.count > 0 && isLiving(target)) {
    const percent = num(attacker, "deathStare", "percent");
    let hits = 0;
    for (let i = 0; i < attacker.count; i++) if (roll(b, percent / 100)) hits++;
    const kills = Math.min(hits, Math.ceil((attacker.count * percent) / 100), target.count);
    if (kills > 0) {
      events.push({ type: "abilityTriggered", unitId: attacker.id, ability: "deathStare", targetId: target.id });
      target.count -= kills;
      target.hp = target.count > 0 ? maxHp(state, b, target) : 0;
      if (target.count === 0) events.push(...unitFell(b, target), ...onUnitDied(state, b, target));
    }
  }
  // spellOnHit: after a damaging blow on a standing unit, `chance` % to cast its spells on it (not on a
  // retaliation unless `onRetaliation`) — docs/mechanics/creature-abilities.md#formula.
  if (has(attacker, "spellOnHit") && damage > 0 && target.count > 0 && (!retaliation || param(attacker, "spellOnHit", "onRetaliation") === true)) {
    if (roll(b, num(attacker, "spellOnHit", "chance") / 100)) events.push(...castOnHit(state, b, attacker, target));
  }
  if (has(attacker, "binding") && target.count > 0 && target.boundBy !== attacker.id) {
    target.boundBy = attacker.id;
    events.push({ type: "abilityTriggered", unitId: attacker.id, ability: "binding", targetId: target.id });
  }
  return events;
}

// ---------------------------------------------------------------------------
// Death (docs/mechanics/creature-abilities.md#death-and-revival)

/**
 * A unit was wiped out: its bonds end, and a rebirth stack rises once per
 * battle — `percent` % of its starting count for sure (rounded down) and each
 * of the rest with a `percent` % roll, at full health.
 */
export function onUnitDied(state: GameState, b: BattleState, unit: BattleUnit): BattleEvent[] {
  releaseBonds(b, unit);
  delete unit.boundBy;
  if (!has(unit, "rebirth") || unit.reborn) return [];
  unit.reborn = true;
  const percent = num(unit, "rebirth", "percent");
  const n = unit.initialCount;
  const sure = Math.floor((n * percent) / 100);
  let rolled = 0;
  for (let i = 0; i < n - sure; i++) if (roll(b, percent / 100)) rolled++;
  const reborn = Math.min(n, sure + rolled);
  if (reborn === 0) return [];
  unit.count = reborn;
  unit.hp = maxHp(state, b, unit);
  return [
    { type: "abilityTriggered", unitId: unit.id, ability: "rebirth" },
    { type: "unitHealed", unitId: unit.id, hp: reborn * unit.hp, resurrected: reborn },
  ];
}

// ---------------------------------------------------------------------------
// Turn start (docs/mechanics/creature-abilities.md#turn-and-round-effects)

/** At the start of the unit's turn (our value): regeneration heals its top creature, never raising the dead. */
export function onTurnStart(state: GameState, b: BattleState, unit: BattleUnit): BattleEvent[] {
  if (!has(unit, "regeneration") || unit.count <= 0) return [];
  const full = unit.count * maxHp(state, b, unit);
  return restore(state, b, unit, REGENERATION_HP, full);
}

/**
 * Fear: when a living unit of the other side has it, the unit rolls once
 * (however many carriers) at the start of its turn and, on a hit, loses the
 * turn. Units with fear, fearless or undead units and war machines are not
 * affected and draw nothing. Pushes the event when it fires.
 */
export function losesTurnToFear(b: BattleState, unit: BattleUnit, events: BattleEvent[]): boolean {
  if (unit.machine !== null || has(unit, "fear") || has(unit, "fearless") || has(unit, "undead")) return false;
  const carriers = b.units.filter((u) => u.count > 0 && u.side !== unit.side && has(u, "fear"));
  if (carriers.length === 0) return false;
  const carrier = carriers.reduce((best, u) => (num(u, "fear", "chance") > num(best, "fear", "chance") ? u : best));
  if (!roll(b, num(carrier, "fear", "chance") / 100)) return false;
  events.push({ type: "abilityTriggered", unitId: carrier.id, ability: "fear", targetId: unit.id });
  return true;
}

// ---------------------------------------------------------------------------
// The enemy hero's mana (docs/mechanics/creature-abilities.md#coverage: manaDrain, manaChannel)

/** The hero leading a side of the battle, when it is on the map. */
function sideHero(state: GameState, b: BattleState, side: Side): Hero | undefined {
  const id = b.sides[side].heroId;
  return id === null ? undefined : state.heroes.find((h) => h.id === id);
}

/**
 * Round start: every living stack with manaDrain takes its `points` spell
 * points from the hero of the other side, never below 0 (our value). Nothing
 * happens without an enemy hero or with no mana left to take.
 */
export function drainMana(state: GameState, b: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (const u of b.units) {
    if (u.count <= 0 || !has(u, "manaDrain")) continue;
    const enemy = sideHero(state, b, (1 - u.side) as Side);
    const points = num(u, "manaDrain", "points");
    if (!enemy || points <= 0 || enemy.mana <= 0) continue;
    enemy.mana = Math.max(0, enemy.mana - points);
    events.push({ type: "abilityTriggered", unitId: u.id, ability: "manaDrain" });
  }
  return events;
}

/**
 * The hero of `casterSide` spent `cost` spell points on a cast: when a living
 * stack of the other side has manaChannel, that side's hero gains `percent` %
 * of the cost, rounded down — once however many carriers (the highest percent
 * counts). Nothing without a hero on the carriers' side.
 */
export function channelMana(state: GameState, b: BattleState, casterSide: Side, cost: number): BattleEvent[] {
  const side = (1 - casterSide) as Side;
  const carriers = b.units.filter((u) => u.count > 0 && u.side === side && has(u, "manaChannel"));
  const hero = sideHero(state, b, side);
  if (carriers.length === 0 || !hero) return [];
  const carrier = carriers.reduce((best, u) => (num(u, "manaChannel", "percent") > num(best, "manaChannel", "percent") ? u : best));
  const gain = Math.floor((cost * num(carrier, "manaChannel", "percent")) / 100);
  if (gain <= 0) return [];
  hero.mana += gain;
  return [{ type: "abilityTriggered", unitId: carrier.id, ability: "manaChannel" }];
}

// ---------------------------------------------------------------------------
// Revival (docs/mechanics/creature-abilities.md#death-and-revival)

/** Revivals the unit has left this battle ("unlimited" as the largest safe integer), 0 for a unit without the ability. */
export function revivesLeft(unit: BattleUnit): number {
  if (unit.revivesLeft !== undefined) return unit.revivesLeft;
  const casts = param(unit, "reviveAlly", "casts");
  if (typeof casts === "number") return casts;
  return casts === "unlimited" ? Number.MAX_SAFE_INTEGER : 0;
}

/**
 * Can `caster` revive `target` now: it has reviveAlly with casts left (the
 * `into` form is Stopped in the brief and never legal), the target is another
 * living-kind stack of its side below its starting health, neither summoned nor
 * a copy, and a dead target left a body and has its place free of stacks and
 * obstacles.
 */
export function canRevive(state: GameState, b: BattleState, caster: BattleUnit, target: BattleUnit): boolean {
  if (caster.count <= 0 || !has(caster, "reviveAlly") || param(caster, "reviveAlly", "into") !== undefined) return false;
  if (revivesLeft(caster) <= 0 || target === caster || target.side !== caster.side || !isLiving(target)) return false;
  if (target.summoned || target.cloneOf !== undefined) return false;
  if (stackHealth(state, b, target) >= target.initialCount * maxHp(state, b, target)) return false;
  return target.count > 0 || (!target.noCorpse && occupiedHexes(target).every((h) => emptyHex(b, h)));
}

/** Whether nothing stands or lies on the hex: no stack, no natural obstacle and none a spell laid. */
function emptyHex(b: BattleState, h: Hex): boolean {
  const i = hexIndex(b, h.x, h.y);
  return !unitOn(b, h) && !b.obstacles.includes(i) && !b.spellObstacles.some((o) => o.hex === i);
}

/** Every stack the unit can revive now, by id. Pure. */
export function reviveTargets(state: GameState, b: BattleState, caster: BattleUnit): BattleUnit[] {
  return b.units.filter((u) => canRevive(state, b, caster, u)).sort((p, q) => p.id - q.id);
}

/** What a revival of this target gives back: the health, and the fallen creatures that rise with it. Pure. */
export function reviveGain(state: GameState, b: BattleState, caster: BattleUnit, target: BattleUnit): { hp: number; count: number } {
  const [hp, before] = [maxHp(state, b, target), stackHealth(state, b, target)];
  const pool = Math.min(before + num(caster, "reviveAlly", "hpPerCreature") * caster.count, target.initialCount * hp);
  return pool <= before ? { hp: 0, count: 0 } : { hp: pool - before, count: Math.ceil(pool / hp) - target.count };
}

/**
 * The stack a revival named by this hex is for: the one that stands there, else of the fallen ones that lie there the
 * one it gives back the most AI value of, the lower id of equals; null when none of them can be revived. Pure.
 */
export function reviveTargetAt(state: GameState, b: BattleState, caster: BattleUnit, hex: Hex): BattleUnit | null {
  const here = reviveTargets(state, b, caster).filter((u) => occupiedHexes(u).some((h) => h.x === hex.x && h.y === hex.y));
  const worth = (u: BattleUnit) => (reviveGain(state, b, caster, u).hp / maxHp(state, b, u)) * stackAiValue(u.creature, u.path);
  return here.reduce<BattleUnit | null>((best, u) => (best === null || worth(u) > worth(best) ? u : best), null);
}

/**
 * Revives an allied stack: health `hpPerCreature` × the caster's count joins
 * the target's pool (dead members rise first), capped at its starting count.
 * Null when not legal. Reached through the battle action `reviveAlly`.
 */
export function reviveAlly(state: GameState, b: BattleState, casterId: number, targetId: number): BattleEvent[] | null {
  const caster = b.units.find((u) => u.id === casterId);
  const target = b.units.find((u) => u.id === targetId);
  if (!caster || !target || !canRevive(state, b, caster, target)) return null;
  const left = revivesLeft(caster);
  caster.revivesLeft = left === Number.MAX_SAFE_INTEGER ? left : left - 1;
  const { hp } = reviveGain(state, b, caster, target);
  if (target.count === 0) target.hp = 0;
  return [
    { type: "abilityTriggered", unitId: caster.id, ability: "reviveAlly", targetId: target.id },
    ...restore(state, b, target, hp, target.initialCount * maxHp(state, b, target)),
  ];
}
