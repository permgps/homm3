// Hex geometry of the battlefield: "odd-r" offset hexes, pointy tops. Odd
// rows are shifted half a hex to the right. A stack occupies one hex, a large
// creature two in one row: its head and the tail behind it
// (docs/mechanics/two-hex-creatures.md).
import type { Hex } from "../core";

export function hexIndex(b: { width: number }, x: number, y: number): number {
  return y * b.width + x;
}

export function inField(b: { width: number; height: number }, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < b.width && y < b.height;
}

const ODD_DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 1],
];
const EVEN_DIRS = [
  [1, 0],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

export function hexNeighbors(b: { width: number; height: number }, h: Hex): Hex[] {
  const dirs = h.y & 1 ? ODD_DIRS : EVEN_DIRS;
  const out: Hex[] = [];
  for (const [dx, dy] of dirs) {
    const x = h.x + dx;
    const y = h.y + dy;
    if (inField(b, x, y)) out.push({ x, y });
  }
  return out;
}

export function hexDistance(a: Hex, b: Hex): number {
  const aq = a.x - (a.y - (a.y & 1)) / 2;
  const bq = b.x - (b.y - (b.y & 1)) / 2;
  const dq = aq - bq;
  const dr = a.y - b.y;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

export function isAdjacent(a: Hex, b: Hex): boolean {
  return hexDistance(a, b) === 1;
}

/** What the occupied hexes of a unit depend on. */
type Footprint = { x: number; y: number; size: 1 | 2; facing: 0 | 1 };

/**
 * The hexes a unit of `size` looking toward `facing` occupies with its head
 * on `head`: the head first, then the tail behind it (the hex on the side it
 * looks away from). docs/mechanics/two-hex-creatures.md#formula
 */
export function hexesAt(size: 1 | 2, facing: 0 | 1, head: Hex): Hex[] {
  if (size === 1) return [{ x: head.x, y: head.y }];
  return [{ x: head.x, y: head.y }, { x: facing === 1 ? head.x - 1 : head.x + 1, y: head.y }];
}

/** The tail hex of a two-hex unit (the hex behind its head), or null for a one-hex unit. */
export function tailHex(unit: Footprint): Hex | null {
  return unit.size === 2 ? hexesAt(2, unit.facing, unit)[1] : null;
}

/** Every hex the unit occupies: the head (x, y) first, then the tail of a two-hex unit. */
export function occupiedHexes(unit: Footprint): Hex[] {
  return hexesAt(unit.size, unit.facing, unit);
}

/** Do two sets of hexes touch (some hex of one next to some hex of the other)? */
export function hexesAdjacent(a: Hex[], b: Hex[]): boolean {
  return a.some((p) => b.some((q) => isAdjacent(p, q)));
}

/** Twice the horizontal position of a hex's centre (odd rows sit half a hex to the right), in whole numbers. */
export function centreX2(h: Hex): number {
  return 2 * h.x + (h.y & 1);
}
