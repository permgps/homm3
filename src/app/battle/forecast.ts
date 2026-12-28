// What the player is told about an aimed strike before it is made: the damage and the kills it would do, the answer, the
// named causes that change the damage, everyone else it hits, the stacks that help and the enemies whose zone the place
// lies in. The numbers are the core's own (strikePreview), for the place the strike is made from and the whole action:
// both blows of a double strike or shot together, without luck.
import { strikePreview, type AimedStrike, type BattleState, type BattleUnit, type GameState, type StrikeChoice, type StrikeHit, type StrikeTerm } from "../../game";
import { t } from "../../i18n";
import { unitLabel } from "./unitInfo";

/** The least and the greatest damage to a stack, and the creatures each would kill. */
export interface Blow {
  damage: [number, number];
  kills: [number, number];
}

export interface ForecastHit extends Blow {
  unitId: number;
  name: string;
  /** It fights for the attacker's side now. */
  own: boolean;
}

export interface StrikeForecast extends Blow {
  type: AimedStrike;
  targetId: number;
  /** What the target's answer does to the attacker; null: there is none. */
  retaliation: Blow | null;
  /** The named causes, a line each in the forecast window. */
  terms: StrikeTerm[];
  /** Everyone else the strike hits. */
  hits: ForecastHit[];
  /** Every stack beside the target that helps the attacker, also beyond the counted most: outlined while the strike is aimed. */
  helpers: number[];
  /** The enemies besides the target in whose zone the attacker would stand. */
  holders: number[];
}

const blow = (h: StrikeHit): Blow => ({ damage: [h.min, h.max], kills: [h.killsMin, h.killsMax] });

/** The forecast of a strike of `attacker`; null when it is not open to it. */
export function strikeForecast(state: GameState, b: BattleState, attacker: BattleUnit, choice: StrikeChoice): StrikeForecast | null {
  const p = strikePreview(state, b, attacker, choice);
  if (!p) return null;
  return {
    type: choice.type,
    targetId: choice.targetId,
    ...blow(p.target),
    retaliation: p.retaliation && blow(p.retaliation),
    terms: p.terms,
    hits: p.hits.map((h) => ({ ...blow(h), unitId: h.unitId, name: unitLabel(b.units.find((u) => u.id === h.unitId)!), own: h.side === attacker.side })),
    helpers: p.helpers,
    holders: choice.type === "melee" ? p.zoneOwners.filter((id) => id !== choice.targetId) : [],
  };
}

/** The named causes in words, one line each. */
export function forecastLines(forecast: StrikeForecast): string[] {
  return forecast.terms.map((term) =>
    term.kind === "relief" ? t.battle.relief[term.id!].term(`${term.percent > 0 ? "+" : "−"}${Math.abs(term.percent)}%`, term.percent > 0) : t.battle.strikeTerm[term.kind](term.percent),
  );
}

/** A line of the forecast window; the kind gives it its colour, and `own` its sign too. */
export interface ForecastRow {
  kind: "blow" | "answer" | "term" | "hit" | "own" | "zone";
  text: string;
}

const range = ([lo, hi]: [number, number]): string => (lo === hi ? `${lo}` : `${lo}–${hi}`);
const told = ({ damage, kills }: Blow): string => t.battle.forecast.blow(range(damage), range(kills));

/** What the strike does to the others: a line each, or where room is short one for the enemies and one for the own stacks. */
export function hitRows(hits: readonly ForecastHit[], short: boolean): ForecastRow[] {
  const groups = [hits.filter((h) => !h.own), hits.filter((h) => h.own)];
  return groups.flatMap((group): ForecastRow[] => {
    const own = group[0]?.own ?? false;
    const say = own ? t.battle.forecast.own : t.battle.forecast.hit;
    if (!short || group.length < 2) return group.map((h) => ({ kind: own ? "own" : "hit", text: say(h.name, told(h)) }));
    const sum = (of: "damage" | "kills"): [number, number] => [0, 1].map((i) => group.reduce((n, h) => n + h[of][i], 0)) as [number, number];
    return [{ kind: own ? "own" : "hit", text: say(t.battle.forecast.stacks(group.length), told({ damage: sum("damage"), kills: sum("kills") })) }];
  });
}

/** The lines of the forecast window from the top. */
export function forecastRows(forecast: StrikeForecast, short = false): ForecastRow[] {
  return [
    { kind: "blow", text: t.battle.forecast.strike[forecast.type](told(forecast)) },
    ...(forecast.retaliation ? [{ kind: "answer" as const, text: t.battle.forecast.answer(told(forecast.retaliation)) }] : []),
    ...forecastLines(forecast).map((text) => ({ kind: "term" as const, text })),
    ...hitRows(forecast.hits, short),
    ...(forecast.holders.length > 0 ? [{ kind: "zone" as const, text: t.battle.forecast.holders(forecast.holders.length) }] : []),
  ];
}
