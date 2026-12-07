// Session events → toasts and dialogs. Every SessionEvent type has an entry in
// HANDLERS (the compiler enforces it).
import { type GameState, type SessionEvent } from "../../game";
import { t } from "../../i18n";
import { audio } from "../audio";
import { showDialog, toast } from "../feedback";
import type { PresenterHost } from "./adventure";

type Handler<K extends SessionEvent["type"]> = (e: Extract<SessionEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in SessionEvent["type"]]: Handler<K> };

const ignore = () => {};

const playerOf = (state: GameState, playerId: number) => state.players.find((p) => p.id === playerId);

export const HANDLERS: Handlers = {
  // The AI driver and the day-start autosave attach here later (tasks 35, 36).
  playerTurnStarted: ignore,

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

  // Victory when the winner is the human player, defeat otherwise (the summary screen replaces this dialog later).
  gameOver: (e, host) => {
    const human = host.world.state.players.find((p) => p.isHuman);
    const won = human !== undefined && e.winner === human.id;
    audio.play(won ? "confirm" : "error");
    showDialog({
      title: won ? t.summary.victoryTitle : t.summary.defeatTitle,
      text: won ? t.summary.victoryText : t.summary.defeatText,
      icon: "kingdom",
      buttons: [{ label: t.summary.understood, primary: true }],
    });
  },
};
