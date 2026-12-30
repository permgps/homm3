// Army commands: moving, merging, swapping and splitting stacks, and dismissing
// a hero. An army is a hero's army or a town's garrison row: a dense list of
// at most MAX_ARMY_SLOTS stacks; a target slot at or beyond the list's length
// names an empty slot (the stack is appended). docs/mechanics/hero-screen.md#army-actions
import { appendStack, joinStack, newStack, replaceStack, sameKind, splitOff, type ArmyRef, type ArmySlot, type CommandOutcome, type GameState, type Hero, type Refusal, type TownObject } from "../core";
import { HERO_MEETING_DISTANCE, MAX_ARMY_SLOTS } from "../config";
import { armyWeight, armyWith, fitsAuthority, heroAuthority, mostThatFits } from "./authority";
import type { HeroEvent } from "./events";
import { mergeLosses, type LevelLoss } from "./levelLosses";

type Outcome = CommandOutcome<HeroEvent>;

const refuse = (): Outcome => ({ ok: false, reason: "invalid" });

const isIndex = (n: unknown, below: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < below;

/** The army a reference names: its stacks, the hero who leads it (if any), the town of a garrison, and whether it is the rest of a garrison a hero leads. */
interface ArmyHolder {
  army: ArmySlot[];
  hero: Hero | null;
  town: TownObject | null;
  rest: boolean;
}

const townOf = (state: GameState, townId: number): TownObject | undefined => {
  const obj = state.objects.find((o) => o.id === townId);
  return obj?.kind === "town" ? obj : undefined;
};

/**
 * Resolves a reference: a hero's army, or a town's garrison (TownObject.garrison). While a hero leads the garrison that is
 * the rest which did not fit into its army; the army itself is named by the hero
 * (docs/mechanics/creature-growth-paths.md#formula). Undefined when it names nothing.
 */
function holderOf(state: GameState, ref: ArmyRef): ArmyHolder | undefined {
  if (ref?.kind === "hero") {
    const hero = state.heroes.find((h) => h.id === ref.heroId);
    return hero && { army: hero.army, hero, town: null, rest: false };
  }
  if (ref?.kind === "garrison") {
    const town = townOf(state, ref.townId);
    if (!town || town.owner === null) return undefined;
    return { army: town.garrison, hero: null, town, rest: town.garrisonHeroId !== null };
  }
  return undefined;
}

/** Whether the hero is one of the town's two heroes: its visiting hero (at the entrance) or its garrison hero. */
function inTown(town: TownObject, hero: Hero): boolean {
  if (town.garrisonHeroId === hero.id) return true;
  return town.visitingHeroId === hero.id && hero.x === town.x && hero.y === town.y;
}

/** Whether the two heroes are the garrison hero and the visiting hero of one town. Pure. */
export function sameTownHeroes(state: GameState, a: Hero, b: Hero): boolean {
  return a !== b && state.objects.some((o) => o.kind === "town" && inTown(o, a) && inTown(o, b));
}

/**
 * Whether stacks may pass between the two armies: one owner, and the same
 * army, two heroes on adjacent tiles, the same town's garrison row, or a
 * garrison row and that town's visiting or garrison hero.
 */
function canExchange(state: GameState, a: ArmyHolder, b: ArmyHolder): boolean {
  if (a.army === b.army) return true;
  const ownerOf = (h: ArmyHolder) => h.hero?.owner ?? h.town!.owner;
  if (ownerOf(a) !== ownerOf(b)) return false;
  if (a.town && b.town) return a.town === b.town;
  const garrison = a.town ? a : b.town ? b : null;
  if (garrison) {
    const other = garrison === a ? b : a;
    return other.hero !== null && inTown(garrison.town!, other.hero);
  }
  const ha = a.hero!;
  const hb = b.hero!;
  return Math.max(Math.abs(ha.x - hb.x), Math.abs(ha.y - hb.y)) === HERO_MEETING_DISTANCE || sameTownHeroes(state, ha, hb);
}

/** A move that may be made: `moving` is the whole stack, `count` how many of it go, `occupant` the stack in the target cell. */
type Move = { ok: true; source: ArmyHolder; target: ArmyHolder; moving: ArmySlot; count: number; occupant: ArmySlot | undefined };

/** The stacks a move is about; refused as moveStack says, Authority and the giver's last stack apart (weightRefusal). Pure. */
function resolveMove(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number, part?: number): Move | Refusal {
  const source = holderOf(state, from);
  const target = holderOf(state, to);
  if (!source || !target || !canExchange(state, source, target)) return { ok: false, reason: "invalid" };
  if (!isIndex(fromSlot, source.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return { ok: false, reason: "invalid" };
  const same = source.army === target.army;
  if (same && fromSlot === toSlot) return { ok: false, reason: "invalid" };
  const moving = source.army[fromSlot];
  const count = part ?? moving.count;
  if (!Number.isInteger(count) || count < 1 || count > moving.count) return { ok: false, reason: "invalid" };
  const occupant: ArmySlot | undefined = target.army[toSlot];
  const swap = occupant !== undefined && !sameKind(occupant, moving);
  if (count < moving.count && (same || swap)) return { ok: false, reason: "invalid" };
  // Nothing enters the rest of a garrison, by a swap neither.
  if (target.rest || (source.rest && swap)) return { ok: false, reason: "garrisonRest" };
  return { ok: true, source, target, moving, count, occupant };
}

/** The army with another stack in the place of the one in `slot`; the army itself is not changed. */
function armyReplacing(army: readonly ArmySlot[], slot: number, stack: ArmySlot): ArmySlot[] {
  const changed = [...army];
  replaceStack(changed, slot, stack);
  return changed;
}

/** Why Authority forbids the move: of a stack with the number it does allow, of a swap (asked of both heroes) without one. Null when it does not. */
function authorityRefusal({ source, target, moving, count, occupant }: Move, fromSlot: number, toSlot: number): Refusal | null {
  if (source.army === target.army) return null;
  const allows = (hero: Hero | null, after: ArmySlot[]) => !hero || fitsAuthority(hero.army, after, hero.level);
  if (occupant && !sameKind(occupant, moving)) {
    const both = allows(target.hero, armyReplacing(target.army, toSlot, moving)) && allows(source.hero, armyReplacing(source.army, fromSlot, occupant));
    return both ? null : { ok: false, reason: "authority" };
  }
  const part = newStack(moving.creature, count, moving.exp, moving.path);
  if (allows(target.hero, armyWith(target.army, part))) return null;
  return { ok: false, reason: "authority", most: mostThatFits(target.army, moving, target.hero!.level) };
}

/** Whether the move would leave a hero without a stack: its last one goes whole to another army and none comes back. */
function takesLastStack({ source, target, moving, count, occupant }: Move): boolean {
  const swap = occupant !== undefined && !sameKind(occupant, moving);
  return source.army !== target.army && source.hero !== null && source.army.length === 1 && !swap && count === moving.count;
}

/**
 * Why the move is refused by what the heroes would lead after it: by Authority, or "rule" for the last stack of the giver.
 * When a part of that stack may go, Authority answers with its number; at least one creature stays, for the whole does not fit.
 */
function weightRefusal(move: Move, fromSlot: number, toSlot: number): Refusal | null {
  const heavy = authorityRefusal(move, fromSlot, toSlot);
  if (takesLastStack(move)) return heavy?.most ? heavy : { ok: false, reason: "rule" };
  return heavy;
}

/** What a move of stacks would mean for the Authority of one hero: the weight led now and after it. */
export interface AuthorityChange {
  heroId: number;
  weight: number;
  after: number;
  limit: number;
  fits: boolean;
}

/** The changes of the heroes among the armies, each given with what it would lead instead. */
function changes(armies: [ArmyHolder, ArmySlot[]][]): AuthorityChange[] {
  return armies.flatMap(([{ hero }, after]) =>
    hero ? [{ heroId: hero.id, weight: armyWeight(hero.army), after: armyWeight(after), limit: heroAuthority(hero.level), fits: fitsAuthority(hero.army, after, hero.level) }] : [],
  );
}

/**
 * The Authority of the heroes of both armies once the whole stack goes over to the army `to` by a plain transfer, into a
 * free place or its equal stack; places are not asked. The hero who gives comes first. The last stack of a hero never goes
 * whole (moveStack): of it only the one who takes is told, and only when the whole would not fit. Empty within one army
 * and for an unknown army or stack. Pure.
 */
export function transferAuthority(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef): AuthorityChange[] {
  const source = holderOf(state, from);
  const target = holderOf(state, to);
  const moving = source?.army[fromSlot];
  if (!source || !target || !moving || source.army === target.army) return [];
  const taker: [ArmyHolder, ArmySlot[]] = [target, armyWith(target.army, moving)];
  if (source.hero && source.army.length === 1) return changes([taker]).filter((c) => !c.fits);
  return changes([[source, source.army.filter((_, i) => i !== fromSlot)], taker]);
}

/**
 * The same once the two stacks change places; null when moving onto `toSlot` is no swap between two armies (an empty or a
 * merging place, one army, or a move refused for another reason than Authority). Pure.
 */
export function swapAuthority(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number): AuthorityChange[] | null {
  const move = resolveMove(state, from, fromSlot, to, toSlot);
  if (!move.ok || !move.occupant || sameKind(move.occupant, move.moving) || move.source.army === move.target.army) return null;
  return changes([
    [move.source, armyReplacing(move.source.army, fromSlot, move.occupant)],
    [move.target, armyReplacing(move.target.army, toSlot, move.moving)],
  ]);
}

/**
 * Moves the stack in `fromSlot` to `toSlot` of the target army: an empty slot
 * (at or beyond the army's length) appends it, the same creature of the same path merges (the experience becomes the average, core/army.ts), another
 * stack swaps. `count` moves only so many of the stack, to an empty or merging slot of another army. Either army may be a hero's or a town's garrison: two
 * heroes must belong to one owner and be the same hero, stand on adjacent
 * tiles or be the garrison and visiting heroes of one town; a garrison exchanges with itself and with its town's visiting or
 * garrison hero, and while a hero leads it, it only gives stacks away. Refused "invalid" for a bad reference, pairing, cell or count,
 * "garrisonRest" for a stack that would enter the rest of a led garrison,
 * "authority" when a hero's army would become too heavy, with the number that may go (none for a swap,
 * which is asked of both heroes), and "rule" when a hero would be left without a stack and no part of its last one is
 * named by Authority (a garrison without a hero may become empty). Emits stackMoved. Mutates after validating.
 */
export function moveStack(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number, part?: number): Outcome {
  const move = resolveMove(state, from, fromSlot, to, toSlot, part);
  if (!move.ok) return move;
  const refusal = weightRefusal(move, fromSlot, toSlot);
  if (refusal) return refusal;
  const { moving, count, occupant } = move;
  const [source, target] = [move.source.army, move.target.army];

  if (occupant && !sameKind(occupant, moving)) {
    replaceStack(source, fromSlot, occupant);
    replaceStack(target, toSlot, moving);
  } else {
    const whole = count === moving.count;
    const going = whole ? moving : splitOff(moving, count);
    // Out of its army first: a stack that moves within a full one leaves its own place free.
    if (whole) source.splice(fromSlot, 1);
    if (occupant) joinStack(occupant, going);
    else appendStack(target, going);
  }
  return { ok: true, events: [{ type: "stackMoved", from, fromSlot, to, toSlot }] };
}

/** What moving the stack would cost by a merge (mergeLosses); empty for a move without one and for a refused move. Pure. */
export function moveLosses(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number, part?: number): LevelLoss[] {
  const move = resolveMove(state, from, fromSlot, to, toSlot, part);
  if (!move.ok || !move.occupant || !sameKind(move.occupant, move.moving) || weightRefusal(move, fromSlot, toSlot)) return [];
  const { creature, exp, path } = move.moving;
  return mergeLosses([move.occupant], [newStack(creature, move.count, exp, path)]);
}

/**
 * Splits `count` creatures off the stack in `fromSlot` into an empty slot of the
 * same army (at or beyond its length; the new stack is appended) — a hero's
 * army or a town's garrison ("garrisonRest" while a hero leads it). The source keeps at least one creature and
 * the army at most MAX_ARMY_SLOTS stacks. Emits stackSplit. Mutates after
 * validating. (The battle helper splitStack splits across hexes at deployment
 * and is unrelated.)
 */
export function splitArmyStack(state: GameState, ref: ArmyRef, fromSlot: number, toSlot: number, count: number): Outcome {
  const holder = holderOf(state, ref);
  if (!holder || !isIndex(fromSlot, holder.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return refuse();
  if (holder.rest) return { ok: false, reason: "garrisonRest" };
  const army = holder.army;
  const stack = army[fromSlot];
  if (toSlot < army.length || army.length >= MAX_ARMY_SLOTS) return refuse();
  if (!Number.isInteger(count) || count < 1 || count >= stack.count) return refuse();
  appendStack(army, splitOff(stack, count));
  return { ok: true, events: [{ type: "stackSplit", ref, fromSlot, toSlot, count }] };
}

/** Whether the hero may be dismissed: not the player's last hero while the player owns no town. Pure. */
export function canDismissHero(state: GameState, heroId: number): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return false;
  const lastHero = state.heroes.filter((h) => h.owner === hero.owner).length === 1;
  const hasTown = state.objects.some((o) => o.kind === "town" && o.owner === hero.owner);
  return !lastHero || hasTown;
}

/**
 * Removes the hero from the game. Refused (`"rule"`) for the player's last hero
 * while the player owns no town (the player would be left with nothing).
 * Emits heroDismissed. Mutates after validating.
 */
export function dismissHero(state: GameState, heroId: number): Outcome {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return refuse();
  if (!canDismissHero(state, heroId)) return { ok: false, reason: "rule" };
  state.heroes.splice(state.heroes.indexOf(hero), 1);
  // It leaves the town it stood in or guarded.
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    if (obj.visitingHeroId === heroId) obj.visitingHeroId = null;
    if (obj.garrisonHeroId === heroId) obj.garrisonHeroId = null;
  }
  return { ok: true, events: [{ type: "heroDismissed", heroId, owner: hero.owner }] };
}
