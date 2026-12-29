// Duels: stacks of one creature a side, of equal value, on an empty field. They show what a trait of the path is worth and
// whether one way through a line beats another. docs/mechanics/creature-growth-paths.md#what-a-trait-of-the-path-is-worth
import type { ArmySlot, BattleState } from "../core";
import { occupiedHexes } from "../battle";
import { CREATURES, freshStack, stackAiValue } from "../content";

/** One side of a duel: a creature and the creatures of the stages it went through. */
export interface Duellist {
  creature: string;
  path: string[];
}

/** How many stacks a side has: one, or three side by side for what hits more than one of them. */
export type DuelStacks = 1 | 3;

/** The smaller side of a duel has at least this many creatures. */
const DUEL_MIN_COUNT = 50;
/** The larger numbers tried when the smallest ones do not make the sides equal. */
const DUEL_MAX_COUNT = 200;
/** How far the values of the two sides may lie apart, and how near is near enough to look no further. */
const DUEL_TOLERANCE = 0.02;
const DUEL_NEAR = 0.001;

/** "creature" or "creature:path,path": a side of a duel as the command line names it. Throws for a name the tables do not have. */
export function parseDuellist(text: string): Duellist {
  const [creature, way = ""] = text.split(":");
  const path = way === "" ? [] : way.split(",");
  for (const id of [creature, ...path]) if (!Object.hasOwn(CREATURES, id)) throw new Error(`duels: no creature ${id || "(none)"}`);
  return { creature, path };
}

export const duellistName = ({ creature, path }: Duellist): string => (path.length > 0 ? `${creature}:${path.join()}` : creature);

/**
 * How many creatures each stack of the two sides has: the fewest from DUEL_MIN_COUNT a side on that make the two values
 * equal, else those that come nearest. Throws when they stay more than DUEL_TOLERANCE apart.
 */
export function duelCounts(a: Duellist, b: Duellist, stacks: DuelStacks = 1): [number, number] {
  const [va, vb] = [a, b].map(({ creature, path }) => stackAiValue(creature, path));
  const [dear, cheap] = [Math.max(va, vb), Math.min(va, vb)];
  let best = { few: 0, many: 0, apart: Infinity };
  for (let few = Math.ceil(DUEL_MIN_COUNT / stacks); few <= DUEL_MAX_COUNT && best.apart > DUEL_NEAR; few++) {
    const many = Math.round((few * dear) / cheap);
    const apart = Math.abs((many * cheap) / (few * dear) - 1);
    if (apart < best.apart) best = { few, many, apart };
  }
  if (best.apart > DUEL_TOLERANCE) throw new Error(`duels: ${duellistName(a)} and ${duellistName(b)} cannot be made equal`);
  return va >= vb ? [best.few, best.many] : [best.many, best.few];
}

/** The armies of a duel, side a first. */
export function duelArmies(a: Duellist, b: Duellist, stacks: DuelStacks = 1): [ArmySlot[], ArmySlot[]] {
  const counts = duelCounts(a, b, stacks);
  const army = ({ creature, path }: Duellist, count: number) => Array.from({ length: stacks }, () => freshStack(creature, count, path));
  return [army(a, counts[0]), army(b, counts[1])];
}

/** Puts the stacks of each side one under another around the middle row, each in the column it began in. Mutates. */
export function closeRanks(battle: BattleState): void {
  const middle = Math.floor(battle.height / 2);
  for (const side of [0, 1] as const) {
    const own = battle.units.filter((u) => u.side === side && u.machine === null);
    own.forEach((u, i) => (u.y = middle - Math.floor(own.length / 2) + i));
  }
  const taken = battle.units.flatMap((u) => occupiedHexes(u).map((h) => `${h.x},${h.y}`));
  if (new Set(taken).size !== taken.length) throw new Error("duels: two stacks on one hex");
}
