// A new game from its options: validation, the order of the generation steps
// (zones, terrain, towns, roads and connection guards, mines, the parts of a
// challenge's combination, objects by zone value, scenery, reachability), players and their starting heroes, and the
// returned state. Deterministic for the same options.
// docs/mechanics/map-generator.md#what-we-adopt
import {
  createRng,
  PLAYER_COLOR_IDS,
  pick,
  SAVE_VERSION,
  type Difficulty,
  type GameMap,
  type GameState,
  type Hero,
  type MapSize,
  type Player,
  type PlayerColor,
} from "../core";
import { DEFAULT_CHALLENGE, FACTIONS, HEROES, challengeDef, goalParts } from "../content";
import { GUARD_PROTECTION_INDEX, MAP_SIZE_TILES, SCOUT_RADIUS_TOWN, STARTING_RESOURCES_BY_DIFFICULTY, ZONE_CONNECTION_VALUE, ZONE_GUARD_TIERS } from "../config";
import { reveal } from "../world";
import { createHero, heroMovementPoints, scoutingRadius } from "../hero";
import { refreshErrands, refreshTavern, rollGuildLevel, rollHeroArmy } from "../town";
import { guardArmy, guardTotal, placeMonster } from "./guards";
import { ensureChestArtifact, fillPrisons, placeDwellingShare, placeEveryVisitable, placeHomeMines, placeMines, placeStartKits, placeTowns, placeTreasure, zoneAnchor, type Placement } from "./objects";
import { ensureGoalParts, placeGoalParts } from "./parts";
import { Builder } from "./scenery";
import { generateTerrain, placeRelief } from "./terrain";
import { ZONE_KINDS, zonePlan } from "./zones";

/** One seat of a new game: its colour, faction (a key of FACTIONS), whether a person plays it, and an optional starting hero (a HEROES id of that faction). */
export interface PlayerSetup {
  color: string;
  faction: string;
  isHuman: boolean;
  heroDefId?: string;
}

export interface MapGenOptions {
  seed: number;
  /** Whether debug commands are accepted in this game (decided by the shell). Default false. */
  cheats?: boolean;
  /** The map's size; its tiles are MAP_SIZE_TILES[size]. */
  size: MapSize;
  /** 2–4 seats, at most one human; player i is seat i. */
  players: PlayerSetup[];
  /** The game's difficulty: the players' starting resources by it, and stored in the session (docs/mechanics/difficulty.md). */
  difficulty: Difficulty;
  /** The human's challenge (a CHALLENGES id; absent: DEFAULT_CHALLENGE); one of a combination puts its parts on the map (docs/mechanics/challenges.md). */
  challenge?: string;
}

/** Throws an Error naming the broken rule when the options cannot make a game. */
function validate(options: MapGenOptions): void {
  const { players, challenge } = options;
  if (challenge !== undefined && !challengeDef(challenge)) throw new Error(`generateGame: unknown challenge ${challenge}`);
  if (!(options.size in MAP_SIZE_TILES)) throw new Error(`generateGame: unknown map size ${String(options.size)}`);
  if (players.length < 2 || players.length > 4) throw new Error(`generateGame: 2 to 4 players are required, got ${players.length}`);
  if (players.filter((pl) => pl.isHuman).length > 1) throw new Error("generateGame: at most one player may be human");
  const colors = new Set<string>();
  const heroes = new Set<string>();
  for (const pl of players) {
    if (!PLAYER_COLOR_IDS.includes(pl.color as PlayerColor)) throw new Error(`generateGame: unknown player colour ${pl.color}`);
    if (colors.has(pl.color)) throw new Error(`generateGame: player colour ${pl.color} is used twice`);
    colors.add(pl.color);
    if (!(pl.faction in FACTIONS)) throw new Error(`generateGame: unknown faction ${pl.faction}`);
    if (pl.heroDefId !== undefined) {
      if (HEROES[pl.heroDefId]?.faction !== pl.faction) throw new Error(`generateGame: ${pl.heroDefId} is not a hero of faction ${pl.faction}`);
      if (heroes.has(pl.heroDefId)) throw new Error(`generateGame: starting hero ${pl.heroDefId} is chosen twice`);
      heroes.add(pl.heroDefId);
    }
  }
}

/** A new game: the map, its objects, the players and one starting hero each. Same options, same state. */
export function generateGame(options: MapGenOptions): GameState {
  validate(options);
  const seed = options.seed >>> 0;
  const challenge = options.challenge ?? DEFAULT_CHALLENGE;
  const rng = createRng(seed);
  const salt = seed % 100000;
  const plan = zonePlan({ ...options, seed });
  const { width, height } = plan;

  const map: GameMap = { width, height, tiles: generateTerrain(width, height, salt) };
  const gen = new Builder(map, rng, plan.tileZone);
  const placement: Placement = { gen, rng, plan, zoneTown: plan.zones.map(() => null), placed: plan.zones.map(() => 0), parts: goalParts(challenge) };

  // --- Towns, then the roads of the zone connections with their guards ------
  placeTowns(placement, options);
  const level = (zone: number) => ZONE_KINDS.indexOf(plan.zones[zone].kind);
  const pending: { tile: number; zone: number; total: number }[] = [];
  for (const [a, b] of plan.connections) {
    const path = gen.road(zoneAnchor(placement, a), zoneAnchor(placement, b), "connection");
    // The guard stands where the road enters the higher zone (ties: b), on the higher zone's side.
    const high = level(b) >= level(a) ? b : a;
    const walk = high === b ? path : [...path].reverse();
    const entry = walk.findIndex((t, i) => i > 0 && plan.tileZone[t] === high && plan.tileZone[walk[i - 1]] !== high);
    if (entry < 0) continue;
    const tile = walk.slice(entry).find((t) => plan.tileZone[t] === high && gen.canGuardRoad(t));
    if (tile === undefined) continue;
    pending.push({ tile, zone: high, total: guardTotal(ZONE_CONNECTION_VALUE[plan.zones[high].kind], GUARD_PROTECTION_INDEX) });
  }
  for (const g of pending) {
    if (!gen.canGuardRoad(g.tile)) continue;
    const at = { x: g.tile % width, y: Math.floor(g.tile / width) };
    placeMonster(gen, rng, at, guardArmy(rng, g.total, ZONE_GUARD_TIERS[plan.zones[g.zone].kind]));
  }

  // --- Objects, on land joined to the first start -------------------------
  const firstStart = plan.zones.find((z) => z.kind === "start" && z.owner === 0)!;
  const startGate = zoneAnchor(placement, firstStart.id);
  gen.computeReach(startGate);
  placeHomeMines(placement);
  placeMines(placement);
  placeGoalParts(placement);
  placeStartKits(placement);
  placeEveryVisitable(placement);
  placeDwellingShare(placement, options);
  placeTreasure(placement);
  ensureChestArtifact(placement);

  // --- Scenery and reachability --------------------------------------------
  placeRelief(gen, rng, salt);
  gen.placeObstacles(salt);
  gen.placeDecor(salt);
  gen.ensureReachable(startGate);
  ensureGoalParts(placement, startGate);

  // --- Players and their starting heroes ----------------------------------
  // Normal difficulty when a caller leaves it out (docs/mechanics/difficulty.md#what-we-adopt).
  const difficulty: Difficulty = options.difficulty ?? 1;
  const starting = STARTING_RESOURCES_BY_DIFFICULTY[difficulty];
  if (!starting) throw new Error(`generateGame: unknown difficulty ${String(options.difficulty)}`);
  const players: Player[] = options.players.map((setup, id) => ({
    id,
    color: setup.color as PlayerColor,
    isHuman: setup.isHuman,
    resources: { ...(setup.isHuman ? starting.human : starting.ai) },
    explored: new Array(width * height).fill(0),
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
  const chosen = new Set(options.players.flatMap((pl) => (pl.heroDefId ? [pl.heroDefId] : [])));
  const heroes: Hero[] = players.map((player) => {
    const zone = plan.zones.find((z) => z.owner === player.id)!;
    const town = placement.zoneTown[zone.id]!;
    let defId = options.players[player.id].heroDefId;
    if (defId === undefined) {
      const own = Object.keys(HEROES).filter((id) => HEROES[id].faction === player.faction && !chosen.has(id));
      if (own.length === 0) throw new Error(`generateGame: faction ${player.faction} has no hero to start with`);
      defId = pick(rng, own);
      chosen.add(defId);
    }
    reveal(map, player, town.x, town.y, SCOUT_RADIUS_TOWN);
    // The hero's own default army, rolled by the tavern's rule from the generator's stream (docs/mechanics/tavern.md#what-we-adopt).
    return createHero({ id: player.id + 1, defId, owner: player.id, at: { x: town.x, y: town.y + 1 }, army: rollHeroArmy(defId, rng) });
  });

  const state: GameState = {
    version: SAVE_VERSION,
    seed,
    map,
    objects: gen.objects,
    heroes,
    players,
    day: 0,
    currentPlayer: 0,
    nextId: gen.nextId,
    battle: null,
    // Golden-ratio multiply and xor mix, so the state stream differs from createRng(seed).
    rngState: (Math.imul(seed, 0x9e3779b1) ^ 0x85ebca6b) >>> 0,
    cheats: options.cheats ?? false,
    // Every hero definition not placed on the map waits in the pool.
    heroPool: Object.keys(HEROES)
      .filter((defId) => !chosen.has(defId))
      .map((defId) => ({ defId })),
    captives: [],
    absences: [],
    bondsMet: [],
    scenesShown: [],
    // Players take their turns in seat order (docs/mechanics/victory-loss.md#what-we-adopt).
    session: { difficulty, size: options.size, phase: "playing", winner: null, turnOrder: players.map((p) => p.id), challenge: { id: challenge, dayLimit: null, daysHeld: 0, hunts: [] }, outcome: null },
    commandCount: 0,
  };
  // Movement points and sight come from the hero rules, once the state exists.
  for (const hero of state.heroes) {
    hero.maxMp = heroMovementPoints(state, hero);
    hero.mp = hero.maxMp;
    reveal(map, state.players[hero.owner], hero.x, hero.y, scoutingRadius(state, hero.id));
  }
  // Every player's tavern offers its first heroes on day one, players in order (docs/mechanics/tavern.md#what-we-adopt).
  for (const p of state.players) refreshTavern(state, p.id);
  fillPrisons(state, rng);
  // A guild level a town starts with is rolled at game creation (docs/mechanics/mage-guild.md#what-we-adopt).
  for (const obj of state.objects) {
    if (obj.kind !== "town") continue;
    for (let lvl = 1; lvl <= obj.guild.length; lvl++) rollGuildLevel(state, obj.id, lvl);
  }
  // Every player's errand board, last of all draws: nothing else of a new game depends on it (docs/mechanics/errands.md#what-we-adopt).
  for (const p of state.players) refreshErrands(state, p.id);
  return state;
}
