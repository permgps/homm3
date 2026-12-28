// Which variant of an upgrade the computer player hires: the stronger one, unless another brings a kind of role
// its army has too little of. Roles are read from the abilities of the library, never from a creature.
// docs/mechanics/upgrade-variants.md#formula
import type { ArmySlot, GameState, Hero, TownObject } from "../core";
import { CREATURES, abilityParam, hasAbility, stackDef, type CreatureDef } from "../content";
import { AI_LACKING_ROLE_FACTOR, AI_ROLE_MIN_SHARE } from "../config";
import { garrisonRow } from "../town";

/** The kinds of role, each with the abilities that make a creature one. */
const ROLES: readonly ((def: CreatureDef) => boolean)[] = [
  // Shooter.
  (def) => hasAbility(def, "shooter"),
  // Support: it makes its own side better or whole.
  (def) =>
    abilityParam(def, "moraleAura", "side") === "own" ||
    abilityParam(def, "luckAura", "side") === "own" ||
    hasAbility(def, "magicResistanceAura") ||
    hasAbility(def, "reviveAlly") ||
    abilityParam(def, "spellcaster", "target") === "ally",
  // Holding: it strikes back more than once a round.
  (def) => {
    const count = abilityParam(def, "retaliations", "count");
    return count === "unlimited" || (typeof count === "number" && count >= 2);
  },
];

/** The army a town's recruits join, row by row: its garrison and the stacks of the hero visiting it (or about to). */
export type TownArmy = readonly (readonly ArmySlot[])[];

export function aiTownArmy(state: GameState, town: TownObject, visitor: Hero | undefined): TownArmy {
  const garrison = garrisonRow(state, town);
  return visitor && visitor.army !== garrison ? [garrison, visitor.army] : [garrison];
}

/** Whether stacks with the role make up less than AI_ROLE_MIN_SHARE of the army's AI value; an empty army lacks nothing. */
function lacks(army: TownArmy, role: (def: CreatureDef) => boolean): boolean {
  let all = 0;
  let own = 0;
  for (const s of army.flat()) {
    const def = stackDef(s.creature, s.path);
    if (!def) continue;
    all += s.count * def.aiValue;
    if (role(def)) own += s.count * def.aiValue;
  }
  return own < all * AI_ROLE_MIN_SHARE;
}

/**
 * The creatures of one tier's upgrade from the best for this army to the worst: by AI value, times
 * AI_LACKING_ROLE_FACTOR (once) for one that brings a role the army lacks; equals keep the order of the faction's
 * table. Pure.
 */
export function aiRankVariants(army: TownArmy, creatures: readonly string[]): string[] {
  const lacking = ROLES.filter((role) => lacks(army, role));
  const worth = (id: string) => CREATURES[id].aiValue * (lacking.some((role) => role(CREATURES[id])) ? AI_LACKING_ROLE_FACTOR : 1);
  return [...creatures].sort((a, b) => worth(b) - worth(a));
}
