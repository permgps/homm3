// What a new week puts on the map: the guards that come back to ownerless mines, then new wandering stacks. Both draw
// from the game's own stream, after every other draw of the day start.
// docs/mechanics/neutral-creatures.md#new-packs, docs/mechanics/map-generator.md#guards-of-mines
import { DIRS8, inBounds, pick, rollState, type GameState, type MapSize, type MonsterObject, type Point } from "../core";
import {
  DAYS_PER_WEEK,
  DEFAULT_MAP_DENSITY,
  FAR_FROM_TOWN,
  LATE_STAGE_WEEK,
  MAP_DENSITY,
  NEUTRAL_WEEKLY_GROWTH,
  WEEKLY_PACK_DISTANCE,
  WEEKLY_PACK_SLOPE,
  WEEKLY_PACK_STRENGTH,
  WEEKLY_PACK_WEEK_FACTOR,
} from "../config";
import { STAGES } from "../content";
import { ALL_TIERS, CELL_FREE, clearDecor, countOnPath, drawDisposition, drawPath, guardArmy, mineGuard, mineGuardSpots, mineGuardStack, openLand, refreshWorld, tilesApart, tilesToTown, townGates, type World } from "../world";
import type { AdventureEvent } from "./events";

const weeksPassed = (state: GameState): number => Math.floor(state.day / DAYS_PER_WEEK);

/** The strength (AI value) of a stack that appears in week `week` (1 is the first of a game) this many tiles from the nearest town. */
export function weeklyPackStrength(size: MapSize, week: number, distance: number): number {
  return (WEEKLY_PACK_STRENGTH + WEEKLY_PACK_SLOPE[size] * (distance - WEEKLY_PACK_DISTANCE)) * WEEKLY_PACK_WEEK_FACTOR ** (week - 2);
}

/** Puts the stack on the map and into the derived caches. */
function place(state: GameState, world: World, at: Point, stack: Omit<MonsterObject, "id" | "x" | "y">): MonsterObject {
  const monster = { ...stack, id: state.nextId++, x: at.x, y: at.y };
  state.objects.push(monster);
  refreshWorld(world);
  return monster;
}

/**
 * Every mine without an owner and without a guard gets one again, of its guard total raised by the weekly growth since
 * the start, on a tile that fits a first guard and beside no mine that has an owner; while heroes hold all of these or
 * there is none, not this week. A bush on the tile goes. A mine that keeps no total never gets one. Mutates.
 */
export function renewMineGuards(state: GameState, world: World): AdventureEvent[] {
  if (state.lands) return [];
  const rng = () => rollState(state);
  let renewed = false;
  for (const mine of [...state.objects]) {
    if (mine.kind !== "mine" || mine.owner !== null || !mine.guardTotal || mineGuard(state, mine)) continue;
    const spots = mineGuardSpots(state, world.occ, mine);
    if (spots.length === 0) continue;
    const raised = mine.guardTotal * (1 + NEUTRAL_WEEKLY_GROWTH) ** weeksPassed(state);
    const at = pick(rng, spots);
    clearDecor(state, at);
    place(state, world, at, mineGuardStack(rng, mine.guardTotal, raised));
    renewed = true;
  }
  return renewed ? [{ type: "objectsChanged" }] : [];
}

/**
 * The tiles a new stack may appear on: free land a hero can walk to from a town, WEEKLY_PACK_DISTANCE tiles from every
 * town, not beside a hero, an object or a stack. Woods and rocks are no objects here: a stack may stand in a passage.
 */
function places(state: GameState, world: World): Point[] {
  const { map, objects } = state;
  const { occ } = world;
  const towns = objects.filter((o) => o.kind === "town");
  const land = openLand(state, occ, townGates(state));
  const scenery = new Set(objects.filter((o) => o.kind === "obstacle").map((o) => o.id));
  const decor = new Set(objects.filter((o) => o.kind === "decor").map((o) => o.y * map.width + o.x));
  const out: Point[] = [];
  for (let i = 0; i < land.length; i++) {
    if (!land[i] || occ.cell[i] !== CELL_FREE || occ.heroAt[i] !== -1 || decor.has(i)) continue;
    const p = { x: i % map.width, y: Math.floor(i / map.width) };
    if (tilesToTown(towns, p) < WEEKLY_PACK_DISTANCE) continue;
    const crowded = DIRS8.some((d) => {
      if (!inBounds(map, p.x + d.x, p.y + d.y)) return false;
      const n = i + d.x + d.y * map.width;
      return occ.heroAt[n] !== -1 || (occ.objectAt[n] !== -1 && !scenery.has(occ.objectAt[n]));
    });
    if (!crowded) out.push(p);
  }
  return out;
}

/**
 * New wandering stacks of a week that is not the first: `weeklyPacks` of the game's density and size, as far as
 * `maxPacks` and the places allow, WEEKLY_PACK_DISTANCE tiles from each other. Creatures of the later stages come only far from the towns
 * and from LATE_STAGE_WEEK on. None in the regions mode, which has no open map. Mutates.
 */
export function spawnWeeklyPacks(state: GameState, world: World): AdventureEvent[] {
  if (state.lands) return [];
  const { size, density = DEFAULT_MAP_DENSITY } = state.session;
  const { weeklyPacks, maxPacks } = MAP_DENSITY[density];
  const week = weeksPassed(state) + 1;
  const count = Math.min(weeklyPacks[size], maxPacks[size] - state.objects.filter((o) => o.kind === "monster").length);
  if (week < 2 || count <= 0) return [];
  const rng = () => rollState(state);
  const towns = state.objects.filter((o) => o.kind === "town");
  let free = places(state, world);
  const appeared: MonsterObject[] = [];
  while (appeared.length < count && free.length > 0) {
    const at = pick(rng, free);
    const distance = tilesToTown(towns, at);
    const stage = distance >= FAR_FROM_TOWN[size] && week >= LATE_STAGE_WEEK ? STAGES.length - 1 : undefined;
    const [stack] = guardArmy(rng, weeklyPackStrength(size, week, distance), ALL_TIERS, stage);
    appeared.push(place(state, world, at, { kind: "monster", creature: stack.creature, count: stack.count, disposition: drawDisposition(rng), pendingReaction: null }));
    free = free.filter((p) => tilesApart(p, at) >= WEEKLY_PACK_DISTANCE);
  }
  // After every other draw, so that these move none of them. What the path adds to the creatures takes from their number.
  for (const monster of appeared) {
    const path = drawPath(rng, monster.creature);
    if (path.length === 0) continue;
    monster.path = path;
    monster.count = countOnPath(monster.creature, monster.count, path);
  }
  return appeared.length > 0 ? [{ type: "packsAppeared", count: appeared.length }, { type: "objectsChanged" }] : [];
}
