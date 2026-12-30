// The way of a hero to an own region where one of its stacks can advance, in the regions mode; the open map has its own
// (./growthWalk). Pure. docs/mechanics/adventure-ai.md#growth-of-stacks
import type { Hero, TownObject } from "../core";
import { stackReady } from "../content";
import { regionOfHero } from "../lands";
import { aiOwnTowns, cached, type AiContext } from "./goals";
import { aiAdvanceAt } from "./growth";
import { aiMayGo } from "./regions";
import { aiMayLeave } from "./upgrades";

/**
 * The first own region in id order in which a stack of the hero can advance when it goes there now; the towns have done their
 * business, so what can be built stands or can be ordered. Null too when the hero would leave its region without defence and
 * has no stack to leave behind. Always null on the open map.
 */
export function aiGrowthRegion(ctx: AiContext, hero: Hero): TownObject | null {
  if (!ctx.state.lands) return null;
  return cached(ctx, `growthRegion:${hero.id}`, () => {
    const here = regionOfHero(ctx.state, hero.id);
    if (!here || !hero.army.some(stackReady) || !aiMayLeave(ctx, hero, here)) return null;
    return aiOwnTowns(ctx).find((t) => aiMayGo(ctx, hero, t) && aiAdvanceAt(ctx, hero, t, 0) !== null) ?? null;
  });
}
