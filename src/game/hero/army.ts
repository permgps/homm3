// Army commands: moving, merging, swapping and splitting stacks, and dismissing
// a hero. An army is a dense list of at most MAX_ARMY_SLOTS stacks; a target
// slot at or beyond the list's length names an empty slot (the stack is
// appended). docs/mechanics/hero-screen.md#army-actions
import type { ArmyRef, ArmySlot, CommandOutcome, GameState, Hero } from "../core";
import { HERO_MEETING_DISTANCE, MAX_ARMY_SLOTS } from "../config";
import type { HeroEvent } from "./events";

type Outcome = CommandOutcome<HeroEvent>;

const refuse = (): Outcome => ({ ok: false, reason: "invalid" });

const isIndex = (n: unknown, below: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < below;

const heroOf = (state: GameState, ref: ArmyRef): Hero | undefined =>
  ref?.kind === "hero" ? state.heroes.find((h) => h.id === ref.heroId) : undefined;

/**
 * Moves the stack in `fromSlot` to `toSlot` of the target army: an empty slot
 * (at or beyond the army's length) appends it, the same creature merges, another
 * creature swaps. Both heroes must belong to one owner and be the same hero or
 * stand on adjacent tiles; the source hero keeps at least one stack. Emits
 * stackMoved. Mutates after validating.
 */
export function moveStack(state: GameState, from: ArmyRef, fromSlot: number, to: ArmyRef, toSlot: number): Outcome {
  // Garrison rows are not handled here yet: refused before any other check.
  if (from?.kind === "garrison" || to?.kind === "garrison") return refuse();
  const source = heroOf(state, from);
  const target = heroOf(state, to);
  if (!source || !target || source.owner !== target.owner) return refuse();
  if (source !== target && Math.max(Math.abs(source.x - target.x), Math.abs(source.y - target.y)) !== HERO_MEETING_DISTANCE) return refuse();
  if (!isIndex(fromSlot, source.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return refuse();
  if (source === target && fromSlot === toSlot) return refuse();
  const moving = source.army[fromSlot];
  const occupant: ArmySlot | undefined = target.army[toSlot];
  // A whole stack leaving a one-stack army for an empty or merging cell would empty it; a swap does not.
  if (source !== target && source.army.length === 1 && (!occupant || occupant.creature === moving.creature)) return refuse();

  if (!occupant) {
    source.army.splice(fromSlot, 1);
    target.army.push(moving);
  } else if (occupant.creature === moving.creature) {
    occupant.count += moving.count;
    source.army.splice(fromSlot, 1);
  } else {
    source.army[fromSlot] = occupant;
    target.army[toSlot] = moving;
  }
  return { ok: true, events: [{ type: "stackMoved", from, fromSlot, to, toSlot }] };
}

/**
 * Splits `count` creatures off the stack in `fromSlot` into an empty slot of the
 * same army (at or beyond its length; the new stack is appended). The source
 * keeps at least one creature and the army at most MAX_ARMY_SLOTS stacks.
 * Emits stackSplit. Mutates after validating. (The battle helper splitStack
 * splits across hexes at deployment and is unrelated.)
 */
export function splitArmyStack(state: GameState, ref: ArmyRef, fromSlot: number, toSlot: number, count: number): Outcome {
  // Garrison rows are not handled here yet: refused before any other check.
  if (ref?.kind === "garrison") return refuse();
  const hero = heroOf(state, ref);
  if (!hero || !isIndex(fromSlot, hero.army.length) || !isIndex(toSlot, MAX_ARMY_SLOTS)) return refuse();
  const stack = hero.army[fromSlot];
  if (toSlot < hero.army.length || hero.army.length >= MAX_ARMY_SLOTS) return refuse();
  if (!Number.isInteger(count) || count < 1 || count >= stack.count) return refuse();
  stack.count -= count;
  hero.army.push({ creature: stack.creature, count });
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
  return { ok: true, events: [{ type: "heroDismissed", heroId, owner: hero.owner }] };
}
