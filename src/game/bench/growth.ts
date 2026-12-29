// How fast the computer players' stacks grow in whole games. docs/mechanics/creature-growth-paths.md#pace-and-balance-of-growth
import type { ArmySlot, GameState } from "../core";
import { CREATURES } from "../content";
import type { TownEvent } from "../town";

/** Stage III before this day comes too early. */
export const EARLY_STAGE_DAY = 28;
/** The stage a winner should have reached by the end, and the one that should not come early. */
const WINNER_STAGE = 2;
const LAST_STAGE = 3;

export interface GrowthCounts {
  /** Games with a winner. */
  won: number;
  /** The day of the winner's first advancement, for the winners that advanced a stack. */
  firstDays: Record<number, number>;
  /** Games whose winner has a stack of stage II or later at the end. */
  winnerStage: number;
  /** Games in which somebody advanced a stack into stage III before EARLY_STAGE_DAY. */
  early: number;
  /** Stacks advanced, into any stage. */
  advanced: number;
}

export const noGrowthCounts = (): GrowthCounts => ({ won: 0, firstDays: {}, winnerStage: 0, early: 0, advanced: 0 });

/** What one game remembers: the first day on which each player advanced a stack. */
export interface GrowthOfGame {
  first: Record<number, number>;
  early: boolean;
}

export const newGrowthOfGame = (): GrowthOfGame => ({ first: {}, early: false });

/** Notes the advancements among the events of one command, given by `player` on `day`. */
export function countAdvances(into: GrowthCounts, game: GrowthOfGame, events: readonly { type: string }[], player: number, day: number): void {
  for (const e of events as readonly TownEvent[]) {
    if (e.type !== "stackAdvanced") continue;
    into.advanced += 1;
    game.first[player] ??= day;
    if (CREATURES[e.to].stage >= LAST_STAGE && day < EARLY_STAGE_DAY) game.early = true;
  }
}

/** Adds a game that has ended; `state` is its last one. */
export function countGrowth(into: GrowthCounts, game: GrowthOfGame, state: GameState): void {
  if (game.early) into.early += 1;
  const winner = state.session.phase === "over" ? state.session.winner : null;
  if (winner === null) return;
  into.won += 1;
  const first = game.first[winner];
  if (first !== undefined) into.firstDays[first] = (into.firstDays[first] ?? 0) + 1;
  const reached = (army: readonly ArmySlot[]) => army.some((s) => (CREATURES[s.creature]?.stage ?? 0) >= WINNER_STAGE);
  if (state.heroes.some((h) => h.owner === winner && reached(h.army)) || state.objects.some((o) => o.kind === "town" && o.owner === winner && reached(o.garrison))) into.winnerStage += 1;
}

/** The median day of the winner's first advancement; a winner that never advanced counts as later than any day: null when the median falls on one. */
export function firstAdvanceMedian({ won, firstDays }: GrowthCounts): number | null {
  let left = Math.ceil(won / 2);
  if (left === 0) return null;
  for (const [day, games] of Object.entries(firstDays).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    left -= games;
    if (left <= 0) return Number(day);
  }
  return null;
}
