// Siege field layouts: where a town's wall segments, gate, towers and moat
// stand on the battle field (docs/mechanics/siege.md#content-tables). Hexes are
// field indices (y × BATTLE_WIDTH + x) of the 15 × 11 field; every coordinate is
// our own layout in the reference's shape. Pure data, no text.
import type { WallSegmentId } from "../core";

/**
 * One siege layout: the destructible wall segments (ids and hexes), the gate's
 * hexes, the arrow towers (id and the field hex the tower is drawn next to; a
 * tower is never a unit's hex or target) and the moat hexes. `fixed` lists the
 * wall's indestructible hexes, which block every walker for the whole battle.
 * No wall id is "gate" or a tower id: the catapult's targets share one id space.
 */
export interface SiegeLayoutDef {
  walls: { id: WallSegmentId; hexes: number[] }[];
  gate: number[];
  towers: { id: string; hex: number }[];
  moat: number[];
  fixed?: number[];
}

/** Field index of (x, y) on the 15-column field the layouts are drawn for. */
const at = (x: number, y: number): number => y * 15 + x;

export const SIEGE_LAYOUTS: Record<string, SiegeLayoutDef> = {
  // brief: docs/mechanics/siege.md#content-tables — one wall hex per row at columns 11, 10, 10, 9, 9, 9, 9, 9, 10, 10, 11;
  // segments in rows 1, 3, 7, 9, the gate in row 5, the keep beyond row 3, no moat built (CL-144).
  standard: {
    walls: [
      { id: "upper", hexes: [at(10, 1)] },
      { id: "upperMiddle", hexes: [at(9, 3)] },
      { id: "lowerMiddle", hexes: [at(9, 7)] },
      { id: "lower", hexes: [at(10, 9)] },
    ],
    gate: [at(9, 5)],
    towers: [{ id: "keep", hex: at(14, 3) }],
    moat: [],
    fixed: [at(11, 0), at(10, 2), at(9, 4), at(9, 6), at(10, 8), at(11, 10)],
  },
};

/**
 * Where a missed catapult shot lands instead, by target id
 * (docs/mechanics/siege.md#content-tables): the first standing part of the
 * list (the gate: one of its two at even chance). Targets not listed fall back
 * to the nearest standing segment of the layout.
 */
export const SIEGE_MISS_REDIRECT: Record<string, WallSegmentId[]> = {
  upper: ["upperMiddle"],
  upperMiddle: ["upper"],
  lowerMiddle: ["lower"],
  lower: ["lowerMiddle"],
  gate: ["upperMiddle", "lowerMiddle"],
  keep: ["lower"],
  upperTower: ["upper"],
  lowerTower: ["lower"],
};

/** The ring of siege targets in wall order, for re-aiming a second shot at the nearest standing target (our value, siege.md). */
export const SIEGE_RING: string[] = ["upperTower", "upper", "upperMiddle", "gate", "lowerMiddle", "lower", "lowerTower", "keep"];
