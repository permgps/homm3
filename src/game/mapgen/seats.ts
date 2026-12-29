// What every new game has whatever its map: the checks of the seats, the players, the draw of a starting hero and the
// GameState around a finished map. docs/mechanics/map-generator.md#what-we-adopt, docs/mechanics/difficulty.md#what-we-adopt
import { PLAYER_COLOR_IDS, SAVE_VERSION, pick, type Difficulty, type GameMap, type GameState, type Hero, type MapDensity, type MapObject, type MapSize, type Player, type PlayerColor, type Rng } from "../core";
import { FACTIONS, HEROES } from "../content";
import { STARTING_RESOURCES_BY_DIFFICULTY } from "../config";
import { rollGuildLevel } from "../town";

/** One seat of a new game: its colour, faction (a key of FACTIONS), whether a person plays it, and an optional starting hero (a HEROES id of that faction). */
export interface PlayerSetup {
  color: string;
  faction: string;
  isHuman: boolean;
  heroDefId?: string;
}

/** Throws an Error, opened with the name of the function asked, when the seats cannot make a game: at most one human, known colours, factions and heroes, none twice. */
export function checkSeats(who: string, players: readonly PlayerSetup[]): void {
  if (players.filter((pl) => pl.isHuman).length > 1) throw new Error(`${who}: at most one player may be human`);
  const colors = new Set<string>();
  const heroes = new Set<string>();
  for (const pl of players) {
    if (!PLAYER_COLOR_IDS.includes(pl.color as PlayerColor)) throw new Error(`${who}: unknown player colour ${pl.color}`);
    if (colors.has(pl.color)) throw new Error(`${who}: player colour ${pl.color} is used twice`);
    colors.add(pl.color);
    if (!(pl.faction in FACTIONS)) throw new Error(`${who}: unknown faction ${pl.faction}`);
    if (pl.heroDefId !== undefined) {
      if (HEROES[pl.heroDefId]?.faction !== pl.faction) throw new Error(`${who}: ${pl.heroDefId} is not a hero of faction ${pl.faction}`);
      if (heroes.has(pl.heroDefId)) throw new Error(`${who}: starting hero ${pl.heroDefId} is chosen twice`);
      heroes.add(pl.heroDefId);
    }
  }
}

/** The players of the seats with the starting resources of the difficulty, nothing explored on a map of `tiles` tiles, taverns and boards still empty. */
export function newPlayers(who: string, seats: readonly PlayerSetup[], difficulty: Difficulty, tiles: number): Player[] {
  const starting = STARTING_RESOURCES_BY_DIFFICULTY[difficulty];
  if (!starting) throw new Error(`${who}: unknown difficulty ${String(difficulty)}`);
  return seats.map((setup, id) => ({
    id,
    color: setup.color as PlayerColor,
    isHuman: setup.isHuman,
    resources: { ...(setup.isHuman ? starting.human : starting.ai) },
    explored: new Array(tiles).fill(0),
    faction: setup.faction,
    // Filled by the tavern rules (docs/mechanics/tavern.md).
    tavern: [null, null],
    tavernRefill: [false, false],
    tavernMarks: [null, null],
    mercyWeek: null,
    // Filled by the errand rules (docs/mechanics/errands.md).
    errands: [],
    errandChain: null,
    errandChainsDone: [],
    revealed: [],
    eliminated: false,
    daysWithoutTown: null,
  }));
}

/** The hero the seat starts with: the one it names, else one of its faction that nobody has, drawn from `rng`; it is added to `chosen`. */
export function startingHero(who: string, seat: PlayerSetup, chosen: Set<string>, rng: Rng): string {
  if (seat.heroDefId !== undefined) return seat.heroDefId;
  const own = Object.keys(HEROES).filter((id) => HEROES[id].faction === seat.faction && !chosen.has(id));
  if (own.length === 0) throw new Error(`${who}: faction ${seat.faction} has no hero to start with`);
  const defId = pick(rng, own);
  chosen.add(defId);
  return defId;
}

/** Fills the shelves of every guild level a town starts with, towns in order (docs/mechanics/mage-guild.md#what-we-adopt). Mutates (the stored RNG too). */
export function rollStartingGuilds(state: GameState): void {
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    for (let level = 1; level <= obj.guild.length; level++) rollGuildLevel(state, obj.id, level);
  }
}

/** The state of a new game around its map: day 0, the first seat to move, every hero nobody has in the pool. */
export function newState(parts: {
  seed: number;
  map: GameMap;
  objects: MapObject[];
  heroes: Hero[];
  players: Player[];
  nextId: number;
  cheats: boolean;
  chosen: ReadonlySet<string>;
  difficulty: Difficulty;
  size: MapSize;
  /** Of a generated map; a game of regions has none. */
  density?: MapDensity;
  challenge: string;
}): GameState {
  const { seed, map, objects, heroes, players, nextId, cheats, chosen, difficulty, size, density, challenge } = parts;
  return {
    version: SAVE_VERSION,
    seed,
    map,
    objects,
    heroes,
    players,
    day: 0,
    currentPlayer: 0,
    nextId,
    battle: null,
    // Golden-ratio multiply and xor mix, so the state stream differs from createRng(seed).
    rngState: (Math.imul(seed, 0x9e3779b1) ^ 0x85ebca6b) >>> 0,
    cheats,
    // Every hero definition not placed on the map waits in the pool.
    heroPool: Object.keys(HEROES)
      .filter((defId) => !chosen.has(defId))
      .map((defId) => ({ defId })),
    captives: [],
    absences: [],
    bondsMet: [],
    scenesShown: [],
    // Players take their turns in seat order (docs/mechanics/victory-loss.md#what-we-adopt).
    session: { difficulty, size, ...(density ? { density } : {}), phase: "playing", winner: null, turnOrder: players.map((p) => p.id), challenge: { id: challenge, dayLimit: null, daysHeld: 0, hunts: [] }, outcome: null },
    lands: null,
    commandCount: 0,
  };
}
