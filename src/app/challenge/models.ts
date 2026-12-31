// What the shell says about the human's challenge: the goal panel, the warnings before the limit and the summary of a
// finished game. The rules are the core's (docs/mechanics/challenges.md, victory-loss.md#score).
import { create } from "zustand";
import {
  CHALLENGES,
  CHALLENGE_WARNING_DAYS,
  HERO_DEF_NAMES,
  challengeProgress,
  gameScore,
  medalOf,
  type ChallengeGoal,
  type ChallengeProgress,
  type GameState,
  type Medal,
} from "../../game";
import { t } from "../../i18n";
import { offerRecord, readRecord, type BestResult } from "../records";

/** A hunted hero: its portrait (a HEROES key) and its name with the colour of its player; where it is, nobody tells. */
export interface HuntedHero {
  defId: string;
  text: string;
}

export interface GoalModel {
  name: string;
  /** What wins it. */
  rule: string;
  /** How far it has come. */
  lines: string[];
  /** The hunted heroes, whom a panel shows with their portraits in place of the lines; empty for every other goal. */
  hunted: HuntedHero[];
  /** The days left of the limit, or that there is none. */
  days: string;
}

const number = (value: number) => value.toLocaleString(t.ui.locale);

/** The hunted heroes of the progress, each with the colour of its player. */
function hunted(state: GameState, progress: ChallengeProgress): HuntedHero[] {
  return state.session.challenge.hunts.flatMap((hunt) => {
    const id = hunt.heroDefId;
    const player = state.players.find((p) => p.id === hunt.playerId);
    return id !== null && player && progress.targets.includes(id) ? [{ defId: id, text: t.challenges.target(HERO_DEF_NAMES[id] ?? id, t.playerColors[player.color]) }] : [];
  });
}

const PROGRESS: Record<ChallengeGoal["kind"], (state: GameState, p: ChallengeProgress) => string[]> = {
  outlast: (_, p) => [t.challenges.progress.outlast(p.done, p.goal)],
  hold: (_, p) => [t.challenges.progress.hold(p.done, p.goal), ...(p.towns ? [t.challenges.towns(p.towns.held, p.towns.needed)] : [])],
  assemble: (_, p) => [t.challenges.progress.assemble(p.done, p.goal)],
  hoard: (_, p) => [t.challenges.progress.hoard(number(p.done), number(p.goal))],
  hunt: (state, p) => [t.challenges.progress.hunt(hunted(state, p).map((h) => h.text))],
};

const goalName = (state: GameState): string => t.challenges.entries[state.session.challenge.id]?.name ?? "";

/** The goal panel; null in a game without a human. */
export function goalModel(state: GameState): GoalModel | null {
  const progress = challengeProgress(state);
  if (!progress) return null;
  const { name, description } = t.challenges.entries[progress.id];
  const { kind } = CHALLENGES[progress.id];
  return { name, rule: description, lines: PROGRESS[kind](state, progress), hunted: kind === "hunt" ? hunted(state, progress) : [], days: t.challenges.daysLeft(progress.daysLeft) };
}

/** The window of the day start at which the limit is near; null on every other day. */
export function deadlineWarning(state: GameState): { title: string; text: string } | null {
  const progress = challengeProgress(state);
  const goal = goalModel(state);
  if (!goal || state.session.phase !== "playing" || progress?.daysLeft == null || !CHALLENGE_WARNING_DAYS.includes(progress.daysLeft)) return null;
  return { title: t.challenges.warningTitle, text: [`${goal.days}.`, "", goal.name, goal.rule, ...goal.lines].join("\n") };
}

// ---------------------------------------------------------------------------
// The summary

/** The best result as it stood before the game that just ended, and whether that game has replaced it. */
const useResult = create<{ previous: BestResult | null; newRecord: boolean }>(() => ({ previous: null, newRecord: false }));

/** Called once when a game ends, before the summary shows: remembers the previous best and offers the new result. */
export function settleResult(state: GameState): void {
  const { challenge, size, difficulty } = state.session;
  const previous = readRecord(challenge.id, size);
  const score = gameScore(state);
  const newRecord = score !== null && offerRecord(challenge.id, size, { score, medal: medalOf(score), days: state.day + 1, difficulty });
  useResult.setState({ previous, newRecord });
}

/** Called when a game already over is loaded: its result was settled when it ended, the best kept one is only read. */
export function recallResult(state: GameState): void {
  useResult.setState({ previous: readRecord(state.session.challenge.id, state.session.size), newRecord: false });
}

export interface SummaryModel {
  won: boolean;
  title: string;
  /** How the game ended. */
  text: string;
  /** The goal and its limit; null in a game without a human. */
  goal: string | null;
  score: string;
  medal: Medal | null;
  /** The medal in words; null for a lost game, which has no medal to speak of. */
  medalText: string | null;
  best: string;
  newRecord: boolean;
  /** How long the game lasted, in days. */
  length: string;
}

/**
 * The days a finished game lasted. The day in play counts, but a limit of n days ends the game as the next day
 * begins, so that day was not played.
 */
function daysPlayed({ day, session }: GameState): number {
  const { outcome, challenge } = session;
  return outcome?.reason === "timeLimit" ? (challenge.dayLimit ?? day) : day + 1;
}

export function summaryModel(state: GameState): SummaryModel {
  const s = t.summary;
  const human = state.players.find((p) => p.isHuman);
  const { winner, outcome, challenge } = state.session;
  const won = human !== undefined && winner === human.id;
  const name = goalName(state);
  const texts = { conquest: won ? s.victoryText : s.defeatText, challenge: s.goalText(name), timeLimit: s.timeText(name), defeat: s.defeatText };
  const score = gameScore(state);
  const medal = score === null ? null : medalOf(score);
  const { previous, newRecord } = useResult.getState();
  return {
    won,
    title: won ? s.victoryTitle : s.defeatTitle,
    // A finished game of an earlier version has no outcome recorded.
    text: outcome ? texts[outcome.reason] : won ? s.victoryText : s.defeatText,
    goal: human ? `${name} · ${s.limit(challenge.dayLimit)}` : null,
    score: score === null ? s.noScore : number(score),
    medal,
    medalText: score === null ? null : medal ? s.medals[medal] : s.noMedal,
    best: previous
      ? s.bestLine(previous.score, previous.medal ? s.medals[previous.medal] : s.noMedal, previous.days, t.difficulty[previous.difficulty])
      : s.noBest,
    newRecord,
    length: s.daysPlayed(daysPlayed(state)),
  };
}
