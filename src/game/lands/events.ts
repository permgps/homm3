/**
 * What happened in the regions mode (docs/mechanics/war-of-lands.md). Type names are unique across all core events
 * (GameEvent is the union of every module's events). Only the module's rules build them.
 */
export type LandsEvent =
  /** The hero stands in another own region now, at its gates or leading its garrison. */
  | { type: "heroMovedToRegion"; heroId: number; regionId: number; stayed?: number }
  /** The gathering of the present player is over; `turn` is the number of the turn. */
  | { type: "campaignBegun"; turn: number }
  /** The region is the player's now and the hero stands in it, after a won battle (townCaptured comes before it) or without one. */
  | { type: "regionTaken"; regionId: number; playerId: number; heroId: number };

/** Every LandsEvent type; the Record type makes the compiler demand new ones here. */
export const LANDS_EVENT_TYPES: Record<LandsEvent["type"], true> = {
  heroMovedToRegion: true,
  campaignBegun: true,
  regionTaken: true,
};
