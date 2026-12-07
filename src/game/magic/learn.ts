// Learning spells: from a mage guild's shelves, or one spell (later stages).
// Mutating, reached only from dispatch or generation.
// docs/mechanics/mage-guild.md#formula, docs/mechanics/spell-book.md#what-we-adopt
import type { GameState, Hero } from "../core";
import { spellDef } from "../content";
import { SPELL_LEVEL_WITHOUT_WISDOM } from "../config";
import { heroBonuses, total } from "../bonus";
import { hasSpellBook } from "./cost";
import type { MagicEvent } from "./events";

/** The highest spell level the hero may learn: SPELL_LEVEL_WITHOUT_WISDOM, raised by Wisdom's learnSpellLevel total. Pure. */
export function learnableSpellLevel(state: GameState, heroId: number): number {
  return Math.max(SPELL_LEVEL_WITHOUT_WISDOM, total(heroBonuses(state, heroId), "learnSpellLevel"));
}

/** Adds the spells the hero may learn and does not know yet; returns the ids added, in order. */
function addSpells(state: GameState, hero: Hero, spells: readonly string[]): string[] {
  if (!hasSpellBook(hero)) return [];
  const limit = learnableSpellLevel(state, hero.id);
  const added: string[] = [];
  for (const id of spells) {
    const def = spellDef(id);
    if (!def || def.level > limit || hero.spells.includes(id)) continue;
    hero.spells.push(id);
    added.push(id);
  }
  return added;
}

/**
 * The hero writes into its book every spell of the town's guild shelves it may
 * learn: it needs a spell book, and the spell's level must be within its
 * Wisdom limit (learnableSpellLevel). Returns one spellsLearned with the new
 * ids, or [] when none (or the hero or town is unknown). Mutates.
 */
export function learnGuildSpells(state: GameState, heroId: number, townId: number): MagicEvent[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = state.objects.find((o) => o.id === townId);
  if (!hero || town?.kind !== "town") return [];
  const added = addSpells(state, hero, town.guild.flat());
  return added.length > 0 ? [{ type: "spellsLearned", heroId, spells: added }] : [];
}

/** The hero learns one spell under the same book and Wisdom rule; [] when it cannot or knows it. Mutates. */
export function learnSpell(state: GameState, heroId: number, spell: string): MagicEvent[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return [];
  const added = addSpells(state, hero, [spell]);
  return added.length > 0 ? [{ type: "spellsLearned", heroId, spells: added }] : [];
}
