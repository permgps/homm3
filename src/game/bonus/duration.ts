// Ending timed bonuses. These three functions (and the hero's addEffect) are the
// only writers of an effects list. docs/mechanics/bonus-system.md#durations
import type { Bonus, BonusDuration } from "../core";

type ExpiryEvent = "ownTurnEnd" | "battleEnd" | "nextBattle" | "dayEnd" | "weekEnd";

/** Which durations end at each event. A new week is also a new day; a battle's end ends its rounds. */
const ENDS_AT: Record<ExpiryEvent, BonusDuration["kind"][]> = {
  ownTurnEnd: ["untilOwnTurnEnd"],
  battleEnd: ["untilEndOfBattle", "rounds", "untilOwnTurnEnd"],
  nextBattle: ["untilNextBattle"],
  dayEnd: ["untilEndOfDay"],
  weekEnd: ["untilEndOfWeek", "untilEndOfDay"],
};

/** Removes (in place) the effects that match, keeping the order of the rest; returns the removed ones. */
function removeWhere(effects: Bonus[], ends: (e: Bonus) => boolean): Bonus[] {
  const removed: Bonus[] = [];
  let kept = 0;
  for (const e of effects) {
    if (ends(e)) removed.push(e);
    else effects[kept++] = e;
  }
  effects.length = kept;
  return removed;
}

/** Counts every rounds duration down by one; removes (in place) and returns those that reach 0. */
export function tickRounds(effects: Bonus[]): Bonus[] {
  for (const e of effects) if (e.duration.kind === "rounds") e.duration = { kind: "rounds", rounds: e.duration.rounds - 1 };
  return removeWhere(effects, (e) => e.duration.kind === "rounds" && e.duration.rounds <= 0);
}

/** Counts every duration in days down by one at a day start; removes (in place) and returns those that reach 0. */
export function tickDays(effects: Bonus[]): Bonus[] {
  for (const e of effects) if (e.duration.kind === "days") e.duration = { kind: "days", days: e.duration.days - 1 };
  return removeWhere(effects, (e) => e.duration.kind === "days" && e.duration.days <= 0);
}

/** Removes (in place) and returns the effects that end at this event. */
export function expire(effects: Bonus[], event: ExpiryEvent): Bonus[] {
  const kinds = ENDS_AT[event];
  return removeWhere(effects, (e) => kinds.includes(e.duration.kind));
}
