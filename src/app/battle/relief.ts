// What the player is told about the relief of the battlefield: the window of a hex and the line of a stack's card.
// The numbers are the table's own (BATTLE_RELIEF), the words are ru.battle.relief.
import { BATTLE_RELIEF, FACTIONS, reliefAt, type BattleState, type Hex } from "../../game";
import { t } from "../../i18n";

export interface ReliefInfo {
  /** The kind (a BATTLE_RELIEF key): its picture and its texts. */
  kind: string;
  name: string;
  effect: string;
  /** The line of a stack that stands on it. */
  under: string;
}

/** What the relief of the hex is and does, or null on plain ground. */
export function reliefInfo(b: BattleState, hex: Hex): ReliefInfo | null {
  const kind = reliefAt(b, hex);
  if (kind === null) return null;
  const def = BATTLE_RELIEF[kind];
  const numbers = { shotFrom: Math.abs(def.shotFromPercent), shotAt: Math.abs(def.shotAtPercent), meleeAt: Math.abs(def.meleeAtPercent), cost: def.enterCost };
  const home = Object.keys(FACTIONS)
    .filter((id) => def.nativeTerrain !== undefined && FACTIONS[id].nativeTerrain === def.nativeTerrain)
    .map((id) => (t.factions as Record<string, string>)[id])
    .join(", ");
  const text = t.battle.relief[kind];
  return { kind, name: text.name, effect: text.effect(numbers, home), under: text.under(numbers, home) };
}
