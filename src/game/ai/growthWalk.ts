// The way of a hero to a town where one of its stacks can advance, on the open map; the regions mode has its own (./growthRegion).
// Pure; the route is part of the state, so nothing else has to be kept for a save.
// docs/mechanics/adventure-ai.md#growth-of-stacks
import type { Hero, TownObject } from "../core";
import { stackReady } from "../content";
import { AI_MAX_GOAL_DAYS } from "../config";
import { aiChooseGoal, aiHeroGoals, aiOwnTowns, aiRouteFits, aiWalkTo, type AiChoice, type AiContext, type AiGoal } from "./goals";
import { aiAdvanceAt } from "./growth";
import { aiMayLeave } from "./upgrades";

const at = (a: { x: number; y: number } | undefined, b: { x: number; y: number }): boolean => !!a && a.x === b.x && a.y === b.y;

/** The captures that come before the way to a town: a town this turn or the next, a mine this turn, by the route the hero would walk. */
function capture(ctx: AiContext, hero: Hero): AiChoice | null {
  const daysOf = (g: AiGoal) => (g.kind === "captureTown" ? 1 : g.kind === "captureMine" ? 0 : -1);
  const near = aiHeroGoals(ctx, hero).filter((g) => g.days <= daysOf(g));
  // One already begun is kept to, by the route planned: its points only become fewer with every step.
  const begun = near.find((g) => at(hero.path[hero.path.length - 1], g.tile));
  if (begun && aiRouteFits(ctx, hero, hero.path, daysOf(begun))) return { goal: begun, path: hero.path };
  const [town, mine] = [1, 0].map((days) => aiChooseGoal(ctx, hero, near.filter((g) => daysOf(g) === days), days));
  return town && mine ? (mine.goal.score > town.goal.score ? mine : town) : (town ?? mine);
}

/** The towns in which a stack of the hero can advance when it gets there, as goals; the one its route leads to alone while it is among them. */
function townGoals(ctx: AiContext, hero: Hero): AiGoal[] {
  const goals = aiOwnTowns(ctx).flatMap((town): AiGoal[] => {
    if (at(hero, town)) return [];
    const begun = at(hero.path[hero.path.length - 1], town);
    const way = aiWalkTo(ctx, hero, town);
    if (!way || !aiAdvanceAt(ctx, hero, town, way.days, begun)) return [];
    return [{ kind: "advanceInTown", tile: { x: town.x, y: town.y }, ...way, score: -way.days }];
  });
  const begun = goals.filter((g) => at(hero.path[hero.path.length - 1], g.tile));
  return begun.length > 0 ? begun : goals;
}

/**
 * Where a hero with a ready stack goes before any ordinary goal: to a town where it can advance, or to a capture that would
 * be dropped by that; "stay" while it waits in such a town for the building day. Null for the ordinary goals: no stack is
 * ready or can advance anywhere, an own town in its reach is under threat, or the town it stands in would be left open.
 */
export function aiGrowthWalk(ctx: AiContext, hero: Hero): AiChoice | "stay" | null {
  if (!hero.army.some(stackReady) || aiHeroGoals(ctx, hero).some((g) => g.kind === "defendTown")) return null;
  const here: TownObject | undefined = aiOwnTowns(ctx).find((t) => at(hero, t));
  const waits = here !== undefined && aiAdvanceAt(ctx, hero, here, ctx.level.buildEveryDays) !== null;
  if (!waits && here && !aiMayLeave(ctx, hero, here)) return null;
  const towns = waits ? [] : townGoals(ctx, hero);
  if (!waits && towns.length === 0) return null;
  return capture(ctx, hero) ?? (waits ? "stay" : aiChooseGoal(ctx, hero, towns, AI_MAX_GOAL_DAYS));
}
