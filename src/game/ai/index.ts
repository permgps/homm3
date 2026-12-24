// Adventure AI: a computer player's next command, decided from a read-only world one command at a time
// (pending choices, then captives, then towns, then errands, then heroes) and played by the root's aiStep. Pure:
// no event, no draw from the game's RNG, no memory between calls. docs/mechanics/adventure-ai.md
import type { Command } from "../core";
import type { World } from "../world";
import { aiCaptivityCommand } from "./captivity";
import { aiErrandCommand } from "./errands";
import { aiContext } from "./goals";
import { aiHeroCommand, aiPendingCommand } from "./hero";
import { aiTownCommand } from "./town";

export * from "./captivity";
export * from "./errands";
export * from "./goals";
export * from "./hero";
export * from "./ranks";
export * from "./town";
export * from "./variants";

/**
 * The next command of computer player `playerId`, or null when it has nothing more to do this turn (the
 * driver then ends the turn). Null as well when it is not that player's turn, a battle is in progress, the
 * game is over or it is one of the regions mode. The command is one the core accepts. Pure: the world is not changed; ties are broken by
 * createRng(hashSeed(state.seed, state.day, playerId, state.commandCount)).
 */
export function nextAiCommand(world: World, playerId: number): Command | null {
  const { state } = world;
  if (state.currentPlayer !== playerId || state.battle !== null || state.session.phase !== "playing") return null;
  if (!state.players.some((p) => p.id === playerId && !p.eliminated)) return null;
  // The computer does not play the regions mode yet: its turn only ends.
  if (state.lands) return null;
  const ctx = aiContext(world, playerId);
  return aiPendingCommand(ctx) ?? aiCaptivityCommand(ctx) ?? aiTownCommand(ctx) ?? aiErrandCommand(ctx) ?? aiHeroCommand(ctx);
}
