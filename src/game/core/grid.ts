import type { GameMap, Point, Tile } from "./types";

/** 8 directions; the first four are straight. */
export const DIRS8: readonly Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

export function inBounds(map: GameMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

export function tileIndex(map: GameMap, x: number, y: number): number {
  return y * map.width + x;
}

export function tileAt(map: GameMap, x: number, y: number): Tile {
  return map.tiles[y * map.width + x];
}

export function isDiagonal(a: Point, b: Point): boolean {
  return a.x !== b.x && a.y !== b.y;
}

/** Chebyshev distance: number of king moves between two tiles. */
export function chebyshev(a: Point, b: Point): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}
