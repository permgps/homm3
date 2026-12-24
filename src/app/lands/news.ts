// The news of the regions the human has not read: what a computer player's attack did to its regions or in its sight,
// and its own attack that met no army. A battle the human fights is told by the battle screen instead. What a line
// tells is silenced for the windows and toasts of the same events.
import { create } from "zustand";
import { regionView, type GameEvent, type GameState } from "../../game";
import { t } from "../../i18n";
import { silence } from "../captivity/news";
import type { UnreadPart } from "../unread";

export interface LandsNewsState {
  /** The lines not yet read, in the order they happened. */
  lines: string[];
  /** The window is open: at the start of the human's turn, or at once after its own attack. */
  open: boolean;
}

export const useLandsNews = create<LandsNewsState>()(() => ({ lines: [], open: false }));

/** What was so before the command ran. */
export interface LandsBefore {
  me: number;
  ai: boolean;
  /** The command is the human's own on its own turn. */
  own: boolean;
  /** The attacking hero and the region attacked. */
  heroId: number;
  regionId: number;
  /** Whose the region was, and whether the human knew more of it than its name. */
  owner: number | null;
  seen: boolean;
  /** Every hero's owner and name: the fallen are gone afterwards. */
  heroes: Map<number, { owner: number; name: string }>;
}

/** Null for a command that can tell nothing: an ordinary game, or no attack. */
export function watchBefore(state: GameState, me: number, cmd: { type: string; heroId?: number; regionId?: number }, ai: boolean): LandsBefore | null {
  if (!state.lands || cmd.type !== "attackRegion" || cmd.heroId === undefined || cmd.regionId === undefined) return null;
  const view = regionView(state, me, cmd.regionId);
  return {
    me,
    ai,
    own: !ai && state.currentPlayer === me,
    heroId: cmd.heroId,
    regionId: cmd.regionId,
    owner: view.known?.owner ?? null,
    seen: view.known !== null,
    heroes: new Map(state.heroes.map((h) => [h.id, { owner: h.owner, name: h.name }])),
  };
}

const add = (lines: string[], open: boolean) => useLandsNews.setState((s) => ({ lines: [...s.lines, ...lines], open: s.open || open }));

/** Reads the events of an attack (the state is the one after it). */
export function watchLands(state: GameState, events: readonly GameEvent[], before: LandsBefore | null): void {
  if (!before) return;
  const { me, regionId } = before;
  const x = t.lands.events;
  const region = regionView(state, me, regionId);
  const taken = events.find((e) => e.type === "regionTaken");
  const stands = events.some((e) => e.type === "battleStarted") && !events.some((e) => e.type === "battleFinished");
  const unfought = !events.some((e) => e.type === "battleStarted" || e.type === "battleFinished");
  const name = (heroId: number) => before.heroes.get(heroId)?.name ?? "";
  const fallen = events.flatMap((e) => (e.type === "heroDefeated" ? [e] : []));
  if (before.own) {
    // A battle of its own attack is shown on the battle screen or in the result window.
    if (!unfought || !fallen.length) return;
    for (const e of events) if (e.type === "heroDefeated" || e.type === "heroCaptured" || e.type === "townCaptured") silence(e);
    const captured = new Set(events.flatMap((e) => (e.type === "heroCaptured" ? [e.heroId] : [])));
    const held = fallen.map((e) => (captured.has(e.heroId) ? x.capturedUnarmed(e.name) : x.foeFell(e.name)));
    add([...held, taken ? x.nowYours(region.name) : x.stillHeld(region.name)], true);
    return;
  }
  if (!before.ai || stands) return;
  const foe = name(before.heroId);
  if (before.owner === me) {
    const captured = new Set(events.flatMap((e) => (e.type === "heroCaptured" ? [e.heroId] : [])));
    const ours = fallen.filter((e) => e.owner === me && !captured.has(e.heroId));
    add([taken ? x.lost(foe, region.name) : x.held(foe, region.name), ...ours.map((e) => (unfought ? x.fellUnarmed(e.name) : x.fell(e.name)))], false);
    for (const e of events) if (e.type === "regionTaken" || e.type === "townCaptured" || e.type === "heroDefeated") silence(e);
  } else if (taken && (before.seen || region.known)) add([t.lands.taken(foe, region.name)], false);
}

/** The human's turn starts: the window opens when there is something to tell. */
export function revealLandsNews(): void {
  if (useLandsNews.getState().lines.length > 0) useLandsNews.setState({ open: true });
}

export function closeLandsNews(): void {
  useLandsNews.setState({ lines: [], open: false });
}

export const resetLandsNews = closeLandsNews;

/** The news not yet read, for a save; nothing in the snapshot when there is none. */
export const landsUnread: UnreadPart<LandsNewsState | undefined> = {
  take: () => {
    const { lines, open } = useLandsNews.getState();
    return lines.length ? { lines, open } : undefined;
  },
  check: (data): data is LandsNewsState | undefined => {
    if (data === undefined) return true;
    const { lines, open } = (data ?? {}) as Partial<LandsNewsState>;
    return typeof open === "boolean" && Array.isArray(lines) && lines.every((line) => typeof line === "string");
  },
  put: (data) => {
    if (data) useLandsNews.setState({ lines: data.lines, open: data.open });
  },
};
