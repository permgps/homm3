// The development helper behind window.__game.skipDays: it ends the human's turns the ordinary way, with the
// computer players' runs in between, and answers only the windows that a day itself brings.
import { calendar, type Command, type GameState } from "../game";
import { t } from "../i18n";
import { viewerId } from "./describe";
import { closeNews, useCaptivityNews } from "./captivity/news";
import { closeDialog } from "./feedback";
import { useHeroUI } from "./hero/heroController";
import { useUI } from "./store";

const POLL_MS = 20;

export interface SkipDaysHost {
  readonly hasGame: boolean;
  readonly state: GameState;
  readonly aiBusy: boolean;
  readonly driverBusy: boolean;
  run(cmd: Command): Promise<void>;
}

/** Closes the windows a new day or week brings by their primary button: the week, the townless warning, the captivity news. */
function closeDayWindows(host: SkipDaysHost): void {
  const { dialog } = useUI.getState();
  if (dialog && (dialog.title === t.summary.townlessTitle || dialog.title === t.events.newWeekTitle(calendar(host.state.day).week))) {
    closeDialog(dialog.buttons.find((b) => b.primary));
  }
  if (useCaptivityNews.getState().open) closeNews();
}

/** Something waits for the human: a battle, a level-up, a visit choice, another window; or the game is over. */
function stopped(host: SkipDaysHost): boolean {
  const { state } = host;
  if (state.session.phase !== "playing" || state.battle !== null || useUI.getState().dialog !== null || useHeroUI.getState().levelUpHeroId !== null) return true;
  const me = viewerId(state);
  return state.heroes.some((h) => h.owner === me && (h.levelUps.length > 0 || h.pendingVisit !== null));
}

/** Ends `n` turns of the human player; stops early when something waits for it. Resolves to the day reached (0-based). */
export async function skipDays(host: SkipDaysHost, n: number): Promise<number> {
  if (!host.hasGame) return 0;
  const running = () => host.aiBusy || host.driverBusy || host.state.currentPlayer !== viewerId(host.state);
  for (let i = 0; i < n; i++) {
    closeDayWindows(host);
    if (stopped(host) || running()) break;
    let sent = false;
    void host.run({ type: "endTurn" }).then(() => (sent = true));
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      closeDayWindows(host);
      const waits = stopped(host);
      if (sent && !host.aiBusy && !host.driverBusy && (waits || !running())) break;
    }
    if (stopped(host)) break;
  }
  return host.state.day;
}
