// Debug commands (dev builds). Root execute refuses them unless
// GameState.cheats is set; these functions only apply them.
import { stackLevel, type ArmyRef, type CommandOutcome, type GameState, type ResourceId, type Resources } from "../core";
import { RESOURCE_IDS, expLimit } from "../content";
import { revealAll } from "../world";
import { addExperience, type HeroEvent } from "../hero";
import type { AdventureEvent } from "./events";
import { levelsWon } from "./veterans";

/** The current player explores the whole map. Mutates. */
export function revealMapCheat(state: GameState): AdventureEvent[] {
  return revealAll(state.players[state.currentPlayer]) ? [{ type: "fogChanged" }] : [];
}

/**
 * Adds the amounts to the current player's resources. Refused with "invalid",
 * before any change, for an unknown resource id or an amount that is not a
 * non-negative integer. Mutates; emits no event.
 */
export function grantResources(state: GameState, resources: Partial<Resources>): CommandOutcome<AdventureEvent> {
  if (resources === null || typeof resources !== "object") return { ok: false, reason: "invalid" };
  const entries = Object.entries(resources) as [string, unknown][];
  for (const [id, amount] of entries) {
    if (!(RESOURCE_IDS as readonly string[]).includes(id)) return { ok: false, reason: "invalid" };
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) return { ok: false, reason: "invalid" };
  }
  const own = state.players[state.currentPlayer].resources;
  for (const [id, amount] of entries) own[id as ResourceId] += amount as number;
  return { ok: true, events: [] };
}

/**
 * Gives the hero `amount` experience (raised by its experience bonus, like any
 * gain), with every level-up that follows. Refused with "invalid", before any
 * change, for an unknown hero or an amount that is not a positive integer.
 * Mutates.
 */
export function grantExperience(state: GameState, heroId: number, amount: number): CommandOutcome<HeroEvent> {
  if (!state.heroes.some((h) => h.id === heroId)) return { ok: false, reason: "invalid" };
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) return { ok: false, reason: "invalid" };
  return { ok: true, events: addExperience(state, heroId, amount) };
}

/**
 * Adds experience to one stack of the current player, of a hero or a garrison, as a won battle does: what goes beyond the
 * limit of the stack's stage is lost. Refused with "invalid", before any change, for an unknown army or stack, another
 * player's one or an amount that is not a positive integer. Mutates.
 */
export function grantStackExperience(state: GameState, ref: ArmyRef, slot: number, amount: number): CommandOutcome<AdventureEvent> {
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) return { ok: false, reason: "invalid" };
  const holder =
    ref?.kind === "hero"
      ? state.heroes.find((h) => h.id === ref.heroId)
      : state.objects.flatMap((o) => (o.kind === "town" && o.id === ref?.townId ? [o] : []))[0];
  const army = holder && ("army" in holder ? holder.army : holder.garrison);
  const stack = Number.isInteger(slot) ? army?.[slot] : undefined;
  if (!holder || !stack || holder.owner !== state.currentPlayer) return { ok: false, reason: "invalid" };
  const before = stackLevel(stack.exp);
  stack.exp = Math.min(expLimit(stack.creature), (stack.exp ?? 0) + amount);
  return { ok: true, events: levelsWon(holder.owner, [{ stack, before, gained: stackLevel(stack.exp) }]) };
}
