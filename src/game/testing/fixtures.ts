// Small hand-made worlds and battles for module tests. Test-only: imported by
// *.test.ts files under src/game/, never by game code (architecture test).
import type { BattleSideState, BattleState, BattleUnit, GameState, Hero, MonsterObject, Side, TownObject } from "../core";
import { rngStep } from "../core";
import { castsOf, retaliationsOf, type BattleSetup } from "../battle";
import { CREATURES, FACTIONS, HEROES, TOWN_NAMES } from "../content";
import { BATTLE_HEIGHT, BATTLE_WIDTH, DEFAULT_NEUTRAL_DISPOSITION } from "../config";
import { createHero } from "../hero";
import { generateGame, type MapGenOptions } from "../mapgen";
import { initialStock } from "../town";

let template: GameState | null = null;

/**
 * The tests' shared generator options for a seed: a small map, two players of the first two factions of
 * FACTIONS (the first human, starting with its faction's first hero of HEROES, the second a computer), normal
 * difficulty; `extra` overrides fields.
 */
export function gameOptions(seed: number, extra: Partial<MapGenOptions> = {}): MapGenOptions {
  const [first, second] = Object.keys(FACTIONS);
  const firstHero = Object.keys(HEROES).find((id) => HEROES[id].faction === first);
  return {
    seed,
    size: "S",
    players: [
      { color: "blue", faction: first, isHuman: true, ...(firstHero ? { heroDefId: firstHero } : {}) },
      { color: "red", faction: second ?? first, isHuman: false },
    ],
    difficulty: 1,
    ...extra,
  };
}

/** The first id of a flat world. */
const FIRST_ID = 320;

/** A fresh copy of the seed-1 generated game: every GameState field is present. */
function seedOne(): GameState {
  template ??= generateGame(gameOptions(1));
  return JSON.parse(JSON.stringify(template)) as GameState;
}

/**
 * A w × h grass map without roads, objects or heroes; the first player only (alone in the turn order, so the
 * session never ends the game), nothing explored, no errand on offer before a week start.
 */
export function flatWorld(w: number, h: number): GameState {
  const state = seedOne();
  state.map = {
    width: w,
    height: h,
    tiles: Array.from({ length: w * h }, () => ({ terrain: "grass" as const, road: null, variant: 0 })),
  };
  state.objects = [];
  state.heroes = [];
  // Battles are drawn from ids too: the ids of a fixture do not depend on how many objects the generator placed.
  state.nextId = FIRST_ID;
  state.players = [{ ...state.players[0], explored: new Array(w * h).fill(0), errands: [] }];
  state.session.turnOrder = [state.players[0].id];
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
  opts: { x: number; y: number; owner?: number; army?: Hero["army"]; mp?: number; maxMp?: number; defId?: string; spells?: string[]; book?: boolean },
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
  // `book`: true fills the spell-book slot, false empties it; absent keeps what the definition's class gives.
  if (opts.book === true) hero.artifacts.equipped.spellbook = "spellbook";
  if (opts.book === false) delete hero.artifacts.equipped.spellbook;
  if (opts.spells) hero.spells = [...opts.spells];
  state.heroes.push(hero);
  return hero;
}

/**
 * Adds a town of `faction` at (x, y) with the `built` buildings (copied): each
 * built basic dwelling's starting stock, no building ordered today, an empty
 * garrison and guild (or the given guild shelves, copied), no heroes in it. An
 * unknown faction gets an empty stock.
 */
export function addTown(
  state: GameState,
  faction: string,
  built: string[],
  opts: { x: number; y: number; owner: number | null; guild?: string[][] },
): TownObject {
  const town: TownObject = {
    id: state.nextId++,
    kind: "town",
    x: opts.x,
    y: opts.y,
    name: TOWN_NAMES.home,
    owner: opts.owner,
    faction,
    built: [...built],
    builtToday: false,
    available: initialStock(faction, built),
    garrison: [],
    garrisonHeroId: null,
    visitingHeroId: null,
    guild: (opts.guild ?? []).map((shelf) => [...shelf]),
    visitedBy: [],
  };
  state.objects.push(town);
  return town;
}

/**
 * Adds a neutral stack at (x, y) with the default disposition and no stored
 * reaction; a test sets another disposition on the returned object.
 */
export function addMonster(state: GameState, opts: { x: number; y: number; creature: string; count: number }): MonsterObject {
  const monster: MonsterObject = {
    id: state.nextId++,
    kind: "monster",
    x: opts.x,
    y: opts.y,
    creature: opts.creature,
    count: opts.count,
    disposition: DEFAULT_NEUTRAL_DISPOSITION,
    pendingReaction: null,
  };
  state.objects.push(monster);
  return monster;
}

/**
 * A battle with the given units (ids 1… in the given order). The first unit is
 * active and the others queue in the given order (test order, not speed order).
 * (x, y) is a unit's head; a unit of a two-hex creature also occupies the hex
 * behind it, and every unit looks toward the enemy (facing 1 − side).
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
      size: def.size,
      facing: u.side === 0 ? 1 : 0,
      shots: def.shots,
      retaliationsLeft: retaliationsOf(u.creature),
      castsLeft: castsOf(u.creature),
      machine: null,
      summoned: false,
      goodMoraleUsed: false,
      defending: false,
      waited: false,
      slot: u.side === 0 ? slot++ : -1,
      ownerHeroId: null,
      effects: [],
    };
  });
  const side = (): BattleSideState => ({
    owner: null,
    heroId: null,
    monsterId: null,
    townId: null,
    castThisRound: false,
    spellsCast: [],
    tacticsColumns: 0,
    bonuses: [],
    guardObjectId: null,
    exit: null,
    banner: null,
  });
  return {
    sides: [side(), side()],
    phase: "fight",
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
    spellObstacles: [],
    relief: [],
    siege: null,
  };
}

/**
 * The smallest non-negative battle RNG state whose draws r1, r2, … through
 * random(b) satisfy want[0](r1), want[1](r2), …: tests force a roll just under
 * or over a chance with battleOf(units, { rngState: rngStateFor(...) }).
 * Searches up to 1 000 000 and throws when no state fits.
 */
export function rngStateFor(...want: ((r: number) => boolean)[]): number {
  for (let s = 0; s <= 1_000_000; s++) {
    let state = s;
    let ok = true;
    for (const w of want) {
      const r = rngStep(state);
      state = r.state;
      if (!w(r.value)) {
        ok = false;
        break;
      }
    }
    if (ok) return s;
  }
  throw new Error("rngStateFor: no RNG state up to 1 000 000 gives these draws");
}

/** The setup of a battle of the hero against the wandering stack (createBattle's most common input in tests). */
export function versusMonster(heroId: number, monsterId: number): BattleSetup {
  return { attacker: { heroId }, defender: { kind: "monster", monsterId } };
}
