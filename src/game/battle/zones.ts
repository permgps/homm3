// The zone of control: the hexes beside an enemy stack that can act. A move that enters one ends there, and a stack
// that starts in one makes a single step. Nothing is stored: a zone is read off the field at the moment of the move.
// Our own rule. docs/mechanics/battle-zones.md#what-we-adopt
import type { BattleState, BattleUnit, Hex } from "../core";
import { hexIndex, hexNeighbors, hexesAdjacent, hexesAt, occupiedHexes } from "./hex";
import { skipsTurn } from "./spells";

/** Whether the unit holds a zone: a living creature stack that can act; no war machine. */
export function holdsZone(_b: BattleState, unit: BattleUnit): boolean {
  return unit.count > 0 && unit.machine === null && !skipsTurn(unit);
}

/** The stacks whose zone stops the unit: those that fight for the other side now. */
const holders = (b: BattleState, unit: BattleUnit): BattleUnit[] => b.units.filter((u) => u.side !== unit.side && holdsZone(b, u));

/** The field indices of every hex in an enemy's zone for the unit. */
export function enemyZone(b: BattleState, unit: BattleUnit): Set<number> {
  const zone = new Set<number>();
  for (const u of holders(b, unit)) for (const own of occupiedHexes(u)) for (const h of hexNeighbors(b, own)) zone.add(hexIndex(b, h.x, h.y));
  return zone;
}

/** Whether the unit is in the zone with its head on `head`: one of its hexes in it is enough. */
export function inZone(b: BattleState, unit: BattleUnit, head: Hex, zone: ReadonlySet<number>): boolean {
  return zone.size > 0 && hexesAt(unit.size, unit.facing, head).some((h) => zone.has(hexIndex(b, h.x, h.y)));
}

/** The enemy stacks in whose zone the unit would be with its head on `head`. */
export function zoneOwners(b: BattleState, unit: BattleUnit, head: Hex): BattleUnit[] {
  const hexes = hexesAt(unit.size, unit.facing, head);
  return holders(b, unit).filter((u) => hexesAdjacent(occupiedHexes(u), hexes));
}
