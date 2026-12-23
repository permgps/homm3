// Heroes sent on errands and brought back with a chosen outcome, for the errand tests. Test-only.
import type { Absence, GameState, Hero, TownObject } from "../core";
import { startNewDay } from "../adventure";
import { sendOnErrand, type ErrandOutcome, type TownEvent } from "../town";

/** The event of a hero's return: the one with an errand's outcome. */
export type HeroReturned = Extract<TownEvent, { outcome: ErrandOutcome }>;

/**
 * Puts the errand (a chain's `step`, null for a single errand) in place 1 of the board of the hero's player and sends
 * the hero from the town, where it must stand. A later step of a chain makes the chain the player's active one.
 */
export function sendAway(state: GameState, hero: Hero, town: TownObject, errand: string, step: number | null = null): Absence {
  const player = state.players[hero.owner];
  player.errands = [{ errand, step }, ...player.errands.slice(1)];
  if (step !== null && step > 0) player.errandChain = { errand, step };
  const sent = sendOnErrand(state, hero.owner, { type: "sendOnErrand", heroId: hero.id, townId: town.id, slot: 0 });
  if (!sent.ok) throw new Error(`sendAway: refused (${sent.reason})`);
  return state.absences.find((a) => a.hero.id === hero.id)!;
}

/** The hero's return among the events. */
export function returnOf(events: readonly { type: string }[], heroId: number): HeroReturned | undefined {
  return (events as readonly TownEvent[]).find((e): e is HeroReturned => e.type === "heroReturned" && e.heroId === heroId);
}

/**
 * Starts days up to the hero's day of return. On the eve of it the game's stored RNG is set to the first value of
 * 1, 2, 3 … that brings the hero back with this outcome (and what `fits` asks for). Returns the events of the last day.
 */
export function comeBack(state: GameState, heroId: number, outcome: ErrandOutcome, fits: (e: HeroReturned) => boolean = () => true): ReturnType<typeof startNewDay> {
  const { returnDay } = state.absences.find((a) => a.hero.id === heroId)!;
  while (state.day + 1 < returnDay) startNewDay(state);
  for (let rng = 1; rng <= 2000; rng++) {
    const probe = JSON.parse(JSON.stringify(state)) as GameState;
    probe.rngState = rng;
    const back = returnOf(startNewDay(probe), heroId);
    if (back?.outcome !== outcome || !fits(back)) continue;
    state.rngState = rng;
    return startNewDay(state);
  }
  throw new Error(`comeBack: no RNG state brings hero ${heroId} back with ${outcome}`);
}
