// The spell book, a hero's school level for a spell and a spell's mana cost.
// docs/mechanics/spell-book.md#formula
import type { GameState, Hero } from "../core";
import { abilityParam, hasAbility, spellDef, stackDef } from "../content";
import { SCHOOL_LEVEL_MAX, SPELL_COST_MIN } from "../config";
import { heroBonuses, total } from "../bonus";

/** Whether the hero has a spell book: its book slot is filled (a book in the backpack does not count). Pure. */
export function hasSpellBook(hero: Hero): boolean {
  return hero.artifacts.equipped.spellbook !== undefined;
}

/**
 * The hero's school level for a spell: the best, over the spell's schools, of
 * the `schoolLevel` bonus total with that school as subtype, at most expert
 * (0 none, 1 basic, 2 advanced, 3 expert); 0 for an unknown spell. Pure.
 */
export function schoolLevel(state: GameState, heroId: number, spell: string): 0 | 1 | 2 | 3 {
  const def = spellDef(spell);
  if (!def) return 0;
  const hb = heroBonuses(state, heroId);
  const best = Math.max(0, ...def.schools.map((s) => total(hb, "schoolLevel", s)));
  return Math.min(SCHOOL_LEVEL_MAX, best) as 0 | 1 | 2 | 3;
}

/**
 * The spell points the hero pays for a spell: its cost at the hero's school
 * level minus the best `spellCostReduction` total over the spell's schools (a
 * reduction without subtype counts for every school), never below
 * SPELL_COST_MIN; in the hero's battle, the enemy units' spellCostModifier is
 * added (battleCostChange). Throws for an unknown spell. Pure.
 */
export function manaCost(state: GameState, heroId: number, spell: string): number {
  const def = spellDef(spell);
  if (!def) throw new Error(`Unknown spell ${spell}`);
  const hb = heroBonuses(state, heroId);
  const reduction = Math.max(...def.schools.map((s) => total(hb, "spellCostReduction", s)));
  return Math.max(SPELL_COST_MIN, def.cost[schoolLevel(state, heroId, spell)] - reduction + battleCostChange(state, heroId));
}

/**
 * The cost change the enemy units of the hero's battle make: every creature
 * kind on the other side whose spellCostModifier names the enemy side adds its
 * `amount` once (several stacks of one kind count once), whether its stacks
 * still live or not — the battle started with them. The own-side form reaches
 * the hero through its army's bonuses (heroBonuses). 0 outside a battle.
 * docs/mechanics/creature-abilities.md#coverage (spellCostModifier)
 */
function battleCostChange(state: GameState, heroId: number): number {
  const b = state.battle;
  const side = b ? b.sides.findIndex((s) => s.heroId === heroId) : -1;
  if (!b || side < 0) return 0;
  // By creature: its stacks may have come by different paths, and the greatest change among them counts.
  const kinds = new Map<string, number>();
  for (const { creature, path } of b.units.filter((u) => u.side !== side && !u.summoned)) {
    const def = stackDef(creature, path);
    if (!def || !hasAbility(def, "spellCostModifier") || abilityParam(def, "spellCostModifier", "side") !== "enemy") continue;
    const amount = abilityParam(def, "spellCostModifier", "amount");
    if (typeof amount === "number" && Math.abs(amount) > Math.abs(kinds.get(creature) ?? 0)) kinds.set(creature, amount);
  }
  return [...kinds.values()].reduce((sum, n) => sum + n, 0);
}
