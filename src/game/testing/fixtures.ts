// Small hand-made worlds and battles for module tests. Test-only: imported by
// *.test.ts files under src/game/, never by game code (architecture test).
import type { BattleState, BattleUnit, GameState, Hero, MapObject, MonsterObject, Side } from "../core";
import { CREATURES, HEROES, TOWN_NAMES } from "../content";
import { BATTLE_HEIGHT, BATTLE_WIDTH } from "../config";
import { createHero } from "../hero";
import { generateGame } from "../mapgen";

let template: GameState | null = null;

/** A fresh copy of the seed-1 generated game: every GameState field is present. */
function seedOne(): GameState {
  template ??= generateGame({ seed: 1 });
  return JSON.parse(JSON.stringify(template)) as GameState;
}

/** A w × h grass map without roads, objects or heroes; the first player only, nothing explored. */
export function flatWorld(w: number, h: number): GameState {
  const state = seedOne();
  state.map = {
    width: w,
    height: h,
    tiles: Array.from({ length: w * h }, () => ({ terrain: "grass" as const, road: null, variant: 0 })),
  };
  state.objects = [];
  state.heroes = [];
  state.players = [{ ...state.players[0], explored: new Array(w * h).fill(0) }];
  state.battle = null;
  return state;
}

/**
 * Adds a hero at (x, y), built by createHero from definition `defId` (default:
 * the first of HEROES). Defaults: the first player's hero, one stack of 10 of
 * the first creature; mp and maxMp are copied from the first hero of the
 * seed-1 game.
 */
export function addHero(
  state: GameState,
  opts: { x: number; y: number; owner?: number; army?: Hero["army"]; mp?: number; maxMp?: number; defId?: string },
): Hero {
  const proto = seedOne().heroes[0];
  const hero = createHero({
    id: state.nextId++,
    defId: opts.defId ?? Object.keys(HEROES)[0],
    owner: opts.owner ?? state.players[0].id,
    at: { x: opts.x, y: opts.y },
    army: opts.army ?? [{ creature: Object.keys(CREATURES)[0], count: 10 }],
  });
  hero.mp = opts.mp ?? proto.mp;
  hero.maxMp = opts.maxMp ?? proto.maxMp;
  state.heroes.push(hero);
  return hero;
}

/** Adds a town at (x, y). Faction and buildings are stored once towns have them (stage 3). */
export function addTown(state: GameState, _faction: string, _built: string[], opts: { x: number; y: number; owner: number | null }): MapObject {
  const town: MapObject = { id: state.nextId++, kind: "town", x: opts.x, y: opts.y, name: TOWN_NAMES.home, owner: opts.owner };
  state.objects.push(town);
  return town;
}

/** Adds a neutral stack at (x, y). */
export function addMonster(state: GameState, opts: { x: number; y: number; creature: string; count: number }): MonsterObject {
  const monster: MonsterObject = { id: state.nextId++, kind: "monster", x: opts.x, y: opts.y, creature: opts.creature, count: opts.count };
  state.objects.push(monster);
  return monster;
}

/**
 * A battle with the given units (ids 1… in the given order). The first unit is
 * active and the others queue in the given order (test order, not speed order).
 */
export function battleOf(
  units: { side: Side; creature: string; count: number; x: number; y: number }[],
  opts: { width?: number; height?: number; rngState?: number; obstacles?: number[] } = {},
): BattleState {
  let slot = 0;
  const built: BattleUnit[] = units.map((u, i) => {
    const def = CREATURES[u.creature];
    return {
      id: i + 1,
      side: u.side,
      creature: u.creature,
      count: u.count,
      initialCount: u.count,
      hp: def.hp,
      x: u.x,
      y: u.y,
      shots: def.shots,
      retaliations: 1,
      defending: false,
      waited: false,
      slot: u.side === 0 ? slot++ : -1,
      effects: [],
    };
  });
  return {
    heroId: -1,
    monsterId: -1,
    terrain: "grass",
    width: opts.width ?? BATTLE_WIDTH,
    height: opts.height ?? BATTLE_HEIGHT,
    units: built,
    obstacles: opts.obstacles ?? [],
    round: 1,
    queue: built.slice(1).map((u) => u.id),
    waitQueue: [],
    activeId: built[0]?.id ?? -1,
    rngState: opts.rngState ?? 1,
    winner: null,
  };
}
