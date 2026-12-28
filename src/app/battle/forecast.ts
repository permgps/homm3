// What the player is told about an aimed strike before it is made: the damage and the kills it would do, the
// named causes that change the damage, and the stacks that help. The numbers are the core's own (strikePreview), for the
// hex the strike is made from and the whole action: both blows of a double strike or shot together, without luck.
import { strikePreview, type BattleState, type BattleUnit, type GameState, type Hex, type StrikeTerm } from "../../game";
import { t } from "../../i18n";

export interface StrikeForecast {
  targetId: number;
  /** The least and the greatest damage, and the creatures each would kill. */
  damage: [number, number];
  kills: [number, number];
  /** The named causes, a line each in the forecast window. */
  terms: StrikeTerm[];
  /** Every stack beside the target that helps the attacker, also beyond the counted most: outlined while the strike is aimed. */
  helpers: number[];
}

/** The forecast of a strike (or a shot) of `attacker` made from the hex `from`, where it would stand after its walk; null when it is not open to it. */
export function strikeForecast(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex): StrikeForecast | null {
  const p = strikePreview(state, b, attacker, { type: ranged ? "shoot" : "melee", targetId: target.id, place: { from: { x: from.x, y: from.y } } });
  return p && { targetId: target.id, damage: [p.target.min, p.target.max], kills: [p.target.killsMin, p.target.killsMax], terms: p.terms, helpers: p.helpers };
}

/** The lines of the forecast window: one per named cause. */
export function forecastLines(forecast: StrikeForecast): string[] {
  return forecast.terms.map((term) =>
    term.kind === "relief" ? t.battle.relief[term.id!].term(`${term.percent > 0 ? "+" : "−"}${Math.abs(term.percent)}%`, term.percent > 0) : t.battle.strikeTerm[term.kind](term.percent),
  );
}
