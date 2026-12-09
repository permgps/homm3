// A new game from the setup screen's choices (docs/mechanics/difficulty.md#what-we-adopt): validated here,
// built by the map generator, which also sets the session and the starting resources by difficulty.
import type { Difficulty, GameState, MapSize } from "../core";
import { MAX_PLAYERS, MIN_PLAYERS } from "../config";
import { FACTIONS, HEROES } from "../content";
import { generateGame, type PlayerSetup } from "../mapgen";

/**
 * What the new-game setup decided: map size, 2–4 seats (at most one human, the human first), difficulty,
 * seed, and whether debug commands are accepted. Random choices (faction, hero, seed) are made before.
 */
export interface GameSetup {
  size: MapSize;
  players: PlayerSetup[];
  difficulty: Difficulty;
  seed: number;
  cheats: boolean;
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
}

/**
 * A new game: every seat's town and starting hero, the starting resources of its difficulty, the session
 * (turn order = seat order, the first seat moves first). Deterministic: the same setup, the same state.
 */
export function newGame(setup: GameSetup): GameState {
  validate(setup);
  const state = generateGame({ seed: setup.seed, size: setup.size, players: setup.players, difficulty: setup.difficulty, cheats: setup.cheats });
  state.currentPlayer = state.session.turnOrder[0];
  return state;
}
