// The strikes of a stack as a table: a type is a record of STRIKE_TYPES, and its one handler says whether the type can be
// used now, from where a target can be struck with it, and how the strike is made. Legality, the forecast, the battle AI
// and the interface ask here, so they cannot disagree. No query changes the state.
// docs/mechanics/battle-interface.md#strike-queries
import type { BattleAction, BattleState, BattleUnit, GameState, Hex, Side } from "../core";
import { castsOf, isBound, isShooter, reviveTargets, revivesLeft } from "./abilities";
import type { BattleEvent } from "./events";
import { BREATH_DIRECTIONS, breathDamage, breathLine, breathOf, breathe, breathsLeft, stacksOnLine } from "./lineBreath";
import { rehearse, type Span } from "./rehearsal";
import { attackFrom, attackHexes, bannerPercent, getUnit, rangedAttack, reachWith, reachable, shotRefusal, strikeTerms, type StrikeTerm } from "./rules";
import { castRefusal, creatureCastAims } from "./spells";
import { surroundingUnits } from "./surround";
import { zoneOwners } from "./zones";

/** What a stack acts with. */
export type StrikeType = "melee" | "shoot" | "lineBreath" | "creatureCast";
/** The types aimed at a target from a place; a cast has its own spell and target (castRefusal). */
export type AimedStrike = Exclude<StrikeType, "creatureCast">;
/** Why a type cannot be used now; of several true reasons the first of controlled, noShots, noUses, enemyNear, noTarget is given. */
export type StrikeRefusal = "enemyNear" | "noShots" | "noUses" | "noTarget" | "controlled";
/** Why a target cannot be struck; the first true one of notEnemy, typeRefused, held, zone, noRoom, tooFar is given. */
export type PlaceRefusal = "tooFar" | "zone" | "noRoom" | "held" | "notEnemy" | "typeRefused";
/** From where a strike is made: the hex of the attacker's head, or for a strike along a line its direction (hexStep). */
export type StrikePlace = { from: Hex } | { direction: number };

export interface StrikeOption {
  type: StrikeType;
  refusal: StrikeRefusal | null;
  /** Shots or uses left; null: the type has no supply that runs out. */
  left: number | null;
}

/** What a strike does to one stack, summed over the whole action. */
export interface StrikeHit {
  unitId: number;
  /** The side the stack fights for now. */
  side: Side;
  min: number;
  max: number;
  killsMin: number;
  killsMax: number;
}

export interface StrikePreview {
  target: StrikeHit;
  /** What the target's answer does to the attacker (from 0 when the blow may leave nobody to answer); null: there is none. */
  retaliation: StrikeHit | null;
  /** The named causes that change the damage on the target. */
  terms: StrikeTerm[];
  /** Everyone else the strike hits, friend or foe, by id. */
  hits: StrikeHit[];
  /** The stacks beside the target that help the attacker. */
  helpers: number[];
  /** The enemies in whose zone the place lies. */
  zoneOwners: number[];
}

export interface StrikeChoice {
  type: AimedStrike;
  targetId: number;
  place: StrikePlace;
}

/** The stack that is asked about on its field; the walk is searched once, when a handler needs it. */
export interface Striker {
  state: GameState;
  b: BattleState;
  unit: BattleUnit;
  reach: () => Map<number, number>;
}

/** The part of a type that is aimed at a target from a place. */
interface Aim {
  /** The places from which the enemy can be struck now; the type itself is not refused. */
  places: (s: Striker, target: BattleUnit) => StrikePlace[];
  /** Why there is no such place. */
  refusal: (s: Striker, target: BattleUnit) => PlaceRefusal;
  /** Where the attacker's head is when it strikes. */
  standsAt: (unit: BattleUnit, place: StrikePlace) => Hex;
  action: (choice: StrikeChoice) => BattleAction;
  /** The choice behind an action of this type; null for every other action. A strike along a line names no target: any enemy on it stands for all. */
  choice: (action: BattleAction, s: Striker) => StrikeChoice | null;
  /** The named causes of the damage on the target. */
  terms: (s: Striker, target: BattleUnit, from: Hex) => StrikeTerm[];
  /** The stacks beside the target that help the attacker. */
  helpers: (s: Striker, target: BattleUnit) => BattleUnit[];
  /** Makes the strike (mutates); true when the walk to it was cut short and the action ends there. */
  strike: (state: GameState, b: BattleState, unit: BattleUnit, choice: StrikeChoice, events: BattleEvent[]) => boolean;
}

interface StrikeTypeDef {
  /** Has the unit this type at all? */
  has: (unit: BattleUnit) => boolean;
  /** Why it cannot use it now, a missing target aside. */
  refusal: (b: BattleState, unit: BattleUnit) => StrikeRefusal | null;
  left: (unit: BattleUnit) => number | null;
  /** Is there anybody to strike with it now? */
  hasTarget: (s: Striker) => boolean;
  /** Null: the type is not aimed here (a cast). */
  aim: Aim | null;
}

/** Has the stack the ability to raise the fallen, used up or not? */
const canEverRevive = (unit: BattleUnit): boolean => revivesLeft({ ...unit, revivesLeft: undefined }) > 0;

const unlimited = (n: number): number | null => (n >= Number.MAX_SAFE_INTEGER ? null : n);
const isEnemy = (unit: BattleUnit, target: BattleUnit | undefined): target is BattleUnit => !!target && target.count > 0 && target.side !== unit.side;
const own = (unit: BattleUnit): Hex => ({ x: unit.x, y: unit.y });
const headOf = (unit: BattleUnit, place: StrikePlace): Hex => ("from" in place ? place.from : own(unit));

const MELEE: Aim = {
  places: (s, target) => attackHexes(s.state, s.b, s.unit, target, s.reach()).map(({ x, y }) => ({ from: { x, y } })),
  refusal: ({ state, b, unit }, target) => {
    if (isBound(b, unit)) return "held";
    const taken = new Map<number, number>();
    const free = reachWith(state, b, unit, new Set(), taken);
    if (attackHexes(state, b, unit, target, free).length > 0) return "zone";
    return attackHexes(state, b, unit, target, taken).length > 0 ? "noRoom" : "tooFar";
  },
  standsAt: headOf,
  action: ({ targetId, place }) => ({ type: "attack", targetId, from: "from" in place ? { x: place.from.x, y: place.from.y } : { x: -1, y: -1 } }),
  choice: (action) => (action.type === "attack" && action.from ? { type: "melee", targetId: action.targetId, place: { from: action.from } } : null),
  terms: ({ state, b, unit }, target, from) => strikeTerms(state, b, unit, target, false, from),
  helpers: ({ b, unit }, target) => surroundingUnits(b, unit, target, false),
  strike: (state, b, unit, { targetId, place }, events) => attackFrom(state, b, unit, getUnit(b, targetId), headOf(unit, place), events),
};

const SHOT: Aim = {
  places: (s) => [{ from: own(s.unit) }],
  // A shooter that may shoot reaches everybody from where it stands.
  refusal: () => "tooFar",
  standsAt: own,
  action: ({ targetId }) => ({ type: "shoot", targetId }),
  choice: (action, { unit }) => (action.type === "shoot" ? { type: "shoot", targetId: action.targetId, place: { from: own(unit) } } : null),
  terms: ({ state, b, unit }, target, from) => strikeTerms(state, b, unit, target, true, from),
  helpers: ({ b, unit }, target) => surroundingUnits(b, unit, target, true),
  strike: (state, b, unit, { targetId }, events) => {
    events.push(...rangedAttack(state, b, unit, getUnit(b, targetId)));
    return false;
  },
};

const enemies = (s: Striker): BattleUnit[] => s.b.units.filter((t) => isEnemy(s.unit, t));

const onLine = ({ state, b, unit }: Striker, direction: number): BattleUnit[] => stacksOnLine(b, unit, breathLine(state, b, unit, direction));

const BREATH: Aim = {
  places: (s, target) => BREATH_DIRECTIONS.filter((direction) => onLine(s, direction).includes(target)).map((direction) => ({ direction })),
  refusal: () => "tooFar",
  standsAt: own,
  action: ({ place }) => ({ type: "breathe", direction: "direction" in place ? place.direction : -1 }),
  choice: (action, s) => {
    if (action.type !== "breathe" || !BREATH_DIRECTIONS.includes(action.direction)) return null;
    const target = onLine(s, action.direction).find((t) => isEnemy(s.unit, t));
    return target ? { type: "lineBreath", targetId: target.id, place: { direction: action.direction } } : null;
  },
  // No surround and no relief act on a breath; the banners do through attack and defense.
  terms: ({ state, b, unit }, target) => {
    const percent = bannerPercent(b, (battle) => breathDamage(state, battle, unit, target));
    return percent === 0 ? [] : [{ kind: "banner", percent }];
  },
  helpers: () => [],
  strike: (state, b, unit, { place }, events) => {
    if ("direction" in place) breathe(state, b, unit, place.direction, events);
    return false;
  },
};

/** Every type a stack can strike with, in the order they are offered. */
export const STRIKE_TYPES: Partial<Record<StrikeType, StrikeTypeDef>> = {
  melee: {
    has: (unit) => unit.machine === null,
    refusal: () => null,
    left: () => null,
    hasTarget: (s) => enemies(s).some((t) => MELEE.places(s, t).length > 0),
    aim: MELEE,
  },
  shoot: {
    has: isShooter,
    refusal: shotRefusal,
    left: (unit) => unlimited(unit.shots),
    hasTarget: (s) => enemies(s).length > 0,
    aim: SHOT,
  },
  lineBreath: {
    has: (unit) => breathOf(unit.creature, unit.path) !== null,
    refusal: (_b, unit) => (breathsLeft(unit) <= 0 ? "noUses" : null),
    left: breathsLeft,
    hasTarget: (s) => BREATH_DIRECTIONS.some((direction) => onLine(s, direction).some((t) => isEnemy(s.unit, t))),
    aim: BREATH,
  },
  creatureCast: {
    // Spells of its own and raising the fallen are one type with two supplies.
    has: (unit) => castsOf(unit.creature, unit.path) > 0 || canEverRevive(unit),
    refusal: (_b, unit) => (unit.castsLeft <= 0 && revivesLeft(unit) <= 0 ? "noUses" : null),
    left: (unit) => unlimited(unit.castsLeft + revivesLeft(unit)),
    hasTarget: ({ state, b, unit }) => {
      if (reviveTargets(state, b, unit).length > 0) return true;
      if (unit.castsLeft <= 0) return false;
      const turn = b.activeId === unit.id ? b : { ...b, activeId: unit.id };
      return creatureCastAims(b, unit).some((aim) => castRefusal(state, turn, { type: "creatureCast", ...aim }) === null);
    },
    aim: null,
  },
};

const TYPES = STRIKE_TYPES as Readonly<Record<string, StrikeTypeDef | undefined>>;

/** The stack as the handlers ask about it. */
export function striker(state: GameState, b: BattleState, unit: BattleUnit): Striker {
  let reach: Map<number, number> | null = null;
  return { state, b, unit, reach: () => (reach ??= reachable(state, b, unit)) };
}

/** Nobody strikes in the placement before the battle, after its end or dead. */
const canAct = (b: BattleState, unit: BattleUnit): boolean => b.winner === null && b.phase === "fight" && unit.count > 0;

/** The aimed part of a type the unit has and can use now, or null. */
function usable({ b, unit }: Striker, type: AimedStrike): Aim | null {
  const def = TYPES[type];
  return def?.aim && canAct(b, unit) && def.has(unit) && def.refusal(b, unit) === null ? def.aim : null;
}

/** The types the unit has at all, each open or with the reason why not. The unit is asked about as if it were its turn. */
export function strikeOptions(state: GameState, b: BattleState, unit: BattleUnit): StrikeOption[] {
  if (!canAct(b, unit)) return [];
  const s = striker(state, b, unit);
  return (Object.entries(STRIKE_TYPES) as [StrikeType, StrikeTypeDef][])
    .filter(([, def]) => def.has(unit))
    .map(([type, def]) => ({ type, refusal: def.refusal(b, unit) ?? (def.hasTarget(s) ? null : "noTarget"), left: def.left(unit) }));
}

/** Every strike of the type open to the unit now, target after target in their order on the field. */
export function strikeChoices(s: Striker, type: AimedStrike): StrikeChoice[] {
  const aim = usable(s, type);
  return aim ? enemies(s).flatMap((t) => aim.places(s, t).map((place) => ({ type, targetId: t.id, place }))) : [];
}

/** The places from which the unit can strike the target with the type now, or why there are none. */
export function strikePlaces(state: GameState, b: BattleState, unit: BattleUnit, type: AimedStrike, targetId: number): { places: StrikePlace[] } | { refusal: PlaceRefusal } {
  const target = b.units.find((u) => u.id === targetId);
  if (!isEnemy(unit, target)) return { refusal: "notEnemy" };
  const s = striker(state, b, unit);
  const aim = usable(s, type);
  if (!aim) return { refusal: "typeRefused" };
  const places = aim.places(s, target);
  return places.length > 0 ? { places } : { refusal: aim.refusal(s, target) };
}

/** Where the head of the unit is when it makes the strike. */
export function strikeHead(unit: BattleUnit, choice: StrikeChoice): Hex {
  return TYPES[choice.type]?.aim?.standsAt(unit, choice.place) ?? own(unit);
}

/** The battle action that makes the strike. */
export function strikeAction(choice: StrikeChoice): BattleAction {
  const aim = TYPES[choice.type]?.aim;
  if (!aim) throw new Error(`No strike ${choice.type}`);
  return aim.action(choice);
}

/** The strike an action asks for, or null when it asks for something else. */
function choiceOf(action: BattleAction, s: Striker): StrikeChoice | null {
  for (const def of Object.values(TYPES)) {
    const choice = def?.aim?.choice(action, s);
    if (choice) return choice;
  }
  return null;
}

/** Is the action a strike that is open to the unit now: one of the offered places? */
export function strikeLegal(state: GameState, b: BattleState, unit: BattleUnit, action: BattleAction): boolean {
  const s = striker(state, b, unit);
  const choice = choiceOf(action, s);
  if (!choice) return false;
  const [aim, target] = [usable(s, choice.type), b.units.find((u) => u.id === choice.targetId)];
  if (!aim || !isEnemy(unit, target)) return false;
  // Two choices are the same strike when they make the same action: a shot has one, whatever its place.
  const asked = JSON.stringify(aim.action(choice));
  return aim.places(s, target).some((place) => JSON.stringify(aim.action({ ...choice, place })) === asked);
}

/** Makes the strike of a legal action (mutates); true when the walk to it was cut short and the action ends there. */
export function performStrike(state: GameState, b: BattleState, unit: BattleUnit, action: BattleAction, events: BattleEvent[]): boolean {
  const choice = choiceOf(action, striker(state, b, unit));
  return choice ? (TYPES[choice.type]?.aim?.strike(state, b, unit, choice, events) ?? false) : false;
}

/** The battle as the side sees it: without the traps the other side has hidden. */
function seenBy(side: Side, b: BattleState): BattleState {
  const seen = b.spellObstacles.filter((o) => o.revealed || o.side === side);
  return seen.length === b.spellObstacles.length ? b : { ...b, spellObstacles: seen };
}

/** One loss a strike caused: a blow, a shot, or a breath on one of the stacks of its line. */
type Blow = Pick<Extract<BattleEvent, { type: "strike" }>, "targetId" | "damage" | "killed" | "retaliation">;

const blowsOf = (events: BattleEvent[]): Blow[] => events.flatMap((e) => (e.type === "strike" || e.type === "breathHit" ? [{ targetId: e.targetId, damage: e.damage, killed: e.killed, retaliation: e.type === "strike" && e.retaliation }] : []));

/** What the blows on one stack come to over the outcomes, and `between` them where that is more. */
function hitOf(unit: BattleUnit, outcomes: Blow[][], between?: Span): StrikeHit {
  const sums = outcomes.map((blows) => ({ damage: blows.reduce((n, e) => n + e.damage, 0), killed: blows.reduce((n, e) => n + e.killed, 0) }));
  const [damage, killed] = [sums.map((s) => s.damage), sums.map((s) => s.killed)];
  const [low, high] = [between ?? { min: Infinity, killsMin: Infinity }, between ?? { max: 0, killsMax: 0 }];
  return { unitId: unit.id, side: unit.side, min: Math.min(low.min, ...damage), max: Math.max(high.max, ...damage), killsMin: Math.min(low.killsMin, ...killed), killsMax: Math.max(high.killsMax, ...killed) };
}

/**
 * What comes of the strike, or null when it is not legal: whom it hits and the least and greatest damage and losses of
 * each over the whole action, both blows of a double strike or shot together, and of the attacker from the answer.
 * Without luck and without what abilities do by chance; a trap of the enemy that the side does not see is left out.
 */
export function strikePreview(state: GameState, b: BattleState, unit: BattleUnit, choice: StrikeChoice): StrikePreview | null {
  const aim = TYPES[choice.type]?.aim;
  if (!aim || !strikeLegal(state, b, unit, aim.action(choice))) return null;
  const target = getUnit(b, choice.targetId);
  const from = aim.standsAt(unit, choice.place);
  const s = striker(state, b, unit);
  const tried = rehearse(state, seenBy(unit.side, b), unit.id, target.id, (copy) => {
    const events: BattleEvent[] = [];
    aim.strike(state, copy, getUnit(copy, unit.id), choice, events);
    return events;
  });
  const outcomes = tried.outcomes.map(blowsOf);
  const on = (u: BattleUnit): StrikeHit => hitOf(u, outcomes.map((blows) => blows.filter((e) => !e.retaliation && e.targetId === u.id)), tried.between.get(u.id));
  const answer = hitOf(unit, outcomes.map((blows) => blows.filter((e) => e.retaliation)), tried.between.get(unit.id));
  const others = new Set(outcomes.flat().flatMap((e) => (e.retaliation || e.targetId === target.id ? [] : [e.targetId])));
  return {
    target: on(target),
    retaliation: answer.max > 0 ? answer : null,
    terms: aim.terms(s, target, from),
    hits: b.units.filter((u) => others.has(u.id)).map(on),
    helpers: aim.helpers(s, target).map((u) => u.id),
    zoneOwners: zoneOwners(b, unit, from).map((u) => u.id),
  };
}
