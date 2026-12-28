// The way of a move and whose zone cuts it short, for whoever shows it. Hidden obstacles of the enemy are no part of it:
// what a query knows, its asker could show. docs/mechanics/battle-zones.md#our-design
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { flies } from "./aiSiege";
import { hexIndex } from "./hex";
import { pathTo, reachable } from "./rules";
import { zoneOwners } from "./zones";

export interface MovePath {
  /** The hexes the head enters, in order, the last one being the goal; a flyer only lands: its goal alone. */
  hexes: Hex[];
  flies: boolean;
  /** The ids of the enemy stacks in whose zone the move ends (none: it ends on a free hex). */
  stoppedBy: number[];
}

/** How the unit gets with its head to `to` this turn, or null when it cannot. */
export function movePath(state: GameState, b: BattleState, unit: BattleUnit, to: Hex): MovePath | null {
  const reach = reachable(state, b, unit);
  if (!reach.has(hexIndex(b, to.x, to.y))) return null;
  return { hexes: pathTo(b, unit, reach, to), flies: flies(unit), stoppedBy: zoneOwners(b, unit, to).map((u) => u.id) };
}
