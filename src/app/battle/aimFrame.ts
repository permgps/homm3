// How near the field comes to a strike aimed by a finger: the target with every place to strike it from must be large
// enough to touch and lie on the screen beside the forecast window and the bars over the field. Pure numbers.
// docs/mechanics/battle-interface.md#aiming-a-strike
import type { FieldPlace } from "../../render/battle/fieldView";
import { hexBox, type Box, type HexSpot } from "./forecastPlace";

/** The least width (CSS px) of a hex a finger can choose, and the width the field comes to when there is room. */
export const TOUCH_HEX_PX = 44;
const NEAR_HEX_PX = 60;
/** The free room around the clash. */
const GAP = 8;

export interface ClashFrame {
  /** The part of the screen the field is drawn in; every other place is counted from its upper left corner. */
  screen: { width: number; height: number };
  /** What lies over the field at its top or bottom edge: the status line, the row of types, a hint. */
  bars: Box[];
  /** The size of the forecast window. */
  window: { width: number; height: number };
  /** Where the field stands. */
  now: FieldPlace;
  /** The hexes that must be seen, as they stand now. */
  clash: HexSpot[];
  /** The hexes seen too when there is room for them. */
  wish: HexSpot[];
  clamp: (place: FieldPlace) => FieldPlace;
}

const around = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map((b) => b.left)),
  top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)),
  bottom: Math.max(...boxes.map((b) => b.bottom)),
});
const inside = (a: Box, b: Box) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;

/** The screen without the bars, and what of it is left with the forecast window at each side. */
function rooms({ screen, bars, window }: ClashFrame): Box[] {
  const middle = screen.height / 2;
  const upper = bars.filter((b) => (b.top + b.bottom) / 2 < middle);
  const free: Box = { left: 0, top: Math.max(0, ...upper.map((b) => b.bottom)), right: screen.width, bottom: Math.min(screen.height, ...bars.filter((b) => !upper.includes(b)).map((b) => b.top)) };
  const [w, h] = [window.width + GAP * 2, window.height + GAP * 2];
  return [{ ...free, bottom: free.bottom - h }, { ...free, top: free.top + h }, { ...free, left: free.left + w }, { ...free, right: free.right - w }];
}

/** Where the field should go; null: everything is large enough and in sight already. */
export function frameClash(frame: ClashFrame): FieldPlace | null {
  const { now, clash, wish, clamp } = frame;
  if (clash.length === 0) return null;
  const hexPx = clash[0].r * Math.sqrt(3);
  const places = rooms(frame);
  const move = (b: Box, to: FieldPlace): Box => {
    const k = to.scale / now.scale;
    return { left: (b.left - now.x) * k + to.x, right: (b.right - now.x) * k + to.x, top: (b.top - now.y) * k + to.y, bottom: (b.bottom - now.y) * k + to.y };
  };
  const must = around(clash.map(hexBox));
  if (hexPx >= TOUCH_HEX_PX - 0.5 && places.some((room) => inside(must, room))) return null;

  /** The nearest view with the group in the middle of a room; `fits`: all of it is there. */
  const best = (group: Box): { place: FieldPlace; fits: boolean } => {
    const views = places.map((room) => {
      const [w, h] = [group.right - group.left, group.bottom - group.top];
      const px = Math.min(NEAR_HEX_PX, hexPx * Math.min((room.right - room.left - GAP * 2) / w, (room.bottom - room.top - GAP * 2) / h));
      const scale = now.scale * (Math.max(TOUCH_HEX_PX, px) / hexPx);
      const [cx, cy] = [(group.left + group.right) / 2, (group.top + group.bottom) / 2].map((v, i) => (v - [now.x, now.y][i]) / now.scale);
      const place = clamp({ scale, x: (room.left + room.right) / 2 - cx * scale, y: (room.top + room.bottom) / 2 - cy * scale });
      return { place, fits: px >= TOUCH_HEX_PX && inside(move(group, place), room) };
    });
    const fitting = views.filter((v) => v.fits);
    return (fitting.length > 0 ? fitting : views).reduce((a, b) => (b.place.scale > a.place.scale + 1e-9 ? b : a));
  };
  const both = wish.length > 0 ? best(around([...clash, ...wish].map(hexBox))) : null;
  return both?.fits ? both.place : best(must).place;
}
