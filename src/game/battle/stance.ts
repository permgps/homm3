// Where two stacks stand when a melee blow falls. Whoever strikes, is struck or foretells a strike reads the places
// from here, so that the relief under a head is the same for all of them.
// docs/mechanics/two-hex-creatures.md#formula, docs/mechanics/battle-relief.md#edge-cases
import type { BattleUnit, Hex } from "../core";
import { tailHex, unitCentreX2 } from "./hex";

/**
 * The unit turned around when `other` stands behind it (its centre on the side the unit looks away from): the facing
 * flips and a two-hex unit swaps head and tail, keeping its two hexes. The unit itself when it already looks there.
 */
function facing(unit: BattleUnit, other: BattleUnit): BattleUnit {
  const d = unitCentreX2(other) - unitCentreX2(unit);
  if (unit.facing === 1 ? d >= 0 : d <= 0) return unit;
  const head = tailHex(unit) ?? unit;
  return { ...unit, x: head.x, y: head.y, facing: unit.facing === 1 ? 0 : 1 };
}

/** The unit with its head on `at`, looking as before; the unit itself when it stands there. */
export function standingAt(unit: BattleUnit, at: Hex): BattleUnit {
  return at.x === unit.x && at.y === unit.y ? unit : { ...unit, x: at.x, y: at.y };
}

/**
 * Attacker and target of a melee attack made from the hex `from` (the attacker's head) as the blows find them: the
 * attacker after its walk, both turned to each other. Pure; asked again of the result it changes nothing. The other
 * stacks a blow reaches do not turn.
 */
export function strikeStance(attacker: BattleUnit, target: BattleUnit, from: Hex = attacker): { attacker: BattleUnit; target: BattleUnit } {
  const there = standingAt(attacker, from);
  return { attacker: facing(there, target), target: facing(target, there) };
}
