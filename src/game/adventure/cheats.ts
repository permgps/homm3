// Debug commands (dev builds). Root execute refuses them unless
// GameState.cheats is set; these functions only apply them.
import type { CommandOutcome, GameState, ResourceId, Resources } from "../core";
import { RESOURCE_IDS } from "../content";
import { revealAll } from "../world";
import { addExperience, type HeroEvent } from "../hero";
import type { AdventureEvent } from "./events";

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
