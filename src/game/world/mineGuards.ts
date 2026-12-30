// The guards of mines: the total each mine is guarded by, the stack that stands beside its entrance and the tiles it may
// stand on, for a new map and for a mine that gets its guard back. docs/mechanics/map-generator.md#guards-of-mines
import { DIRS8, inBounds, tileIndex, type GameState, type Hero, type MapSize, type MineObject, type MonsterObject, type Point, type ResourceId, type Rng } from "../core";
import { CENTRE_ZONE_MINES, FAR_FROM_TOWN, HOME_MINES, HOME_MINE_GUARD_TIERS, MINE_GUARD_TOTAL, MINE_VALUE, ZONE_GUARD_TIERS } from "../config";
import { CELL_BLOCKED, CELL_FREE, CELL_VISIT, type Occupancy } from "./occupancy";
import { guardArmy, guardTotal, outgrownGuard, zoneProtectionIndex } from "./packs";

type MineZone = keyof typeof MINE_GUARD_TOTAL;

/** The greater of the two coordinate differences: the distance places on the map are counted by. */
export const tilesApart = (a: Point, b: Point): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** The tiles between a place and the nearest of the towns; Infinity without one. */
export const tilesToTown = (towns: readonly Point[], p: Point): number => Math.min(Infinity, ...towns.map((t) => tilesApart(t, p)));

/** The guard total of a mine in a zone of this kind: what its value gives there, but at least MINE_GUARD_TOTAL. */
export function mineGuardTotal(resource: ResourceId, zone: MineZone): number {
  return Math.max(MINE_GUARD_TOTAL[zone], guardTotal(MINE_VALUE[resource], zoneProtectionIndex(zone)));
}

/** The same for a mine of a game made before mines kept their total: its value counts in the zone the generator puts its resource in, the least total goes by the nearest town. */
export function oldMineGuardTotal(mine: Pick<MineObject, "x" | "y" | "resource">, towns: readonly Point[], size: MapSize): number {
  const near = tilesToTown(towns, mine) <= FAR_FROM_TOWN[size];
  const byValue = HOME_MINES.includes(mine.resource) ? 0 : mineGuardTotal(mine.resource, CENTRE_ZONE_MINES.includes(mine.resource) ? "centre" : "intermediate");
  return Math.max(byValue, MINE_GUARD_TOTAL[near ? "start" : "intermediate"]);
}

/** The stack beside the mine's entrance: while there is one, the mine is guarded. */
export function mineGuard(state: GameState, mine: Point): MonsterObject | undefined {
  return state.objects.find((o): o is MonsterObject => o.kind === "monster" && tilesApart(o, mine) === 1);
}

/** Whether the hero met the stack where the hero stands: beside it, or beside a mine not its player's own that the stack holds from beyond the entrance. */
export function metStack(state: GameState, hero: Hero, stack: MonsterObject): boolean {
  return tilesApart(hero, stack) <= 1 || state.objects.some((o) => o.kind === "mine" && o.owner !== hero.owner && tilesApart(hero, o) <= 1 && mineGuard(state, o)?.id === stack.id);
}

/** A stack that guards a mine always fights: it neither joins a hero nor flees. */
export const GUARDS_A_MINE = { disposition: "savage", neverFlees: true } as const satisfies Partial<MonsterObject>;

/**
 * The guard of a mine with this guard total, `raised` to what it has grown to since the start: a home mine's (a total
 * not above the least one of a start zone) of the levels HOME_MINE_GUARD_TIERS, another's of the levels of the zone
 * its total belongs to. The levels hold however much the total has grown: past a hundred of their strongest creature
 * the guard is more of these.
 */
export function mineGuardStack(rng: Rng, total: number, raised = total): Omit<MonsterObject, "id" | "x" | "y"> {
  const tiers = total <= MINE_GUARD_TOTAL.start ? HOME_MINE_GUARD_TIERS : ZONE_GUARD_TIERS[total >= MINE_GUARD_TOTAL.centre ? "centre" : "intermediate"];
  const drawn = outgrownGuard(rng, raised, tiers) ?? guardArmy(rng, raised, tiers)[0];
  return { kind: "monster", creature: drawn.creature, count: drawn.count, ...GUARDS_A_MINE, pendingReaction: null };
}

/** The tiles a stack on `p` holds: its own and the eight around it. */
function zoneOf(state: GameState, p: Point): number[] {
  return [{ x: 0, y: 0 }, ...DIRS8].flatMap((d) => (inBounds(state.map, p.x + d.x, p.y + d.y) ? [tileIndex(state.map, p.x + d.x, p.y + d.y)] : []));
}

/** The gates of the towns: where their heroes stand and every way from them begins. */
export function townGates(state: GameState): Point[] {
  return state.objects.flatMap((o) => (o.kind === "town" && inBounds(state.map, o.x, o.y + 1) ? [{ x: o.x, y: o.y + 1 }] : []));
}

/** The tiles a hero can come to from `from`, beating every stack on the way: an object ends the way, `closed` tiles are not entered. */
export function openLand(state: GameState, occ: Occupancy, from: readonly Point[], closed: ReadonlySet<number> = new Set()): Uint8Array {
  const { width, height } = state.map;
  const seen = new Uint8Array(width * height);
  const queue = from.map((p) => tileIndex(state.map, p.x, p.y)).filter((i) => !closed.has(i));
  for (const i of queue) seen[i] = 1;
  while (queue.length > 0) {
    const cur = queue.pop()!;
    const x = cur % width;
    const y = Math.floor(cur / width);
    for (const d of DIRS8) {
      if (!inBounds(state.map, x + d.x, y + d.y)) continue;
      const i = cur + d.x + d.y * width;
      if (seen[i] || occ.cell[i] === CELL_BLOCKED || closed.has(i)) continue;
      seen[i] = 1;
      if (occ.cell[i] !== CELL_VISIT) queue.push(i);
    }
  }
  return seen;
}

/**
 * Whether a guard may stand at a place without closing a town: no gate lies in the nine tiles it holds, and with these
 * and the ones the guards of the other mines hold closed every town still reaches every other.
 */
export function townsStayJoined(state: GameState, occ: Occupancy, mine: Point): (at: Point) => boolean {
  const gates = townGates(state);
  const gateTiles = gates.map((g) => tileIndex(state.map, g.x, g.y));
  const mines = state.objects.filter((o) => o.kind === "mine" && (o.x !== mine.x || o.y !== mine.y));
  const held = state.objects.filter((o) => o.kind === "monster" && mines.some((m) => tilesApart(m, o) === 1)).flatMap((o) => zoneOf(state, o));
  return (at) => {
    const own = zoneOf(state, at);
    if (gateTiles.some((i) => own.includes(i))) return false;
    if (gates.length === 0) return true;
    const seen = openLand(state, occ, gates.slice(0, 1), new Set([...held, ...own]));
    return gateTiles.every((i) => seen[i] === 1);
  };
}

/** Takes the bush off the tile a guard is to stand on, when one grows there. Mutates. */
export function clearDecor(state: GameState, at: Point): void {
  state.objects = state.objects.filter((o) => o.kind !== "decor" || o.x !== at.x || o.y !== at.y);
}

/**
 * The tiles a guard of the mine may stand on: free, beside its entrance, beside no mine that has an owner, to be walked
 * to from a town, and neither on nor beside the only way between a town and the rest of the map (townsStayJoined). Of
 * these the ones that are beside no other mine, when there are any, and hold the fewest road tiles, in a fixed order.
 * A bush is no hindrance: whoever puts the guard there takes it off (clearDecor).
 */
export function mineGuardSpots(state: GameState, occ: Occupancy, mine: Point): Point[] {
  const { map } = state;
  const others = state.objects.filter((o): o is MineObject => o.kind === "mine" && (o.x !== mine.x || o.y !== mine.y));
  const owned = others.filter((o) => o.owner !== null);
  const free = DIRS8.map((d) => ({ x: mine.x + d.x, y: mine.y + d.y })).filter((p) => {
    if (!inBounds(map, p.x, p.y) || owned.some((o) => tilesApart(o, p) === 1)) return false;
    const i = tileIndex(map, p.x, p.y);
    return occ.cell[i] === CELL_FREE && occ.heroAt[i] === -1;
  });
  if (free.length === 0) return [];
  const gates = townGates(state);
  const land = gates.length > 0 ? openLand(state, occ, gates) : null;
  const joined = townsStayJoined(state, occ, mine);
  const fit = free.filter((p) => (!land || land[tileIndex(map, p.x, p.y)] === 1) && joined(p));
  // Beside another mine it would guard both, and that one would have two; then the roads count.
  const cost = (p: Point): number => (others.some((o) => tilesApart(o, p) === 1) ? 100 : 0) + zoneOf(state, p).filter((i) => map.tiles[i].road !== null).length;
  const least = Math.min(...fit.map(cost));
  return fit.filter((p) => cost(p) === least);
}
