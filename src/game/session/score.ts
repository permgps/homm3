// The score of a won game and its medal. docs/mechanics/victory-loss.md#score
import type { GameState } from "../core";
import { DAYS_PER_WEEK, MEDAL_SCORES, SCORE_BASE, SCORE_DAYS_OFFSET, SCORE_DIFFICULTY_MULTIPLIERS, SCORE_TOWNS_OFFSET, SCORE_ALL_BEATEN_BONUS } from "../config";

export type Medal = keyof typeof MEDAL_SCORES;

/** The medals, the highest first. */
const MEDALS = (Object.keys(MEDAL_SCORES) as Medal[]).sort((a, b) => MEDAL_SCORES[b] - MEDAL_SCORES[a]);

/**
 * The score of a game the human has won, rounded down; null for a lost game, a game in play and one without a human.
 * The days are the number the calendar shows, in the regions mode seven for every turn begun; the towns are those the
 * human holds. Every region taken counts as every opponent beaten (docs/mechanics/war-of-lands.md#formula). Pure.
 */
export function gameScore(state: GameState): number | null {
  const human = state.players.find((p) => p.isHuman);
  if (!human || state.session.phase !== "over" || state.session.winner !== human.id) return null;
  const towns = state.objects.filter((o) => o.kind === "town" && o.owner === human.id).length;
  const beaten = state.session.outcome?.reason === "conquest" || state.players.every((p) => p.isHuman || p.eliminated);
  const days = state.lands ? DAYS_PER_WEEK * state.lands.turn : state.day + 1;
  const bonus = beaten ? SCORE_ALL_BEATEN_BONUS : 0;
  // Whole numbers up to the last division, so that rounding down never loses a point to binary fractions.
  const divisor = towns + SCORE_TOWNS_OFFSET;
  const points = (SCORE_BASE + bonus) * divisor - (days + SCORE_DAYS_OFFSET);
  const percent = Math.round(SCORE_DIFFICULTY_MULTIPLIERS[state.session.difficulty] * 100);
  return Math.max(0, Math.floor((points * percent) / (divisor * 100)));
}

/** The medal a score earns, or null below the lowest. */
export function medalOf(score: number): Medal | null {
  return MEDALS.find((m) => score >= MEDAL_SCORES[m]) ?? null;
}
