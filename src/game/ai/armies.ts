// The armies of a computer player: those in a town, by the strength of the heroes that lead them, and all of them. Pure.
// docs/mechanics/adventure-ai.md#growth-of-stacks
import type { ArmyRef, ArmySlot, Hero, TownObject } from "../core";
import { stackAiValue } from "../content";
import { garrisonHero, visitingHero } from "../town";
import { aiHeroStrength, aiOwnTowns, cached, type AiContext } from "./goals";

/** What the whole stack is worth. */
export const worth = (stack: ArmySlot): number => stack.count * stackAiValue(stack.creature, stack.path);

/** An army of the player with the hero that leads it, and whether its stacks may be split. */
export interface OwnArmy {
  ref: ArmyRef;
  army: readonly ArmySlot[];
  hero: Hero | null;
  splits: boolean;
}

export const heroArmy = (hero: Hero): OwnArmy => ({ ref: { kind: "hero", heroId: hero.id }, army: hero.army, hero, splits: true });
/** The garrison of the town; while a hero leads it, what did not find room with that hero, which is not split. */
export const garrisonArmy = (town: TownObject): OwnArmy => ({ ref: { kind: "garrison", townId: town.id }, army: town.garrison, hero: null, splits: town.garrisonHeroId === null });

/** The heroes in the town, the strongest first, when equal the higher level. */
export function heroesInTown(ctx: AiContext, town: TownObject): Hero[] {
  return [visitingHero(ctx.state, town), garrisonHero(ctx.state, town)]
    .filter((h): h is Hero => h !== undefined)
    .sort((a, b) => aiHeroStrength(ctx, b) - aiHeroStrength(ctx, a) || b.level - a.level || a.id - b.id);
}

export const armiesInTown = (ctx: AiContext, town: TownObject): OwnArmy[] => [...heroesInTown(ctx, town).map(heroArmy), garrisonArmy(town)];

/** Every army of the player: its heroes' and the garrisons. */
export function ownArmies(ctx: AiContext): OwnArmy[] {
  return cached(ctx, "armies", () => [...ctx.state.heroes.filter((h) => h.owner === ctx.playerId).map(heroArmy), ...aiOwnTowns(ctx).map(garrisonArmy)]);
}
