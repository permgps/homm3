// The heroes and the garrison of a town, as the kingdom overview's «Города» tab shows them.
import { garrisonHero, visitingHero, type ArmySlot, type GameState, type Hero, type TownObject } from "../game";

export interface TownPeople {
  /** The stacks that hold the town: those of the hero who leads the garrison, then those that stayed in it. */
  garrison: ArmySlot[];
  garrisonHero: Hero | null;
  visitingHero: Hero | null;
}

export function townPeople(state: GameState, town: TownObject): TownPeople {
  const inside = garrisonHero(state, town) ?? null;
  return { garrison: [...(inside?.army ?? []), ...town.garrison], garrisonHero: inside, visitingHero: visitingHero(state, town) ?? null };
}
