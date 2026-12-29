// Words for a spell at a caster's school level: the one-line effect summary of
// a card and the lines of its information card. Plain text from ru.ts.
import { spellDef, spellEffectValue, type BattleState, type CasterRef, type GameState, type School } from "../../game";
import { REVIVE } from "../../app/magic/revive";
import { t } from "../../i18n";

type Level = 0 | 1 | 2 | 3;

/** The spell's name (or its id when it has none); a stack's raising of the fallen is listed among spells by the name of the ability. */
export const spellName = (spell: string): string => (spell === REVIVE ? t.abilities[REVIVE].name : undefined) ?? t.spells[spell as keyof typeof t.spells]?.name ?? spell;

/** The spell's own description. */
export const spellDescription = (spell: string): string => (spell === REVIVE ? t.abilities[REVIVE].description : undefined) ?? t.spells[spell as keyof typeof t.spells]?.description ?? "";

/** The spell's schools as words (comma-separated). */
export const schoolNames = (schools: readonly School[]): string => schools.map((s) => t.schools[s]).join(", ");

/**
 * The first effect of the spell at `level` in words, with its numbers for this
 * caster (spellEffectValue): damage, healing, a summon's size, a bonus and its
 * rounds, … ; an effect without a number gets its kind's line.
 */
export function effectSummary(state: GameState, caster: CasterRef, spell: string, level: Level, battle: BattleState | null): string {
  const def = spellDef(spell);
  if (!def) return "";
  const e = t.magic.effect;
  const specs = def.effects[level];
  if (specs.length === 0) return e.none;
  let values: ReturnType<typeof spellEffectValue>;
  try {
    values = spellEffectValue(state, caster, spell, level, battle);
  } catch {
    return e.none;
  }
  const spec = specs[0];
  const value = values[0];
  switch (spec.kind) {
    case "damage":
      return e.damage(Math.floor(value.amount));
    case "heal":
      return e.heal(Math.floor(value.amount));
    case "resurrect":
      return e.resurrect(Math.floor(value.amount));
    case "summon":
      return e.summon(Math.floor(value.amount));
    case "bonus":
      return e.bonus(value.amount, value.rounds);
    case "control":
      return e.control(value.rounds);
    case "hexObstacle":
      return e.obstacle(value.rounds);
    case "dispel":
      return e.dispel;
    case "teleport":
      return e.teleport;
    case "sacrifice":
      return e.sacrifice;
    case "chain":
      return e.chain;
    case "clone":
      return e.clone;
    case "removeObstacle":
      return e.removeObstacle;
    case "wallDamage":
      return e.wallDamage;
    case "reveal":
      return e.reveal;
    case "heroEffect":
      return e.heroEffect;
    case "mapTeleport":
      return e.mapTeleport;
    case "townTeleport":
      return e.townTeleport;
  }
}
