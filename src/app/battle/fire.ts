// What the player is told about ground a breath has set on fire: the line of the status bar over a burning hex, its
// window, and the line in the card of a stack that stands in it. docs/mechanics/line-breath.md#what-we-change-and-why
import { burnAt, hexIndex, occupiedHexes, type BattleState, type BattleUnit, type Hex } from "../../game";
import { t } from "../../i18n";
import { unitLabel } from "./unitInfo";

export interface FireInfo {
  damage: number;
  effect: string;
  /** When it goes out. */
  until: string;
}

/** The strongest fire on the hex, or null where nothing burns. */
export function fireInfo(b: BattleState, hex: Hex): FireInfo | null {
  const index = hexIndex(b, hex.x, hex.y);
  const fires = b.spellObstacles.filter((o) => o.obstacle === "breathFire" && o.hex === index);
  if (fires.length === 0) return null;
  const fire = fires.reduce((best, o) => (o.damage > best.damage ? o : best));
  const words = t.battle.breath;
  const breather = b.units.find((u) => u.id === fire.unitId && u.count > 0);
  return { damage: fire.damage, effect: words.fireEffect(fire.damage), until: breather ? words.fireUntil(unitLabel(breather)) : words.fireUntilRound(fire.roundsLeft ?? 1) };
}

/** The status line about a hex, with its fire named. */
export function withFire(b: BattleState, hex: Hex, status: string): string {
  const fire = fireInfo(b, hex);
  if (!fire) return status;
  const hint = t.battle.breath.fireHint(fire.damage);
  return status ? `${status} · ${hint}` : hint;
}

/** What the fire under a stack does to it, or null. */
export function fireUnder(b: BattleState, unit: BattleUnit): string | null {
  const hexes = occupiedHexes(unit);
  if (!hexes.some((h) => fireInfo(b, h))) return null;
  const hurt = burnAt(b, unit, hexes.map((h) => hexIndex(b, h.x, h.y)));
  return hurt ? t.battle.breath.standsInFire(hurt.damage) : t.battle.breath.standsInFireImmune;
}
