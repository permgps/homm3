// The graph of the regions mode: which region a town is, and how many roads apart two regions are. Pure queries on
// GameState.lands. docs/mechanics/war-of-lands.md#formula
import type { GameState, Region } from "./types";

/** The region of the town, or undefined for another id and in an ordinary game. */
export function regionOf(state: GameState, regionId: number): Region | undefined {
  return state.lands?.regions.find((r) => r.townId === regionId);
}

/**
 * The number of roads from the region to every region that can be reached, by region id (0 for itself). `through`: only
 * regions it accepts are entered; the start is not asked. Pure.
 */
export function roadsFrom(regions: readonly Region[], from: number, through: (regionId: number) => boolean = () => true): Map<number, number> {
  const roads = new Map([[from, 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const here = regions.find((r) => r.townId === queue[i]);
    for (const next of here?.neighbours ?? []) {
      if (roads.has(next) || !through(next)) continue;
      roads.set(next, roads.get(queue[i])! + 1);
      queue.push(next);
    }
  }
  return roads;
}
