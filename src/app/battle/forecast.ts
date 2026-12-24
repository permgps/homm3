// What the player is told about an aimed strike before it is made: the damage and the kills it would do, the
// named causes that change the damage, and the stacks that help. The numbers are the core's own (damageRange and
// strikeTerms, one computation), for the hex the strike is made from; the first strike only, without luck.
import { damageRange, killsFor, strikeTerms, surroundingUnits, type BattleState, type BattleUnit, type GameState, type Hex, type StrikeTerm } from "../../game";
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

/** The forecast of a strike (or a shot) of `attacker` made from the hex `from`, where it would stand after its walk. */
export function strikeForecast(state: GameState, b: BattleState, attacker: BattleUnit, target: BattleUnit, ranged: boolean, from: Hex): StrikeForecast {
  const damage = damageRange(state, b, attacker, target, ranged, false, { from });
  return {
    targetId: target.id,
    damage,
    kills: [killsFor(state, b, target, damage[0]), killsFor(state, b, target, damage[1])],
    terms: strikeTerms(state, b, attacker, target, ranged, from),
    helpers: surroundingUnits(b, attacker, target, ranged).map((u) => u.id),
  };
}

/** The lines of the forecast window: one per named cause. */
export function forecastLines(forecast: StrikeForecast): string[] {
  return forecast.terms.map((term) =>
    term.kind === "relief" ? t.battle.relief[term.id!].term(`${term.percent > 0 ? "+" : "−"}${Math.abs(term.percent)}%`, term.percent > 0) : t.battle.strikeTerm[term.kind](term.percent),
  );
}
