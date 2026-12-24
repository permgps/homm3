// The development helper behind window.__game.skipDays: it ends the human's turns the ordinary way, with the
// computer players' runs in between, and answers only the windows that a day itself brings.
import { calendar, hasPendingChoice, type Command, type GameState } from "../game";
import { t } from "../i18n";
import { shownScene } from "./bonds/news";
import { viewerId } from "./describe";
import { closeNews, useCaptivityNews } from "./captivity/news";
import { useReturnNews } from "./errands/news";
import { closeLandsNews, useLandsNews } from "./lands/news";
import { closeDialog } from "./feedback";
import { useHeroUI } from "./hero/heroController";
import { useUI } from "./store";

const POLL_MS = 20;

export interface SkipDaysHost {
  readonly hasGame: boolean;
  readonly state: GameState;
  readonly aiBusy: boolean;
  readonly driverBusy: boolean;
  /** Counts the computer players' runs that ended in an error, were refused or stayed idle. */
  readonly runFailures: number;
  closeReturns(): void;
  readBondScene(): void;
  run(cmd: Command): Promise<void>;
}

/** Closes the windows a new day or week brings by their primary button: the week, the townless and time limit warnings, the captivity news, the returns, the scenes. */
function closeDayWindows(host: SkipDaysHost): void {
  const { dialog } = useUI.getState();
  if (dialog && (dialog.title === t.summary.townlessTitle || dialog.title === t.lands.townlessTitle || dialog.title === t.challenges.warningTitle || dialog.title === t.events.newWeekTitle(calendar(host.state.day).week))) {
    closeDialog(dialog.buttons.find((b) => b.primary));
  }
  if (useLandsNews.getState().open) closeLandsNews();
  if (useCaptivityNews.getState().open) closeNews();
  if (useReturnNews.getState().open) host.closeReturns();
  while (shownScene()) host.readBondScene();
}

/** Something waits for the human: a battle, a level-up or a title, a visit choice, another window; or the game is over. */
function stopped(host: SkipDaysHost): boolean {
  const { state } = host;
  if (state.session.phase !== "playing" || state.battle !== null || useUI.getState().dialog !== null || useHeroUI.getState().levelUpHeroId !== null) return true;
  const me = viewerId(state);
  return state.heroes.some((h) => h.owner === me && hasPendingChoice(state, h.id));
}

/**
 * Ends `n` turns of the human player; stops early when something waits for it, or when a computer player's run fails
 * (no turn comes back then, and no window is closed any more). Resolves to the day reached (0-based).
 */
export async function skipDays(host: SkipDaysHost, n: number): Promise<number> {
  if (!host.hasGame) return 0;
  const running = () => host.aiBusy || host.driverBusy || host.state.currentPlayer !== viewerId(host.state);
  const failuresBefore = host.runFailures;
  const failed = () => host.runFailures !== failuresBefore && !host.aiBusy && !host.driverBusy;
  for (let i = 0; i < n && !failed(); i++) {
    closeDayWindows(host);
    if (stopped(host) || running()) break;
    let sent = false;
    void host.run({ type: "endTurn" }).then(() => (sent = true));
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      if (failed()) return host.state.day;
      closeDayWindows(host);
      const waits = stopped(host);
      if (sent && !host.aiBusy && !host.driverBusy && (waits || !running())) break;
    }
    if (stopped(host)) break;
  }
  return host.state.day;
}
