// Where the forecast window stands over the field of a battle: never on the status line, clear of the other small
// windows as far as there is room for it between them (on a small screen full of toasts only the line is kept clear),
// off everything aimed at wherever the field has such a place, and off the stacks beside it as far as it can. Everything
// is measured on the screen, so it holds for a line and a window of any length and for a field that was panned and zoomed.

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
  /** Where the attacker will stand and the other places offered, or the line of a breath. */
  places?: HexSpot[];
  /** The markers a finger touches: with the target the last to be covered. */
  marks?: HexSpot[];
  /** The stacks beside the target. */
  near: HexSpot[];
  /** The place taken when both the top and the bottom are free. */
  prefer: "top" | "bottom";
}

/** The least distance of the window from the line, the other windows and the edge of the field. */
const GAP = 8;
/** The distance from the hexes the window stands beside. */
const BESIDE = 4;
/** Covering the target or a marker is worse than covering a place, so many times. */
const VITAL_WEIGHT = 1000;

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
export const hexBox = ({ x, y, r }: HexSpot): Box => ({ left: x - r * 0.87, top: y - r, right: x + r * 0.87, bottom: y + r });

/** The part of the field left between the things that stand at its top and those at its bottom. */
export function freeBox(field: Box, things: readonly Box[]): Box {
  const middle = (field.top + field.bottom) / 2;
  const upper = things.filter((b) => (b.top + b.bottom) / 2 < middle);
  const lower = things.filter((b) => !upper.includes(b));
  return { left: field.left, right: field.right, top: Math.max(field.top, ...upper.map((b) => b.bottom)), bottom: Math.min(field.bottom, ...lower.map((b) => b.top)) };
}

interface Size {
  width: number;
  height: number;
}
interface Corner {
  x: number;
  y: number;
}

const at = ({ x, y }: Corner, { width, height }: Size): Box => ({ left: x, top: y, right: x + width, bottom: y + height });
const fits = (free: Box, size: Size) => free.bottom - free.top >= size.height + GAP * 2;

/** The usual places of the window's upper left corner in the free part: the middle and the two sides, below and above. */
function usualCorners(free: Box, { width, height }: Size, prefer: "top" | "bottom"): Corner[] {
  const top = free.top + GAP;
  const bottom = Math.max(free.bottom - GAP - height, top);
  const sides = [(free.left + free.right - width) / 2, free.left + GAP, free.right - GAP - width];
  const order = prefer === "top" ? [top, bottom] : [bottom, top];
  return [[sides[0]], sides.slice(1)].flatMap((across) => order.flatMap((y) => across.map((x) => ({ x, y }))));
}

/**
 * The other places worth asking about: against an edge of the free part or beside one of the boxes. When the window can
 * stand anywhere off the boxes, it can stand at one of these.
 */
function cornersBeside(free: Box, { width, height }: Size, boxes: readonly Box[]): Corner[] {
  const within = (values: number[], from: number, to: number) => [...new Set(values.filter((v) => v >= from && v <= to))];
  const [left, right, top, bottom] = [free.left + GAP, free.right - GAP - width, free.top + GAP, free.bottom - GAP - height];
  const xs = within([(left + right) / 2, left, right, ...boxes.flatMap((b) => [b.left - BESIDE - width, b.right + BESIDE])], left, right);
  const ys = within([top, bottom, ...boxes.flatMap((b) => [b.top - BESIDE - height, b.bottom + BESIDE])], top, bottom);
  return ys.flatMap((y) => xs.map((x) => ({ x, y })));
}

const covered = (box: Box, boxes: readonly Box[]) => boxes.reduce((sum, b) => sum + overlap(box, b), 0);

/** Is there a place in the free part where a window of this size covers none of the boxes? */
export function hasRoom(free: Box, size: Size, boxes: readonly Box[]): boolean {
  if (size.width <= 0 || size.height <= 0) return true;
  return fits(free, size) && [...usualCorners(free, size, "bottom"), ...cornersBeside(free, size, boxes)].some((c) => covered(at(c, size), boxes) === 0);
}

/** The corner with the least cost; of equal ones the first. */
function cheapest(corners: Corner[], cost: (corner: Corner) => number): { corner: Corner; cost: number } {
  return corners.map((corner) => ({ corner, cost: cost(corner) })).reduce((a, b) => (b.cost < a.cost ? b : a));
}

/** The upper left corner of the window in the px of the screen. */
export function placeForecast({ field, size, line, others, target, places = [], marks = [], near, prefer }: ForecastSurroundings): { x: number; y: number } {
  const bars = line ? [line] : [];
  const all = freeBox(field, [...bars, ...others]);
  // On a small screen full of toasts only the line is kept clear.
  const free = fits(all, size) ? all : freeBox(field, bars);
  const [vital, aimed, beside] = [[...target, ...marks], places, near].map((spots) => spots.map(hexBox));
  const overAim = (c: Corner) => VITAL_WEIGHT * covered(at(c, size), vital) + covered(at(c, size), aimed);
  const usual = usualCorners(free, size, prefer);
  const clear = usual.filter((c) => overAim(c) === 0);
  const first = usual[0];
  const { corner } =
    clear.length > 0
      ? cheapest(clear, (c) => covered(at(c, size), beside))
      : // None of the usual places is off the aim: any other, the nearest to the first one of those that cover the least.
        cheapest([...usual, ...cornersBeside(free, size, [...vital, ...aimed])], (c) => overAim(c) * 1e6 + covered(at(c, size), beside) + Math.hypot(c.x - first.x, c.y - first.y) / 1e3);
  return { x: Math.round(corner.x), y: Math.round(corner.y) };
}
