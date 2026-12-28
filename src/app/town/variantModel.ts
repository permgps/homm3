// What the hire window and the upgrade card compare when a tier has several upgrades: the characteristics and the
// abilities of each creature side by side. docs/mechanics/upgrade-variants.md.
import { CREATURES, stepsOfSpeed } from "../../game";
import { t } from "../../i18n";

export interface VariantRow {
  key: "attack" | "defense" | "damage" | "health" | "speed" | "steps" | "shots";
  label: string;
  /** One value per creature, in the order asked. */
  values: string[];
  /** Which values differ from that of the first creature. */
  differs: boolean[];
}

/** The characteristics of the creatures side by side; «Выстрелы» only where one of them shoots. */
export function variantRows(ids: string[]): VariantRow[] {
  const b = t.ui.battle;
  const defs = ids.map((id) => CREATURES[id]);
  const row = (key: VariantRow["key"], label: string, value: (d: (typeof defs)[number]) => string): VariantRow => {
    const values = defs.map(value);
    return { key, label, values, differs: values.map((v) => v !== values[0]) };
  };
  return [
    row("attack", b.attack, (d) => String(d.attack)),
    row("defense", b.defense, (d) => String(d.defense)),
    row("damage", b.damage, (d) => `${d.minDamage}–${d.maxDamage}`),
    row("health", b.health, (d) => String(d.hp)),
    row("speed", b.speed, (d) => String(d.speed)),
    row("steps", b.steps, (d) => String(stepsOfSpeed(d.speed))),
    ...(defs.some((d) => d.shots > 0) ? [row("shots", b.shots, (d) => (d.shots > 0 ? String(d.shots) : "—"))] : []),
  ];
}

/** The abilities of a creature by name, with the number that goes with one: «Пробивной удар 20 %», «Ответные удары ×2». */
export function abilityNames(id: string): string[] {
  const names = t.abilities as Record<string, { name: string } | undefined>;
  return (CREATURES[id]?.abilities ?? []).map((a) => {
    const name = names[a.id]?.name ?? a.id;
    const params = ("params" in a ? a.params : undefined) as { percent?: number; chance?: number; count?: number } | undefined;
    const percent = params?.percent ?? params?.chance;
    if (percent !== undefined) return `${name} ${percent} %`;
    return params?.count !== undefined ? `${name} ×${params.count}` : name;
  });
}
