// What the parts of the battle screen measure while something is aimed at: the windows over the field and the hexes as they
// stand on the screen now.
import type { Hex } from "../../game";
import { useBattleUI } from "../../app/battle/battleUI";
import type { Box, HexSpot } from "../../app/battle/forecastPlace";

/** The row «Чем бить» where it lies over the field (portrait). */
const TYPES_ROW = ".app > .strike-types";
/** Half the size of a marker drawn on the field, in px. */
const MARK_PX = 13;

/** The box of an element on the screen; null when it is absent or empty. A plain object: a DOMRect loses its sides when it is spread. */
export function boxOf(selector: string): Box | null {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box && box.height > 0 ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : null;
}

/** The status line together with the row of types over it: nothing may cover them. */
export function lineBox(): Box | null {
  const [line, row] = [boxOf(".status-bar"), boxOf(TYPES_ROW)];
  if (!line || !row) return line ?? row;
  // A line at the top of the field is far from the row: each is kept clear by itself.
  if (row.top - line.bottom > row.bottom - row.top) return line;
  return { left: Math.min(line.left, row.left), top: Math.min(line.top, row.top), right: Math.max(line.right, row.right), bottom: Math.max(line.bottom, row.bottom) };
}

/** The hexes as they stand in the box of the field. */
export function spotsOf(hexes: readonly Hex[]): HexSpot[] {
  const { hexSpot } = useBattleUI.getState();
  return hexSpot ? hexes.map(hexSpot) : [];
}

/** The markers as they stand in the box of the field, each in the middle of its hexes. */
export function markSpots(marks: readonly (readonly Hex[])[]): HexSpot[] {
  return marks.map((hexes) => {
    const spots = spotsOf(hexes);
    const mean = (k: "x" | "y") => spots.reduce((sum, s) => sum + s[k], 0) / spots.length;
    return { x: mean("x"), y: mean("y"), r: MARK_PX };
  });
}
