// The human's challenge (docs/mechanics/challenges.md#formula): its state in a new game, the counting of days, whether
// the goal is reached, the hunted heroes and the progress. The goals are told apart by their `kind`, never by an id.
import type { BeatenHero, ChallengeState, GameState, Hero, Player } from "../core";
import { CHALLENGE_GOLD, CHALLENGE_HOLD_DAYS, CHALLENGE_HUNT_DAYS_OFF, LANDS_HOLD_TURNS, TOWNLESS_DAYS } from "../config";
import { artifactDef, challengeDef } from "../content";
import { armyStrength } from "../hero";
import type { SessionEvent } from "./events";

type Hunt = ChallengeState["hunts"][number];

/** What the screens show of the challenge. */
export interface ChallengeProgress {
  /** The CHALLENGES id. */
  id: string;
  /** How much of `goal` is done: opponents out of the game, day starts held, parts on one hero, gold, or 0 of 1. */
  done: number;
  goal: number;
  /** Days until the limit's day starts; null without a limit. */
  daysLeft: number | null;
  /** For a goal of holding: the human's towns and how many are the majority. For the goal of the last ruler in the regions mode: the human's regions and how many there are. */
  towns: { held: number; needed: number } | null;
  /** For a hunt: the hunted hero (a HEROES id) of every opponent still in the game that has one, also once it is over. */
  targets: string[];
}

const humanOf = (state: GameState): Player | undefined => state.players.find((p) => p.isHuman);
const opponents = (state: GameState): Player[] => state.players.filter((p) => !p.isHuman && state.session.turnOrder.includes(p.id));
const goalOf = (state: GameState) => challengeDef(state.session.challenge.id);

/** The challenge of a new game: a hunt begins with the starting hero of every opponent. Pure. */
export function newChallenge(state: GameState, id: string, dayLimit: number | null): ChallengeState {
  const hunts = challengeDef(id)?.kind === "hunt" ? opponents(state).map((p): Hunt => ({ playerId: p.id, heroDefId: state.heroes.find((h) => h.owner === p.id)?.defId ?? null, daysOff: 0 })) : [];
  return { id, dayLimit, daysHeld: 0, hunts };
}

/** The towns the player holds and how many are more than half of the map's. */
function majority(state: GameState, playerId: number): { held: number; needed: number } {
  const towns = state.objects.filter((o) => o.kind === "town");
  return { held: towns.filter((t) => t.owner === playerId).length, needed: Math.floor(towns.length / 2) + 1 };
}

/** The regions the player holds and how many there are: all of them win (docs/mechanics/war-of-lands.md#what-we-adopt). */
function allRegions(state: GameState, playerId: number): { held: number; needed: number } {
  return { held: majority(state, playerId).held, needed: state.lands?.regions.length ?? 0 };
}

/** Day starts in a row the majority is held for: in the regions mode every one opens a turn (docs/mechanics/war-of-lands.md#formula). */
const holdGoal = (state: GameState): number => (state.lands ? LANDS_HOLD_TURNS : CHALLENGE_HOLD_DAYS);

const holdsMajority = (state: GameState, playerId: number): boolean => {
  const { held, needed } = majority(state, playerId);
  return held >= needed;
};

/** The most parts of the combination one hero of the player carries, worn or not; the combination itself is all of them. */
function mostParts(state: GameState, playerId: number, combination: string): { done: number; goal: number } {
  const parts = artifactDef(combination)?.parts ?? [];
  const carried = (hero: Hero): number => {
    const own = [...Object.values(hero.artifacts.equipped), ...hero.artifacts.backpack];
    return own.includes(combination) ? parts.length : parts.filter((part) => own.includes(part)).length;
  };
  const heroes = [...state.heroes.filter((h) => h.owner === playerId), ...state.absences.filter((a) => a.owner === playerId).map((a) => a.hero)];
  return { done: Math.max(0, ...heroes.map(carried)), goal: parts.length };
}

/** The strongest hero of the player on the map or in a garrison, by its army; the smaller id on a tie. */
function strongestHero(state: GameState, playerId: number): Hero | undefined {
  return state.heroes
    .filter((h) => h.owner === playerId)
    .map((hero) => ({ hero, strength: armyStrength(state, hero.army, hero.id) }))
    .sort((a, b) => b.strength - a.strength || a.hero.id - b.hero.id)[0]?.hero;
}

/** Another hero of the opponent is hunted from now on, or none while it has no hero. Mutates. */
function retarget(state: GameState, hunt: Hunt): SessionEvent {
  hunt.heroDefId = strongestHero(state, hunt.playerId)?.defId ?? null;
  hunt.daysOff = 0;
  return { type: "huntTargetChanged", playerId: hunt.playerId, heroDefId: hunt.heroDefId };
}

/** Whether the opponent leaves the game in the command that starts this day: it is dropped from the hunt, nobody new is hunted. */
function isLeaving(state: GameState, playerId: number): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return true;
  if (state.objects.some((o) => o.kind === "town" && o.owner === playerId)) return false;
  const heroes = state.heroes.some((h) => h.owner === playerId) || state.absences.some((a) => a.owner === playerId);
  // The end of the turn counts this day start against its days without a town after the challenge's day.
  return !heroes || (player.daysWithoutTown !== null && player.daysWithoutTown + 1 >= TOWNLESS_DAYS);
}

/**
 * The challenge's step of a day start, after the returns and escapes of the morning: the days the majority is held and
 * the days each hunted hero is off the map go up by one or back to 0, as the map stands now. A hero off the map for
 * CHALLENGE_HUNT_DAYS_OFF day starts in a row is hunted no more. Called by endTurn right after startNewDay. Mutates.
 */
export function countChallengeDay(state: GameState): SessionEvent[] {
  const { challenge } = state.session;
  const human = humanOf(state);
  if (!human) return [];
  if (goalOf(state)?.kind === "hold") challenge.daysHeld = holdsMajority(state, human.id) ? challenge.daysHeld + 1 : 0;
  const events: SessionEvent[] = [];
  for (const hunt of challenge.hunts) {
    if (hunt.heroDefId === null || isLeaving(state, hunt.playerId)) continue;
    const onMap = state.heroes.some((h) => h.defId === hunt.heroDefId && h.owner === hunt.playerId);
    hunt.daysOff = onMap ? 0 : hunt.daysOff + 1;
    if (hunt.daysOff >= CHALLENGE_HUNT_DAYS_OFF) events.push(retarget(state, hunt));
  }
  return events;
}

/** The majority of the towns lost at any moment starts the count of days again. Mutates. */
export function checkMajority(state: GameState): void {
  const human = humanOf(state);
  if (human && state.session.challenge.daysHeld > 0 && !holdsMajority(state, human.id)) state.session.challenge.daysHeld = 0;
}

/** The hunt a beaten hero was the target of. */
const huntOf = (state: GameState, b: BeatenHero): Hunt | undefined => state.session.challenge.hunts.find((h) => h.playerId === b.owner && h.heroDefId === b.defId);

/** Whether the human has reached the goal now, with the heroes beaten in this command. False for the goal of outlasting everybody. Pure. */
export function goalReached(state: GameState, beaten: readonly BeatenHero[]): boolean {
  const human = humanOf(state);
  const goal = goalOf(state);
  if (!human || !goal) return false;
  switch (goal.kind) {
    case "outlast":
      return false;
    case "hold":
      return state.session.challenge.daysHeld >= holdGoal(state);
    case "assemble":
      return state.heroes.some((h) => h.owner === human.id && [...Object.values(h.artifacts.equipped), ...h.artifacts.backpack].includes(goal.artifact));
    case "hoard":
      return human.resources.gold >= CHALLENGE_GOLD[state.session.size];
    case "hunt":
      // Beaten in battle: taken captive, or to the pool when the human has no town to hold it.
      return beaten.some((b) => b.winner === human.id && (b.left === "captured" || b.left === "pool") && huntOf(state, b) !== undefined);
  }
}

/**
 * The hunt after a command that did not end the game: an opponent out of the game is dropped without a word; a hunted
 * hero that neutrals or another opponent beat — a retreat or a surrender to them counts — gives way to the strongest
 * of the same player, and so does nobody as soon as there is a hero. Mutates.
 */
export function settleHunts(state: GameState, beaten: readonly BeatenHero[]): SessionEvent[] {
  const { challenge } = state.session;
  if (challenge.hunts.length === 0) return [];
  const human = humanOf(state);
  const lost = new Set(beaten.filter((b) => b.winner !== human?.id).map((b) => huntOf(state, b)));
  challenge.hunts = challenge.hunts.filter((h) => !state.players.find((p) => p.id === h.playerId)?.eliminated);
  return challenge.hunts.filter((h) => lost.has(h) || (h.heroDefId === null && strongestHero(state, h.playerId) !== undefined)).map((h) => retarget(state, h));
}

/** The goal, how much of it is done and the days left, for the screens; null in a game without a human. Pure. */
export function challengeProgress(state: GameState): ChallengeProgress | null {
  const human = humanOf(state);
  const goal = goalOf(state);
  if (!human || !goal) return null;
  const { challenge, outcome, size } = state.session;
  const daysLeft = challenge.dayLimit === null ? null : Math.max(0, challenge.dayLimit - state.day);
  const base = { id: challenge.id, daysLeft, towns: null, targets: [] };
  switch (goal.kind) {
    case "outlast":
      return { ...base, done: opponents(state).filter((p) => p.eliminated).length, goal: opponents(state).length, towns: state.lands ? allRegions(state, human.id) : null };
    case "hold":
      return { ...base, done: challenge.daysHeld, goal: holdGoal(state), towns: majority(state, human.id) };
    case "assemble":
      return { ...base, ...mostParts(state, human.id, goal.artifact) };
    case "hoard":
      return { ...base, done: human.resources.gold, goal: CHALLENGE_GOLD[size] };
    case "hunt":
      return { ...base, done: outcome?.reason === "challenge" ? 1 : 0, goal: 1, targets: challenge.hunts.flatMap((h) => (h.heroDefId === null || state.players[h.playerId]?.eliminated ? [] : [h.heroDefId])) };
  }
}
