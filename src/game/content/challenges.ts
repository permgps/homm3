// The goals a new game may have for its human player (docs/mechanics/challenges.md#content-tables). Pure data: the
// rules tell the goals apart by `kind`, never by an id. Names and texts are in i18n (ru.challenges); the amounts that
// depend on the map's size are in config.ts.
import { artifactDef } from "./artifacts";

/** What wins: nothing but outlasting every opponent, holding most towns, one hero with a combination, gold, or an opponent's hero. */
export type ChallengeGoal =
  | { kind: "outlast" }
  | { kind: "hold" }
  /** `artifact`: the combination to assemble; its parts are on the map in this challenge only as its goal. */
  | { kind: "assemble"; artifact: string }
  | { kind: "hoard" }
  | { kind: "hunt" };

/** `lands`: whether the goal is also one of the regions mode. */
export type ChallengeDef = ChallengeGoal & { lands: boolean };

const TABLE = {
  lastRuler: { kind: "outlast", lands: true },
  crownLands: { kind: "hold", lands: true },
  collector: { kind: "assemble", artifact: "stargazerRegalia", lands: false },
  treasury: { kind: "hoard", lands: false },
  huntRuler: { kind: "hunt", lands: false },
} as const satisfies Record<string, ChallengeDef>;

/** Every challenge by id, in the order the new-game screen lists them. */
export const CHALLENGES: Record<string, ChallengeDef> = TABLE;

export type ChallengeId = keyof typeof TABLE;

/** The ids of the goals of the regions mode: "lastRuler" | "crownLands". */
export type LandsGoalId = { [Id in ChallengeId]: (typeof TABLE)[Id]["lands"] extends true ? Id : never }[ChallengeId];

/** The goal of a game for which none is chosen, and of every game without a human player. */
export const DEFAULT_CHALLENGE: LandsGoalId = "lastRuler";

/** The definition of a challenge id, or undefined for an unknown one. */
export function challengeDef(id: string): ChallengeDef | undefined {
  return Object.prototype.hasOwnProperty.call(CHALLENGES, id) ? CHALLENGES[id] : undefined;
}

/**
 * The artifacts a game of this challenge has only as its goal, in the order they fall: the parts of the combination
 * to assemble. No other object and no reward gives them. Empty for every other goal.
 */
export function goalParts(challengeId: string): readonly string[] {
  const def = challengeDef(challengeId);
  return def?.kind === "assemble" ? (artifactDef(def.artifact)?.parts ?? []) : [];
}
