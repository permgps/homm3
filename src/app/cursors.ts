// CSS cursors for the map and battle canvas (Kenney UI pack, CC0).
const BASE = import.meta.env.BASE_URL;

export const CURSORS = {
  default: "default",
  move: `url(${BASE}assets/ui/cursorGauntlet_bronze.png) 4 2, pointer`,
  attack: `url(${BASE}assets/ui/cursorSword_bronze.png) 4 2, crosshair`,
  visit: `url(${BASE}assets/ui/cursorHand_beige.png) 8 2, pointer`,
  shoot: "crosshair",
};
