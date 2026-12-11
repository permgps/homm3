// CSS cursors for the map and battle canvas: our painted pictures (32 px), hot spot at the tip.
const BASE = import.meta.env.BASE_URL;

export const CURSORS = {
  default: "default",
  move: `url(${BASE}assets/ui/cursor-gauntlet.png) 1 0, pointer`,
  attack: `url(${BASE}assets/ui/cursor-sword.png) 3 0, crosshair`,
  visit: `url(${BASE}assets/ui/cursor-hand.png) 4 0, pointer`,
  shoot: "crosshair",
};
