// When a hero that should defend an own town goes out instead: for a victory that is sure and of the same day. Only on
// the open map; the regions mode has its own rules (./lands). Pure, and nothing is kept for a save.
// docs/mechanics/adventure-ai.md#leaving-a-town-for-a-victory
import { RESOURCE_IDS } from "../content";
import { GOLD_VALUES } from "../config";
import type { Hero, TownObject } from "../core";
import { townYield } from "../town";
import { aiChooseGoal, aiGuardedTown, aiHeroGoals, aiOwnTowns, aiRouteFits, aiThreats, type AiChoice, type AiContext, type AiGoal } from "./goals";

const at = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => a.x === b.x && a.y === b.y;

/** The gold value of what the town gives a day. */
function townWorth(ctx: AiContext, town: TownObject): number {
  const income = townYield(ctx.state, town.id);
  return RESOURCE_IDS.reduce((sum, r) => sum + income[r] * GOLD_VALUES.resource[r], 0);
}

/** The threatened own towns the hero holds or would go back to today. */
function townsAtStake(ctx: AiContext, hero: Hero): TownObject[] {
  const guarded = aiGuardedTown(ctx, hero);
  if (guarded) return [guarded];
  if (!aiOwnTowns(ctx).some((town) => aiThreats(ctx, town).length > 0)) return [];
  const today = aiHeroGoals(ctx, hero).filter((g) => g.kind === "defendTown" && g.days === 0);
  return aiOwnTowns(ctx).filter((town) => today.some((g) => at(g.tile, town)));
}

/**
 * Whether the victory is worth the towns left open. A town that only the player to be beaten threatens may be left. One
 * that somebody else can take the same day counts as lost: only a town that gives more than all such towns outweighs it.
 */
function outweighs(ctx: AiContext, goal: AiGoal, stake: readonly TownObject[]): boolean {
  const target = ctx.state.objects.find((o): o is TownObject => o.kind === "town" && at(o, goal.tile));
  const beaten = goal.kind === "attackHero" ? ctx.rivals.find((h) => at(h, goal.tile))?.owner : target?.owner;
  const lost = stake.filter((town) => aiThreats(ctx, town).some((rival) => rival.owner !== beaten));
  if (lost.length === 0) return true;
  return goal.kind === "captureTown" && !!target && townWorth(ctx, target) > lost.reduce((sum, town) => sum + townWorth(ctx, town), 0);
}

/**
 * The victory a hero prefers to the defence of an own town: a rival hero or a town it may attack by the usual measures
 * and reaches with today's points by the route it would walk, worth what is left open. A hero already on its way to such
 * a victory keeps to it, so it does not turn between two of them or between the victory and its town. Null when no town of its is at stake or
 * there is no such victory.
 */
export function aiSally(ctx: AiContext, hero: Hero): AiChoice | null {
  const stake = townsAtStake(ctx, hero);
  if (stake.length === 0) return null;
  const sure = aiHeroGoals(ctx, hero).filter((g) => (g.kind === "captureTown" || g.kind === "attackHero") && g.days === 0);
  const end = hero.path[hero.path.length - 1];
  const begun = end && sure.find((g) => at(g.tile, end));
  // The route already planned is measured, not a new one: its points only become fewer with every step.
  if (begun && aiRouteFits(ctx, hero, hero.path, 0)) return { goal: begun, path: hero.path };
  return aiChooseGoal(ctx, hero, sure.filter((g) => outweighs(ctx, g, stake)), 0);
}
