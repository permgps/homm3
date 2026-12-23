/**
 * What happened to the game session (docs/mechanics/victory-loss.md#what-we-adopt). Type names are unique
 * across all core events (GameEvent is the union of every module's events). Only session code builds them.
 */
export type SessionEvent =
  /** A player's turn begins (after the previous player's end of turn and, on a wrap, the day start). */
  | { type: "playerTurnStarted"; playerId: number; day: number }
  /** The player is out of the game: no heroes and no towns, or too many day starts without a town. */
  | { type: "playerDefeated"; playerId: number }
  /** The player holds no town: it is defeated unless it takes one within `daysLeft` day starts. */
  | { type: "townlessWarning"; playerId: number; daysLeft: number }
  /** Another hero of the opponent `playerId` is hunted now (a HEROES id), or none while that opponent has no hero on the map. */
  | { type: "huntTargetChanged"; playerId: number; heroDefId: string | null }
  /** The game is over: the winner's player id, or null (no winner, or the human player was defeated). */
  | { type: "gameOver"; winner: number | null };

/** Every SessionEvent type; the Record type makes the compiler demand new ones here. */
export const SESSION_EVENT_TYPES: Record<SessionEvent["type"], true> = {
  playerTurnStarted: true,
  playerDefeated: true,
  townlessWarning: true,
  huntTargetChanged: true,
  gameOver: true,
};
