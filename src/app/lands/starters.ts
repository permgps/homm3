// Who chose the heroes of a game of regions: what «Новая партия» keeps and what it draws again.
import { HEROES } from "../../game";
import type { Starters } from "../saves";

/**
 * The hero of each seat for the next game: the chosen one, or null where the core draws it. The record comes from a
 * save and may hold anything: a hero this version does not have, of another faction, or one that an earlier seat has
 * already taken counts as not chosen.
 */
export function starterSeats(record: unknown, factions: readonly string[]): Starters {
  const taken = new Set<string>();
  return factions.map((faction, seat) => {
    const id: unknown = Array.isArray(record) ? record[seat] : null;
    if (typeof id !== "string" || !Object.hasOwn(HEROES, id) || HEROES[id].faction !== faction || taken.has(id)) return null;
    taken.add(id);
    return id;
  });
}
