// Session events → toasts, dialogs and the session controller (the AI's runs, the
// summary screen). Every SessionEvent type has an entry in HANDLERS (the compiler
// enforces it).
import { HERO_DEF_NAMES, type GameState, type SessionEvent } from "../../game";
import { t } from "../../i18n";
import { audio } from "../audio";
import { deadlineWarning } from "../challenge/models";
import { showDialog, toast } from "../feedback";
import { sessionController } from "../session/sessionController";
import { useUI } from "../store";
import type { PresenterHost } from "./adventure";

type Handler<K extends SessionEvent["type"]> = (e: Extract<SessionEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in SessionEvent["type"]]: Handler<K> };

const playerOf = (state: GameState, playerId: number) => state.players.find((p) => p.id === playerId);

/** Resolves once no event dialog is open (at once when none is). */
function dialogsClosed(): Promise<void> {
  if (useUI.getState().dialog === null) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useUI.subscribe((s) => {
      if (s.dialog !== null) return;
      stop();
      resolve();
    });
  });
}

/** Shows the warning of the day after the windows before it, unless the day or the game has passed meanwhile. */
async function warnDeadline(host: PresenterHost, day: number): Promise<void> {
  if (!deadlineWarning(host.world.state)) return;
  await dialogsClosed();
  const { state } = host.world;
  const warning = state.day === day ? deadlineWarning(state) : null;
  if (warning) showDialog({ ...warning, icon: "end-turn", buttons: [{ label: t.summary.understood, primary: true }] });
}

export const HANDLERS: Handlers = {
  // A computer player's turn starts its run; the human's turn starts with the warning of a near time limit, if due.
  playerTurnStarted: (e, host) => {
    sessionController.onPlayerTurnStarted(e);
    if (playerOf(host.world.state, e.playerId)?.isHuman) void warnDeadline(host, e.day);
  },

  playerDefeated: (e, host) => {
    const player = playerOf(host.world.state, e.playerId);
    if (!player) return;
    audio.play("battle", 0.6);
    toast(t.summary.playerDefeated(t.playerColors[player.color]), "kingdom");
  },

  // Only the human player is warned; a computer's countdown is silent.
  townlessWarning: (e, host) => {
    if (!playerOf(host.world.state, e.playerId)?.isHuman) return;
    audio.play("error", 0.6);
    showDialog({ title: t.summary.townlessTitle, text: t.summary.townlessText(e.daysLeft), icon: "town", buttons: [{ label: t.summary.understood, primary: true }] });
  },

  // Whom the human hunts now, never where that hero is.
  huntTargetChanged: (e, host) => {
    const player = playerOf(host.world.state, e.playerId);
    if (!player) return;
    const color = t.playerColors[player.color];
    toast(e.heroDefId === null ? t.challenges.huntGone(color) : t.challenges.huntTarget(HERO_DEF_NAMES[e.heroDefId] ?? e.heroDefId, color), "hero", e.heroDefId ?? undefined);
  },

  // The summary screen replaces the map once the event dialogs still open are closed.
  gameOver: async (e, host) => {
    const human = host.world.state.players.find((p) => p.isHuman);
    const won = human !== undefined && e.winner === human.id;
    audio.play(won ? "confirm" : "error");
    await dialogsClosed();
    sessionController.showSummary();
  },
};
