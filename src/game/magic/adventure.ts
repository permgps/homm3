// Paying for an adventure spell: the one home of its payment rule (mana, the
// daily casts, movement points). The map effect is adventure/spells.ts's.
// docs/mechanics/adventure-spells.md#formula
import type { CommandOutcome, GameState, Rejection } from "../core";
import { spellDef } from "../content";
import { hasSpellBook, manaCost, schoolLevel } from "./cost";
import type { MagicEvent } from "./events";

/**
 * Why the hero may not pay for `spell` now, or null: "invalid" for an unknown
 * hero or spell id; "rule" without a book, for a spell not in the book or not
 * an adventure spell, or when today's casts reached the spell's daily limit at
 * the hero's school level; "resources" when the mana is below manaCost or the
 * movement points below the level's cost (not above it for a spell that must
 * keep some). Pure. docs/mechanics/adventure-spells.md#what-we-adopt
 */
export function adventurePaymentRefusal(state: GameState, heroId: number, spell: string): Rejection | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const def = spellDef(spell);
  if (!hero || !def) return "invalid";
  if (!hasSpellBook(hero) || !hero.spells.includes(spell) || def.kind !== "adventure") return "rule";
  const level = schoolLevel(state, heroId, spell);
  const limit = def.adventure?.usesPerDay[level] ?? null;
  if (limit !== null && (hero.spellUsesToday[spell] ?? 0) >= limit) return "rule";
  if (hero.mana < manaCost(state, heroId, spell)) return "resources";
  const points = def.adventure?.movementCost[level] ?? 0;
  if (def.adventure?.keepsMovement ? hero.mp <= points : hero.mp < points) return "resources";
  return null;
}

/**
 * The hero pays for an adventure spell: mana by manaCost, one of today's casts
 * of a spell with a daily limit, the level's movement points. Refused (see
 * adventurePaymentRefusal) before any change. Mutates.
 */
export function payAdventureSpell(state: GameState, heroId: number, spell: string): CommandOutcome<MagicEvent> {
  const refusal = adventurePaymentRefusal(state, heroId, spell);
  if (refusal !== null) return { ok: false, reason: refusal };
  const hero = state.heroes.find((h) => h.id === heroId)!;
  const def = spellDef(spell)!;
  const level = schoolLevel(state, heroId, spell);
  hero.mana -= manaCost(state, heroId, spell);
  if ((def.adventure?.usesPerDay[level] ?? null) !== null) hero.spellUsesToday[spell] = (hero.spellUsesToday[spell] ?? 0) + 1;
  hero.mp -= def.adventure?.movementCost[level] ?? 0;
  return { ok: true, events: [{ type: "adventureSpellCast", heroId, spell }] };
}
