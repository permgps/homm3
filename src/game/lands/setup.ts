// A new game of regions from its setup: every region is a town of a small service map that is never shown, heroes stand
// in towns, and the session is the ordinary one. docs/mechanics/war-of-lands.md#what-we-adopt
import { createRng, hashSeed, shuffle, type Difficulty, type GameMap, type GameState, type Hero, type TownObject } from "../core";
import { DEFAULT_CHALLENGE, FACTIONS, GENERATED_TOWN_NAMES, TOWN_BUILDINGS, challengeDef, type LandsGoalId } from "../content";
import { LANDS_CELL_TILES, LANDS_COLUMNS, LANDS_ROWS, LANDS_START_TERRAINS } from "../config";
import { createHero, heroMovementPoints } from "../hero";
import { checkSeats, newPlayers, newState, rollStartingGuilds, startingHero, townFields, type PlayerSetup } from "../mapgen";
import { refreshErrands, refreshTavern, rollHeroArmy } from "../town";
import { newChallenge } from "../session";
import { generateRegions, type RegionPlan } from "./generate";

const WHO = "newLandsGame";
/** Separates the names and starting armies from the regions' own random numbers. */
const STREAM = 0x1a4e;

/** What the setup of the mode decided: two seats (at most one human), difficulty, one of the two goals, seed, and whether debug commands are accepted. */
export interface LandsSetup {
  players: [PlayerSetup, PlayerSetup];
  difficulty: Difficulty;
  goal: LandsGoalId;
  seed: number;
  cheats: boolean;
}

/** Throws an Error naming the broken rule when the setup cannot make a game. */
function validate({ players, goal }: LandsSetup): void {
  if (players.length !== 2) throw new Error(`${WHO}: 2 players are required, got ${(players as unknown[]).length}`);
  checkSeats(WHO, players);
  if (!challengeDef(goal)?.lands) throw new Error(`${WHO}: ${String(goal)} is no goal of this mode`);
}

/** The faction's starting buildings with the fortification of the region: its forts from the first step up to that level, none for 0. */
function builtWith(faction: string, fortification: number): string[] {
  const tree = TOWN_BUILDINGS[faction];
  const forts = Object.keys(tree).filter((id) => tree[id].kind === "fort" && (tree[id].level ?? 0) <= fortification);
  return [...FACTIONS[faction].startingBuildings.filter((id) => tree[id].kind !== "fort"), ...forts];
}

/** The service map: a square of the region's terrain for every cell. */
function serviceMap(plans: readonly RegionPlan[]): GameMap {
  const width = LANDS_COLUMNS * LANDS_CELL_TILES;
  const height = LANDS_ROWS * LANDS_CELL_TILES;
  const planAt = (i: number) => plans[Math.floor(Math.floor(i / width) / LANDS_CELL_TILES) * LANDS_COLUMNS + Math.floor((i % width) / LANDS_CELL_TILES)];
  return { width, height, tiles: Array.from({ length: width * height }, (_, i) => ({ terrain: planAt(i).terrain, road: null, variant: 0 })) };
}

/**
 * A new game of regions at the gathering of its first turn: twelve towns, two of each player, a starting hero with the
 * ordinary starting army at the gates of the player's grass region. A game without a human has the default goal.
 * Deterministic: the same setup, the same state.
 */
export function newLandsGame(setup: LandsSetup): GameState {
  validate(setup);
  const seed = setup.seed >>> 0;
  const rng = createRng(hashSeed(seed, STREAM));
  const [first, second] = setup.players;
  const plans = generateRegions(seed, [first.faction, second.faction]);
  const map = serviceMap(plans);
  const players = newPlayers(WHO, setup.players, setup.difficulty, map.tiles.length);

  const names = shuffle(rng, [...GENERATED_TOWN_NAMES]);
  const middle = Math.floor(LANDS_CELL_TILES / 2);
  const firstId = players.length + 1;
  const towns = plans.map(
    (plan, i): TownObject => ({
      id: firstId + i,
      kind: "town",
      x: plan.cell.column * LANDS_CELL_TILES + middle,
      y: plan.cell.row * LANDS_CELL_TILES + middle,
      name: names[i],
      owner: plan.start,
      ...townFields(plan.faction, builtWith(plan.faction, plan.fortification), plan.garrison),
    }),
  );

  const chosen = new Set(setup.players.flatMap((seat) => (seat.heroDefId ? [seat.heroDefId] : [])));
  const heroes = players.map((player): Hero => {
    const town = towns[plans.findIndex((plan) => plan.start === player.id && plan.terrain === LANDS_START_TERRAINS[0])];
    const defId = startingHero(WHO, setup.players[player.id], chosen, rng);
    town.visitingHeroId = player.id + 1;
    return createHero({ id: player.id + 1, defId, owner: player.id, at: { x: town.x, y: town.y }, army: rollHeroArmy(defId, rng) });
  });

  const played = setup.players.some((seat) => seat.isHuman);
  const goal = played ? setup.goal : DEFAULT_CHALLENGE;
  // The mode has no size of a map; the smallest stands in the session's field.
  const state = newState({ seed, map, objects: towns, heroes, players, nextId: firstId + towns.length, cheats: setup.cheats, chosen, difficulty: setup.difficulty, size: "S", challenge: goal });
  state.session.challenge = newChallenge(state, goal, null);
  state.lands = {
    phase: "gathering",
    turn: 1,
    regions: plans.map((plan, i) => ({ townId: towns[i].id, terrain: plan.terrain, neighbours: plan.neighbours.map((n) => towns[n].id), cell: plan.cell, outline: plan.outline })),
    attacked: [],
  };
  for (const hero of state.heroes) hero.mp = hero.maxMp = heroMovementPoints(state, hero);
  for (const player of state.players) refreshTavern(state, player.id);
  rollStartingGuilds(state);
  for (const player of state.players) refreshErrands(state, player.id);
  return state;
}
