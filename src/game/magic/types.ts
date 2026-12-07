// Types the magic API takes from its callers (not persisted).
import type { BattleUnit, Hex, Side } from "../core";

/** Who casts: a hero leading a battle side, or a creature unit (its side is its unit's side). */
export type CasterRef = { kind: "hero"; side: Side; heroId: number } | { kind: "creature"; unitId: number };

/** The battlefield geometry the target functions need; battle/hex.ts hexGeometry builds it. */
export type HexGeometry = {
  occupiedHexes(unit: BattleUnit): Hex[];
  distance(a: Hex, b: Hex): number;
  hexesInRadius(center: Hex, radius: number): Hex[];
};
