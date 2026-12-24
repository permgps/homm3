// Spell points. docs/mechanics/primary-skills.md#maximum-spell-points,
// docs/mechanics/mana-and-experience.md#daily-spell-points
import type { GameState, Hero } from "../core";
import { MANA_PER_KNOWLEDGE, MANA_REGEN_BASE } from "../config";
import { heroBonuses, total } from "../bonus";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";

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

/**
 * The day's regeneration for every hero of the player: MANA_REGEN_BASE plus
 * the manaRegen total, never above the maximum; a hero at or above the
 * maximum keeps its points unchanged. The heroes in `away` were not on the map
 * that day and get nothing. Emits no event. Mutates.
 */
export function regenerateMana(state: GameState, playerId: number, away: ReadonlySet<number> = new Set()): void {
  for (const hero of state.heroes) {
    if (hero.owner !== playerId || away.has(hero.id)) continue;
    const max = maxMana(state, hero);
    if (hero.mana >= max) continue;
    hero.mana = Math.min(max, hero.mana + MANA_REGEN_BASE + total(heroBonuses(state, hero.id), "manaRegen"));
  }
}

/**
 * Restores spell points: "full" fills up to the maximum, a number adds that
 * many up to the maximum; points already at or above the maximum are kept and
 * never lowered. Emits manaRestored with the points gained, when any. Mutates.
 */
export function restoreMana(state: GameState, heroId: number, amount: number | "full"): HeroEvent[] {
  const hero = heroById(state, heroId);
  const max = maxMana(state, hero);
  const before = hero.mana;
  if (before < max) hero.mana = amount === "full" ? max : Math.min(max, before + Math.max(0, amount));
  const gained = hero.mana - before;
  return gained > 0 ? [{ type: "manaRestored", heroId, amount: gained, full: amount === "full" }] : [];
}
