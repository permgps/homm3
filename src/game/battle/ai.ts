// Battle AI: one action for the side whose turn it is — neutral stacks,
// computer heroes, a human side under auto-battle or quick battle, and every
// war machine its hero does not control. It only reads the state and returns
// an action (applying it is a command); it never draws from the battle RNG.
// Every threshold and weight comes from docs/mechanics/battle-ai.md (config.ts).
import { newStack, type ArmySlot, type BattleState, type BattleTactic, type BattleUnit, type GameState, type Hex, type Side } from "../core";
import { total, unitBonuses } from "../bonus";
import { AI_RETREAT_STRENGTH_PERCENT, AI_SURRENDER_MAX_GOLD_PERCENT } from "../config";
import { armyStrength } from "../hero";
import { isShooter } from "./abilities";
import { aiValueOf, better, healthLeft, hpOf, meleeScore, shootScore, type Scored } from "./aiScore";
import { bestCreatureCast, bestSpell } from "./aiCast";
import { failedSiege, flies, hasShots, insideWalls, onGate, pathToDefender, salliesOut } from "./aiSiege";
import { bestBreath, linedUp, sharedLines } from "./aiBreath";
import { tacticAction, tacticPlacement } from "./aiTactics";
import type { GuardWatch } from "./aiWatch";
import { coverHex, hexAt, screenMove, stepBack } from "./aiZones";
import { bannerBearer, canCarryBanner, canPassBanner } from "./banner";
import type { BattleAction, BattleEvent } from "./events";
import { exitCheck } from "./exit";
import { hexDistance, hexIndex } from "./hex";
import { PLAIN, compareStanding, standing } from "./relief";
import { activeUnit, alive, applyAction, getUnit, isLegal, tacticsSide } from "./rules";
import { canHeal, isAutoMachine, missingHp, tentHealMax } from "./machines";
import { autoCatapultTarget } from "./siege";
import { ownerSide } from "./spells";
import { strikeStance } from "./stance";
import { strikeAction, strikeChoices, strikeHead, striker } from "./strikes";
import { stepToward } from "./walk";

export { meleeScore } from "./aiScore";

// ---------------------------------------------------------------------------
// Leaving a hopeless battle (docs/mechanics/battle-ai.md#what-we-adopt, step 2)

/** The side's living creature stacks (summoned ones included, war machines not) as an army, with their experience. */
function sideArmy(b: BattleState, side: Side): ArmySlot[] {
  return b.units.filter((u) => u.count > 0 && u.machine === null && ownerSide(u) === side).map((u) => newStack(u.creature, u.count, u.exp, u.path));
}

/**
 * Retreat or surrender for a hopeless side: only a computer player's side
 * with a hero, not a town's defender, whose player owns a town with a tavern;
 * hopeless when its army strength is below AI_RETREAT_STRENGTH_PERCENT of the
 * enemy's (armyStrength, the one estimate) or the siege failed. It surrenders
 * when exitCheck allows and the price is at most AI_SURRENDER_MAX_GOLD_PERCENT
 * of its gold, else retreats when exitCheck allows. Null: it fights on.
 */
function leaveAction(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const own = b.sides[side];
  if (own.heroId === null || own.owner === null || (side === 1 && own.townId !== null)) return null;
  const player = state.players.find((p) => p.id === own.owner);
  if (!player || player.isHuman) return null;
  if (!state.objects.some((o) => o.kind === "town" && o.owner === player.id && o.built.includes("tavern"))) return null;
  const enemy: Side = side === 0 ? 1 : 0;
  const mine = armyStrength(state, sideArmy(b, side), own.heroId);
  const theirs = Math.max(1, armyStrength(state, sideArmy(b, enemy), b.sides[enemy].heroId));
  if (mine * 100 >= theirs * AI_RETREAT_STRENGTH_PERCENT && !failedSiege(b, side)) return null;
  const surrender = exitCheck(state, b, side, "surrender");
  if (surrender.ok && surrender.cost * 100 <= player.resources.gold * AI_SURRENDER_MAX_GOLD_PERCENT) return { type: "surrender" };
  return exitCheck(state, b, side, "retreat").ok ? { type: "retreat" } : null;
}

// ---------------------------------------------------------------------------
// War machines (docs/mechanics/battle-ai.md#what-we-adopt, step 4)

/**
 * A war machine's turn: the ballista takes the shot with the highest shot
 * score; the first aid tent heals the own creature stack with the highest
 * restorable value — min(mean heal, missing health) / creature health × AI
 * value, ties to the lower id; the catapult takes the automatic aim of
 * siege.md. A machine with nothing to do defends. Always a legal action.
 */
function machineAction(state: GameState, b: BattleState, unit: BattleUnit): BattleAction {
  const side = ownerSide(unit);
  if (unit.machine === "ballista") {
    let best: Scored | null = null;
    for (const choice of strikeChoices(striker(state, b, unit), "shoot")) {
      const e = getUnit(b, choice.targetId);
      if (ownerSide(e) === side) continue;
      const c: Scored = { action: strikeAction(choice), score: shootScore(state, b, unit, e), targetId: e.id, hex: 0 };
      if (better(c, best)) best = c;
    }
    if (best) return best.action;
  }
  if (unit.machine === "firstAidTent") {
    const heal = (1 + tentHealMax(state, b, unit)) / 2;
    let best: Scored | null = null;
    for (const u of b.units) {
      if (!canHeal(state, b, unit, u)) continue;
      const c: Scored = { action: { type: "heal", targetId: u.id }, score: (Math.min(heal, missingHp(state, b, u)) / hpOf(state, b, u)) * aiValueOf(u), targetId: u.id, hex: 0 };
      if (better(c, best)) best = c;
    }
    if (best && best.score > 0) return best.action;
  }
  if (unit.machine === "catapult") {
    const aim = autoCatapultTarget(state, b, side);
    if (aim !== null) return { type: "catapultShot", segment: aim };
  }
  return { type: "defend" };
}

// ---------------------------------------------------------------------------
// A creature's turn (docs/mechanics/battle-ai.md#what-we-adopt, step 5)

function creatureAction(state: GameState, b: BattleState, unit: BattleUnit): BattleAction {
  const enemies = alive(b).filter((u) => u.side !== unit.side);
  // A town's defender keeps behind its walls, until neither side can do anything there but wait.
  const walled = !!b.siege && ownerSide(unit) === 1 && !salliesOut(b);
  let shot: Scored | null = null;
  let blow: Scored | null = null;

  const me = striker(state, b, unit);
  for (const choice of strikeChoices(me, "shoot")) {
    const c: Scored = { action: strikeAction(choice), score: shootScore(state, b, unit, getUnit(b, choice.targetId)), targetId: choice.targetId, hex: 0 };
    if (better(c, shot)) shot = c;
  }
  const reach = me.reach();
  const shared = sharedLines(state, b, unit);
  for (const choice of strikeChoices(me, "melee")) {
    const [e, h] = [getUnit(b, choice.targetId), strikeHead(unit, choice)];
    // Such a defender strikes only from inside its walls or from the gate; it does not walk out.
    if (walled && !insideWalls(b, h) && !onGate(b, h)) continue;
    const c: Scored = { action: strikeAction(choice), score: meleeScore(state, b, unit, e, h), targetId: e.id, hex: hexIndex(b, h.x, h.y), standing: standing(b, strikeStance(unit, e, h).attacker, isShooter(unit)), lined: linedUp(b, unit, h, shared) };
    if (better(c, blow)) blow = c;
  }
  const open = walled ? [...reach.keys()].filter((i) => insideWalls(b, hexAt(b, i)) || onGate(b, hexAt(b, i))) : [...reach.keys()];
  const best = shot && (!blow || better(shot, blow)) ? shot : blow;
  const breath = bestBreath(me);
  // A spell of the creature or the raising of the fallen is its whole turn: it has to be worth more than every strike.
  const cast = bestCreatureCast(state, b, unit);
  if (cast && cast.score > Math.max(best?.score ?? 0, breath?.score ?? 0)) return cast.action;
  const back = shot ? null : stepBack(state, b, unit, open, blow, shared);
  if (back) return back;
  // A breath has few uses: it has to be worth more than the best strike.
  if (breath && breath.score > (best?.score ?? 0)) return breath.action;
  if (best && best.score > 0) return best.action;

  // Holding back — cover, waiting, standing — is for a side with a shooter to wait for; the other side goes forward.
  const enemyToAct = [...b.queue, ...b.waitQueue].some((id) => enemies.some((e) => e.id === id));
  const canWait = !unit.waited && enemyToAct;
  if (hasShots(b, unit.side)) {
    const place = coverHex(state, b, unit, open, shared);
    if (place && (place.x !== unit.x || place.y !== unit.y)) return { type: "move", to: place };
    if (place) return canWait ? { type: "wait" } : { type: "defend" };
    if (!walled && canWait) return { type: "wait" };
  }
  if (best) return best.action;
  if (walled || enemies.length === 0) return { type: "defend" };

  // A siege walker with no way to any defender heads for the gate or a breach, whichever is nearer.
  if (b.siege && ownerSide(unit) === 0 && !flies(unit) && !pathToDefender(b, unit)) {
    const goals = [...b.siege.gate.hexes, ...b.siege.walls.filter((w) => w.hp <= 0).flatMap((w) => w.hexes)].map((i) => hexAt(b, i));
    const goal = goals.reduce<Hex | null>((m, g) => (m === null || hexDistance(unit, g) < hexDistance(unit, m) ? g : m), null);
    const to = goal ? stepToward(state, b, unit, reach, [goal], shared) : null;
    return to ? { type: "move", to } : { type: "defend" };
  }
  // Everyone else closes the distance to the nearest enemy.
  const to = stepToward(state, b, unit, reach, enemies, shared);
  return to ? { type: "move", to } : { type: "defend" };
}

// ---------------------------------------------------------------------------
// The banner (docs/mechanics/battle-ai.md#the-banner)

/** How long the unit would stand as the bearer: its whole remaining health × its defense with every bonus, the banner's own included. */
function sturdiness(state: GameState, b: BattleState, unit: BattleUnit): number {
  const sides = structuredClone(b.sides);
  sides[unit.side].banner!.unitId = unit.id;
  const defense = total(unitBonuses(state, { ...b, sides }, unit.id), "defense");
  return healthLeft(state, b, unit) * Math.max(0, defense);
}

/** Handing the banner of the side over to its sturdiest stack that does not shoot (the bearer among equals, then the lower id), or null to keep it. */
function bannerAction(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const bearer = bannerBearer(b, side);
  if (!bearer || !b.sides[side].banner?.passable) return null;
  const [best] = b.units
    .filter((u) => !isShooter(u) && (u.id === bearer.id ? canCarryBanner(side, u) : canPassBanner(b, side, u.id)))
    .map((u) => ({ id: u.id, value: sturdiness(state, b, u) }))
    .sort((p, q) => q.value - p.value || Number(q.id === bearer.id) - Number(p.id === bearer.id) || p.id - q.id);
  return best && best.id !== bearer.id ? { type: "passBanner", unitId: best.id } : null;
}

// ---------------------------------------------------------------------------
// The tactics phase (docs/mechanics/battle-ai.md#relief)

/**
 * The next placement of the tactics phase, or its end: the shooters with shots, the greatest AI value × count first (a
 * tie to the lower id), each on the best free relief of the strip for a shooter, of equal ones on the lowest index; a
 * shooter without a hex better than plain ground stays. Then the sturdiest other stacks step in front of the shooters
 * (screenMove), or with a tactic of auto-battle the guards take their places (tacticPlacement). One stack a call; a
 * stack in its place is passed over.
 */
function tacticsAction(state: GameState, b: BattleState, tactic: BattleTactic | undefined): BattleAction {
  const side = tacticsSide(b);
  const pass = side === null ? null : bannerAction(state, b, side);
  if (pass) return pass;
  const shooters = alive(b)
    .filter((u) => u.side === side && u.machine === null && isShooter(u) && u.shots > 0)
    .sort((p, q) => q.count * aiValueOf(q) - p.count * aiValueOf(p) || p.id - q.id);
  for (const unit of shooters) {
    const move = (h: Hex): BattleAction => ({ type: "tacticsMove", unitId: unit.id, to: { x: h.x, y: h.y } });
    const [place] = b.relief
      .map((hex) => ({ hex, standing: standing(b, hex, true), index: hexIndex(b, hex.x, hex.y) }))
      .filter((p) => compareStanding(p.standing, PLAIN) > 0 && isLegal(state, b, move(p.hex)))
      .sort((p, q) => compareStanding(q.standing, p.standing) || p.index - q.index);
    if (place && (place.hex.x !== unit.x || place.hex.y !== unit.y)) return move(place.hex);
  }
  if (side === null) return { type: "endTactics" };
  return (tactic && tactic !== "rush" ? tacticPlacement(state, b, side, tactic) : screenMove(state, b, side, shooters)) ?? { type: "endTactics" };
}

/**
 * One legal action for the side whose turn it is (docs/mechanics/battle-ai.md#what-we-adopt):
 * the tactics phase hands the banner over, puts shooters on relief and ends; an uncontrolled war machine takes its
 * machine action; otherwise a hopeless computer side leaves, then the side hands its banner
 * over while it still may, then its hero casts the best spell worth its mana (the next call, with the cast of
 * the round spent, chooses the unit's action), then a war machine or creature
 * acts by its scores. Pure: the state, the battle and its RNG are untouched. `tactic`: how a human wants the stacks of
 * the side moved (docs/mechanics/battle-ai.md#tactics-of-auto-battle); without it, and with `rush`, the play is that of
 * every computer player. The decision is that of `chooseTurn`.
 */
export const chooseAction = (state: GameState, b: BattleState, tactic?: BattleTactic, watch: GuardWatch | null = null): BattleAction => chooseTurn(state, b, tactic, watch).action;

/**
 * The action of `chooseAction`, and what the side has to remember for its next one: whoever plays a side with a tactic
 * hands back the watch of the decision before, and null for the first one after the tactic was chosen.
 */
export function chooseTurn(state: GameState, b: BattleState, tactic?: BattleTactic, watch: GuardWatch | null = null): { action: BattleAction; watch: GuardWatch | null } {
  const plain = plainAction(state, b, tactic);
  if (plain) return { action: plain, watch };
  const unit = activeUnit(b);
  const turn = tactic ? tacticAction(state, b, unit, tactic, watch, creatureAction) : { action: null, watch: null };
  return { action: turn.action ?? creatureAction(state, b, unit), watch: turn.watch };
}

/** The decisions that are the same under every tactic, and the tactics phase; null when it is the turn of a creature stack. */
function plainAction(state: GameState, b: BattleState, tactic: BattleTactic | undefined): BattleAction | null {
  if (b.phase === "tactics") return tacticsAction(state, b, tactic);
  const unit = activeUnit(b);
  if (isAutoMachine(state, b, unit)) return machineAction(state, b, unit);
  const side = unit.side;
  if (ownerSide(unit) === side) {
    const leave = leaveAction(state, b, side);
    if (leave) return leave;
  }
  const pass = bannerAction(state, b, side);
  if (pass) return pass;
  const cast = bestSpell(state, b, side);
  if (cast) return cast;
  return unit.machine !== null ? machineAction(state, b, unit) : null;
}

/** The side whose move it is: the one that places its stacks, or the one the acting stack fights for now. */
export const actingSide = (b: BattleState): Side => (b.phase === "tactics" ? (tacticsSide(b) ?? 0) : activeUnit(b).side);

/** Plays the battle to the end with both sides on AI (a tactics phase included), each with its tactic if it has one. */
export function autoResolve(state: GameState, b: BattleState, tactics: Partial<Record<Side, BattleTactic>> = {}): BattleEvent[] {
  const events: BattleEvent[] = [];
  const watches: Partial<Record<Side, GuardWatch | null>> = {};
  for (let guard = 0; b.winner === null && guard < 100_000; guard++) {
    const side = actingSide(b);
    const turn = chooseTurn(state, b, tactics[side], watches[side]);
    watches[side] = turn.watch;
    events.push(...applyAction(state, b, turn.action));
  }
  return events;
}
