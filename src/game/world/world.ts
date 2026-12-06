import type { GameState } from "../core";
import { FOG_OF_WAR } from "../config";
import { revealAll } from "./fog";
import { buildOccupancy, type Occupancy } from "./occupancy";

/**
 * The game state together with its derived, never-saved caches. Only the
 * core mutates it (through dispatch), and it keeps the caches in step with
 * the state, so callers never rebuild them by hand.
 */
export interface World {
  readonly state: GameState;
  readonly occ: Occupancy;
}

/** Mutable view for the core: commands write through it. */
export interface MutableWorld {
  state: GameState;
  occ: Occupancy;
}

/** Prepares a new or loaded state for play: builds the caches and applies the fog rule. */
export function createWorld(state: GameState): World {
  // With FOG_OF_WAR off (development), every player sees the whole map.
  if (!FOG_OF_WAR) for (const p of state.players) revealAll(p);
  return { state, occ: buildOccupancy(state) };
}

/** Rebuilds derived caches after the state changed. */
export function refreshWorld(world: World): void {
  (world as MutableWorld).occ = buildOccupancy(world.state);
}
