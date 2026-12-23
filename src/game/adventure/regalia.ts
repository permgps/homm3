// The parts of the combination a challenge asks for (docs/mechanics/challenges.md#formula): when their carrier leaves
// the map and no hero takes them, they return to it. In every other challenge nothing happens here.
import { DIRS8, inBounds, tileIndex, type GameState, type Hero, type Point } from "../core";
import { goalParts } from "../content";
import { stripArtifacts } from "../hero";
import { CELL_BLOCKED, CELL_FREE, buildOccupancy } from "../world";
import type { AdventureEvent } from "./events";

/**
 * The free tile (passable, no object, no hero) with the fewest steps from `from`, that tile itself included; of equally
 * near ones the smaller y, then the smaller x. The steps go over free tiles, so that whoever stood there can walk to
 * it; when that finds none, they may cross heroes, stacks and objects a hero visits, and at last anything. Null only on
 * a map without a free tile. Pure.
 */
function nearestFreeTile(state: GameState, from: Point): Point | null {
  const { map } = state;
  const occ = buildOccupancy(state);
  const free = (i: number) => occ.cell[i] === CELL_FREE && occ.heroAt[i] === -1;
  for (const passes of [free, (i: number) => occ.cell[i] !== CELL_BLOCKED, () => true]) {
    const seen = new Uint8Array(map.width * map.height);
    seen[tileIndex(map, from.x, from.y)] = 1;
    for (let ring: Point[] = [from]; ring.length > 0; ) {
      const found = ring.filter((p) => free(tileIndex(map, p.x, p.y))).sort((a, b) => a.y - b.y || a.x - b.x);
      if (found.length > 0) return { x: found[0].x, y: found[0].y };
      const next: Point[] = [];
      for (const p of ring) {
        for (const d of DIRS8) {
          const to = { x: p.x + d.x, y: p.y + d.y };
          if (!inBounds(map, to.x, to.y)) continue;
          const i = tileIndex(map, to.x, to.y);
          if (seen[i] || !passes(i)) continue;
          seen[i] = 1;
          next.push(to);
        }
      }
      ring = next;
    }
  }
  return null;
}

/**
 * Takes the parts of the challenge's combination from heroes that have left the map and puts them on it, unguarded:
 * carriers by hero id, the parts of one in the order of the combination, each on the free tile nearest to where its
 * carrier stood last. The combination falls as its parts. Call it when the heroes are off the map, before they are
 * saved as copies. Emits regaliaPartFell for each, then objectsChanged. Mutates.
 */
export function dropGoalParts(state: GameState, carriers: readonly Hero[]): AdventureEvent[] {
  const parts = goalParts(state.session.challenge.id);
  if (parts.length === 0) return [];
  const events: AdventureEvent[] = [];
  for (const hero of [...carriers].sort((a, b) => a.id - b.id)) {
    for (const artifact of stripArtifacts(hero, parts)) {
      const at = nearestFreeTile(state, hero);
      if (!at) continue;
      state.objects.push({ id: state.nextId++, kind: "artifact", ...at, artifact });
      events.push({ type: "regaliaPartFell", artifact, ...at });
    }
  }
  return events.length > 0 ? [...events, { type: "objectsChanged" }] : [];
}
