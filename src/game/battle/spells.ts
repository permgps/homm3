// Battle spells: the hero's cast and a creature's cast (legality and effects),
// the spell a creature casts on a hit, spell effects on units, spell obstacles, summoned and copied stacks, and the battle-end
// clean-up of what spells left. The only home of battle-spell effect logic:
// battle/rules.ts calls these hooks at fixed points (the cast action, round
// start, movement, a strike, a unit's turn, the battle's end) and holds no
// spell-specific logic itself. Rules are selected by effect kind, control mode
// and obstacle kind through the tables below, never by a spell or creature id.
// docs/mechanics/battle-spells.md#formula and the four school files.
import type { BattleAction, BattleState, BattleUnit, Bonus, GameState, Hex, Rejection, School, Side, SpellObstacle } from "../core";
import {
  CREATURES,
  FACTIONS,
  abilityParam,
  hasAbility,
  stackDef,
  isSpellId,
  spellDef,
  type AbilityId,
  type ControlMode,
  type SpellDef,
  type SpellEffectSpec,
  type SpellObstacleKind,
} from "../content";
import { creatureBonuses, tickRounds, total, unitBonuses } from "../bonus";
import {
  BERSERK_MAX_TURNS,
  DAMAGE_REFLECT_MIN_DAMAGE_TAKEN,
  HERO_CASTS_PER_ROUND,
  SACRIFICE_RAISE_SPELL_LEVEL,
  SPELL_VULNERABILITY_PERCENT,
} from "../config";
import {
  affectedUnits,
  hasSpellBook,
  isImmune,
  manaCost,
  raiseSpellDamage,
  resistChance,
  schoolLevel,
  specialtyEffect,
  spellEffectValue,
  spellPower,
  spellRounds,
  spellSpecialtyPercent,
  validTargets,
  type CasterRef,
  type SpellEffectValue,
} from "../magic";
import { channelMana, onUnitDied, releaseBonds, retaliationsOf } from "./abilities";
import { unitFell } from "./banner";
import { burn } from "./breathEffects";
import { loseHealth } from "./damage";
import type { BattleEvent } from "./events";
import { hexDistance, hexGeometry, hexIndex, hexesAt, inField, occupiedHexes } from "./hex";
import { supplyOf } from "./lineBreath";
import { random } from "./rng";
import { quake, quakeAllowed, siegeBlocks } from "./siege";

type Level = 0 | 1 | 2 | 3;
type CastAction = Extract<BattleAction, { type: "cast" }>;
type CreatureCastAction = Extract<BattleAction, { type: "creatureCast" }>;
/** Where a cast is aimed: the hex, and the second hex of a two-step spell. */
type Aim = { target: Hex | null; to?: Hex };

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

// ---------------------------------------------------------------------------
// Rule tables (by control mode and obstacle kind)

/** How a controlled unit behaves (docs/mechanics/battle-spells.md#control, battle-spells-water.md#forgetfulness). */
interface ControlRule {
  /** The unit loses its turns (blind-like). */
  skipsTurn: boolean;
  /** The first attack on it ends the effect; its retaliation to that attack deals the effect's percent (blind-like). */
  freedByAttack: boolean;
  /** On its turn the unit attacks the nearest unit of either side, and the effect ends after that attack (berserk-like). */
  attacksNearest: boolean;
  /** The unit fights for the caster's side while the effect lasts (hypnotize-like). */
  switchesSide: boolean;
  /** Its shots deal the effect's percent (0: it cannot shoot) and its melee the melee percent (forgetful-like). */
  limitsShots: boolean;
}

const NO_CONTROL: ControlRule = { skipsTurn: false, freedByAttack: false, attacksNearest: false, switchesSide: false, limitsShots: false };

const CONTROL_RULES: Record<ControlMode, ControlRule> = {
  berserk: { ...NO_CONTROL, attacksNearest: true },
  hypnotize: { ...NO_CONTROL, switchesSide: true },
  blind: { ...NO_CONTROL, skipsTurn: true, freedByAttack: true },
  forgetful: { ...NO_CONTROL, limitsShots: true },
};

/** What a spell obstacle does (docs/mechanics/battle-spells.md#obstacles, battle-spells-earth.md#rule-cases-of-the-earth-school). */
interface ObstacleRule {
  /** No unit may walk through or stand on it; fliers pass over it. */
  blocks: boolean;
  /** A walker entering it stops there and its turn ends; fliers ignore it. */
  stopsWalker: boolean;
  /** A unit entering it takes the obstacle's damage (once per entry). */
  damages: boolean;
  /** Only the caster's enemies set it off; own units cross freely. */
  enemyOnly: boolean;
  /** Gone once it has acted. */
  spentOnTouch: boolean;
  /** Hidden from the enemy until touched (a stored fact for viewers and the AI; no rule filters by it). */
  hidden: boolean;
}

const OBSTACLE_RULES: Record<SpellObstacleKind, ObstacleRule> = {
  fire: { blocks: false, stopsWalker: false, damages: true, enemyOnly: false, spentOnTouch: false, hidden: false },
  mine: { blocks: false, stopsWalker: false, damages: true, enemyOnly: true, spentOnTouch: true, hidden: true },
  force: { blocks: true, stopsWalker: false, damages: false, enemyOnly: false, spentOnTouch: false, hidden: false },
  quicksand: { blocks: false, stopsWalker: true, damages: false, enemyOnly: false, spentOnTouch: false, hidden: true },
  // It hurts once in a turn and at the end of one, by a rule of its own (./breathEffects burn).
  breathFire: { blocks: false, stopsWalker: false, damages: false, enemyOnly: false, spentOnTouch: false, hidden: false },
};

function obstacleRule(kind: string): ObstacleRule | undefined {
  return Object.prototype.hasOwnProperty.call(OBSTACLE_RULES, kind) ? OBSTACLE_RULES[kind as SpellObstacleKind] : undefined;
}

/** Subtype of a copy's lifetime effect (type "control"): when it ends, the copy vanishes. */
const LIFETIME = "lifetime";
/** Suffix of the subtype holding a forgetful-like unit's melee percent. */
const MELEE = ":melee";
/** The school of reflected melee damage (fire shield, damageReflect). docs/mechanics/battle-spells-fire.md#formula */
const REFLECT_SCHOOL: School = "fire";

// ---------------------------------------------------------------------------
// Small queries

function has(unit: BattleUnit, id: AbilityId): boolean {
  const def = stackDef(unit.creature, unit.path);
  return !!def && hasAbility(def, id);
}

function param(unit: BattleUnit, id: AbilityId, key: string): unknown {
  const def = stackDef(unit.creature, unit.path);
  return def ? abilityParam(def, id, key) : undefined;
}

function num(unit: BattleUnit, id: AbilityId, key: string): number {
  const v = param(unit, id, key);
  return typeof v === "number" ? v : 0;
}

function maxHp(state: GameState, b: BattleState, unit: BattleUnit): number {
  return total(unitBonuses(state, b, unit.id), "hp");
}

function isHostile(def: SpellDef): boolean {
  return def.tags.includes("damage") || def.tags.includes("negative");
}

/** The spell id behind an effect (a ray's per-cast source id "<spell>:<n>" gives its spell), or null for another source. */
function spellOf(effect: Bonus): string | null {
  if (effect.source.kind !== "spell") return null;
  const cut = effect.source.id.indexOf(":");
  return cut < 0 ? effect.source.id : effect.source.id.slice(0, cut);
}

/** The living unit standing on a hex. */
function unitOn(b: BattleState, h: Hex): BattleUnit | undefined {
  return b.units.find((u) => u.count > 0 && occupiedHexes(u).some((o) => o.x === h.x && o.y === h.y));
}

/** What a place must have room for: how much a stack takes and which way it looks; its side and effects say whose gate it may stand in. */
type Body = Pick<BattleUnit, "size" | "facing" | "side" | "effects">;

/** The way the stacks of a side look when they come to the field. */
const facingOf = (side: Side): 0 | 1 => (side === 0 ? 1 : 0);

/** Inside the field, no natural obstacle, no blocking spell obstacle, no standing wall part and no living unit other than `self`. */
function hexFree(b: BattleState, h: Hex, body: Body, self?: BattleUnit): boolean {
  if (!inField(b, h.x, h.y)) return false;
  const i = hexIndex(b, h.x, h.y);
  if (b.obstacles.includes(i) || b.spellObstacles.some((o) => o.hex === i && obstacleRule(o.obstacle)?.blocks)) return false;
  if (siegeBlocks(b, i, body)) return false;
  const u = unitOn(b, h);
  return !u || u === self;
}

/** The body fits with its head on `head`, looking the way it looks; `self` is the unit that leaves its present place for it. */
function fitsAt(b: BattleState, body: Body, head: Hex, self?: BattleUnit): boolean {
  return hexesAt(body.size, body.facing, head).every((h) => hexFree(b, h, body, self));
}

/** Free hexes of the field for a random obstacle: no unit, natural obstacle or spell obstacle. */
function emptyHexes(b: BattleState): number[] {
  const out: number[] = [];
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      const i = hexIndex(b, x, y);
      if (!b.obstacles.includes(i) && !b.spellObstacles.some((o) => o.hex === i) && !unitOn(b, { x, y })) out.push(i);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Control queries (read by the turn rules, the strike and the AI)

interface ActiveControl {
  mode: ControlMode;
  rule: ControlRule;
  effect: Bonus;
}

function isControlMode(s: string | undefined): s is ControlMode {
  return s !== undefined && Object.prototype.hasOwnProperty.call(CONTROL_RULES, s);
}

function controls(unit: BattleUnit): ActiveControl[] {
  const out: ActiveControl[] = [];
  for (const e of unit.effects) if (e.type === "control" && isControlMode(e.subtype)) out.push({ mode: e.subtype, rule: CONTROL_RULES[e.subtype], effect: e });
  return out;
}

const isSideSwitch = (e: Bonus): boolean => e.type === "control" && isControlMode(e.subtype) && CONTROL_RULES[e.subtype].switchesSide;

/** The side the unit belongs to (a hypnotized unit fights for the other side but still belongs to its own). */
export function ownerSide(unit: Pick<BattleUnit, "side" | "effects">): Side {
  const sw = unit.effects.find(isSideSwitch);
  return sw ? (sw.value as Side) : unit.side;
}

/** The unit loses its turn to a control effect (blind-like). */
export function skipsTurn(unit: BattleUnit): boolean {
  return controls(unit).some((c) => c.rule.skipsTurn);
}

/** The unit attacks the nearest unit on its turn (berserk-like). */
export function attacksNearest(unit: BattleUnit): boolean {
  return controls(unit).some((c) => c.rule.attacksNearest);
}

/** A control effect does not forbid the unit's shots (forgetful-like at 0 %). */
export function mayShoot(unit: BattleUnit): boolean {
  return !controls(unit).some((c) => c.rule.limitsShots && c.effect.value <= 0);
}

/**
 * A control effect's change to the unit's strikes: `factor` multiplies a
 * shot; `melee`, when set, replaces the shooter melee penalty (the
 * forgetful-like melee percent, docs/mechanics/battle-spells-water.md#tests).
 */
export function strikeControl(unit: BattleUnit, ranged: boolean): { factor: number; melee: number | null } {
  const forgetful = controls(unit).find((c) => c.rule.limitsShots);
  if (!forgetful) return { factor: 1, melee: null };
  if (ranged) return { factor: forgetful.effect.value / 100, melee: null };
  const melee = unit.effects.find((e) => e.type === "control" && e.subtype === forgetful.mode + MELEE);
  return { factor: 1, melee: melee ? melee.value / 100 : null };
}

// ---------------------------------------------------------------------------
// Effect removal (dispel, counters, expiry) and what it undoes

/** A copy vanishes, or a sacrificed stack leaves: no corpse to raise. */
function vanish(b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  if (unit.count <= 0) return;
  unit.count = 0;
  unit.hp = 0;
  unit.noCorpse = true;
  releaseBonds(b, unit);
  delete unit.boundBy;
  events.push(...unitFell(b, unit));
}

/**
 * Effects that left the unit: a side switch ending gives the unit back to its
 * side, a copy's lifetime ending makes it vanish; one `effectExpired` per
 * spell and one `breathEffectEnded` per effect of a breath unless `silent` (a replacement by the same spell).
 */
function effectsEnded(b: BattleState, unit: BattleUnit, removed: Bonus[], events: BattleEvent[], silent = false): void {
  const sw = removed.find(isSideSwitch);
  if (sw && !unit.effects.some(isSideSwitch)) unit.side = sw.value as Side;
  if (removed.some((e) => e.type === "control" && e.subtype === LIFETIME)) vanish(b, unit, events);
  if (silent) return;
  const spells = new Set<string>();
  for (const e of removed) {
    if (e.source.kind === "breath") events.push({ type: "breathEffectEnded", unitId: unit.id, element: e.source.id });
    const s = spellOf(e);
    if (s !== null) spells.add(s);
  }
  for (const spell of spells) events.push({ type: "effectExpired", unitId: unit.id, spell });
}

/** Removes the unit's effects matching `pred`, with effectsEnded. */
function removeEffects(b: BattleState, unit: BattleUnit, pred: (e: Bonus) => boolean, events: BattleEvent[], silent = false): void {
  const removed = unit.effects.filter(pred);
  if (removed.length === 0) return;
  unit.effects = unit.effects.filter((e) => !pred(e));
  effectsEnded(b, unit, removed, events, silent);
}

/**
 * The first attack on a blind-like unit frees it: its effect ends and the
 * factor its retaliation to that attack deals is returned (0: none); null when
 * the unit is not held so. docs/mechanics/battle-spells.md#control
 */
export function freeOnAttack(b: BattleState, unit: BattleUnit, events: BattleEvent[]): number | null {
  const held = controls(unit).filter((c) => c.rule.freedByAttack);
  if (held.length === 0) return null;
  const factor = Math.min(...held.map((c) => c.effect.value)) / 100;
  removeEffects(b, unit, (e) => held.some((c) => c.effect === e), events);
  return factor;
}

/** A berserk-like unit attacked: the effect ends. */
export function endAttackControl(b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  const held = controls(unit).filter((c) => c.rule.attacksNearest);
  removeEffects(b, unit, (e) => held.some((c) => c.effect === e), events);
}

// ---------------------------------------------------------------------------
// Damage, raising and healing

/**
 * A spell's damage D (after the caster's specialty and damage percents) on one
 * unit: × (100 − its school protection, the largest over the spell's schools)
 * × (100 − spellDamageReduction) × (100 + vulnerability) when its
 * elementVulnerability lists the spell, floored once. docs/mechanics/battle-spells.md#damage
 */
function damageOn(state: GameState, b: BattleState, unit: BattleUnit, spell: string | null, schools: readonly string[], amount: number): number {
  const ub = unitBonuses(state, b, unit.id);
  const protection = Math.max(0, ...schools.map((s) => total(ub, "spellSchoolProtectionPercent", s)));
  let d = (amount * (100 - protection)) / 100;
  d = (d * (100 - num(unit, "spellDamageReduction", "percent"))) / 100;
  const listed = param(unit, "elementVulnerability", "spells");
  if (spell !== null && Array.isArray(listed) && listed.includes(spell)) {
    const percent = param(unit, "elementVulnerability", "percent");
    d = (d * (100 + (typeof percent === "number" ? percent : SPELL_VULNERABILITY_PERCENT))) / 100;
  }
  return Math.max(0, Math.floor(d + EPSILON));
}

/** Copies of a unit vanish when it dies. */
function copiesVanish(b: BattleState, original: BattleUnit, events: BattleEvent[]): void {
  for (const u of b.units) if (u.cloneOf === original.id && u.count > 0) vanish(b, u, events);
}

/** A unit took damage outside a spell (a strike): a copy vanishes at once, without retaliating. */
export function onUnitDamaged(b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  if (unit.cloneOf !== undefined) vanish(b, unit, events);
}

/** A unit was wiped out by a strike: its copies vanish. */
export function onUnitKilled(b: BattleState, unit: BattleUnit): BattleEvent[] {
  const events: BattleEvent[] = [];
  copiesVanish(b, unit, events);
  return events;
}

/** Spell damage on a unit: the stack's health pool loses it (the kill rule of the strike); a copy vanishes. */
function dealDamage(state: GameState, b: BattleState, unit: BattleUnit, damage: number, events: BattleEvent[]): void {
  if (damage <= 0 || unit.count <= 0) return;
  if (unit.cloneOf !== undefined) {
    vanish(b, unit, events);
    return;
  }
  loseHealth(state, b, unit, damage);
  if (unit.count === 0) {
    events.push(...unitFell(b, unit));
    events.push(...onUnitDied(state, b, unit));
    copiesVanish(b, unit, events);
  }
}

/**
 * Raises a stack with `amount` hit points: the top creature heals first, then
 * whole creatures rise up to the starting count; the rest is lost. A raise
 * that is not `permanent` remembers the lowest count the stack had, which it
 * returns to when the battle ends. docs/mechanics/battle-spells-earth.md#formula
 */
function raise(state: GameState, b: BattleState, unit: BattleUnit, amount: number, permanent: boolean, events: BattleEvent[]): void {
  const hp = maxHp(state, b, unit);
  const before = unit.count;
  let left = amount;
  let healed = 0;
  if (unit.count > 0) {
    healed = Math.min(left, hp - unit.hp);
    unit.hp += healed;
    left -= healed;
  }
  const raised = Math.min(Math.floor(left / hp + EPSILON), unit.initialCount - unit.count);
  if (raised > 0) {
    if (!permanent) unit.lowestCount = Math.min(unit.lowestCount ?? before, before);
    if (unit.count === 0) unit.hp = hp;
    unit.count += raised;
  }
  if (healed + raised * hp > 0) events.push({ type: "unitHealed", unitId: unit.id, hp: healed + raised * hp, resurrected: raised });
  if (raised > 0) events.push({ type: "unitResurrected", unitId: unit.id, count: raised });
}

// ---------------------------------------------------------------------------
// Placement of new stacks

/** The head hex for a new stack of `creature` on `side`: the free hex of the side's first column nearest its middle row (our value). */
function summonHead(b: BattleState, side: Side, creature: string): Hex | null {
  const size = CREATURES[creature]?.size ?? 1;
  const edge = side === 0 ? 0 : b.width - 1;
  const x = size === 2 ? edge + (side === 0 ? 1 : -1) : edge;
  const middle = Math.floor((b.height - 1) / 2);
  const rows = Array.from({ length: b.height }, (_, y) => y).sort((p, q) => Math.abs(p - middle) - Math.abs(q - middle) || p - q);
  const body: Body = { size, facing: facingOf(side), side, effects: [] };
  for (const y of rows) if (fitsAt(b, body, { x, y })) return { x, y };
  return null;
}

/** The free head hex nearest to `unit` where a new stack of its kind fits, looking as its side does (ties: the lower hex index). */
function nearestFreeHead(b: BattleState, unit: BattleUnit): Hex | null {
  let best: Hex | null = null;
  let bestDistance = Infinity;
  const body: Body = { size: unit.size, facing: facingOf(unit.side), side: unit.side, effects: [] };
  for (let y = 0; y < b.height; y++) {
    for (let x = 0; x < b.width; x++) {
      if (!fitsAt(b, body, { x, y })) continue;
      const d = hexDistance(unit, { x, y });
      if (d < bestDistance) {
        bestDistance = d;
        best = { x, y };
      }
    }
  }
  return best;
}

/** A new stack on the field (a summon, or a copy with the experience and the path of its `original`): full health, acting from the next round. */
function addUnit(state: GameState, b: BattleState, side: Side, creature: string, count: number, head: Hex, original?: BattleUnit): BattleUnit {
  const def = CREATURES[creature];
  const unit: BattleUnit = {
    id: Math.max(0, ...b.units.map((u) => u.id)) + 1,
    side,
    creature,
    count,
    initialCount: count,
    hp: 0,
    x: head.x,
    y: head.y,
    size: def.size,
    facing: facingOf(side),
    shots: def.shots,
    retaliationsLeft: retaliationsOf(creature, original?.path),
    castsLeft: 0,
    machine: null,
    summoned: true,
    goodMoraleUsed: false,
    defending: false,
    waited: false,
    slot: -1,
    ownerHeroId: null,
    ...(original?.exp !== undefined && { exp: original.exp }),
    ...(original?.path && { path: [...original.path] }),
    effects: [],
  };
  Object.assign(unit, supplyOf(creature, original?.path));
  b.units.push(unit);
  unit.hp = maxHp(state, b, unit);
  return unit;
}

// ---------------------------------------------------------------------------
// The cast

/** What one cast knows while its effects apply. */
interface Cast {
  state: GameState;
  b: BattleState;
  action: Aim;
  spell: string;
  def: SpellDef;
  level: Level;
  side: Side;
  /** The casting hero, or −1 for a creature caster (no hero bonuses then). */
  heroId: number;
  caster: CasterRef;
  power: number;
  affected: BattleUnit[];
}

/** One effect kind's rules: a refusal checked before the cast, its action on one affected unit, or its action on the field. */
interface EffectRule<K extends SpellEffectSpec["kind"]> {
  refuse?: (c: Cast, e: Extract<SpellEffectSpec, { kind: K }>) => boolean;
  unit?: (c: Cast, u: BattleUnit, e: Extract<SpellEffectSpec, { kind: K }>, v: SpellEffectValue, index: number, events: BattleEvent[]) => void;
  field?: (c: Cast, e: Extract<SpellEffectSpec, { kind: K }>, v: SpellEffectValue, events: BattleEvent[]) => void;
}

/** A unit a raise may take: dead creatures to bring back, not a copy or a summoned stack, and for a fallen stack its hexes free. */
function raisable(b: BattleState, unit: BattleUnit): boolean {
  if (unit.summoned || unit.cloneOf !== undefined || unit.noCorpse || unit.count >= unit.initialCount) return false;
  return unit.count > 0 || occupiedHexes(unit).every((h) => !unitOn(b, h));
}

/** The victim of a sacrifice: own, alive, living, not summoned, copied or held by a side switch. docs/mechanics/battle-spells.md#sacrifice-and-raising */
function sacrificeVictim(c: Cast, u: BattleUnit | undefined): u is BattleUnit {
  return (
    !!u &&
    u.count > 0 &&
    u.side === c.side &&
    !u.summoned &&
    u.cloneOf === undefined &&
    !u.effects.some(isSideSwitch) &&
    !has(u, "undead") &&
    !has(u, "nonLiving") &&
    u.machine === null
  );
}

/** The dead own stack a sacrifice raises: named by `to`, of living kind, with dead creatures; not immune to level-4 raising (our reading of the reference). */
function sacrificeRaised(c: Cast): BattleUnit | undefined {
  const to = c.action.to;
  if (!to) return undefined;
  const victim = c.affected[0];
  return c.b.units.find(
    (u) =>
      u !== victim &&
      u.side === c.side &&
      occupiedHexes(u).some((h) => h.x === to.x && h.y === to.y) &&
      raisable(c.b, u) &&
      !has(u, "undead") &&
      !has(u, "nonLiving") &&
      num(u, "spellImmunity", "maxLevel") < SACRIFICE_RAISE_SPELL_LEVEL,
  );
}

const EFFECTS: { [K in SpellEffectSpec["kind"]]: EffectRule<K> } = {
  damage: {
    unit: (c, u, e, _v, index, events) => {
      const chain = c.def.effects[c.level].find((x) => x.kind === "chain");
      let d = e.base + e.perPower * c.power;
      // A hero's specialty and damage percents; a creature caster has neither.
      if (c.caster.kind === "hero") {
        d = specialtyEffect(d, spellSpecialtyPercent(c.state, c.heroId, c.spell), CREATURES[u.creature]?.tier ?? 7);
        d = raiseSpellDamage(c.state, c.heroId, c.spell, d);
      }
      if (chain?.kind === "chain") d = d * ((100 - chain.falloffPercent) / 100) ** index;
      dealDamage(c.state, c.b, u, damageOn(c.state, c.b, u, c.spell, c.def.schools, d), events);
    },
  },
  // The chain's targets are chosen by affectedUnits; its falloff is read by the damage rule.
  chain: {},
  bonus: {
    unit: (c, u, e, v, _index, events) => {
      // A spell lasting the whole battle adds up: each cast is its own source (docs/mechanics/battle-spells.md#stacking-and-counters).
      const stacks = v.rounds === null && e.bonus.duration.kind === "untilEndOfBattle";
      const id = stacks ? `${c.spell}:${u.effects.filter((x) => spellOf(x) === c.spell).length + 1}` : c.spell;
      const duration = v.rounds !== null ? { kind: "rounds" as const, rounds: v.rounds } : e.bonus.duration;
      u.effects.push({ ...e.bonus, value: v.amount, duration, source: { kind: "spell", id } });
      if (e.bonus.type === "retaliationsPerRound") u.retaliationsLeft += v.amount;
      events.push({ type: "effectApplied", unitId: u.id, bonusType: e.bonus.type, rounds: v.rounds });
    },
  },
  heal: {
    unit: (c, u, _e, v, _index, events) => {
      if (u.count <= 0) return;
      const healed = Math.min(Math.floor(v.amount + EPSILON), maxHp(c.state, c.b, u) - u.hp);
      if (healed <= 0) return;
      u.hp += healed;
      events.push({ type: "unitHealed", unitId: u.id, hp: healed, resurrected: 0 });
    },
  },
  resurrect: {
    refuse: (c) => c.affected.some((u) => !raisable(c.b, u)),
    unit: (c, u, e, v, _index, events) => raise(c.state, c.b, u, Math.floor(v.amount + EPSILON), e.permanent, events),
  },
  summon: {
    refuse: (c, e) => {
      const kinds = c.b.units.filter((u) => u.side === c.side && u.summoned && u.cloneOf === undefined && CREATURES[u.creature]?.summonOnly);
      if (kinds.some((u) => u.creature !== e.creature)) return true;
      return !kinds.some((u) => u.count > 0) && summonHead(c.b, c.side, e.creature) === null;
    },
    field: (c, e, v, events) => {
      const count = Math.floor(v.amount + EPSILON);
      if (count <= 0) return;
      const same = c.b.units.find((u) => u.side === c.side && u.summoned && u.cloneOf === undefined && u.creature === e.creature && u.count > 0);
      if (same) {
        same.count += count;
        same.initialCount += count;
        events.push({ type: "unitSummoned", unitId: same.id });
        return;
      }
      const head = summonHead(c.b, c.side, e.creature);
      if (!head) return;
      events.push({ type: "unitSummoned", unitId: addUnit(c.state, c.b, c.side, e.creature, count, head).id });
    },
  },
  dispel: {
    unit: (c, u, e, _v, _index, events) => {
      const keep = e.keep ?? [];
      removeEffects(
        c.b,
        u,
        (x) => {
          // What a breath left is harmful (docs/mechanics/line-breath.md#what-we-change-and-why).
          if (x.source.kind === "breath") return e.which !== "positive";
          const s = spellOf(x);
          if (s === null || keep.includes(s)) return false;
          return e.which === "all" || !!spellDef(s)?.tags.includes(e.which);
        },
        events,
      );
    },
  },
  control: {
    // A take-over is allowed only while the stack's full health stays under the limit (docs/mechanics/battle-spells.md#control).
    refuse: (c, e) =>
      e.hpLimitBase !== undefined &&
      c.affected.some((u) => u.count * maxHp(c.state, c.b, u) >= (e.hpLimitBase ?? 0) + (e.hpLimitPerPower ?? 0) * c.power),
    unit: (c, u, e, v, _index, events) => {
      const rule = CONTROL_RULES[e.mode];
      let rounds = v.rounds ?? 1;
      if (rule.attacksNearest) {
        rounds = Math.min(rounds, BERSERK_MAX_TURNS);
        removeEffects(c.b, u, isSideSwitch, events);
      }
      let value = 0;
      if (rule.switchesSide) value = u.side;
      if (rule.freedByAttack) value = e.retaliationPercent ?? 0;
      if (rule.limitsShots) value = e.shootPercent ?? 100;
      const source = { kind: "spell" as const, id: c.spell };
      const duration = { kind: "rounds" as const, rounds };
      u.effects.push({ type: "control", subtype: e.mode, value, mode: "add", source, duration });
      if (rule.limitsShots) u.effects.push({ type: "control", subtype: e.mode + MELEE, value: e.meleePercent ?? 100, mode: "add", source, duration });
      if (rule.switchesSide) u.side = c.side;
      events.push({ type: "effectApplied", unitId: u.id, bonusType: "control", rounds });
    },
  },
  hexObstacle: {
    // A mine field is refused when an enemy stack that it would not spare began the battle on its native terrain.
    refuse: (c, e) => {
      if (!OBSTACLE_RULES[e.obstacle].enemyOnly) return false;
      return c.b.units.some((u) => {
        const faction = CREATURES[u.creature]?.faction;
        const native = faction !== undefined && Object.prototype.hasOwnProperty.call(FACTIONS, faction) && FACTIONS[faction].nativeTerrain === c.b.terrain;
        return u.side !== c.side && !u.summoned && native && !isImmune(u, c.spell);
      });
    },
    field: (c, e, v, events) => {
      const hexes: number[] = [];
      if (e.placement === "line") {
        const t = c.action.target;
        if (!t) return;
        for (let i = 0; i < e.hexes; i++) hexes.push(hexIndex(c.b, t.x, t.y + i));
      } else {
        const pool = emptyHexes(c.b);
        for (let i = 0; i < e.hexes && pool.length > 0; i++) hexes.push(pool.splice(Math.floor(random(c.b) * pool.length), 1)[0]);
      }
      const raw = e.damageBase !== undefined ? e.damageBase + (e.damagePerPower ?? 0) * c.power : 0;
      const damage = raw > 0 ? (c.caster.kind === "hero" ? raiseSpellDamage(c.state, c.heroId, c.spell, raw) : raw) : 0;
      for (const hex of hexes) {
        const o: SpellObstacle = { hex, obstacle: e.obstacle, side: c.side, roundsLeft: v.rounds, spell: c.spell, damage, revealed: !OBSTACLE_RULES[e.obstacle].hidden };
        c.b.spellObstacles.push(o);
        events.push({ type: "hexObstacleCreated", hex, obstacle: o.obstacle, side: o.side });
      }
    },
  },
  teleport: {
    refuse: (c) => {
      const u = c.affected[0];
      const to = c.action.to;
      return !u || !to || !fitsAt(c.b, u, to, u);
    },
    unit: (c, u, _e, _v, _index, events) => {
      const to = c.action.to;
      if (!to) return;
      u.x = to.x;
      u.y = to.y;
      releaseBonds(c.b, u);
      delete u.boundBy;
      events.push({ type: "unitMoved", unitId: u.id, path: [{ x: to.x, y: to.y }] });
    },
  },
  sacrifice: {
    refuse: (c) => !sacrificeVictim(c, c.affected[0]) || !sacrificeRaised(c),
    unit: (c, u, e, _v, _index, events) => {
      const raised = sacrificeRaised(c);
      if (!raised) return;
      const hp = (e.perPower * c.power + total(creatureBonuses(u.creature), "hp") + e.base) * u.count;
      vanish(c.b, u, events);
      raise(c.state, c.b, raised, hp, true, events);
    },
  },
  // Siege only: the quake hits `segments` distinct standing parts of the walls, gate and towers, 1 point each
  // (./siege quake; docs/mechanics/battle-spells-earth.md#earthquake). castRefusal refuses it outside a siege.
  wallDamage: {
    field: (c, e) => quake(c.b, e.segments),
  },
  clone: {
    refuse: (c, e) => {
      const u = c.affected[0];
      if (!u || u.cloneOf !== undefined || (CREATURES[u.creature]?.tier ?? 7) > e.maxTier) return true;
      return c.b.units.some((x) => x.cloneOf === u.id && x.count > 0) || nearestFreeHead(c.b, u) === null;
    },
    unit: (c, u, e, _v, _index, events) => {
      const head = nearestFreeHead(c.b, u);
      if (!head) return;
      const copy = addUnit(c.state, c.b, u.side, u.creature, u.count, head, u);
      copy.cloneOf = u.id;
      const rounds = spellRounds(c.state, c.caster, e.durationBase, e.durationPerPower, c.b) ?? 1;
      copy.effects.push({ type: "control", subtype: LIFETIME, value: 0, mode: "add", source: { kind: "spell", id: c.spell }, duration: { kind: "rounds", rounds } });
      events.push({ type: "unitSummoned", unitId: copy.id });
    },
  },
  removeObstacle: {
    field: (c, e, _v, events) => {
      const kinds: readonly string[] = e.kinds;
      const at = c.action.target ? hexIndex(c.b, c.action.target.x, c.action.target.y) : null;
      if (!e.all && at === null) return;
      // In a siege the field's natural obstacles are the wall's indestructible pieces, which no spell removes.
      if (!e.all && kinds.includes("natural") && at !== null && c.b.obstacles.includes(at) && c.b.siege === null) {
        c.b.obstacles = c.b.obstacles.filter((i) => i !== at);
        events.push({ type: "hexObstacleRemoved", hex: at, obstacle: "natural", side: c.side });
      }
      const gone = c.b.spellObstacles.filter((o) => kinds.includes(o.obstacle) && (e.all || o.hex === at));
      for (const o of gone) removeObstacle(c.b, o, events);
    },
  },
  // Adventure kinds: never in a battle spell's row; adventure/spells.ts applies them on the map.
  reveal: {},
  heroEffect: {},
  mapTeleport: {},
  townTeleport: {},
};

function removeObstacle(b: BattleState, o: SpellObstacle, events: BattleEvent[]): void {
  b.spellObstacles = b.spellObstacles.filter((x) => x !== o);
  events.push({ type: "hexObstacleRemoved", hex: o.hex, obstacle: o.obstacle, side: o.side });
}

type AnyRule = EffectRule<SpellEffectSpec["kind"]> & {
  refuse?: (c: Cast, e: SpellEffectSpec) => boolean;
  unit?: (c: Cast, u: BattleUnit, e: SpellEffectSpec, v: SpellEffectValue, index: number, events: BattleEvent[]) => void;
  field?: (c: Cast, e: SpellEffectSpec, v: SpellEffectValue, events: BattleEvent[]) => void;
};
const ruleOf = (e: SpellEffectSpec): AnyRule => EFFECTS[e.kind] as AnyRule;

/** The cast's context when the battle, the hero and the spell allow a cast at all; null otherwise. */
function castOf(state: GameState, b: BattleState, action: CastAction): Cast | null {
  const def = spellDef(action.spell);
  if (!def || def.kind !== "battle" || b.winner !== null) return null;
  // The hero of the active unit's side casts (docs/mechanics/battle-heroes.md#what-we-adopt); no cast in the tactics phase.
  if (b.phase !== "fight") return null;
  const active = b.units.find((u) => u.id === b.activeId);
  if (!active) return null;
  const side: Side = active.side;
  const heroId = b.sides[side].heroId;
  const hero = heroId === null ? undefined : state.heroes.find((h) => h.id === heroId);
  if (!hero) return null;
  const caster: CasterRef = { kind: "hero", side, heroId: hero.id };
  const level = schoolLevel(state, hero.id, action.spell);
  return { state, b, action, spell: action.spell, def, level, side, heroId: hero.id, caster, power: spellPower(state, caster, b), affected: [] };
}

// ---------------------------------------------------------------------------
// Creature casters (docs/mechanics/creature-abilities.md#formula, spellcaster and spellOnHit)

/** A creature parameter as a school level, 0 … 3 (0 when absent). */
function levelParam(unit: BattleUnit, id: AbilityId): Level {
  const v = param(unit, id, "schoolLevel");
  return (typeof v === "number" ? Math.max(0, Math.min(3, Math.floor(v))) : 0) as Level;
}

/**
 * The school level a caster casts `spell` at — the `schoolLevel` argument of
 * validTargets and affectedUnits for any caster: a hero side's schoolLevel; a
 * creature's spellcaster `schoolLevel` parameter (or its spellOnHit one), 0
 * when it has none. Pure.
 */
export function casterSchoolLevel(state: GameState, battle: BattleState, caster: CasterRef, spell: string): number {
  if (caster.kind === "hero") return schoolLevel(state, caster.heroId, spell);
  const unit = battle.units.find((u) => u.id === caster.unitId);
  if (!unit) return 0;
  return levelParam(unit, has(unit, "spellcaster") ? "spellcaster" : "spellOnHit");
}

/** The spells a spellcaster creature may cast (its `spells` parameter). */
function casterSpells(unit: BattleUnit): string[] {
  const v = param(unit, "spellcaster", "spells");
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** A unit-aimed spell's target hexes for a creature caster: validTargets (every eligible unit's hexes for a mass level), kept to the ability's side. */
function creatureTargets(b: BattleState, caster: BattleUnit, spell: string, level: Level): Hex[] {
  const def = spellDef(spell);
  if (!def) return [];
  const geometry = hexGeometry(b);
  const ref: CasterRef = { kind: "creature", unitId: caster.id };
  const area = def.target.area[level];
  const hexes = area === "all" ? affectedUnits(b, geometry, ref, spell, null, level).flatMap((u) => occupiedHexes(u)) : validTargets(b, geometry, ref, spell, level);
  const side = param(caster, "spellcaster", "target");
  if (side !== "ally" && side !== "enemy") return hexes;
  if (area !== "single" && area !== "all") return hexes;
  return hexes.filter((h) => {
    const u = unitOn(b, h);
    return !!u && (u.side === caster.side) === (side === "ally");
  });
}

/** Every spell a spellcaster creature may cast with every hex its ability lets it aim at; whether the cast is allowed, castRefusal says. */
export function creatureCastAims(b: BattleState, caster: BattleUnit): { spell: string; target: Hex }[] {
  const level = levelParam(caster, "spellcaster");
  return casterSpells(caster).flatMap((spell) => creatureTargets(b, caster, spell, level).map((target) => ({ spell, target })));
}

/** Whether `h` is among `hexes`. */
const hexIn = (hexes: Hex[], h: Hex): boolean => hexes.some((x) => x.x === h.x && x.y === h.y);

/**
 * The spells a creature's cast at `target` may be: the named one for a fixed
 * caster; for a random one, every spell of its list (a SPELLS battle spell)
 * whose targets hold `target`, in list order.
 */
function castChoices(b: BattleState, unit: BattleUnit, action: CreatureCastAction): string[] {
  const level = levelParam(unit, "spellcaster");
  const valid = (spell: string) => spellDef(spell)?.kind === "battle" && hexIn(creatureTargets(b, unit, spell, level), action.target);
  if (param(unit, "spellcaster", "choice") !== "random") return valid(action.spell) ? [action.spell] : [];
  return casterSpells(unit).filter(valid);
}

/** The cast of a spellcaster creature (the active unit) with `spell`, when its ability allows one at all; null otherwise. */
function creatureCastOf(state: GameState, b: BattleState, action: CreatureCastAction, spell: string): Cast | null {
  const def = spellDef(spell);
  if (!def || def.kind !== "battle" || b.winner !== null) return null;
  const unit = b.units.find((u) => u.id === b.activeId);
  if (!unit || unit.count <= 0 || !has(unit, "spellcaster") || unit.castsLeft <= 0 || !casterSpells(unit).includes(spell)) return null;
  const caster: CasterRef = { kind: "creature", unitId: unit.id };
  const level = levelParam(unit, "spellcaster");
  return { state, b, action, spell, def, level, side: unit.side, heroId: -1, caster, power: spellPower(state, caster, b), affected: [] };
}

/** The units a creature's cast reaches: every unit of its targets for a mass caster or a mass level, else affectedUnits; immune ones left out. */
function creatureAffected(c: Cast, unit: BattleUnit, target: Hex): BattleUnit[] {
  const area = c.def.target.area[c.level];
  const hexes = creatureTargets(c.b, unit, c.spell, c.level);
  if (param(unit, "spellcaster", "mass") === true || area === "all") {
    return c.b.units.filter((u) => u.count > 0 && occupiedHexes(u).some((h) => hexIn(hexes, h)) && !isImmune(u, c.spell));
  }
  const reached = affectedUnits(c.b, hexGeometry(c.b), c.caster, c.spell, target, c.level).filter((u) => !isImmune(u, c.spell));
  return area === "single" ? reached.filter((u) => occupiedHexes(u).some((h) => hexIn(hexes, h))) : reached;
}

/**
 * Why the battle refuses a creature's cast: "invalid" for a spell id that is
 * not a SPELLS key; "illegal" when the active unit is no spellcaster, has no
 * casts left, does not list the spell, the target is not among the spell's
 * targets on the ability's side (for a random caster: no spell of its list
 * holds the target), the cast reaches nobody where it must, or an effect
 * refuses. Pure.
 */
function creatureCastRefusal(state: GameState, b: BattleState, action: CreatureCastAction): Rejection | null {
  if (typeof action.spell !== "string" || !isSpellId(action.spell)) return "invalid";
  const c = creatureCastOf(state, b, action, action.spell);
  if (!c || !action.target) return "illegal";
  const unit = b.units.find((u) => u.id === b.activeId)!;
  const choices = castChoices(b, unit, action);
  if (!choices.includes(action.spell)) return "illegal";
  // Every spell the draw may give must be castable here.
  for (const spell of choices) {
    const k = spell === c.spell ? c : creatureCastOf(state, b, action, spell);
    if (!k) return "illegal";
    const effects = k.def.effects[k.level];
    if (effects.some((e) => e.kind === "wallDamage")) return "illegal";
    k.affected = creatureAffected(k, unit, action.target);
    if (k.affected.length === 0 && k.def.target.side !== "none") return "illegal";
    if (effects.some((e) => ruleOf(e).refuse?.(k, e))) return "illegal";
  }
  return null;
}

// ---------------------------------------------------------------------------
// The cast

/**
 * Why the battle refuses this cast, or null when it is legal: "invalid" for a
 * spell id that is not a SPELLS key, else "illegal" — no hero on the active
 * unit's side, its cast of the round spent, no book or the spell not known,
 * not a battle spell or a siege effect at its level, too little
 * mana, a target outside validTargets (null exactly when that list is empty),
 * or an effect's own refusal (a take-over over its limit, a second summoned
 * kind or no hex for it, a copy above its tier, a mine field against native
 * troops, …). A creature's cast: see creatureCastRefusal. Pure.
 * docs/mechanics/battle-spells.md#formula
 */
export function castRefusal(state: GameState, b: BattleState, action: CastAction | CreatureCastAction): Rejection | null {
  if (action.type === "creatureCast") return creatureCastRefusal(state, b, action);
  if (typeof action.spell !== "string" || !isSpellId(action.spell)) return "invalid";
  const c = castOf(state, b, action);
  if (!c) return "illegal";
  const hero = state.heroes.find((h) => h.id === c.heroId);
  if (!hero || (b.sides[c.side].castThisRound ? 1 : 0) >= HERO_CASTS_PER_ROUND) return "illegal";
  if (!hasSpellBook(hero) || !hero.spells.includes(c.spell)) return "illegal";
  const effects = c.def.effects[c.level];
  // A wall-damage spell needs a siege with a wall segment standing (docs/mechanics/battle-spells-earth.md#earthquake).
  if (effects.some((e) => e.kind === "wallDamage") && !quakeAllowed(b)) return "illegal";
  if (hero.mana < manaCost(state, hero.id, c.spell)) return "illegal";
  const geometry = hexGeometry(b);
  const targets = validTargets(b, geometry, c.caster, c.spell, c.level);
  const target = action.target;
  if (targets.length === 0 ? target !== null : !target || !targets.some((h) => h.x === target.x && h.y === target.y)) return "illegal";
  c.affected = affectedUnits(b, geometry, c.caster, c.spell, target, c.level).filter((u) => !isImmune(u, c.spell));
  if (c.def.target.area[c.level] === "all" && c.affected.length === 0) return "illegal";
  if (effects.some((e) => ruleOf(e).refuse?.(c, e))) return "illegal";
  return null;
}

/** The chance in percent that a hostile spell aimed at this one unit goes back to the caster's side: a mirror effect or spellReflection. */
function reflectChance(state: GameState, b: BattleState, unit: BattleUnit): number {
  return Math.max(total(unitBonuses(state, b, unit.id), "spellReflectChance"), num(unit, "spellReflection", "chance"));
}

/**
 * The effects of a cast whose affected units are set: the mirror, `spellCast`,
 * then per affected unit the resistance roll or the level's unit effects, then
 * the field effects. Shared by the hero's, a creature's and an on-hit cast.
 */
function applyCast(c: Cast, events: BattleEvent[]): void {
  const { state, b } = c;
  const values = spellEffectValue(state, c.caster, c.spell, c.level, b);
  const effects = c.def.effects[c.level];
  const hostile = isHostile(c.def);

  // The mirror: only a hostile spell aimed at one unit (never an area, a mass or a chain cast).
  let reflected: { from: BattleUnit; to: BattleUnit } | null = null;
  const one = c.affected[0];
  if (hostile && c.def.target.area[c.level] === "single" && c.affected.length === 1 && one.side !== c.side) {
    const chance = reflectChance(state, b, one);
    if (chance > 0 && random(b) < chance / 100) {
      const pool = b.units.filter((u) => u.count > 0 && u.side === c.side && !isImmune(u, c.spell));
      if (pool.length > 0) {
        const to = pool[Math.floor(random(b) * pool.length)];
        reflected = { from: one, to };
        c.affected = [to];
      }
    }
  }

  events.push({ type: "spellCast", side: c.side, caster: c.caster, spell: c.spell, target: c.action.target, affected: c.affected.map((u) => u.id) });
  if (reflected) events.push({ type: "abilityTriggered", unitId: reflected.from.id, ability: "spellReflection", targetId: reflected.to.id });

  c.affected.forEach((u, index) => {
    // One roll per stack of the other side, hostile spells only (docs/mechanics/battle-spells.md#resistance).
    if (hostile && u.side !== c.side) {
      const chance = resistChance(state, b, u, c.spell);
      if (chance > 0 && random(b) < chance) {
        events.push({ type: "spellResisted", unitId: u.id });
        return;
      }
    }
    // Counters go first; the same spell replaces its earlier effect (docs/mechanics/battle-spells.md#stacking-and-counters).
    const counters = c.def.counters ?? [];
    if (counters.length > 0) removeEffects(b, u, (x) => counters.includes(spellOf(x) ?? ""), events);
    removeEffects(b, u, (x) => x.source.kind === "spell" && x.source.id === c.spell, events, true);
    effects.forEach((e, j) => ruleOf(e).unit?.(c, u, e, values[j], index, events));
  });
  effects.forEach((e, j) => ruleOf(e).field?.(c, e, values[j], events));
}

/**
 * Casts a spell (the action must be legal: castRefusal is null; else nothing
 * happens). The hero's cast: the hero pays the mana and spends its cast of the
 * round; the active unit keeps its turn. A creature's cast: the unit spends one
 * of its casts (no mana, no hero cast of the round); a random caster's spell is
 * drawn uniformly with the battle RNG among the spells of its list whose
 * targets hold the target, and `spellCast.spell` names the drawn one; the
 * rules then end the unit's turn. A hostile spell aimed at one enemy unit may
 * be reflected to a random unit of the caster's side (mirror). Events:
 * `spellCast` first (its `affected` are the reached units, immune ones left
 * out), then per affected unit in order — `spellResisted` for a unit that
 * resists (one roll per stack of the other side, hostile spells only) or the
 * effects of the school level by kind — then the field effects (summons,
 * obstacles). docs/mechanics/battle-spells.md#formula, creature-abilities.md#formula
 */
export function castSpell(state: GameState, b: BattleState, action: CastAction | CreatureCastAction): BattleEvent[] {
  if (castRefusal(state, b, action) !== null) return [];
  const events: BattleEvent[] = [];
  if (action.type === "creatureCast") {
    const unit = b.units.find((u) => u.id === b.activeId)!;
    const choices = castChoices(b, unit, action);
    const spell = choices.length > 1 ? choices[Math.floor(random(b) * choices.length)] : choices[0];
    const c = creatureCastOf(state, b, action, spell) as Cast;
    if (unit.castsLeft !== Number.MAX_SAFE_INTEGER) unit.castsLeft--;
    c.affected = creatureAffected(c, unit, action.target);
    applyCast(c, events);
    return events;
  }
  const c = castOf(state, b, action) as Cast;
  const hero = state.heroes.find((h) => h.id === c.heroId)!;
  const cost = manaCost(state, hero.id, c.spell);
  hero.mana -= cost;
  b.sides[c.side].castThisRound = true;
  b.sides[c.side].spellsCast.push(c.spell);
  c.affected = affectedUnits(b, hexGeometry(b), c.caster, c.spell, action.target, c.level).filter((u) => !isImmune(u, c.spell));
  applyCast(c, events);
  // The other side's mana channelers catch a share of the spent points (./abilities).
  events.push(...channelMana(state, b, c.side, cost));
  return events;
}

/**
 * The spells a creature casts on the unit it hit (spellOnHit; the chance is
 * rolled by battle/abilities.ts): each spell of its list that is a SPELLS
 * battle spell, at the ability's school level and the caster's power, on the
 * hit unit through the same effect code as any cast — an immune target is
 * left out, a hostile spell may be resisted, a refused effect is skipped.
 */
export function castOnHit(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit): BattleEvent[] {
  const events: BattleEvent[] = [];
  // One spell id or a list of them.
  const v = param(attacker, "spellOnHit", "spell");
  const spells = (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string");
  const level = levelParam(attacker, "spellOnHit");
  const caster: CasterRef = { kind: "creature", unitId: attacker.id };
  for (const spell of spells) {
    const def = spellDef(spell);
    if (!def || def.kind !== "battle" || target.count <= 0 || isImmune(target, spell)) continue;
    const at: Hex = { x: target.x, y: target.y };
    const c: Cast = { state, b, action: { target: at }, spell, def, level, side: attacker.side, heroId: -1, caster, power: spellPower(state, caster, b), affected: [target] };
    const effects = def.effects[level];
    if (effects.some((e) => e.kind === "wallDamage" || ruleOf(e).refuse?.(c, e))) continue;
    applyCast(c, events);
  }
  return events;
}

// ---------------------------------------------------------------------------
// Round start, movement and strikes

/**
 * Round start: the hero-cast flags reset; from the second round, every unit's
 * round-counted effects run down (an ended spell effect pushes effectExpired,
 * a copy whose time ran out vanishes, a hypnotized unit goes back) and so do
 * the spell obstacles' rounds (at 0 the obstacle goes, hexObstacleRemoved).
 * docs/mechanics/battle-spells.md#duration
 */
export function spellsAtRoundStart(b: BattleState, events: BattleEvent[]): void {
  for (const side of b.sides) side.castThisRound = false;
  if (b.round <= 1) return;
  for (const u of [...b.units]) {
    const removed = tickRounds(u.effects);
    if (removed.length > 0) effectsEnded(b, u, removed, events);
  }
  for (const o of [...b.spellObstacles]) {
    if (o.roundsLeft === null) continue;
    o.roundsLeft--;
    if (o.roundsLeft <= 0) removeObstacle(b, o, events);
  }
}

/** Whether a spell obstacle on the hex keeps units off it. */
export function blockedBySpell(b: BattleState, x: number, y: number): boolean {
  const i = hexIndex(b, x, y);
  return b.spellObstacles.some((o) => o.hex === i && obstacleRule(o.obstacle)?.blocks);
}

/**
 * A unit walks `path` (head positions; a flier's path is its landing hex):
 * each spell obstacle on a hex it enters acts — fire-like and mine-like ones
 * deal their damage (with the unit's own spell factors; a mine only to the
 * caster's enemies, and it is spent), a quicksand-like one stops a walker
 * there and is revealed. `end` is the index of the path hex the unit ends on;
 * `halted` when it stopped short or died. docs/mechanics/battle-spells.md#obstacles
 */
export function walk(state: GameState, b: BattleState, unit: BattleUnit, path: Hex[]): { events: BattleEvent[]; end: number; halted: boolean } {
  const events: BattleEvent[] = [];
  const flier = has(unit, "flying");
  let before = occupiedHexes(unit).map((h) => hexIndex(b, h.x, h.y));
  for (let i = 0; i < path.length; i++) {
    const now = hexesAt(unit.size, unit.facing, path[i]).map((h) => hexIndex(b, h.x, h.y));
    const entered = now.filter((h) => !before.includes(h));
    before = now;
    let stop = false;
    for (const o of b.spellObstacles.filter((x) => entered.includes(x.hex))) {
      const rule = obstacleRule(o.obstacle);
      if (!rule) continue;
      if (rule.stopsWalker && !flier) {
        o.revealed = true;
        stop = true;
      }
      if (rule.damages && (!rule.enemyOnly || o.side !== unit.side) && unit.count > 0) {
        if (rule.hidden) o.revealed = true;
        const spell = o.spell ?? "";
        if (!isImmune(unit, spell)) dealDamage(state, b, unit, damageOn(state, b, unit, spell, spellDef(spell)?.schools ?? [], o.damage), events);
        if (rule.spentOnTouch) removeObstacle(b, o, events);
      }
    }
    burn(state, b, unit, entered, events);
    if (unit.count <= 0 || stop) return { events, end: i, halted: i < path.length - 1 || unit.count <= 0 || stop };
  }
  return { events, end: path.length - 1, halted: false };
}

/**
 * Melee damage the carrier takes strikes back at the attacker (fire shield,
 * damageReflect): when the damage taken (only what the carrier's health could
 * absorb) is at least DAMAGE_REFLECT_MIN_DAMAGE_TAKEN, the attacker takes the
 * largest reflect percent of it as fire spell damage — raised by the
 * carrier's hero, then the attacker's own fire protection, spell damage
 * reduction and vulnerability, floored; nothing to a fire-immune attacker.
 * docs/mechanics/battle-spells-fire.md#formula
 */
export function reflectMelee(
  state: GameState,
  b: BattleState,
  attacker: BattleUnit,
  carrier: BattleUnit,
  damage: number,
  healthBefore: number,
): BattleEvent[] {
  const taken = Math.min(damage, healthBefore);
  if (attacker.count <= 0 || taken < DAMAGE_REFLECT_MIN_DAMAGE_TAKEN) return [];
  let spell: string | null = null;
  let percent = num(carrier, "damageReflect", "percent");
  for (const e of carrier.effects) {
    if (e.type === "meleeDamageReflectPercent" && e.value > percent) {
      percent = e.value;
      spell = spellOf(e);
    }
  }
  if (percent <= 0) return [];
  const schools = param(attacker, "spellImmunity", "schools");
  if (Array.isArray(schools) && schools.includes(REFLECT_SCHOOL)) return [];
  let d = (taken * percent) / 100;
  const heroId = b.sides[carrier.side].heroId;
  if (spell !== null && heroId !== null && state.heroes.some((h) => h.id === heroId)) d = raiseSpellDamage(state, heroId, spell, d);
  const events: BattleEvent[] = [{ type: "abilityTriggered", unitId: carrier.id, ability: "damageReflect", targetId: attacker.id }];
  dealDamage(state, b, attacker, damageOn(state, b, attacker, spell, [REFLECT_SCHOOL], d), events);
  return events;
}

/**
 * The battle ended: hypnotized units go back to their side, summoned stacks
 * and copies leave the field, and every temporarily raised stack drops back to
 * its lowest count — so the side-0 survivors mapped back to the army by slot
 * are real stacks only. docs/mechanics/battle-spells.md#summon, battle-spells-earth.md#formula
 */
export function spellsAtBattleEnd(b: BattleState): void {
  for (const u of b.units) {
    const sw = u.effects.find(isSideSwitch);
    if (sw) {
      u.side = sw.value as Side;
      u.effects = u.effects.filter((e) => !isSideSwitch(e));
    }
  }
  b.units = b.units.filter((u) => !u.summoned && u.cloneOf === undefined);
  for (const u of b.units) {
    if (u.lowestCount !== undefined && u.count > u.lowestCount) u.count = u.lowestCount;
  }
}
