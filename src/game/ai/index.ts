// Adventure AI: a computer player's next command, decided from a read-only world one command at a time
// (pending choices, then captives, then towns, then errands, then heroes) and played by the root's aiStep. Pure:
// no event, no draw from the game's RNG, no memory between calls. docs/mechanics/adventure-ai.md
import type { Command } from "../core";
import type { World } from "../world";
import { aiCaptivityCommand } from "./captivity";
import { aiErrandCommand } from "./errands";
import { aiContext } from "./goals";
import { aiHeroCommand, aiPendingCommand } from "./hero";
import { aiLandsCommand } from "./lands";
import { aiTownCommand } from "./town";

export * from "./captivity";
export * from "./errands";
export * from "./goals";
export * from "./growth";
export * from "./growthRegion";
export * from "./growthWalk";
export * from "./hero";
export * from "./lands";
export * from "./ranks";
export * from "./regions";
export * from "./sally";
export * from "./stacks";
export * from "./town";
export * from "./upgrades";

/**
 * The next command of computer player `playerId`, or null when it has nothing more to do this turn (the
 * driver then ends the turn). Null as well when it is not that player's turn, a battle is in progress or the
 * game is over. The command is one the core accepts. Pure: the world is not changed; ties are broken by
 * createRng(hashSeed(state.seed, state.day, playerId, state.commandCount)).
 */
export function nextAiCommand(world: World, playerId: number): Command | null {
  const { state } = world;
  if (state.currentPlayer !== playerId || state.battle !== null || state.session.phase !== "playing") return null;
  if (!state.players.some((p) => p.id === playerId && !p.eliminated)) return null;
  const ctx = aiContext(world, playerId);
  if (state.lands) return aiLandsCommand(ctx);
  return aiPendingCommand(ctx) ?? aiCaptivityCommand(ctx) ?? aiTownCommand(ctx) ?? aiErrandCommand(ctx) ?? aiHeroCommand(ctx);
}
