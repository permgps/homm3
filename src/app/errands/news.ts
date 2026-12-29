// The heroes that came back from errands: collected from a command's events, the human's own only, and shown in one
// window at the start of the human's turn — also when the day started inside a computer player's turn.
import { create } from "zustand";
import { WOUND_DAYS, WOUND_MOVEMENT_PERCENT, hasLevelChoice, type ErrandOutcome, type GameEvent, type GameState } from "../../game";
import { errandText, t } from "../../i18n";
import { useHeroUI } from "../hero/heroController";
import type { UnreadPart } from "../unread";
import { defName, gainsText } from "./models";

export interface ReturnRow {
  heroId: number;
  name: string;
  /** The errand; for a step of a chain the chain and the step. */
  title: string;
  outcome: ErrandOutcome;
  outcomeLabel: string;
  text: string;
  reward: string | null;
  wound: string | null;
  /** Where the hero stands now; null when it had no town to return to. */
  where: string | null;
}

export interface ReturnNewsState {
  /** The returns not yet read, and whether their window is open. */
  rows: ReturnRow[];
  open: boolean;
}

export const useReturnNews = create<ReturnNewsState>()(() => ({ rows: [], open: false }));

/** Where the hero stands after the command, in words. */
function standsAt(state: GameState, heroId: number, townId: number): string {
  const town = state.objects.find((o) => o.id === townId);
  if (town?.kind !== "town") return "";
  return town.garrisonHeroId === heroId ? t.errands.returns.garrison(town.name) : t.errands.returns.visiting(town.name);
}

/** Adds the returns among a command's events (the state is the one after it) for player `me`. */
export function collectReturns(state: GameState, events: readonly GameEvent[], me: number): void {
  const x = t.errands.returns;
  const rows: ReturnRow[] = [];
  for (const e of events) {
    if (e.type !== "heroReturned" || e.owner !== me) continue;
    // The read-only screen of the hero away closes: the window tells where the hero is now.
    if (useHeroUI.getState().heroScreenId === e.heroId) useHeroUI.setState({ heroScreenId: null, picked: null });
    const text = errandText(e.errand, e.step);
    rows.push({
      heroId: e.heroId,
      name: defName(e.defId),
      title: text?.title ?? e.errand,
      outcome: e.outcome,
      outcomeLabel: x.outcome[e.outcome],
      text: e.outcome === "noTown" || e.townId === null ? x.noTown : (text?.[e.outcome] ?? ""),
      reward: gainsText(e.reward),
      wound: e.outcome === "wound" ? t.errands.woundNote(-WOUND_MOVEMENT_PERCENT, WOUND_DAYS) : null,
      where: e.townId === null ? null : standsAt(state, e.heroId, e.townId) + (e.stayed ? `. ${t.errands.returns.stayed(e.stayed)}` : ""),
    });
  }
  if (rows.length === 0) return;
  useReturnNews.setState((s) => ({ rows: [...s.rows, ...rows] }));
  // A computer player moves next and waits for the human's level-up choice: the window cannot wait for the turn.
  // Once the game is over nothing opens any more: the summary comes.
  if (state.session.phase === "playing" && state.currentPlayer !== me && state.heroes.some((h) => h.owner === me && hasLevelChoice(h))) revealReturns();
}

/** The human's turn starts: the window opens when somebody came back. */
export function revealReturns(): void {
  if (useReturnNews.getState().rows.length > 0) useReturnNews.setState({ open: true });
}

/** Whether the hero's return is still to be read: its level-up is offered after the window. */
export const returnWaits = (heroId: number): boolean => useReturnNews.getState().rows.some((r) => r.heroId === heroId);

/** Whether the window that tells the hero's return is open: closing it offers the hero's level-up. */
export const returnShown = (heroId: number): boolean => useReturnNews.getState().open && returnWaits(heroId);

/** The window is read, or a new or loaded game forgets everything. */
export function resetReturns(): void {
  useReturnNews.setState({ rows: [], open: false });
}

function isRow(data: unknown): data is ReturnRow {
  const row = (data ?? {}) as Partial<ReturnRow>;
  const texts = [row.name, row.title, row.outcomeLabel, row.text];
  const maybe = [row.reward, row.wound, row.where];
  return (
    typeof row.heroId === "number" &&
    typeof row.outcome === "string" &&
    Object.hasOwn(t.errands.returns.outcome, row.outcome) &&
    texts.every((x) => typeof x === "string") &&
    maybe.every((x) => x === null || typeof x === "string")
  );
}

/** The returns not yet read, for a save. */
export const returnsUnread: UnreadPart<ReturnNewsState> = {
  take: () => useReturnNews.getState(),
  check: (data): data is ReturnNewsState => {
    const { rows, open } = (data ?? {}) as Partial<ReturnNewsState>;
    return typeof open === "boolean" && Array.isArray(rows) && rows.every(isRow);
  },
  put: ({ rows, open }) => useReturnNews.setState({ rows, open }),
};
