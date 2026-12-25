// The rows of the new-game screen and what they start a game with: every random choice is resolved in the shell, and
// which heroes the player chose is told apart from those drawn here.
import { FACTIONS, HEROES, type PlayerColor, type PlayerSetup } from "../../game";
import type { Starters } from "../saves";

/** A random choice of a row, resolved when the game starts. */
export const RANDOM = "random";

export const FACTION_IDS = Object.keys(FACTIONS);

/** One seat of the setup: row 1 is the human player, every other row a computer player (fixed, no control). */
export interface Row {
  color: PlayerColor;
  /** A FACTIONS key or RANDOM. */
  faction: string;
  /** A HEROES key of the row's faction or RANDOM. */
  hero: string;
}

export const heroesOf = (faction: string) => Object.keys(HEROES).filter((id) => HEROES[id].faction === faction);
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/**
 * Every random choice resolved here, in the shell (random faction, a random free hero of the row's faction):
 * the setup the core's newGame receives has exactly one human player, in row 1.
 */
export function resolvePlayers(rows: Row[]): PlayerSetup[] {
  const taken = new Set(rows.filter((r) => r.hero !== RANDOM).map((r) => r.hero));
  return rows.map((row, i) => {
    const faction = row.faction === RANDOM ? pick(FACTION_IDS) : row.faction;
    let heroDefId = row.hero !== RANDOM && HEROES[row.hero]?.faction === faction ? row.hero : undefined;
    if (heroDefId === undefined) {
      const free = heroesOf(faction).filter((id) => !taken.has(id));
      heroDefId = free.length > 0 ? pick(free) : undefined;
      if (heroDefId) taken.add(heroDefId);
    }
    return { color: row.color, faction, isHuman: i === 0, ...(heroDefId ? { heroDefId } : {}) };
  });
}

/** The heroes the player chose, seat by seat; null where «Случайный» stands: the next game draws that one anew. */
export function chosenHeroes(rows: Row[]): Starters {
  return rows.map((row) => (row.hero === RANDOM ? null : row.hero));
}
