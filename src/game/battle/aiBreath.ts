// The battle AI and the breath along a line: what a breath is worth, and the places that would put two of its stacks on
// one line of an enemy breather. docs/mechanics/battle-ai.md#breath-along-a-line
import type { BattleState, BattleUnit, GameState, Hex } from "../core";
import { afterDamage, bannerStake, damageValue, mean, signFor, type Scored } from "./aiScore";
import { withoutBannerOf } from "./banner";
import { hexIndex, hexesAt } from "./hex";
import { BREATH_DIRECTIONS, breathDamage, breathLine, breathsLeft, stacksOnLine } from "./lineBreath";
import { ownerSide } from "./spells";
import { strikeAction, strikeChoices, type Striker } from "./strikes";

/** The score of a breath in the direction by the measure of a blow: the value it takes from enemies, minus what it takes from its own, and the banner of an enemy bearer. */
export function breathScore(state: GameState, b: BattleState, unit: BattleUnit, direction: number): number {
  const side = ownerSide(unit);
  const stake = bannerStake(state, b, unit);
  let field = b;
  let score = 0;
  for (const target of stacksOnLine(b, unit, breathLine(state, b, unit, direction))) {
    const damage = mean(breathDamage(state, field, unit, target));
    if (damage === 0) continue;
    score += signFor(target, side) * damageValue(state, field, target, damage) + stake(target, damage);
    if (afterDamage(state, field, target, damage).count === 0) field = withoutBannerOf(field, target.id);
  }
  return score;
}

/** The best breath open to the stack that is worth anything, the lower direction of equal ones; null: none. */
export function bestBreath(me: Striker): Scored | null {
  let best: Scored | null = null;
  for (const choice of strikeChoices(me, "lineBreath")) {
    const direction = "direction" in choice.place ? choice.place.direction : 0;
    // A direction with several enemies on its line is offered once for each of them.
    if (best && best.hex === direction) continue;
    const score = breathScore(me.state, me.b, me.unit, direction);
    if (score > 0 && (!best || score > best.score || (score === best.score && direction < best.hex))) best = { action: strikeAction(choice), score, targetId: choice.targetId, hex: direction };
  }
  return best;
}

/** The hexes on which the unit would stand on one line with another stack of its side before an enemy with a breath left. */
export function sharedLines(state: GameState, b: BattleState, unit: BattleUnit): ReadonlySet<number> {
  const hexes = new Set<number>();
  const field = { ...b, units: b.units.filter((u) => u.id !== unit.id) };
  for (const e of field.units) {
    if (e.side === unit.side || e.count <= 0 || breathsLeft(e) <= 0) continue;
    for (const direction of BREATH_DIRECTIONS) {
      const line = breathLine(state, field, e, direction);
      if (stacksOnLine(field, e, line).some((u) => u.side === unit.side)) for (const i of line) hexes.add(i);
    }
  }
  return hexes;
}

/** 1 for a place of the unit (its head) on one of the shared lines, 0 for every other: of places equal otherwise the lesser one is taken. */
export const linedUp = (b: BattleState, unit: BattleUnit, head: Hex, shared: ReadonlySet<number>): number =>
  shared.size > 0 && hexesAt(unit.size, unit.facing, head).some((h) => shared.has(hexIndex(b, h.x, h.y))) ? 1 : 0;
