// The regions from the seed: a pattern of columns and rows, some borders closed, terrains, fortifications and garrisons.
// Everything is made for one half of the map and turned by half a turn for the other, so the two starts are equal.
// docs/mechanics/war-of-lands.md#formula
import { createRng, hashSeed, pick, randInt, shuffle, type ArmySlot, type Point, type Rng, type TerrainId } from "../core";
import { FACTIONS, type FactionId } from "../content";
import { LANDS_CLOSED_BORDERS, LANDS_COLUMNS, LANDS_MINE_SHARE, LANDS_NEUTRALS, LANDS_ROWS, LANDS_START_FORTIFICATION, LANDS_START_TERRAINS, type LandsZone } from "../config";
import { growthGarrison } from "../mapgen";
import { drawOutlines } from "./outline";

/** One region before the game is made; `neighbours` are indexes in the list of plans. */
export interface RegionPlan {
  cell: { column: number; row: number };
  neighbours: number[];
  /** A closed polygon (the last point joins the first) in cell units, x 0 to 4, y 0 to 3. */
  outline: Point[];
  terrain: TerrainId;
  faction: FactionId;
  fortification: 0 | 1 | 2 | 3;
  garrison: ArmySlot[];
  /** The seat that starts here, or null for a neutral region. */
  start: 0 | 1 | null;
}

type Border = readonly [number, number];

const COUNT = LANDS_COLUMNS * LANDS_ROWS;
/** Separates the regions' random numbers from every other stream of the seed. */
const STREAM = 0x1a4d;

/** The starting regions of the left side, the upper one first; the right side has their half turn. */
const LEFT = [0, LANDS_COLUMNS];

/** The cell a half turn takes this one to. */
const turned = (i: number): number => COUNT - 1 - i;
const columnOf = (i: number): number => i % LANDS_COLUMNS;
const rowOf = (i: number): number => Math.floor(i / LANDS_COLUMNS);

/** The cells that have a side in common with the cell, in the order of their numbers. */
function adjoining(i: number): number[] {
  return Array.from({ length: COUNT }, (_, n) => n).filter((n) => Math.abs(columnOf(n) - columnOf(i)) + Math.abs(rowOf(n) - rowOf(i)) === 1);
}

const isSame = (a: Border, b: Border): boolean => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/** The neighbours of every cell over the borders that are not closed. */
function graphWithout(closed: readonly Border[]): number[][] {
  return Array.from({ length: COUNT }, (_, i) => adjoining(i).filter((n) => !closed.some((c) => isSame(c, [i, n]))));
}

/** Whether every cell can be reached and none has fewer than two neighbours. */
function isSound(graph: number[][]): boolean {
  const seen = new Set([0]);
  for (const i of seen) for (const n of graph[i]) seen.add(n);
  return seen.size === COUNT && graph.every((neighbours) => neighbours.length >= 2);
}

/** Closes a few mirrored pairs of borders in a drawn order, passing over a pair that would spoil the graph. The border that is its own half turn stays open. */
function drawGraph(rng: Rng): number[][] {
  const pairs: [Border, Border][] = [];
  for (let i = 0; i < COUNT; i++) {
    for (const n of adjoining(i)) {
      const border: Border = [i, n];
      const mirror: Border = [turned(i), turned(n)];
      if (n > i && !isSame(border, mirror) && !pairs.some((pair) => pair.some((b) => isSame(b, border)))) pairs.push([border, mirror]);
    }
  }
  const wanted = randInt(rng, LANDS_CLOSED_BORDERS.min, LANDS_CLOSED_BORDERS.max);
  let closed: Border[] = [];
  let count = 0;
  for (const pair of shuffle(rng, pairs)) {
    if (count === wanted) break;
    if (!isSound(graphWithout([...closed, ...pair]))) continue;
    closed = [...closed, ...pair];
    count++;
  }
  return graphWithout(closed);
}

/** Where a neutral cell lies. Beside a start counts by the cells' sides, also across a closed border. */
function zoneOf(i: number, starts: readonly number[]): LandsZone {
  if (adjoining(i).length === 4) return "middle";
  return adjoining(i).some((n) => starts.includes(n)) ? "nearStart" : "edge";
}

/**
 * The twelve regions of a game from its seed and the two seats' factions, row by row. The same arguments give the same
 * regions. docs/mechanics/war-of-lands.md#what-we-adopt
 */
export function generateRegions(seed: number, factions: [FactionId, FactionId]): RegionPlan[] {
  const rng = createRng(hashSeed(seed >>> 0, STREAM));
  const graph = drawGraph(rng);
  const outlines = drawOutlines(rng);
  const leftSeat = randInt(rng, 0, 1) as 0 | 1;
  const right = LEFT.map(turned);
  const starts = [...LEFT, ...right];
  // The lands that no start has, each once on either half.
  const wild = shuffle(rng, (Object.keys(LANDS_MINE_SHARE) as TerrainId[]).filter((id) => !LANDS_START_TERRAINS.includes(id)));

  const plans: RegionPlan[] = [];
  const place = (i: number, rest: Omit<RegionPlan, "cell" | "neighbours" | "outline">) => {
    plans[i] = { cell: { column: columnOf(i), row: rowOf(i) }, neighbours: graph[i], outline: outlines[i], ...rest };
  };
  LEFT.forEach((cell, k) => {
    const land = { terrain: LANDS_START_TERRAINS[k], fortification: LANDS_START_FORTIFICATION as RegionPlan["fortification"] };
    place(cell, { ...land, faction: factions[leftSeat], garrison: [], start: leftSeat });
    const seat = (1 - leftSeat) as 0 | 1;
    place(right[k], { ...land, faction: factions[seat], garrison: [], start: seat });
  });
  for (let i = 0; i < COUNT / 2; i++) {
    if (starts.includes(i)) continue;
    const { fortification, weeks, tiers } = LANDS_NEUTRALS[zoneOf(i, starts)];
    const land = {
      terrain: wild.pop()!,
      faction: pick(rng, Object.keys(FACTIONS)),
      fortification: randInt(rng, fortification.min, fortification.max) as RegionPlan["fortification"],
      start: null,
    };
    for (const cell of [i, turned(i)]) place(cell, { ...land, garrison: growthGarrison(land.faction, tiers, weeks) });
  }
  return plans;
}
