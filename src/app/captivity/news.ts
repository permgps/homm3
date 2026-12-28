// The captivity messages the human has not seen: those of the computer players' turns and of the day starts are
// collected here and shown in one window at the start of the human's turn. What the human's own command or the
// result window of its own battle shows is not repeated.
import { create } from "zustand";
import type { GameEvent, GameState } from "../../game";
import { battleNote, type BattleNote } from "./models";
import { captivityMessage, isCaptivityEvent } from "./messages";
import type { UnreadPart } from "../unread";
import { leveledLine } from "../stackLevels";

export interface CaptivityNewsState {
  /** The messages not yet read, in the order they happened. */
  lines: string[];
  /** The window is open (the human's turn has started). */
  open: boolean;
  /** The captive whose card is open over the kingdom overview, or null. */
  card: number | null;
}

export const useCaptivityNews = create<CaptivityNewsState>()(() => ({ lines: [], open: false, card: null }));

/** Events that are not told by a toast: they wait for the window, or the result window says them. */
const silent = new WeakSet<GameEvent>();
/** The note of a finished battle, by its battleFinished event. */
const notes = new WeakMap<GameEvent, BattleNote>();

export const isSilent = (e: GameEvent): boolean => silent.has(e);
/** Marks an event that another window has told already (app/lands/news.ts). */
export const silence = (e: GameEvent): void => void silent.add(e);
export const noteOf = (e: GameEvent): BattleNote | undefined => notes.get(e);

/** What was so before the command ran. */
export interface Before {
  /** The human player's id. */
  me: number;
  /** The command is the human's own on its own turn (not the end of the turn). */
  own: boolean;
  /** The command came from a computer player's run. */
  ai: boolean;
  /** The heroes the human held. */
  held: ReadonlySet<number>;
}

export function beforeCommand(state: GameState, me: number, cmd: { type: string }, ai: boolean): Before {
  return {
    me,
    ai,
    own: !ai && state.currentPlayer === me && cmd.type !== "endTurn",
    held: new Set(state.captives.filter((c) => c.holder === me).map((c) => c.hero.id)),
  };
}

/** Sorts a command's events (the state is the one after it): for the result window, for a toast or for the window. */
export function collectNews(state: GameState, events: readonly GameEvent[], before: Before): void {
  const { me } = before;
  // The card of a hero that is no longer held, or held by others, counts as closed (the keys work on the overview).
  const { card } = useCaptivityNews.getState();
  if (card !== null && !state.captives.some((c) => c.hero.id === card && (c.holder === me || c.hero.owner === me))) useCaptivityNews.setState({ card: null });
  // The result window is shown for a battle of the human's side that the human's side played.
  const finished = before.ai ? undefined : events.find((e) => e.type === "battleFinished" && e.result.owners.includes(me));
  let shownHero: number | null = null;
  if (finished) {
    const note = battleNote(state, events, me);
    const leveled = leveledLine(events, me);
    if (note || leveled) notes.set(finished, { ...(note ?? { line: "", ourHeroLives: false }), ...(leveled ? { leveled } : {}) });
    if (note) shownHero = events.find((e) => e.type === "heroDefeated")?.heroId ?? null;
  }
  const lines: string[] = [];
  for (const e of events) {
    if (!isCaptivityEvent(e)) continue;
    if (e.type === "heroCaptured" && e.cause === "battle" && e.heroId === shownHero) silent.add(e);
    else if (!before.own) {
      silent.add(e);
      const message = captivityMessage(state, e, me, before.held);
      if (message) lines.push(message.text);
    }
  }
  if (lines.length > 0) useCaptivityNews.setState((s) => ({ lines: [...s.lines, ...lines] }));
}

/** The human's turn starts: the window opens when there is something to tell. */
export function revealNews(): void {
  if (useCaptivityNews.getState().lines.length > 0) useCaptivityNews.setState({ open: true });
}

export function closeNews(): void {
  useCaptivityNews.setState({ lines: [], open: false });
}

export function openCaptiveCard(heroId: number | null): void {
  useCaptivityNews.setState({ card: heroId });
}

/** A new or loaded game forgets everything. */
export function resetNews(): void {
  useCaptivityNews.setState({ lines: [], open: false, card: null });
}

/** The messages not yet read, for a save. */
export const captivityUnread: UnreadPart<Pick<CaptivityNewsState, "lines" | "open">> = {
  take: () => {
    const { lines, open } = useCaptivityNews.getState();
    return { lines, open };
  },
  check: (data): data is Pick<CaptivityNewsState, "lines" | "open"> => {
    const { lines, open } = (data ?? {}) as Partial<CaptivityNewsState>;
    return typeof open === "boolean" && Array.isArray(lines) && lines.every((line) => typeof line === "string");
  },
  put: ({ lines, open }) => useCaptivityNews.setState({ lines, open }),
};
