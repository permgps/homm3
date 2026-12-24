// The players' turn order (docs/mechanics/victory-loss.md#what-we-adopt): the end of a turn hands play to the
// next player still in the game; after the last one the day starts once for everybody, and the countdown of
// every player without a town advances.
import type { CommandOutcome, GameState } from "../core";
import { TOWNLESS_DAYS } from "../config";
import type { HeroEvent } from "../hero";
import type { TownEvent } from "../town";
import { startNewDay, turnDays, type AdventureEvent } from "../adventure";
import { countChallengeDay } from "./challenge";
import type { SessionEvent } from "./events";

/** What an end of turn reports: the day start's events on a wrap, the townless warnings and the next turn's start. */
export type EndTurnEvent = SessionEvent | AdventureEvent | TownEvent | HeroEvent;

/**
 * Ends the current player's turn: `currentPlayer` passes to the next player of `session.turnOrder` that is not
 * eliminated; when the order wraps past its end, the day starts (`startNewDay`, then `countChallengeDay`) and every counting player's
 * `daysWithoutTown` grows by one, with a warning while days are left. Ends with `playerTurnStarted`.
 * In the regions mode the next player's turn opens with the gathering and no attack made, and the wrap passes a week
 * and starts the next turn of the game (docs/mechanics/war-of-lands.md#what-we-adopt).
 */
export function endTurn(state: GameState): CommandOutcome<EndTurnEvent> {
  const order = state.session.turnOrder;
  const eliminated = (id: number) => state.players.find((p) => p.id === id)?.eliminated ?? true;
  let i = order.indexOf(state.currentPlayer);
  let wrapped = false;
  for (let step = 0; step < order.length; step++) {
    i += 1;
    if (i >= order.length) {
      i = 0;
      wrapped = true;
    }
    if (!eliminated(order[i])) break;
  }
  const events: EndTurnEvent[] = [];
  if (state.lands) {
    state.lands.phase = "gathering";
    state.lands.attacked = [];
    if (wrapped) state.lands.turn += 1;
  }
  if (wrapped) {
    const days = turnDays(state);
    events.push(...startNewDay(state, days), ...countChallengeDay(state));
    for (const player of state.players) {
      if (player.eliminated || player.daysWithoutTown === null) continue;
      player.daysWithoutTown += days;
      const daysLeft = TOWNLESS_DAYS - player.daysWithoutTown;
      if (daysLeft > 0) events.push({ type: "townlessWarning", playerId: player.id, daysLeft });
    }
  }
  if (order.length > 0) state.currentPlayer = order[i];
  events.push({ type: "playerTurnStarted", playerId: state.currentPlayer, day: state.day });
  return { ok: true, events };
}
