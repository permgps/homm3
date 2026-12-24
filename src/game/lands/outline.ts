// The shapes of the regions: the corners of the pattern are moved and its sides bent by the seed. Each side is drawn once,
// so the two cells beside it share its points, and the map stays equal to its half turn.
// docs/mechanics/war-of-lands.md#formula
import type { Point, Rng } from "../core";
import { LANDS_COLUMNS, LANDS_ROWS } from "../config";

/** How far a corner moves and how deep a side bends at most, in cell units: small enough that sides never cross. */
const CORNER_SHIFT = 0.12;
const SIDE_BEND = 0.07;
/** Where on a side its two inner points stand. */
const ON_SIDE = [1 / 3, 2 / 3];

const round = (n: number): number => Math.round(n * 100) / 100;
/** The point a half turn takes this one to. */
const turn = (p: Point): Point => ({ x: round(LANDS_COLUMNS - p.x), y: round(LANDS_ROWS - p.y) });
/** A number from -most to most. */
const shift = (rng: Rng, most: number): number => (rng() * 2 - 1) * most;

/** The outline of every cell, row by row, clockwise from its upper left corner. Draws from `rng`. */
export function drawOutlines(rng: Rng): Point[][] {
  const { corners, inner } = drawPattern(rng);
  const cornerId = (x: number, y: number) => y * (LANDS_COLUMNS + 1) + x;
  const outlines: Point[][] = [];
  for (let row = 0; row < LANDS_ROWS; row++) {
    for (let column = 0; column < LANDS_COLUMNS; column++) {
      const round4 = [cornerId(column, row), cornerId(column + 1, row), cornerId(column + 1, row + 1), cornerId(column, row + 1)];
      outlines.push(
        round4.flatMap((from, i) => {
          const to = round4[(i + 1) % 4];
          return [corners[from], ...(from < to ? inner.get(`${from}-${to}`)! : [...inner.get(`${to}-${from}`)!].reverse())].map((p) => ({ ...p }));
        }),
      );
    }
  }
  return outlines;
}

/** The moved corners by number and the inner points of every side, by "<smaller corner>-<greater corner>" and in that direction. */
function drawPattern(rng: Rng): { corners: Point[]; inner: Map<string, Point[]> } {
  const width = LANDS_COLUMNS + 1;
  const count = width * (LANDS_ROWS + 1);
  const at = (id: number): Point => ({ x: id % width, y: Math.floor(id / width) });
  const inside = (p: Point): Point => ({ x: round(Math.min(LANDS_COLUMNS, Math.max(0, p.x))), y: round(Math.min(LANDS_ROWS, Math.max(0, p.y))) });

  const corners: Point[] = [];
  for (let id = 0; id < count / 2; id++) {
    const { x, y } = at(id);
    corners[id] = inside({ x: x + shift(rng, CORNER_SHIFT), y: y + shift(rng, CORNER_SHIFT) });
    corners[count - 1 - id] = turn(corners[id]);
  }

  const inner = new Map<string, Point[]>();
  for (let from = 0; from < count; from++) {
    for (const to of [from + 1, from + width]) {
      if (to >= count || (to === from + 1 && at(to).y !== at(from).y) || inner.has(`${from}-${to}`)) continue;
      const [a, b] = [corners[from], corners[to]];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const points = ON_SIDE.map((part) => {
        const bend = shift(rng, SIDE_BEND);
        return inside({ x: a.x + (b.x - a.x) * part - ((b.y - a.y) / length) * bend, y: a.y + (b.y - a.y) * part + ((b.x - a.x) / length) * bend });
      });
      // The half turn of the side; the one in the very middle is its own: its second point is the turn of the first.
      const mirror = `${count - 1 - to}-${count - 1 - from}`;
      if (mirror === `${from}-${to}`) points[1] = turn(points[0]);
      inner.set(`${from}-${to}`, points);
      inner.set(mirror, [...points].reverse().map(turn));
    }
  }
  return { corners, inner };
}
