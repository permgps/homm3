// What the player has not been told yet, as one snapshot of plain data. The windows of a day start and the messages of
// the computer players' turns wait in memory (captivity/news.ts, errands/news.ts, bonds/news.ts, session/warnings.ts),
// not in GameState, so every save carries this snapshot beside the text of the game and every load brings it back.
// Each store gives, checks and takes its own part; the save store only carries the whole (saves.ts).
import type { GameState } from "../game";
import { bondsUnread, resetBonds, revealBonds } from "./bonds/news";
import { captivityUnread, resetNews, revealNews } from "./captivity/news";
import { resetReturns, returnsUnread, revealReturns } from "./errands/news";
import { landsUnread, resetLandsNews, revealLandsNews } from "./lands/news";
import { forgetWarnings, warningsUnread } from "./session/warnings";

/** One store's part of the snapshot. */
export interface UnreadPart<T> {
  /** What is unread now, as plain data. */
  take(): T;
  /** Whether the data of a slot is such a part. */
  check(data: unknown): data is T;
  /** Puts it back into the store emptied before. */
  put(data: T): void;
}

/** Raised when a part changes its shape: a snapshot of another shape is not read. */
const SHAPE = 1;
// A part added later accepts its own absence, so that a snapshot written before it keeps the rest.
const PARTS = { lands: landsUnread, captivity: captivityUnread, returns: returnsUnread, bonds: bondsUnread, warnings: warningsUnread };
const ENTRIES = Object.entries(PARTS) as [keyof typeof PARTS, UnreadPart<unknown>][];

/** The snapshot for a save of `state`; none for a finished game, which has nothing more to tell. */
export function takeUnread(state: GameState): unknown {
  if (state.session.phase !== "playing") return undefined;
  return { shape: SHAPE, ...Object.fromEntries(ENTRIES.map(([name, part]) => [name, part.take()])) };
}

/** Nothing is unread any more: another game, the summary, the menu. */
export function forgetUnread(): void {
  resetNews();
  resetReturns();
  resetBonds();
  forgetWarnings();
  resetLandsNews();
}

/** The star of the ranks that stacks had before their levels: lines of older slots tell of it. */
const RANK_STAR = "\u2605";

/** A part of a slot without the lines about ranks; a window left with no line is closed. Another shape stays as it is, for the check. */
function withoutRanks(part: unknown): unknown {
  const { lines } = (part ?? {}) as { lines?: unknown };
  if (!Array.isArray(lines) || !lines.some((line) => typeof line === "string" && line.includes(RANK_STAR))) return part;
  const kept = lines.filter((line) => !(typeof line === "string" && line.includes(RANK_STAR)));
  return { ...(part as object), lines: kept, ...(kept.length === 0 && { open: false }) };
}

/** Forgets what the earlier game left, then takes the snapshot of a slot. One that is missing, damaged in any part or of another shape means that nothing is unread. */
export function bringBackUnread(data?: unknown): void {
  forgetUnread();
  if (typeof data !== "object" || data === null) return;
  const parts = Object.fromEntries(Object.entries(data).map(([name, part]) => [name, withoutRanks(part)]));
  if (parts.shape !== SHAPE || !ENTRIES.every(([name, part]) => part.check(parts[name]))) return;
  for (const [name, part] of ENTRIES) part.put(parts[name]);
}

/** The human's turn has come: the windows that wait open, one behind the other. */
export function revealUnread(): void {
  revealLandsNews();
  revealNews();
  revealReturns();
  revealBonds();
}
