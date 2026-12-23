// The heroes and the garrison of a town, as the kingdom overview's «Города» tab shows them.
import { garrisonHero, garrisonRow, visitingHero, type ArmySlot, type GameState, type Hero, type TownObject } from "../game";

export interface TownPeople {
  garrison: ArmySlot[];
  garrisonHero: Hero | null;
  visitingHero: Hero | null;
}

export function townPeople(state: GameState, town: TownObject): TownPeople {
  return { garrison: garrisonRow(state, town), garrisonHero: garrisonHero(state, town) ?? null, visitingHero: visitingHero(state, town) ?? null };
}
