// Debug elimination of a player (games created with cheats only; the gate is dispatch's). The defeat itself,
// and the end of the game it may bring, come from checkSession after the command.
import type { CommandOutcome, GameState } from "../core";
import type { SessionEvent } from "./events";
import { releaseHoldings } from "./victory";

/**
 * Takes every hero of the player off the map and every town, mine and dwelling of it out of its hands;
 * refused ("invalid") for an unknown or already eliminated player.
 */
export function eliminatePlayer(state: GameState, playerId: number): CommandOutcome<SessionEvent> {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return { ok: false, reason: "invalid" };
  releaseHoldings(state, playerId);
  return { ok: true, events: [] };
}
