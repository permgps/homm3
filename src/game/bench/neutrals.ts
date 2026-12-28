// How often the players fight what stands on the map. docs/mechanics/neutral-creatures.md#bench
import { DAYS_PER_WEEK } from "../config";
import type { GameState } from "../core";
import type { AdventureEvent } from "../adventure";

/** The days whose battles count: from the first one up to, but without, the second. */
export const NEUTRAL_BATTLE_DAYS: readonly [number, number] = [14, 56];

export interface NeutralCounts {
  /** Battles of players' heroes with a wandering stack or the guard of a mine (any MonsterObject), not with garrisons, guards of dwellings and artifacts or rivals. */
  battles: number;
  /** The players still in the game, summed over the counted days of games still running. */
  playerDays: number;
}

export const noNeutralCounts = (): NeutralCounts => ({ battles: 0, playerDays: 0 });

const counted = (day: number): boolean => day >= NEUTRAL_BATTLE_DAYS[0] && day < NEUTRAL_BATTLE_DAYS[1];

/** Adds the battles among the events of one command given on `day`. */
export function countNeutralBattles(into: NeutralCounts, events: readonly { type: string }[], day: number): void {
  if (!counted(day)) return;
  for (const e of events as readonly AdventureEvent[]) if (e.type === "battleFinished" && e.target.kind === "monster") into.battles += 1;
}

/** Adds the players of a day that has begun. */
export function countPlayerDay(into: NeutralCounts, state: GameState): void {
  if (counted(state.day)) into.playerDays += state.players.filter((p) => !p.eliminated).length;
}

/** Battles with neutrals per player and week; null when no counted day was played. */
export function neutralBattlesPerWeek({ battles, playerDays }: NeutralCounts): number | null {
  return playerDays === 0 ? null : (battles * DAYS_PER_WEEK) / playerDays;
}
