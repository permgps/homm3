// The heroes and the garrison of a town, and who defends it when it is
// attacked. docs/mechanics/garrison.md#what-we-adopt
import { MAX_ARMY_SLOTS, type ArmySlot, type GameState, type Hero, type TownObject } from "../core";
import { getTown } from "./buildings";

/** The hero standing at the town's entrance (TownObject.visitingHeroId), or undefined. */
export function visitingHero(state: GameState, town: TownObject): Hero | undefined {
  if (town.visitingHeroId === null) return undefined;
  const hero = state.heroes.find((h) => h.id === town.visitingHeroId);
  return hero && hero.x === town.x && hero.y === town.y ? hero : undefined;
}

/** The hero inside the town leading its garrison (TownObject.garrisonHeroId), or undefined. */
export function garrisonHero(state: GameState, town: TownObject): Hero | undefined {
  return town.garrisonHeroId === null ? undefined : state.heroes.find((h) => h.id === town.garrisonHeroId);
}

/** The garrison row: the garrison hero's army when the town has one, else TownObject.garrison. */
export function garrisonRow(state: GameState, town: TownObject): ArmySlot[] {
  return garrisonHero(state, town)?.army ?? town.garrison;
}

/**
 * Who defends the town in the next battle. `heroId` is the defending hero (its
 * own stacks are never in `army`); `army` is a copy of the garrison stacks
 * fighting beside it, in garrison order, or [].
 * - no hero: the garrison alone;
 * - a garrison hero only: that hero, with the rest of the garrison that did not fit into its army beside it, in the places its army leaves;
 * - a visiting hero only: that hero, with the garrison fighting as its own units beside it;
 * - both: the visiting hero alone first (the garrison hero defends the next battle).
 * Pure.
 */
export function townDefenders(state: GameState, townId: number): { heroId: number | null; army: ArmySlot[] } {
  const town = getTown(state, townId);
  if (!town) return { heroId: null, army: [] };
  const visiting = visitingHero(state, town);
  const inside = garrisonHero(state, town);
  const garrison = () => town.garrison.map((s) => ({ ...s }));
  if (visiting) return { heroId: visiting.id, army: inside ? [] : garrison() };
  if (inside) return { heroId: inside.id, army: garrison().slice(0, Math.max(0, MAX_ARMY_SLOTS - inside.army.length)) };
  return { heroId: null, army: garrison() };
}
