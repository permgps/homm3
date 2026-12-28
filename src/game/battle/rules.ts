// Battle rules: queries over a BattleState and the actions that mutate it.
// Pure and deterministic: the RNG state lives inside BattleState. Creature
// abilities act through the hooks of ./abilities, called at fixed points.
import type { BattleState, BattleUnit, BonusType, GameState, Hex, Side } from "../core";
import { CREATURES } from "../content";
import { total, unitBonuses } from "../bonus";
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
import {
  abilityReach,
  abilityTerms,
  afterBlow,
  drainMana,
  blowsPerAttack,
  defenseUsed,
  extraMeleeTargets,
  extraShotTargets,
  ignoresWallPenalty,
  isShooter,
  losesTurnToFear,
  onTurnStart,
  onUnitDied,
  releaseBonds,
  retaliates,
  retaliationsOf,
  returnsAfterAttack,
  rollDeathBlow,
  shotsPerAction,
  spendRetaliation,
  stackHealth,
  wallBreakerAttacks,
} from "./abilities";
import { chooseAction } from "./ai";
import { canPassBanner, passBanner, settleBanner, unitFell, withoutBanners } from "./banner";
import { exitCheck, leaveBattle } from "./exit";
import { ballistaShots, canHeal, isAutoMachine, machineBaseDamage, rollArtilleryDouble, suppliedByCart, tentHeal } from "./machines";
import { catapultShot, siegeBlocks, siegeTargetKind, siegeTargetStanding, towerVolley, volleyDue, wallBreakerThrow, wallShotFactor } from "./siege";
import type { BattleAction, BattleEvent } from "./events";
import { hexDistance, hexIndex, hexNeighbors, hexesAdjacent, inField, occupiedHexes, unitCentreX2, unitDistance } from "./hex";
import { luckOf, moraleOf } from "./morale";
import { enterCosts, reliefPercents } from "./relief";
import { roll, rollDamage } from "./rng";
import { standingAt, strikeStance } from "./stance";
import { battleSteps } from "./steps";
import { performStrike, strikeLegal, type StrikeRefusal } from "./strikes";
import { surroundCount, surroundPercent } from "./surround";
import {
  attacksNearest,
  blockedBySpell,
  castRefusal,
  castSpell,
  endAttackControl,
  freeOnAttack,
  mayShoot,
  onUnitDamaged,
  onUnitKilled,
  ownerSide,
  reflectMelee,
  skipsTurn,
  spellsAtBattleEnd,
  spellsAtRoundStart,
  strikeControl,
  walk,
} from "./spells";
import { enemyZone, inZone } from "./zones";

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

/**
 * Inside the field, no obstacle (natural, or a blocking spell obstacle), no
 * standing wall part closed to `self` (a siege: segments, and the intact gate
 * for everyone but the defenders) and no living unit other than `self`.
 */
function isFree(b: BattleState, x: number, y: number, self?: BattleUnit): boolean {
  if (!inField(b, x, y) || b.obstacles.includes(hexIndex(b, x, y)) || blockedBySpell(b, x, y)) return false;
  if (siegeBlocks(b, hexIndex(b, x, y), self)) return false;
  const u = unitAt(b, x, y);
  return !u || u === self;
}

/** The hexes the unit would occupy with its head on `head` (same size and facing). */
export function footprintAt(unit: BattleUnit, head: Hex): Hex[] {
  return occupiedHexes({ x: head.x, y: head.y, size: unit.size, facing: unit.facing });
}

/** Can the unit stand with its head on `head`: every hex it would occupy inside the field and free? */
function fits(b: BattleState, unit: BattleUnit, head: Hex): boolean {
  return footprintAt(unit, head).every((h) => isFree(b, h.x, h.y, unit));
}

/**
 * Head positions the unit can walk to this turn: index → previous index (for
 * paths). A step moves the head to a neighbouring hex; every position on the
 * way must fit the whole unit, and every step costs the points of the hex the
 * head enters (relief, enterCosts); the way kept is the cheapest. A step that
 * costs more than the unit's steps is still possible as its whole move. The way
 * ends where it enters an enemy's zone, and from inside a zone it is one step.
 * docs/mechanics/battle-zones.md#formula, docs/mechanics/two-hex-creatures.md#formula, docs/mechanics/battle-relief.md#formula
 */
export function reachable(state: GameState, b: BattleState, unit: BattleUnit): Map<number, number> {
  return reachWith(state, b, unit, enemyZone(b, unit));
}

/**
 * The search behind `reachable` with the given hexes as the enemy's zone (none: how far the steps alone lead). `taken`,
 * when given, gets the positions inside the field that lie within the steps, where the unit does not fit.
 */
export function reachWith(state: GameState, b: BattleState, unit: BattleUnit, zone: ReadonlySet<number>, taken?: Map<number, number>): Map<number, number> {
  // War machines never move (docs/mechanics/war-machines.md#what-we-adopt).
  if (unit.machine !== null) return new Map();
  const steps = battleSteps(state, b, unit);
  const held = inZone(b, unit, unit, zone);
  const limit = held ? Math.min(1, steps) : steps;
  const isTaken = (head: Hex) => !fits(b, unit, head) && footprintAt(unit, head).every((h) => inField(b, h.x, h.y));
  const byAbility = abilityReach(b, unit, limit, (head) => fits(b, unit, head));
  if (byAbility) {
    if (taken) for (const [i, from] of abilityReach(b, unit, limit, isTaken) ?? []) taken.set(i, from);
    return byAbility;
  }
  const start = hexIndex(b, unit.x, unit.y);
  const cost = enterCosts(b, unit);
  const prev = new Map<number, number>([[start, -1]]);
  const spent = new Map<number, number>([[start, 0]]);
  // The hexes by the points spent to reach them; a hex is left in an earlier list when a cheaper way to it is found.
  const byPoints: Hex[][] = [[{ x: unit.x, y: unit.y }]];
  for (let points = 0; points < limit; points++) {
    for (const h of byPoints[points] ?? []) {
      const from = hexIndex(b, h.x, h.y);
      if (spent.get(from) !== points || (points > 0 && inZone(b, unit, h, zone))) continue;
      for (const n of hexNeighbors(b, h)) {
        const i = hexIndex(b, n.x, n.y);
        const total = points + (points === 0 ? Math.min(cost(n), steps) : cost(n));
        if (total > steps || total >= (spent.get(i) ?? Infinity)) continue;
        if (!fits(b, unit, n)) {
          if (taken && isTaken(n)) taken.set(i, from);
          continue;
        }
        spent.set(i, total);
        prev.set(i, from);
        (byPoints[total] ??= []).push(n);
      }
    }
  }
  prev.delete(start);
  return prev;
}

/** The hexes of the way to `to` in the order they are entered, the start left out; `reach` is what `reachable` gave. */
export function pathTo(b: BattleState, unit: BattleUnit, reach: Map<number, number>, to: Hex): Hex[] {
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

/** Why a unit that shoots cannot do it now, the first of the true reasons in the order of StrikeRefusal; null when it can. */
export function shotRefusal(b: BattleState, unit: BattleUnit): StrikeRefusal | null {
  if (!mayShoot(unit)) return "controlled";
  // The ballista shoots also with enemies next to it, and its bolts never run out (docs/mechanics/war-machines.md#what-we-adopt).
  if (unit.machine !== null) return null;
  if (unit.shots <= 0) return "noShots";
  return hasAdjacentEnemy(b, unit) ? "enemyNear" : null;
}

export function canShoot(b: BattleState, unit: BattleUnit): boolean {
  return unit.count > 0 && isShooter(unit) && shotRefusal(b, unit) === null;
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

/** Absorbs floating-point noise before rounding down (damage is a product of small decimals). */
const EPSILON = 1e-9;

/** Defense of a stack, with the Defend bonus (rounded down) while it is defending. */
function effectiveDefense(state: GameState, b: BattleState, unit: BattleUnit): number {
  const d = stat(state, b, unit, "defense");
  return unit.defending ? d + Math.floor(d * DEFEND_BONUS + EPSILON) : d;
}

/** The situation of one strike beyond its range and luck: a retaliation, a fired death blow, the hexes charged. */
export interface StrikeMods {
  retaliation?: boolean;
  deathBlow?: boolean;
  /** The hexes charged; without it, the run-up from the attacker's place to `from`. */
  charge?: number;
  /** The hex (the attacker's head) a planned strike is made from; without it, where the attacker stands. */
  from?: Hex;
  /** A factor on the whole strike (a freed blind unit's retaliation); 1 by default. */
  factor?: number;
  /** An Artillery double: the ballista's base damage counts twice, added like a lucky strike (war-machines.md). */
  double?: boolean;
  /** A blow at an extra target (breath, all around), which does not turn to the attacker as the main one does. */
  secondary?: boolean;
}

/** A named cause of a changed damage, with its whole percent; the forecast of a strike shows a line for each. */
export interface StrikeTerm {
  kind: "surround" | "relief" | "banner";
  percent: number;
  /** Of `relief`: its kind (a BATTLE_RELIEF key). */
  id?: string;
}

/** The terms the damage takes its percents from: the surround and the relief factors, those of 0 % left out. */
function damageTerms(b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex, mods: StrikeMods): StrikeTerm[] {
  const surround = surroundPercent(surroundCount(b, attacker, target, ranged, mods.retaliation));
  const stance = standFor(attacker, target, ranged, from, mods);
  const relief = reliefPercents(b, stance.attacker, stance.target, ranged).map(({ id, percent }): StrikeTerm => ({ kind: "relief", percent, id }));
  return surround > 0 ? [{ kind: "surround", percent: surround }, ...relief] : relief;
}

/**
 * What the banners of both sides together make of the strike: the change of its mean damage against the same strike
 * without any banner, in whole percents (a half goes away from zero). docs/mechanics/battle-banner.md#formula
 */
function bannerPercent(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex, mods: StrikeMods): number {
  const plain = withoutBanners(b);
  if (plain === b) return 0;
  const sum = (battle: BattleState): number => {
    const [lo, hi] = damageRange(state, battle, attacker, target, ranged, false, { ...mods, from });
    return lo + hi;
  };
  const without = sum(plain);
  const change = ((sum(b) - without) * 100) / without;
  return Math.sign(change) * Math.round(Math.abs(change));
}

/** Attacker and target where the strike finds them: turned to each other in melee (./stance), as they stand for a shot and an extra target. */
function standFor(attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex, mods: StrikeMods): { attacker: BattleUnit; target: BattleUnit } {
  return ranged || mods.secondary ? { attacker: standingAt(attacker, from), target } : strikeStance(attacker, target, from);
}

/**
 * The named terms of a strike made from the hex `from` (the attacker's head),
 * without those of 0 %. damageRange takes their percents from the same place, so what
 * is shown and what is dealt cannot differ. `surround` joins the sum of increasers
 * and does not depend on where around the target the attacker stands; each
 * `relief` term, one for the attacker's hex and one for the target's, is a factor.
 * A melee strike reads the relief under the head as the blow finds it, after the
 * target has turned to the attacker (./stance). `banner` only names what the damage has through its attack and defense.
 * docs/mechanics/surround.md#formula, docs/mechanics/battle-relief.md#formula, docs/mechanics/battle-banner.md#formula
 */
export function strikeTerms(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex, mods: StrikeMods = {}): StrikeTerm[] {
  const terms = damageTerms(b, attacker, target, ranged, from, mods);
  const percent = bannerPercent(state, b, attacker, target, ranged, from, mods);
  return percent === 0 ? terms : [...terms, { kind: "banner", percent }];
}

/** The battle with the given units standing where the given copies stand (itself when they already do): bonuses are read there. */
function withPlaces(b: BattleState, ...placed: BattleUnit[]): BattleState {
  const differs = (u: BattleUnit, p: BattleUnit) => u.id === p.id && (u.x !== p.x || u.y !== p.y || u.facing !== p.facing);
  const moved = placed.filter((p) => b.units.some((u) => differs(u, p)));
  if (moved.length === 0) return b;
  const at = new Map(moved.map((p) => [p.id, p]));
  return {
    ...b,
    units: b.units.map((u) => {
      const p = at.get(u.id);
      return p ? { ...u, x: p.x, y: p.y, facing: p.facing } : u;
    }),
  };
}

/**
 * Damage bounds of one strike (before the random roll):
 * base × (1 + attack bonus + luck + ability increasers + surround) × (1 − defense reduction)
 * × Π(1 − ability reducers) × penalties × relief, rounded down. A lucky strike adds +100 %
 * of the base damage to the increasers; abilities may ignore part of the
 * target's defense and lift the shooter penalties (./abilities abilityTerms).
 * The strike is computed at the hex it is made from (`mods.from`), in melee with
 * both units turned to each other (./stance), and every bonus is read there.
 * docs/mechanics/core-numbers.md#damage-formula, docs/mechanics/morale-luck.md#formula,
 * docs/mechanics/creature-abilities.md#damage-terms, docs/mechanics/surround.md#formula,
 * docs/mechanics/battle-relief.md#formula
 */
export function damageRange(
  state: GameState,
  battle: BattleState,
  striker: BattleUnit,
  aim: BattleUnit,
  ranged: boolean,
  lucky = false,
  mods: StrikeMods = {},
): [number, number] {
  const from = mods.from ?? striker;
  const { attacker, target } = standFor(striker, aim, ranged, from, mods);
  const b = withPlaces(battle, attacker, target);
  // A war machine's base damage comes from its rule (the ballista's scales with its hero's attack).
  const [minDamage, maxDamage] = attacker.machine !== null ? machineBaseDamage(state, b, attacker) : [CREATURES[attacker.creature].minDamage, CREATURES[attacker.creature].maxDamage];
  const ab = unitBonuses(state, b, attacker.id);
  const tb = unitBonuses(state, b, target.id);
  const terms = abilityTerms(attacker, target, {
    ranged,
    retaliation: mods.retaliation ?? false,
    deathBlow: mods.deathBlow ?? false,
    charge: mods.charge ?? hexDistance(striker, from),
  });
  // Spell terms (docs/mechanics/battle-spells.md#bonus-types-proposed-by-the-spell-briefs): attack only in
  // melee or only at range; a frenzied unit turns its defense into attack and defends with 0; defense below
  // zero counts as 0.
  let attack = total(ab, "attack") + total(ab, ranged ? "rangedAttack" : "meleeAttack");
  const frenzy = total(ab, "defenseToAttackPercent");
  if (frenzy > 0) attack += Math.floor((Math.max(0, effectiveDefense(state, b, attacker)) * frenzy) / 100 + EPSILON);
  const defense = total(tb, "defenseToAttackPercent") > 0 ? 0 : Math.max(0, effectiveDefense(state, b, target));
  const diff = attack - defenseUsed(defense, terms.defenseIgnoredPercent);
  // The hero's Archery (ranged) or Offense (melee) percent is one more increaser; its Armorer percent on the
  // target is a reducer (docs/mechanics/battle-heroes.md#battle-skills).
  const skill = total(ab, ranged ? "rangedDamagePercent" : "meleeDamagePercent") / 100;
  const named = damageTerms(b, attacker, target, ranged, attacker, mods);
  const increase =
    (diff >= 0 ? Math.min(ATTACK_BONUS_CAP, diff * ATTACK_BONUS_PER_POINT) : 0) +
    (lucky ? LUCK_DAMAGE_INCREASER : 0) +
    (mods.double ? LUCK_DAMAGE_INCREASER : 0) +
    terms.increase +
    skill +
    named.reduce((sum, t) => sum + (t.kind === "surround" ? t.percent : 0), 0) / 100;
  const reduce = diff < 0 ? Math.min(DEFENSE_REDUCTION_CAP, -diff * DEFENSE_REDUCTION_PER_POINT) : 0;
  let mult = (1 + increase) * (1 - reduce);
  for (const r of terms.reducers) mult *= 1 - r;
  mult *= 1 - total(tb, "damageReductionPercent") / 100;
  // A spell shield against this kind of strike is a reducer of its own.
  mult *= 1 - total(tb, "strikeDamageReductionPercent", ranged ? "ranged" : "melee") / 100;
  const control = strikeControl(attacker, ranged);
  if (!ranged && control.melee !== null) mult *= control.melee;
  else if (!ranged && isShooter(attacker) && terms.meleePenalty) mult *= SHOOTER_MELEE_FACTOR;
  if (ranged && terms.rangePenalty && hexDistance(attacker, target) > LONG_SHOT_DISTANCE) mult *= LONG_SHOT_FACTOR;
  // A shot across a standing town wall (docs/mechanics/siege.md#formula); noObstaclePenalty lifts it.
  if (ranged && !ignoresWallPenalty(attacker)) mult *= wallShotFactor(b, attacker, target);
  // The relief under the attacker and under the target (docs/mechanics/battle-relief.md#formula).
  for (const t of named) if (t.kind === "relief") mult *= 1 + t.percent / 100;
  mult *= control.factor * (mods.factor ?? 1);
  // A fixed damage roll (curse-like at the low end, bless-like at the high end), never below 1 per creature.
  const fixed = ab.find((x) => x.type === "damageRoll" && (x.subtype === "min" || x.subtype === "max"));
  if (fixed) {
    const end = fixed.subtype === "min" ? minDamage : maxDamage;
    const perCreature = Math.max(1, end + total(ab, "damageRoll", fixed.subtype));
    const d = Math.max(1, Math.floor(attacker.count * perCreature * mult + EPSILON));
    return [d, d];
  }
  const lo = Math.max(1, Math.floor(attacker.count * minDamage * mult + EPSILON));
  const hi = Math.max(lo, Math.floor(attacker.count * maxDamage * mult + EPSILON));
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

/** War machines act after every creature, in this order; the ammo cart never takes a turn (docs/mechanics/war-machines.md#what-we-adopt). */
const MACHINE_TURN_ORDER: Record<string, number> = { catapult: 0, ballista: 1, firstAidTent: 2 };

/** The units that take turns in speed order: creatures by speed (ties: attacker first, lower id), then the war machines. */
function speedOrder(state: GameState, b: BattleState, units: BattleUnit[]): BattleUnit[] {
  const acting = units.filter((u) => u.machine === null || u.machine in MACHINE_TURN_ORDER);
  const speed = new Map(acting.map((u) => [u.id, u.machine === null ? stat(state, b, u, "speed") : -1]));
  const machineRank = (u: BattleUnit) => (u.machine === null ? 0 : MACHINE_TURN_ORDER[u.machine]);
  return acting.sort((x, y) => speed.get(y.id)! - speed.get(x.id)! || machineRank(x) - machineRank(y) || x.side - y.side || x.id - y.id);
}

export function startRound(state: GameState, b: BattleState, events: BattleEvent[]): void {
  b.round++;
  // Round-counted effects and spell obstacles run down at the start of every round from the second
  // (docs/mechanics/bonus-system.md#durations); the hero-cast flags reset (./spells).
  const ended: BattleEvent[] = [];
  spellsAtRoundStart(b, ended);
  for (const u of b.units) {
    u.retaliationsLeft = retaliationsOf(u.creature) + (u.count > 0 ? stat(state, b, u, "retaliationsPerRound") : 0);
    u.waited = false;
    u.goodMoraleUsed = false;
  }
  b.queue = speedOrder(state, b, alive(b)).map((u) => u.id);
  b.waitQueue = [];
  events.push({ type: "roundStarted", round: b.round }, ...ended);
  // Mana drainers take their points from the enemy hero every round (./abilities).
  events.push(...drainMana(state, b));
}

/**
 * A siege's tower volley (./siege): the towers shoot when the round's order
 * first reaches a defender unit, before that unit acts. Fires it when `unit`,
 * the unit the order reaches now, is due (volleyDue); returns whether the
 * volley ended the battle. Mutates.
 */
export function volleyBeforeTurn(state: GameState, b: BattleState, unit: BattleUnit, events: BattleEvent[]): boolean {
  if (unit.count <= 0 || !volleyDue(b, unit)) return false;
  events.push(...towerVolley(state, b));
  return checkEnd(b, events);
}

/**
 * Activates the next unit. At the start of its turn in the round (not again
 * after waiting) its turn-start abilities act, then a unit with negative morale
 * rolls and, frozen, loses the turn; then fear may take the turn.
 * docs/mechanics/morale-luck.md#formula, docs/mechanics/creature-abilities.md#turn-and-round-effects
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
    if (fromQueue && volleyBeforeTurn(state, b, u, events)) return;
    if (fromQueue) {
      events.push(...onTurnStart(state, b, u));
      const morale = moraleOf(state, b, u);
      if (morale < 0 && roll(b, MORALE_CHANCE[morale] ?? 0)) {
        events.push({ type: "moraleTriggered", unitId: id, good: false });
        continue;
      }
      if (losesTurnToFear(b, u, events)) continue;
    }
    // Spell control: a blind-like unit loses its turn; a berserk-like one attacks on its own (./spells).
    if (skipsTurn(u)) continue;
    if (attacksNearest(u)) {
      b.activeId = id;
      events.push({ type: "turnStarted", unitId: id });
      berserkTurn(state, b, u, events);
      if (checkEnd(b, events)) return;
      continue;
    }
    b.activeId = id;
    events.push({ type: "turnStarted", unitId: id });
    // An uncontrolled war machine is played by the core: the battle AI's action, through the same legality test.
    if (isAutoMachine(state, b, u)) events.push(...applyAction(state, b, chooseAction(state, b)));
    return;
  }
}

/**
 * A berserk-like unit's turn: it shoots the nearest unit of either side when it
 * can shoot with no unit next to it, else it attacks the nearest unit it can
 * reach (ties: the lower id; from the nearest attack hex); the effect then
 * ends. If it can reach nobody it waits. docs/mechanics/battle-spells.md#control
 */
function berserkTurn(state: GameState, b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  const others = alive(b)
    .filter((u) => u.id !== unit.id)
    .sort((p, q) => unitDistance(unit, p) - unitDistance(unit, q) || p.id - q.id);
  if (others.length === 0) return;
  if (isShooter(unit) && unit.shots > 0 && mayShoot(unit) && !others.some((u) => unitsAdjacent(u, unit))) {
    events.push(...rangedAttack(state, b, unit, others[0]));
    endAttackControl(b, unit, events);
    return;
  }
  const reach = reachable(state, b, unit);
  for (const target of others) {
    const hexes = attackHexes(state, b, unit, target, reach).sort(
      (p, q) => hexDistance(unit, p) - hexDistance(unit, q) || hexIndex(b, p.x, p.y) - hexIndex(b, q.x, q.y),
    );
    if (hexes.length === 0) continue;
    attackFrom(state, b, unit, target, hexes[0], events);
    endAttackControl(b, unit, events);
    return;
  }
}

/** The next `n` units to act, starting with the active one (rounds wrap). */
export function turnOrder(state: GameState, b: BattleState, n: number): BattleUnit[] {
  if (b.winner !== null) return [];
  // Before round 1 (tactics phase) nobody is active yet: the first round's order.
  if (b.phase === "tactics") return speedOrder(state, b, alive(b)).slice(0, n);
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
  // What spells left on the field goes before control returns (summons, copies, temporary raises).
  spellsAtBattleEnd(b);
  events.push({ type: "battleEnded", winner });
}

/**
 * The battle ends when the living creature stacks belong to one side (a
 * hypnotized unit still belongs to its own); war machines do not fight on alone
 * (docs/mechanics/war-machines.md#edge-cases).
 */
function checkEnd(b: BattleState, events: BattleEvent[]): boolean {
  const sides = new Set(alive(b).filter((u) => u.machine === null).map((u) => ownerSide(u)));
  if (sides.size === 2) return false;
  finish(b, sides.has(0) ? 0 : 1, events);
  return true;
}

// ---------------------------------------------------------------------------
// Actions

/** One strike's outcome: its events and the damage dealt. */
interface StrikeOutcome {
  events: BattleEvent[];
  damage: number;
}

/**
 * One strike: luck (a main strike only), the death blow, the damage roll. A
 * secondary strike (an area or extra target of the same blow) rolls neither
 * luck nor a death blow.
 */
function strike(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  ranged: boolean,
  retaliation: boolean,
  charge: number,
  secondary: boolean,
  factor = 1,
): StrikeOutcome {
  const events: BattleEvent[] = [];
  // Luck is rolled before the damage (docs/mechanics/morale-luck.md#formula).
  const lucky = !secondary && roll(b, LUCK_CHANCE[luckOf(state, b, attacker)] ?? 0);
  if (lucky) events.push({ type: "luckTriggered", unitId: attacker.id, good: true });
  const deathBlow = !secondary && rollDeathBlow(b, attacker, target, events);
  const double = attacker.machine === "ballista" && rollArtilleryDouble(state, b, attacker);
  const surround = surroundCount(b, attacker, target, ranged, retaliation);
  const [lo, hi] = damageRange(state, b, attacker, target, ranged, lucky, { retaliation, deathBlow, charge, factor, double, secondary });
  const damage = rollDamage(b, lo, hi, attacker, target);
  // A copy vanishes at the first damage (./spells).
  if (target.cloneOf !== undefined) {
    events.push({ type: "strike", attackerId: attacker.id, targetId: target.id, damage, killed: target.count, ranged, retaliation, surround });
    onUnitDamaged(b, target, events);
    return { events, damage };
  }
  const hp = stat(state, b, target, "hp");
  const before = target.count;
  const total = Math.max(0, (target.count - 1) * hp + target.hp - damage);
  target.count = Math.ceil(total / hp);
  target.hp = target.count > 0 ? total - (target.count - 1) * hp : 0;
  events.push({ type: "strike", attackerId: attacker.id, targetId: target.id, damage, killed: before - target.count, ranged, retaliation, surround });
  if (target.count === 0) events.push(...unitFell(b, target));
  return { events, damage };
}

/** One blow on one unit: the strike, then the on-hit effects, then a wiped-out target's death abilities. */
function hit(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  target: BattleUnit,
  ranged: boolean,
  retaliation: boolean,
  charge = 0,
  secondary = false,
  factor = 1,
): BattleEvent[] {
  const healthBefore = stackHealth(state, b, target);
  const copy = target.cloneOf !== undefined;
  const { events, damage } = strike(state, b, attacker, target, ranged, retaliation, charge, secondary, factor);
  if (copy) return events;
  const died = target.count === 0;
  events.push(...afterBlow(state, b, attacker, target, damage, healthBefore, retaliation));
  if (died) events.push(...onUnitDied(state, b, target), ...onUnitKilled(b, target));
  // Melee damage on a fire-shielded unit strikes back (./spells).
  if (!ranged) events.push(...reflectMelee(state, b, attacker, target, damage, healthBefore));
  return events;
}

/**
 * A melee attack: each blow hits the target and the extra units the attacker's
 * abilities reach; after the first blow the target may retaliate; a second blow
 * follows only while both stand. docs/mechanics/creature-abilities.md#attack-sequence-and-retaliation
 */
function meleeAttack(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, charge: number, approachX2: number): BattleEvent[] {
  const events: BattleEvent[] = [];
  // The first attack frees a blind-like target; its retaliation deals the effect's share (0: none).
  const freed = freeOnAttack(b, target, events);
  const blows = blowsPerAttack(attacker);
  for (let blow = 0; blow < blows && attacker.count > 0 && target.count > 0; blow++) {
    const others = extraMeleeTargets(b, attacker, target, approachX2);
    events.push(...hit(state, b, attacker, target, false, false, charge));
    for (const o of others) if (o.count > 0) events.push(...hit(state, b, attacker, o, false, false, charge, true));
    if (blow === 0 && attacker.count > 0 && freed !== 0 && retaliates(attacker, target)) {
      spendRetaliation(target);
      events.push(...hit(state, b, target, attacker, false, true, 0, false, freed ?? 1));
    }
  }
  return events;
}

/**
 * A ranged action: one shot, or two for a double shooter (the ballista: by its
 * Artillery level), each hitting the area around the target and spending
 * ammunition — never the ballista's, and none while the side's ammo cart stands.
 */
export function rangedAttack(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit): BattleEvent[] {
  const events: BattleEvent[] = [];
  freeOnAttack(b, target, events);
  const ballista = attacker.machine === "ballista";
  const shots = ballista ? ballistaShots(state, b, attacker) : shotsPerAction(attacker);
  for (let n = 0; n < shots && attacker.count > 0 && attacker.shots > 0 && target.count > 0; n++) {
    if (!ballista && !suppliedByCart(b, ownerSide(attacker))) attacker.shots--;
    const others = extraShotTargets(b, attacker, target);
    events.push(...hit(state, b, attacker, target, true, false));
    for (const o of others) if (o.count > 0) events.push(...hit(state, b, attacker, o, true, false, 0, true));
  }
  return events;
}

// ---------------------------------------------------------------------------
// Tactics phase (docs/mechanics/battle-heroes.md#what-we-adopt)

/** The side that places its stacks in the tactics phase (the greater tacticsColumns), or null when no side has the right. */
export function tacticsSide(b: BattleState): Side | null {
  const [a, d] = [b.sides[0].tacticsColumns, b.sides[1].tacticsColumns];
  return a > d ? 0 : d > a ? 1 : null;
}

/**
 * Can the tactics side put `unit` with its head on `to`: a living creature
 * stack (not a war machine) of that side, every hex it would occupy inside the
 * side's first tacticsColumns columns from its own edge (side 0: x <
 * columns; side 1: x ≥ width − columns) and free of units and obstacles.
 */
function tacticsMoveLegal(b: BattleState, unitId: number, to: Hex): boolean {
  const side = tacticsSide(b);
  const unit = b.units.find((u) => u.id === unitId);
  if (side === null || !unit || unit.count <= 0 || unit.side !== side || unit.machine !== null || !to) return false;
  const columns = b.sides[side].tacticsColumns;
  const inStrip = (x: number) => (side === 0 ? x < columns : x >= b.width - columns);
  return footprintAt(unit, to).every((h) => inStrip(h.x) && isFree(b, h.x, h.y, unit));
}

/** True if the action is legal for the active unit (in the tactics phase: for the tactics side). */
export function isLegal(state: GameState, b: BattleState, action: BattleAction): boolean {
  if (b.winner !== null) return false;
  // In the tactics phase only placing, handing the banner over and ending it are possible; afterwards the first and the last are not.
  if (b.phase === "tactics") {
    if (action.type === "endTactics") return tacticsSide(b) !== null;
    if (action.type === "tacticsMove") return tacticsMoveLegal(b, action.unitId, action.to);
    const side = tacticsSide(b);
    return action.type === "passBanner" && side !== null && canPassBanner(b, side, action.unitId);
  }
  if (action.type === "tacticsMove" || action.type === "endTactics") return false;
  const unit = activeUnit(b);
  switch (action.type) {
    case "wait":
      return !unit.waited;
    case "defend":
      return true;
    case "move":
      return !!action.to && reachable(state, b, unit).has(hexIndex(b, action.to.x, action.to.y));
    case "shoot":
    case "attack":
      return strikeLegal(state, b, unit, action);
    case "cast":
    case "creatureCast":
      return castRefusal(state, b, action) === null;
    case "passBanner":
      return canPassBanner(b, unit.side, action.unitId);
    case "retreat":
    case "surrender":
      return exitCheck(state, b, ownerSide(unit), action.type).ok;
    case "heal":
      return canHeal(state, b, unit, b.units.find((u) => u.id === action.targetId));
    case "catapultShot": {
      // The catapult shoots any standing target; a wall-breaker creature throws at a standing wall segment instead of shooting.
      const siege = b.siege;
      const kind = siege ? siegeTargetKind(siege, action.segment) : null;
      if (!siege || kind === null || !siegeTargetStanding(siege, action.segment)) return false;
      if (unit.machine === "catapult") return true;
      return kind === "wall" && wallBreakerAttacks(unit) > 0 && ownerSide(unit) === 0 && canShoot(b, unit);
    }
  }
}

/** Why the action is refused, or null when it is legal: a cast (a hero's or a creature's) names its reason ("invalid" for an unknown spell id), any other action "illegal". */
export function actionRefusal(state: GameState, b: BattleState, action: BattleAction): "invalid" | "illegal" | null {
  // A catapult target id that is no wall segment, gate or tower of this battle is refused before any rule check.
  if (action.type === "catapultShot" && (!b.siege || siegeTargetKind(b.siege, action.segment) === null)) return "invalid";
  if (b.phase === "tactics") return isLegal(state, b, action) ? null : "illegal";
  if ((action.type === "cast" || action.type === "creatureCast") && b.winner === null) return castRefusal(state, b, action) === "invalid" ? "invalid" : isLegal(state, b, action) ? null : "illegal";
  return isLegal(state, b, action) ? null : "illegal";
}

/**
 * The unit moves along `path` (spell obstacles act on the way, ./spells walk);
 * true when the walk was cut short (stopped or killed): the action ends there.
 */
function moveAlong(state: GameState, b: BattleState, unit: BattleUnit, path: Hex[], events: BattleEvent[]): boolean {
  if (path.length === 0) return false;
  const w = walk(state, b, unit, path);
  unit.x = path[w.end].x;
  unit.y = path[w.end].y;
  releaseBonds(b, unit);
  events.push({ type: "unitMoved", unitId: unit.id, path: path.slice(0, w.end + 1) }, ...w.events);
  return w.halted;
}

/**
 * A melee attack from the head hex `from`: the walk there, the turn toward the
 * target, the blows, and the return of a strike-and-return unit. True when
 * the walk was cut short (no attack follows).
 */
export function attackFrom(state: GameState, b: BattleState, unit: BattleUnit, target: BattleUnit, from: Hex, events: BattleEvent[]): boolean {
  const start = { x: unit.x, y: unit.y };
  const approachX2 = unitCentreX2(unit);
  if (from.x !== unit.x || from.y !== unit.y) {
    if (moveAlong(state, b, unit, pathTo(b, unit, reachable(state, b, unit), from), events)) return true;
  }
  // A target behind the attacker, or an attacker behind the target, turns the unit around.
  const stance = strikeStance(unit, target);
  Object.assign(unit, { x: stance.attacker.x, y: stance.attacker.y, facing: stance.attacker.facing });
  Object.assign(target, { x: stance.target.x, y: stance.target.y, facing: stance.target.facing });
  events.push(...meleeAttack(state, b, unit, target, hexDistance(start, from), approachX2));
  // Strike and return: back to the start hex if it is still free (else it stays).
  if (unit.count > 0 && returnsAfterAttack(unit) && (unit.x !== start.x || unit.y !== start.y) && fits(b, unit, start)) {
    unit.x = start.x;
    unit.y = start.y;
    releaseBonds(b, unit);
    events.push({ type: "unitMoved", unitId: unit.id, path: [start] });
  }
  return false;
}

/** Performs the active unit's action and advances to the next turn. */
export function applyAction(state: GameState, b: BattleState, action: BattleAction): BattleEvent[] {
  if (!isLegal(state, b, action)) return [];
  const events: BattleEvent[] = [];
  // Tactics phase: a placement moves the stack without a walk; the end starts round 1.
  if (action.type === "tacticsMove") {
    const placed = getUnit(b, action.unitId);
    placed.x = action.to.x;
    placed.y = action.to.y;
    events.push({ type: "unitMoved", unitId: placed.id, path: [{ x: action.to.x, y: action.to.y }] });
    return events;
  }
  if (action.type === "endTactics") {
    b.phase = "fight";
    events.push({ type: "tacticsEnded" });
    startRound(state, b, events);
    nextTurn(state, b, events);
    return events;
  }
  // Handing the banner over takes no turn; any other action the side chooses ends the time for it, but not the turn of a
  // machine that acts by itself (docs/mechanics/battle-banner.md#edge-cases).
  if (action.type === "passBanner") return passBanner(b, b.phase === "tactics" ? tacticsSide(b)! : activeUnit(b).side, action.unitId);
  const unit = activeUnit(b);
  if (!isAutoMachine(state, b, unit)) settleBanner(b, unit.side);
  let halted = false;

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
    case "cast": {
      // The hero's spell: the active unit keeps its turn unless the cast took it out of play (./spells).
      events.push(...castSpell(state, b, action));
      if (checkEnd(b, events)) return events;
      if (unit.count <= 0 || !b.units.includes(unit) || skipsTurn(unit) || attacksNearest(unit)) nextTurn(state, b, events);
      return events;
    }
    case "creatureCast": {
      // A creature's spell is its action: one cast spent, the turn ends (docs/mechanics/creature-abilities.md#formula).
      events.push(...castSpell(state, b, action));
      if (checkEnd(b, events)) return events;
      nextTurn(state, b, events);
      return events;
    }
    case "move": {
      halted = moveAlong(state, b, unit, pathTo(b, unit, reachable(state, b, unit), action.to), events);
      break;
    }
    case "shoot":
    case "attack":
      halted = performStrike(state, b, unit, action, events);
      break;
    case "retreat":
    case "surrender": {
      // The side leaves in this one action; the other side wins (./exit).
      const side = ownerSide(unit);
      events.push(...leaveBattle(state, b, side, action.type));
      finish(b, side === 0 ? 1 : 0, events);
      return events;
    }
    case "heal":
      events.push(...tentHeal(state, b, unit, getUnit(b, action.targetId)));
      break;
    case "catapultShot":
      events.push(...(unit.machine === "catapult" ? catapultShot(state, b, unit, action.segment) : wallBreakerThrow(b, action.segment, wallBreakerAttacks(unit))));
      break;
  }

  if (checkEnd(b, events)) return events;
  // A walk stopped by a spell obstacle ends the turn with no extra action (docs/mechanics/battle-spells.md#obstacles).
  if (halted) {
    nextTurn(state, b, events);
    return events;
  }
  // Good morale: one more action right after this one, once per round (docs/mechanics/morale-luck.md#formula).
  if (unit.count > 0 && !unit.goodMoraleUsed) {
    const morale = moraleOf(state, b, unit);
    if (morale > 0 && roll(b, MORALE_CHANCE[morale] ?? 0)) {
      unit.goodMoraleUsed = true;
      events.push({ type: "moraleTriggered", unitId: unit.id, good: true }, { type: "turnStarted", unitId: unit.id });
      return events;
    }
  }
  nextTurn(state, b, events);
  return events;
}
