/**
 * Big relief objects (impassable scenery over several tiles): footprint in
 * tiles. Which terrain gets which relief is in mapgen (RELIEF_BY_TERRAIN);
 * hover names are in i18n.
 */
export const RELIEF: Record<string, { w: number; h: number }> = {
  mountain: { w: 3, h: 2 },
  peak: { w: 2, h: 2 },
  snowMountain: { w: 3, h: 2 },
  snowPeak: { w: 2, h: 2 },
  mesa: { w: 3, h: 2 },
  volcano: { w: 3, h: 2 },
  hills: { w: 3, h: 2 },
  crater: { w: 2, h: 2 },
  lavaCrater: { w: 2, h: 2 },
  stalagmites: { w: 2, h: 1 },
};
