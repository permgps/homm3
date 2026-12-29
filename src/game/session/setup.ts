// A new game from the setup screen's choices (docs/mechanics/difficulty.md#what-we-adopt): validated here,
// built by the map generator, which also sets the session and the starting resources by difficulty.
import type { Difficulty, GameState, MapDensity, MapSize } from "../core";
import { MAP_DENSITY, MAX_PLAYERS, MIN_PLAYERS } from "../config";
import { DEFAULT_CHALLENGE, FACTIONS, HEROES, challengeDef } from "../content";
import { generateGame, type PlayerSetup } from "../mapgen";
import { newChallenge } from "./challenge";

/**
 * What the new-game setup decided: map size, 2–4 seats (at most one human, the human first), difficulty,
 * seed, and whether debug commands are accepted. Random choices (faction, hero, seed) are made before.
 */
export interface GameSetup {
  size: MapSize;
  /** How much is met on the map; absent: DEFAULT_MAP_DENSITY (docs/mechanics/map-generator.md#density-of-the-map). */
  density?: MapDensity;
  players: PlayerSetup[];
  difficulty: Difficulty;
  seed: number;
  cheats: boolean;
  /** The human's goal: a CHALLENGES id; absent: DEFAULT_CHALLENGE. */
  challenge?: string;
  /** The days the human has for it, at least 1; null or absent: no limit. */
  dayLimit?: number | null;
}

/** Throws an Error naming the broken rule when the setup cannot make a game. */
function validate(setup: GameSetup): void {
  const { players } = setup;
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new Error(`newGame: ${MIN_PLAYERS} to ${MAX_PLAYERS} players are required, got ${players.length}`);
  }
  if (players.filter((pl) => pl.isHuman).length > 1) throw new Error("newGame: at most one player may be human");
  const colors = new Set<string>();
  for (const pl of players) {
    if (colors.has(pl.color)) throw new Error(`newGame: player colour ${pl.color} is used twice`);
    colors.add(pl.color);
    if (!(pl.faction in FACTIONS)) throw new Error(`newGame: unknown faction ${pl.faction}`);
    if (pl.heroDefId !== undefined && HEROES[pl.heroDefId]?.faction !== pl.faction) {
      throw new Error(`newGame: ${pl.heroDefId} is not a hero of faction ${pl.faction}`);
    }
  }
  if (setup.challenge !== undefined && !challengeDef(setup.challenge)) throw new Error(`newGame: unknown challenge ${setup.challenge}`);
  if (setup.density !== undefined && !Object.hasOwn(MAP_DENSITY, setup.density)) throw new Error(`newGame: unknown map density ${String(setup.density)}`);
  const { dayLimit = null } = setup;
  if (dayLimit !== null && !(Number.isInteger(dayLimit) && dayLimit >= 1)) throw new Error(`newGame: the day limit must be a whole number of days from 1 on, got ${dayLimit}`);
}

/**
 * A new game: every seat's town and starting hero, the starting resources of its difficulty, the session
 * (turn order = seat order, the first seat moves first) with the human's challenge; a game without a human has
 * the default one and no limit. Deterministic: the same setup, the same state.
 */
export function newGame(setup: GameSetup): GameState {
  validate(setup);
  const played = setup.players.some((pl) => pl.isHuman);
  const challenge = (played ? setup.challenge : undefined) ?? DEFAULT_CHALLENGE;
  const state = generateGame({ seed: setup.seed, size: setup.size, density: setup.density, players: setup.players, difficulty: setup.difficulty, cheats: setup.cheats, challenge });
  state.session.challenge = newChallenge(state, challenge, played ? (setup.dayLimit ?? null) : null);
  state.currentPlayer = state.session.turnOrder[0];
  return state;
}
