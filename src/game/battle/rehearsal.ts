// A strike tried out on copies of the battle, for its forecast: the rules that make the real strike run as they are, and
// only what each blow deals is given beforehand, so what is foretold and what happens cannot differ.
// docs/mechanics/battle-interface.md#strike-queries
import type { BattleState, BattleUnit, GameState } from "../core";
import { stackHealth } from "./abilities";
import type { BattleEvent } from "./events";
import type { Rehearsal } from "./rng";

/** A point of a trial where something was given: the ways it can go, and which of them matter only when a blow follows. */
interface Turn {
  ways: number;
  /** The ways that count when the attacker's first blow is its last one. */
  once: number;
}

/**
 * How many amounts of the first blow are tried when the target throws a part of it back: a stronger first blow then leaves
 * a weaker second one, and the greatest sum can lie anywhere between. The bound found is off by less than one such part.
 */
const PARTS_OF_REFLECTED = 24;

/**
 * The events of the strike of `unitId` on `targetId` for every outcome that can bound a sum over the whole action: each
 * blow at its least and at its greatest, and, since a second blow falls only on a target that stands, the greatest that
 * leaves the target alive and the least that kills it. The blows on the others of one strike go the same way together.
 */
export function rehearse(state: GameState, b: BattleState, unitId: number, targetId: number, strike: (copy: BattleState) => BattleEvent[]): BattleEvent[][] {
  const outcomes: BattleEvent[][] = [];
  // Which way every turn of the next trial goes; a turn beyond it goes the first way.
  let script: number[] = [];
  let again = true;
  let blowFollows = true;
  let reflected = false;
  while (again) {
    const turns: Turn[] = [];
    let others: number | null = null;
    let mainBlows = 0;
    const take = (turn: Turn): number => {
      turns.push(turn);
      return script[turns.length - 1] ?? 0;
    };
    const dealt = (lo: number, hi: number, attacker: BattleUnit, target: BattleUnit): number => {
      if (attacker.id !== unitId) {
        others = null;
        return [lo, hi][take({ ways: 2, once: 2 })];
      }
      const health = stackHealth(state, copy, target);
      const inside = (n: number) => Math.min(hi, Math.max(lo, n));
      const ways = [lo, hi, inside(health - 1), inside(health)];
      if (target.id === targetId) {
        others = null;
        mainBlows++;
        const between = reflected && mainBlows === 1 ? Array.from({ length: PARTS_OF_REFLECTED - 1 }, (_, i) => Math.round(lo + ((hi - lo) * (i + 1)) / PARTS_OF_REFLECTED)) : [];
        const differ = [...new Set([...ways, ...between])];
        return differ[take({ ways: differ.length, once: Math.min(2, differ.length) })];
      }
      others ??= take({ ways: 4, once: 2 });
      return ways[others];
    };
    const copy: Rehearsal = Object.assign(structuredClone(b), { dealt });
    outcomes.push(strike(copy));
    // The first trial deals the least everywhere: if no second blow follows there, none ever does.
    if (outcomes.length === 1) {
      blowFollows = mainBlows > 1;
      reflected = outcomes[0].some((e) => e.type === "abilityTriggered" && e.ability === "damageReflect");
    }
    let k = turns.length - 1;
    while (k >= 0 && (script[k] ?? 0) + 1 >= (blowFollows ? turns[k].ways : turns[k].once)) k--;
    again = k >= 0;
    script = Array.from({ length: k + 1 }, (_, i) => (script[i] ?? 0) + (i === k ? 1 : 0));
  }
  return outcomes;
}
