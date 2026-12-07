import { CREATURES, DEFEND_BONUS, type BattleUnit } from "../../game";
import { creatureName, t } from "../../i18n";
import type { Dialog } from "../store";

/** Info card of a stack in a hero's army (outside battle): full health and ammunition. */
export function armyStackDialog(creature: string, count: number): Dialog {
  const d = CREATURES[creature];
  const s = t.battle.unitInfo;
  const lines = [
    s.count(count),
    s.attackDefense(d.attack, `${d.defense}`),
    s.damageSpeed(d.minDamage, d.maxDamage, d.speed),
    s.health(d.hp, d.hp),
  ];
  if (d.shots > 0) lines.push(s.shots(d.shots, d.shots));
  return { title: creatureName(creature), text: lines.join("\n"), icon: "battle", buttons: [{ label: t.common.close, primary: true }] };
}

/** Right-click card of a battle stack. */
export function unitInfoDialog(unit: BattleUnit): Dialog {
  const d = CREATURES[unit.creature];
  const s = t.battle.unitInfo;
  const defense = unit.defending ? s.defending(d.defense, Math.floor(d.defense * DEFEND_BONUS + 1e-9)) : `${d.defense}`;
  const lines = [
    s.count(unit.count),
    s.attackDefense(d.attack, defense),
    s.damageSpeed(d.minDamage, d.maxDamage, d.speed),
    s.health(unit.hp, d.hp),
  ];
  if (d.shots > 0) lines.push(s.shots(unit.shots, d.shots));
  lines.push(unit.retaliationsLeft > 0 ? s.canRetaliate : s.retaliated);
  return { title: creatureName(unit.creature), text: lines.join("\n"), icon: "battle", buttons: [{ label: t.common.close, primary: true }] };
}
