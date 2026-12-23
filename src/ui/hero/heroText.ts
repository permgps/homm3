// Text helpers of the hero screen: names of bonus sources, values, specialties.
import type { BonusSource, Hero, SpecialtySpec } from "../../game";
import { HEROES, rankTitle, type ArtifactDef } from "../../game";
import { creatureName, t } from "../../i18n";
import type { SkillId } from "../../game";
import { spellName } from "../magic/spellText";

/** A value as the screen writes it: a sign, whole numbers as they are, others with one decimal. */
export function signed(value: number): string {
  const body = Number.isInteger(value) ? String(Math.abs(value)) : Math.abs(value).toFixed(1);
  return value < 0 ? `−${body}` : `+${body}`;
}

/** A plain number: whole numbers as they are, others with one decimal. */
export function plain(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** The name of what a bonus comes from. */
export function sourceName(source: BonusSource): string {
  const s = t.hero.screen;
  switch (source.kind) {
    case "skill":
      return t.skills[source.id as SkillId]?.name ?? source.id;
    case "artifact":
      return t.artifacts[source.id]?.name ?? source.id;
    case "rank":
      return rankName(source.id);
    default:
      return s.sourceKinds[source.kind];
  }
}

/** The name of a title. */
export function rankName(id: string): string {
  return (t.ranks.names as Record<string, string | undefined>)[id] ?? id;
}

/** What a title gives, a line per bonus, each with its number. */
export function rankLines(id: string): string[] {
  return (rankTitle(id)?.bonuses ?? []).map((b) => t.ranks.bonuses[b.type]?.(b.value) ?? `${t.hero.screen.bonusTypes[b.type]} ${signed(b.value)}`);
}

/** The name of an artifact id (the id itself while the artifact has no text). */
export function artifactName(id: string): string {
  return t.artifacts[id]?.name ?? id;
}

/** What the hero's specialty does, in words; a spell specialty names its spell by its Russian name. */
export function specialtyText(spec: SpecialtySpec): string {
  const s = t.specialties;
  switch (spec.kind) {
    case "creature":
      return s.creature(creatureName(spec.creature));
    case "resource":
      return s.resource(t.resources[spec.resource], spec.perDay);
    case "skill":
      return s.skill(t.skills[spec.skill]?.name ?? spec.skill);
    case "spell":
      return s.spell(spellName(spec.spell));
    case "speed":
      return s.speed(spec.value);
    case "warMachine":
      return s.warMachine(s.machines[spec.machine] ?? spec.machine);
  }
}

/** The hero's specialty spec, or undefined for an unknown definition. */
export function specialtyOf(hero: Hero): SpecialtySpec | undefined {
  return HEROES[hero.defId]?.specialty;
}

/** Lines naming what an artifact's bonuses do: "Атака +2". */
export function bonusLines(def: ArtifactDef): string[] {
  return def.bonuses.map((b) => `${t.hero.screen.bonusTypes[b.type]}${b.subtype ? ` (${b.subtype})` : ""} ${signed(b.value)}`);
}
