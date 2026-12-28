// Army commands: moving, merging, swapping and splitting stacks, and dismissing
// a hero. An army is a hero's army or a town's garrison row: a dense list of
// at most MAX_ARMY_SLOTS stacks; a target slot at or beyond the list's length
// names an empty slot (the stack is appended). docs/mechanics/hero-screen.md#army-actions
import { appendStack, joinStack, replaceStack, sameKind, splitOff, type ArmyRef, type ArmySlot, type CommandOutcome, type GameState, type Hero, type TownObject } from "../core";
import { HERO_MEETING_DISTANCE, MAX_ARMY_SLOTS } from "../config";
import type { HeroEvent } from "./events";
import { mergeLosses, type LevelLoss } from "./levelLosses";

type Outcome = CommandOutcome<HeroEvent>;

const refuse = (): Outcome => ({ ok: false, reason: "invalid" });

const isIndex = (n: unknown, below: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < below;

/** The army a reference names: its stacks, the hero who leads it (if any) and the town of a garrison row. */
interface ArmyHolder {
  army: ArmySlot[];
  hero: Hero | null;
  town: TownObject | null;
}

const townOf = (state: GameState, townId: number): TownObject | undefined => {
  const obj = state.objects.find((o) => o.id === townId);
  return obj?.kind === "town" ? obj : undefined;
};

/**
 * Resolves a reference: a hero's army, or a town's garrison row — the garrison
 * hero's army when the town has one, else TownObject.garrison
 * (docs/mechanics/garrison.md#what-we-adopt). Undefined when it names nothing.
 */
function holderOf(state: GameState, ref: ArmyRef): ArmyHolder | undefined {
  if (ref?.kind === "hero") {
    const hero = state.heroes.find((h) => h.id === ref.heroId);
    return hero && { army: hero.army, hero, town: null };
  }
  if (ref?.kind === "garrison") {
    const town = townOf(state, ref.townId);
    if (!town || town.owner === null) return undefined;
    const inside = town.garrisonHeroId === null ? undefined : state.heroes.find((h) => h.id === town.garrisonHeroId);
    return inside ? { army: inside.army, hero: inside, town } : { army: town.garrison, hero: null, town };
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

/** The stacks a move is about, `occupant` being the one in the target cell; refused as moveStack says. Pure. */
function resolveMove(
  state: GameState,
  from: ArmyRef,
  fromSlot: number,
  to: ArmyRef,
  toSlot: number,
): { ok: true; source: ArmySlot[]; target: ArmySlot[]; moving: ArmySlot; occupant: ArmySlot | undefined } | { ok: false; reason: "invalid" | "rule" } {
  const source = holderOf(state, from);
  const target = holderOf(state, to);
  if (!source || !target || !canExchange(state, source, target)) return { ok: false, reason: "invalid" };
  if (!isIndex(fromSlot, source.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return { ok: false, reason: "invalid" };
  const same = source.army === target.army;
  if (same && fromSlot === toSlot) return { ok: false, reason: "invalid" };
  const moving = source.army[fromSlot];
  const occupant: ArmySlot | undefined = target.army[toSlot];
  // A hero's last stack leaving for an empty or merging cell of another army would empty it; a swap does not.
  if (!same && source.hero && source.army.length === 1 && (!occupant || sameKind(occupant, moving))) return { ok: false, reason: "rule" };
  return { ok: true, source: source.army, target: target.army, moving, occupant };
}

/**
 * Moves the stack in `fromSlot` to `toSlot` of the target army: an empty slot
 * (at or beyond the army's length) appends it, the same creature of the same path merges (the experience becomes the average, core/army.ts), another
 * stack swaps. Either army may be a hero's or a town's garrison row: two
 * heroes must belong to one owner and be the same hero, stand on adjacent
 * tiles or be the garrison and visiting heroes of one town; a garrison row exchanges with itself and with its town's visiting or
 * garrison hero. Refused "invalid" for a bad reference, pairing or cell, and
 * "rule" when a hero would be left without a stack (a garrison row without a
 * hero may become empty). Emits stackMoved. Mutates after validating.
 */
export function moveStack(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number): Outcome {
  const move = resolveMove(state, from, fromSlot, to, toSlot);
  if (!move.ok) return move;
  const { source, target, moving, occupant } = move;

  if (!occupant) {
    source.splice(fromSlot, 1);
    appendStack(target, moving);
  } else if (sameKind(occupant, moving)) {
    joinStack(occupant, moving);
    source.splice(fromSlot, 1);
  } else {
    replaceStack(source, fromSlot, occupant);
    replaceStack(target, toSlot, moving);
  }
  return { ok: true, events: [{ type: "stackMoved", from, fromSlot, to, toSlot }] };
}

/** What moving the stack would cost by a merge (mergeLosses); empty for a move without one and for a refused move. Pure. */
export function moveLosses(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number): LevelLoss[] {
  const move = resolveMove(state, from, fromSlot, to, toSlot);
  return move.ok && move.occupant && sameKind(move.occupant, move.moving) ? mergeLosses([move.occupant], [move.moving]) : [];
}

/**
 * Splits `count` creatures off the stack in `fromSlot` into an empty slot of the
 * same army (at or beyond its length; the new stack is appended) — a hero's
 * army or a town's garrison row. The source keeps at least one creature and
 * the army at most MAX_ARMY_SLOTS stacks. Emits stackSplit. Mutates after
 * validating. (The battle helper splitStack splits across hexes at deployment
 * and is unrelated.)
 */
export function splitArmyStack(state: GameState, ref: ArmyRef, fromSlot: number, toSlot: number, count: number): Outcome {
  const holder = holderOf(state, ref);
  if (!holder || !isIndex(fromSlot, holder.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return refuse();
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
