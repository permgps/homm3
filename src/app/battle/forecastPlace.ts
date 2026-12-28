// Where the forecast window stands over the field of a battle: never on the status line, clear of the other small
// windows as far as there is room for it between them (on a small screen full of toasts only the line is kept clear),
// and off the aimed stack, the places to strike it from and the stacks beside it as far as the field allows. Everything is measured on the screen, so
// it holds for a line and a window of any length and for a field that was panned and zoomed.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A hex as it stands on the screen: its middle and its radius in px. */
export interface HexSpot {
  x: number;
  y: number;
  r: number;
}

export interface ForecastSurroundings {
  /** The field's part of the screen. */
  field: Box;
  /** The window itself. */
  size: { width: number; height: number };
  /** The status line, at the bottom or at the top (null: it is not drawn). */
  line: Box | null;
  /** The other small windows over the field: the toasts, the hint to turn the phone. */
  others: Box[];
  target: HexSpot[];
  /** Where the attacker will stand and the other places offered: covered no more willingly than the target. */
  places?: HexSpot[];
  /** The stacks beside the target. */
  near: HexSpot[];
  /** The place taken when both the top and the bottom are free. */
  prefer: "top" | "bottom";
}

/** The least distance of the window from the line, the other windows and the edge of the field. */
const GAP = 8;
/** Covering the target is worse than covering its neighbour, so many times. */
const TARGET_WEIGHT = 4;

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
export const hexBox = ({ x, y, r }: HexSpot): Box => ({ left: x - r * 0.87, top: y - r, right: x + r * 0.87, bottom: y + r });

/** The free height of the field between the things that stand at its top and those at its bottom. */
function freeRows(field: Box, things: Box[]): { top: number; bottom: number } {
  const middle = (field.top + field.bottom) / 2;
  const upper = things.filter((b) => (b.top + b.bottom) / 2 < middle);
  const lower = things.filter((b) => !upper.includes(b));
  return { top: Math.max(field.top, ...upper.map((b) => b.bottom)) + GAP, bottom: Math.min(field.bottom, ...lower.map((b) => b.top)) - GAP };
}

/** The upper left corner of the window in the px of the screen. */
export function placeForecast({ field, size, line, others, target, places = [], near, prefer }: ForecastSurroundings): { x: number; y: number } {
  const fits = (rows: { top: number; bottom: number }) => rows.bottom - rows.top >= size.height;
  const bars = line ? [line] : [];
  const all = freeRows(field, [...bars, ...others]);
  // On a small screen full of toasts only the line is kept clear.
  const rows = fits(all) ? all : freeRows(field, bars);
  const heights = { top: rows.top, bottom: Math.max(rows.bottom - size.height, rows.top) };
  const sides = [(field.left + field.right - size.width) / 2, field.left + GAP, field.right - GAP - size.width];
  const order = prefer === "top" ? [heights.top, heights.bottom] : [heights.bottom, heights.top];

  let best = { x: sides[0], y: order[0] };
  let least = Infinity;
  for (const across of [[sides[0]], sides.slice(1)])
    for (const y of order)
      for (const x of across) {
        const box = { left: x, top: y, right: x + size.width, bottom: y + size.height };
        const covered = (spots: HexSpot[]) => spots.reduce((sum, spot) => sum + overlap(box, hexBox(spot)), 0);
        const cost = TARGET_WEIGHT * (covered(target) + covered(places)) + covered(near);
        if (cost < least) [best, least] = [{ x, y }, cost];
      }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}
