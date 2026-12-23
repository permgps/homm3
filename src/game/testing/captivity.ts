// A small world for the captivity tests: players with a tavern town each, and heroes held or fighting. Test-only.
import type { BattleTarget, Captive, GameState, Hero, Side, TownObject } from "../core";
import { SAVE_VERSION } from "../core";
import { HEROES } from "../content";
import { battleSetup, finishBattle } from "../adventure";
import { createBattle } from "../battle";
import { createHero } from "../hero";
import { addTown, flatWorld } from "./fixtures";

/** Heroes of the order and of the forest, in the order of HEROES. */
export const ORDER_HEROES = Object.keys(HEROES).filter((id) => HEROES[id].faction === "order");
export const FOREST_HEROES = Object.keys(HEROES).filter((id) => HEROES[id].faction === "forest");

const TOWN_AT = [
  { x: 4, y: 4 },
  { x: 24, y: 4 },
  { x: 4, y: 24 },
];
const COLORS = ["blue", "red", "green"] as const;

/**
 * Three players on a flat 30 × 30 map in the turn order 0, 1, 2 (the first human, the others computers), each
 * with 50 000 gold, empty tavern places and a town with a tavern: at (4, 4), (24, 4) and (4, 24). No hero.
 */
export function captivityWorld(): { state: GameState; towns: [TownObject, TownObject, TownObject] } {
  const state = flatWorld(30, 30);
  state.version = SAVE_VERSION;
  const first = state.players[0];
  state.players = COLORS.map((color, id) => ({
    ...structuredClone(first),
    id,
    color,
    isHuman: id === 0,
    faction: id === 0 ? "order" : "forest",
    resources: { gold: 50_000, wood: 50, ore: 50, crystal: 50, gems: 50, sulfur: 50, mercury: 50 },
    tavern: [null, null],
    tavernRefill: [false, false],
    tavernMarks: [null, null],
    mercyWeek: null,
    errands: [],
    errandChain: null,
    errandChainsDone: [],
  }));
  state.session.turnOrder = [0, 1, 2];
  state.currentPlayer = 0;
  state.heroPool = Object.keys(HEROES).map((defId) => ({ defId }));
  const towns = TOWN_AT.map((at, id) => addTown(state, state.players[id].faction, ["villageHall", "tavern"], { ...at, owner: id })) as [TownObject, TownObject, TownObject];
  return { state, towns };
}

/** A hero of player `owner` on the map: the definition leaves the pool. */
export function placeHero(state: GameState, opts: { defId: string; owner: number; x: number; y: number; level?: number; army?: Hero["army"] }): Hero {
  const hero = createHero({ id: state.nextId++, defId: opts.defId, owner: opts.owner, at: { x: opts.x, y: opts.y }, army: opts.army ?? [{ creature: "militia", count: 10 }] });
  hero.level = opts.level ?? 1;
  hero.mp = hero.maxMp = 1500;
  state.heroPool = state.heroPool.filter((e) => e.defId !== opts.defId);
  state.heroes.push(hero);
  return hero;
}

/** A hero of player `owner` held by the owner of `town` since `day` (today when absent). */
export function holdHero(state: GameState, opts: { defId: string; owner: number; town: TownObject; level?: number; day?: number }): Captive {
  const hero = placeHero(state, { defId: opts.defId, owner: opts.owner, x: 0, y: 0, level: opts.level, army: [] });
  state.heroes.pop();
  const day = opts.day ?? state.day;
  const captive: Captive = {
    hero,
    holder: opts.town.owner!,
    townId: opts.town.id,
    capturedDay: day,
    serviceDay: day + 14,
    escapeDay: day + 28,
    ransomAllowed: true,
    capturedBy: null,
  };
  state.captives.push(captive);
  return captive;
}

/** Fights the hero's battle against the target to the given winner (the losing side has no creature left, unless `alive`) and applies it to the map. */
export function decideBattle(
  state: GameState,
  attacker: Hero,
  target: BattleTarget,
  winner: Side,
  opts: { exit?: { kind: "retreat" } | { kind: "surrender"; cost: number }; alive?: boolean } = {},
): ReturnType<typeof finishBattle> {
  const b = createBattle(state, battleSetup(state, attacker.id, target));
  b.winner = winner;
  if (opts.exit) b.sides[1 - winner].exit = opts.exit as (typeof b.sides)[0]["exit"];
  else if (!opts.alive) for (const u of b.units) if (u.side !== winner) u.count = 0;
  return finishBattle(state, b);
}
