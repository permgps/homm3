// How the field stands under a strike aimed by a finger: the target with every place to strike it from, or the breather
// with its markers and the line, must be large enough to touch and lie in the free part of the screen, with room left
// for the forecast window beside them. Pure numbers.
// docs/mechanics/battle-interface.md#aiming-a-strike
import type { FieldPlace } from "../../render/battle/fieldView";
import { freeBox, hasRoom, hexBox, type Box, type HexSpot } from "./forecastPlace";

/** The least width (CSS px) of a hex a finger can choose, and the width the field comes to when there is room. */
export const TOUCH_HEX_PX = 44;
const NEAR_HEX_PX = 60;
/** The free room around the clash. */
const GAP = 8;

/** The narrowing of the field in one step of the search (px of a hex). */
const STEP_PX = 2;

interface Size {
  width: number;
  height: number;
}

export interface ClashFrame {
  /** The part of the screen the field is drawn in; every other place is counted from its upper left corner. */
  screen: Size;
  /** What lies over the field at its top or bottom edge: the status line, the row of types. */
  bars: Box[];
  /** The size of the forecast window (0 × 0: there is none). */
  window: Size;
  /** The bars and the window as they may become while the player chooses a place: room is kept for them where there is enough. */
  spare?: { bars: Box[]; window: Size };
  /** Where the field stands. */
  now: FieldPlace;
  /** The hexes that must be seen, as they stand now. */
  clash: HexSpot[];
  /** The hexes seen too when there is room for them. */
  wish: HexSpot[];
  /** False: the field only moves, or draws back; it does not come closer. */
  nearer?: boolean;
  /** The nearest place the field may take with its edges at those of the free part; `loose`: a short field anywhere in it. */
  clamp: (place: FieldPlace, free: Box, loose: boolean) => FieldPlace;
}

/** Where the field should go, and the free part of the screen it goes to. */
export interface FramedPlace extends FieldPlace {
  free: Box;
}

const around = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map((b) => b.left)),
  top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)),
  bottom: Math.max(...boxes.map((b) => b.bottom)),
});
const inside = (a: Box, b: Box) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
const screenBox = ({ screen }: ClashFrame): Box => ({ left: 0, top: 0, right: screen.width, bottom: screen.height });

/** Nothing of the clash lies under a bar or off the screen, and the forecast window has a place beside it. */
export function clashIsClear(frame: ClashFrame): boolean {
  const boxes = frame.clash.map(hexBox);
  const free = freeBox(screenBox(frame), frame.bars);
  return boxes.length === 0 || (inside(around(boxes), free) && hasRoom(free, frame.window, boxes));
}

/** Where the field should go; null: everything is large enough and in sight already, or no better place is to be had. */
export function frameClash(frame: ClashFrame): FramedPlace | null {
  const { now, clash, wish, clamp, nearer = true } = frame;
  if (clash.length === 0) return null;
  const hexPx = clash[0].r * Math.sqrt(3);
  if ((!nearer || hexPx >= TOUCH_HEX_PX - 0.5) && clashIsClear(frame)) return null;

  const move = (b: Box, to: FieldPlace): Box => {
    const k = to.scale / now.scale;
    return { left: (b.left - now.x) * k + to.x, right: (b.right - now.x) * k + to.x, top: (b.top - now.y) * k + to.y, bottom: (b.bottom - now.y) * k + to.y };
  };
  /** The largest view, from one width of a hex down to another, with the group clear in it. */
  const search = (spots: HexSpot[], bars: Box[], window: Size, from: number, to: number): FramedPlace | null => {
    const boxes = spots.map(hexBox);
    const group = around(boxes);
    const free = freeBox(screenBox(frame), bars);
    const [w, h] = window.height > 0 ? [window.width + GAP * 2, window.height + GAP * 2] : [0, 0];
    // The window over the group, under it, or at one of its sides.
    const rooms = [{ ...free, bottom: free.bottom - h }, { ...free, top: free.top + h }, { ...free, left: free.left + w }, { ...free, right: free.right - w }];
    const [cx, cy] = [((group.left + group.right) / 2 - now.x) / now.scale, ((group.top + group.bottom) / 2 - now.y) / now.scale];
    for (let px = from; ; px = Math.max(to, px - STEP_PX)) {
      const scale = (now.scale * px) / hexPx;
      // A field shorter than the free part leaves its usual place only when that makes the room.
      for (const loose of [false, true])
        for (const room of rooms) {
          const place = clamp({ scale, x: (room.left + room.right) / 2 - cx * scale, y: (room.top + room.bottom) / 2 - cy * scale }, free, loose);
          const moved = boxes.map((b) => move(b, place));
          if (inside(around(moved), free) && hasRoom(free, window, moved)) return { ...place, free };
        }
      if (px <= to) return null;
    }
  };

  const free = freeBox(screenBox(frame), frame.bars);
  /** The width of a hex when the whole field is on the screen. */
  const least = (hexPx * clamp({ ...now, scale: 0 }, free, false).scale) / now.scale;
  const spare = frame.spare ?? frame;
  const near = Math.max(NEAR_HEX_PX, least);
  const touch = Math.max(TOUCH_HEX_PX, least);
  const found = nearer
    ? ((wish.length > 0 ? search([...clash, ...wish], spare.bars, spare.window, near, touch) : null) ??
      search(clash, spare.bars, spare.window, near, touch) ??
      search(clash, frame.bars, frame.window, near, touch) ??
      // Seen whole, though the hexes are small: a marker is still touched within 22 px of its middle.
      search(clash, frame.bars, frame.window, touch, least) ??
      search(clash, frame.bars, { width: 0, height: 0 }, near, least))
    : search(clash, frame.bars, frame.window, hexPx, least);
  if (!found) return null;
  const same = Math.abs(found.scale / now.scale - 1) < 0.005 && Math.abs(found.x - now.x) < 1 && Math.abs(found.y - now.y) < 1;
  return same ? null : found;
}
