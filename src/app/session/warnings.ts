// The warnings of a day start that stand in a dialog: no town is left, the time limit is near. Their words follow from
// the state; what is kept here is only which of them the player has not read yet (for the save, app/unread.ts).
import { TOWNLESS_DAYS, type GameState } from "../../game";
import { t } from "../../i18n";
import { deadlineWarning } from "../challenge/models";
import { viewerId } from "../describe";
import { showDialog } from "../feedback";
import { useUI, type Dialog } from "../store";
import type { UnreadPart } from "../unread";

const WARNINGS = ["townless", "deadline"] as const;
type Warning = (typeof WARNINGS)[number];

/** The warnings given out: brought back by a load and not shown yet, waiting for the windows before them, or shown in a dialog. */
let given = new Map<Warning, "broughtBack" | "waits" | Dialog>();

/** A warning is unread until its dialog has left the screen. */
function isUnread(warning: Warning): boolean {
  const at = given.get(warning);
  return typeof at === "string" || (at !== undefined && at === useUI.getState().dialog);
}

function show(warning: Warning, title: string, text: string, icon: string): void {
  const dialog: Dialog = { title, text, icon, buttons: [{ label: t.summary.understood, primary: true }] };
  given.set(warning, dialog);
  showDialog(dialog);
}

/** Resolves once no event dialog is open (at once when none is). */
export function dialogsClosed(): Promise<void> {
  if (useUI.getState().dialog === null) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useUI.subscribe((s) => {
      if (s.dialog !== null) return;
      stop();
      resolve();
    });
  });
}

/** `lands`: the regions mode, whose one turn of grace is named in place of the days. */
export function warnTownless(daysLeft: number, lands: boolean): void {
  show("townless", lands ? t.lands.townlessTitle : t.summary.townlessTitle, lands ? t.lands.townlessText : t.summary.townlessText(daysLeft), "town");
}

/** Shows the warning of the day after the windows before it, unless the day or the game has passed meanwhile. */
export async function warnDeadline(now: () => GameState): Promise<void> {
  const { day } = now();
  if (!deadlineWarning(now())) return;
  const game = given;
  game.set("deadline", "waits");
  await dialogsClosed();
  // Another game has begun or was loaded: it has its own warnings.
  if (game !== given) return;
  const state = now();
  const warning = state.day === day ? deadlineWarning(state) : null;
  if (warning) show("deadline", warning.title, warning.text, "end-turn");
  else game.delete("deadline");
}

/** After a load: the warnings brought back stand up again. */
export function showWarnings(now: () => GameState): void {
  const state = now();
  if (given.get("townless") === "broughtBack") {
    const { daysWithoutTown } = state.players[viewerId(state)];
    given.delete("townless");
    if (daysWithoutTown !== null) warnTownless(TOWNLESS_DAYS - daysWithoutTown, !!state.lands);
  }
  if (given.get("deadline") === "broughtBack") {
    given.delete("deadline");
    void warnDeadline(now);
  }
}

export function forgetWarnings(): void {
  given = new Map();
}

export const warningsUnread: UnreadPart<Warning[]> = {
  take: () => WARNINGS.filter(isUnread),
  check: (data): data is Warning[] => Array.isArray(data) && data.every((x) => WARNINGS.includes(x as Warning)),
  put: (warnings) => {
    for (const warning of warnings) given.set(warning, "broughtBack");
  },
};
