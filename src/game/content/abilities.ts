// Creature ability ids. Stage 0 holds only the strong abilities of the balance
// method; the ability library (ABILITIES) joins in stage 2.

/**
 * Abilities strong enough to let one stat leave its tier corridor by up to
 * STAT_TOLERANCE. docs/mechanics/creature-balance.md#strong-abilities
 */
export const STRONG_ABILITIES: readonly string[] = [
  "noRetaliation",
  "attackAllAdjacent",
  "breathAttack",
  "doubleAttack",
  "regeneration",
  "spellcaster",
  "binding",
  "strikeAndReturn",
  "deathBlow",
];
