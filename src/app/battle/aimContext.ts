// The battle as the aim of the acting stack asks about it: the core's own answers (strikeOptions, strikePlaces,
// strikePreview, movePath), each computed once, since nothing changes while the player chooses.
import {
  hexDistance,
  hexIndex,
  hexesAt,
  movePath,
  occupiedHexes,
  strikeOptions,
  strikePlaces,
  type AimedStrike,
  type BattleState,
  type BattleUnit,
  type GameState,
  type Hex,
  type PlaceRefusal,
  type StrikeOption,
  type StrikePlace,
} from "../../game";
import type { AimContext, AimPlace, Point } from "./aim";
import { strikeForecast, type StrikeForecast } from "./forecast";

export interface BattleAim extends AimContext {
  unit: BattleUnit;
  /** The types the stack has at all, in the order of their buttons. */
  options: readonly StrikeOption[];
  /** Why the target cannot be struck with the type; null: it can. */
  refusal: (type: AimedStrike, targetId: number) => PlaceRefusal | null;
}

/** The centre of a hex; the unit is the width of a hex. */
export const hexPoint = ({ x, y }: Hex): Point => ({ x: x + (y & 1) / 2, y: (y * Math.sqrt(3)) / 2 });

export function centreOf(hexes: readonly Hex[]): Point {
  const points = hexes.map(hexPoint);
  return { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length };
}

/** The hexes the stack covers when it strikes from the place. */
export const bodyAt = (unit: BattleUnit, place: StrikePlace): Hex[] => ("from" in place ? hexesAt(unit.size, unit.facing, place.from) : occupiedHexes(unit));

/** The mean damage of the strike to all enemies hit less the mean damage to own stacks hit. */
function worthOf(forecast: StrikeForecast | null): number {
  const mean = ([lo, hi]: [number, number]) => (lo + hi) / 2;
  return forecast ? forecast.hits.reduce((sum, h) => sum + (h.own ? -mean(h.damage) : mean(h.damage)), mean(forecast.damage)) : 0;
}

/** How long the way to the hex is; a flyer goes straight. */
function stepsTo(state: GameState, b: BattleState, unit: BattleUnit, to: Hex): number {
  if (to.x === unit.x && to.y === unit.y) return 0;
  const way = movePath(state, b, unit, to);
  return !way || way.flies ? hexDistance(unit, to) : way.hexes.length;
}

export function aimContext(state: GameState, b: BattleState, unit: BattleUnit): BattleAim {
  const options = strikeOptions(state, b, unit);
  const known = new Map<string, { places: AimPlace[]; refusal: PlaceRefusal | null }>();
  const weigh = (type: AimedStrike, targetId: number, place: StrikePlace): AimPlace => {
    const covers = bodyAt(unit, place);
    const head = "from" in place ? place.from : unit;
    let worth: number | null = null;
    return {
      place,
      covers,
      centre: centreOf(covers),
      steps: stepsTo(state, b, unit, head),
      index: hexIndex(b, head.x, head.y),
      get worth() {
        return (worth ??= worthOf(strikeForecast(state, b, unit, { type, targetId, place })));
      },
    };
  };
  const ask = (type: AimedStrike, targetId: number) => {
    const key = `${type} ${targetId}`;
    let answer = known.get(key);
    if (!answer) {
      const r = strikePlaces(state, b, unit, type, targetId);
      answer = "places" in r ? { places: r.places.map((place) => weigh(type, targetId, place)), refusal: null } : { places: [], refusal: r.refusal };
      known.set(key, answer);
    }
    return answer;
  };
  const open = (type: AimedStrike) => options.some((o) => o.type === type && o.refusal === null);
  return {
    unit,
    options,
    defaultType: open("shoot") || !options.some((o) => o.type === "melee") ? "shoot" : "melee",
    open,
    places: (type, targetId) => ask(type, targetId).places,
    refusal: (type, targetId) => ask(type, targetId).refusal,
    centre: (targetId) => centreOf(occupiedHexes(b.units.find((u) => u.id === targetId)!)),
  };
}
