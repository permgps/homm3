// Hex geometry of the battlefield: "odd-r" offset hexes, pointy tops. Odd
// rows are shifted half a hex to the right. Stacks occupy one hex each.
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
