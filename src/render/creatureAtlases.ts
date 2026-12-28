// The creatures with an atlas of their own: public/assets/creatures/<id>.{webp,json}, packed by
// scripts/pack-creature.mjs. An id the game does not know yet is ignored; a creature that is not named here keeps its
// figure in the atlas of its faction (CREATURE_ANIMATIONS in sprites.ts joins the two).

/** `projectile`: the frame of the thing it shoots; left out, it shoots what the base of its line shoots. */
export const CREATURE_ATLASES: Record<string, { projectile?: string }> = {
  crossbowman: {},
  siegeCrossbowman: {},
  masterCrossbowman: {},
  dawnCrossbowman: {},
  heavyCrossbowman: {},
  paviseBearer: {},
  shooterCaptain: {},
  giantLion: {},
  ancientSerpent: {},
};
