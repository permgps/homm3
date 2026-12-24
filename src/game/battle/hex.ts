// The hex geometry of the battlefield for the battle rules: the pure part lies in core/hex.ts, where the modules below
// the battle use it too; here is only what is built for the magic module from a battle.
import { hexDistance, occupiedHexes, type BattleState, type Hex } from "../core";
import type { HexGeometry } from "../magic";

export {
  centreX2,
  hexDirection,
  hexDistance,
  hexIndex,
  hexNeighbors,
  hexStep,
  hexesAdjacent,
  hexesAt,
  inField,
  isAdjacent,
  occupiedHexes,
  tailHex,
  unitCentreX2,
  unitDistance,
} from "../core";

/**
 * The battlefield geometry the magic target functions take: a unit's hexes by
 * the two-hex rule, hex distance, and the field hexes within a radius of a
 * centre. Pure.
 */
export function hexGeometry(battle: BattleState): HexGeometry {
  return {
    occupiedHexes: (unit) => occupiedHexes(unit),
    distance: hexDistance,
    hexesInRadius: (center, radius) => {
      const out: Hex[] = [];
      for (let y = Math.max(0, center.y - radius); y <= Math.min(battle.height - 1, center.y + radius); y++) {
        for (let x = Math.max(0, center.x - radius - 1); x <= Math.min(battle.width - 1, center.x + radius + 1); x++) {
          if (hexDistance(center, { x, y }) <= radius) out.push({ x, y });
        }
      }
      return out;
    },
  };
}
