// Raising the fallen as a card of the creature's list under «Колдовать»: it is no spell (it has no school, circle or
// mana and a supply of its own), so what the book and the aiming ask about a spell is answered for it here.
// docs/mechanics/creature-abilities.md
import { abilityParam, occupiedHexes, reviveGain, reviveTargetAt, reviveTargets, revivesLeft, stackDef, type BattleState, type BattleUnit, type GameState, type Hex } from "../../game";
import { creatureName, t } from "../../i18n";

/** The id of the card, where the others have the id of their spell. */
export const REVIVE = "reviveAlly";

/** Has the stack the ability, used up or not? */
export function canRaise(unit: Pick<BattleUnit, "creature" | "path">): boolean {
  const def = stackDef(unit.creature, unit.path);
  return !!def && abilityParam(def, REVIVE, "hpPerCreature") !== undefined && abilityParam(def, REVIVE, "into") === undefined;
}

/** What the card tells: the health it gives back and how many times it is left. */
export function reviveSummary(unit: BattleUnit): string {
  const per = Number(abilityParam(stackDef(unit.creature, unit.path)!, REVIVE, "hpPerCreature") ?? 0);
  return t.magic.revive.summary(per * unit.count, revivesLeft(unit));
}

/** Why the card cannot be used now, or null. */
export function reviveRefusal(state: GameState, battle: BattleState, unit: BattleUnit): string | null {
  if (revivesLeft(unit) <= 0) return t.magic.reason.noUses;
  return reviveTargets(state, battle, unit).length === 0 ? t.magic.revive.noOne : null;
}

/** Every hex of a stack that can be raised or given health. */
export const reviveHexes = (state: GameState, battle: BattleState, unit: BattleUnit): Hex[] => reviveTargets(state, battle, unit).flatMap(occupiedHexes);

/** What a tap at the hex aims at: the stack and the line about it; null where nobody can be raised. */
export function reviveAim(state: GameState, battle: BattleState, unit: BattleUnit, hex: Hex): { target: number; line: string } | null {
  const target = reviveTargetAt(state, battle, unit, hex);
  if (!target) return null;
  const { hp, count } = reviveGain(state, battle, unit, target);
  return { target: target.id, line: t.magic.revive.gain(creatureName(target.creature), hp, count) };
}
