// Spell points. docs/mechanics/primary-skills.md#maximum-spell-points
import type { GameState, Hero } from "../core";
import { MANA_PER_KNOWLEDGE } from "../config";
import { heroBonuses, total } from "../bonus";

/** Absorbs floating-point noise before rounding down. */
const EPSILON = 1e-9;

/**
 * Maximum spell points: the knowledge total × MANA_PER_KNOWLEDGE, scaled by
 * the manaMaxPercent total and rounded down, plus the manaMax total. Pure.
 */
export function maxMana(state: GameState, hero: Hero): number {
  const hb = heroBonuses(state, hero.id);
  const fromKnowledge = total(hb, "knowledge") * MANA_PER_KNOWLEDGE;
  return Math.floor((fromKnowledge * (100 + total(hb, "manaMaxPercent"))) / 100 + EPSILON) + total(hb, "manaMax");
}
