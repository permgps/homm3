// Which upgrade of a dwelling a computer player needs for its stacks, when it can stand, and what goes before it. The order
// of building is in ./town. Pure. docs/mechanics/adventure-ai.md#building
import type { Resources, Tier, TownObject } from "../core";
import { CREATURES, RESOURCE_IDS, TOWN_BUILDINGS, dwellingId, dwellingStage, nextStage, type BuildingDef } from "../content";
import { AI_DWELLING_INCOME_DAYS, DAYS_PER_WEEK } from "../config";
import { aiIncome, calendar, dailyIncome, regionMines, turnDays, weeklyIncome } from "../adventure";
import { buildingDef, hasStageUpgrade } from "../town";
import { ownArmies, worth, type OwnArmy } from "./armies";
import { aiCanPay, aiOwnTowns, aiSpendable, cached, type AiContext } from "./goals";
import { aiClose } from "./stacks";

/** What the player receives in the next `days` days, at its difficulty. */
export function incomeWithin(ctx: AiContext, days: number): Resources {
  return cached(ctx, `income:${days}`, () => {
    const { state, playerId } = ctx;
    const daily = dailyIncome(state, playerId);
    const sum = { ...daily };
    for (const r of RESOURCE_IDS) sum[r] = 0;
    for (let day = state.day + 1; day <= state.day + days; day++) {
      const paid = { ...daily };
      if (day % DAYS_PER_WEEK === 0) for (const weekly of [weeklyIncome(state, playerId), regionMines(state, playerId)]) for (const r of RESOURCE_IDS) paid[r] += weekly[r];
      const got = aiIncome(paid, state.session.difficulty, calendar(day).dayOfWeek);
      for (const r of RESOURCE_IDS) sum[r] += got[r];
    }
    return sum;
  });
}

/** The best basic dwelling tier any human player has built in a town the player sees (0 when none). */
function humanDwellingTier(ctx: AiContext): number {
  let best = 0;
  for (const obj of ctx.state.objects) {
    if (obj.kind !== "town" || obj.owner === null || !ctx.visible.has(obj.id) || !ctx.state.players.find((p) => p.id === obj.owner)?.isHuman) continue;
    for (const id of obj.built) {
      const def = buildingDef(obj, id);
      if (def?.kind === "dwelling" && dwellingStage(def) === 0 && def.tier) best = Math.max(best, def.tier);
    }
  }
  return best;
}

/** Whether the difficulty lets the player build it: no dwelling, nor its upgrade, above topDwellingTier or, when capped, above the best human dwelling. */
export function aiMayBuild(ctx: AiContext, def: BuildingDef): boolean {
  if (def.kind !== "dwelling") return true;
  const cap = ctx.level.dwellingsCappedByHuman ? cached(ctx, "humanTier", () => humanDwellingTier(ctx)) : Infinity;
  return (def.tier ?? 0) <= Math.min(ctx.level.topDwellingTier, cap);
}

/**
 * Whether a dwelling of a new creature level goes before every upgrade in the town: its requirements are met and it can be
 * paid now or within AI_DWELLING_INCOME_DAYS days of income (in the regions mode: with the income of the coming turn).
 */
export function aiDwellingFirst(ctx: AiContext, town: TownObject): boolean {
  return cached(ctx, `dwellingFirst:${town.id}`, () => {
    const have = aiSpendable(ctx);
    const income = incomeWithin(ctx, ctx.state.lands ? turnDays(ctx.state) : AI_DWELLING_INCOME_DAYS);
    return Object.entries(TOWN_BUILDINGS[town.faction] ?? {}).some(
      ([id, def]) =>
        def.kind === "dwelling" && dwellingStage(def) === 0 && aiMayBuild(ctx, def) && !town.built.includes(id) && def.requires.every((r) => town.built.includes(r)) && RESOURCE_IDS.every((r) => have[r] + income[r] >= (def.cost[r] ?? 0)),
    );
  });
}

/** The town in which the hero that leads the army is, else the one to which it is on its way. */
function headsFor({ hero }: OwnArmy, towns: readonly TownObject[]): TownObject | undefined {
  if (!hero) return undefined;
  const at = (p: { x: number; y: number } | undefined) => p && towns.find((t) => t.x === p.x && t.y === p.y);
  return towns.find((t) => t.garrisonHeroId === hero.id) ?? at(hero) ?? at(hero.path[hero.path.length - 1]);
}

/** Whether an own town of the faction has the building of the stage of the creature level. */
const standsSomewhere = (ctx: AiContext, faction: string, tier: Tier, stage: number): boolean => aiOwnTowns(ctx).some((t) => t.faction === faction && hasStageUpgrade(t, tier, stage));

/**
 * The upgrades the town should build for the player's stacks close to their next stage, those of the dearest stack first.
 * None that another own town of the faction has, or that a hero with such a stack is to find in another one.
 */
export function aiNeededUpgrades(ctx: AiContext, town: TownObject): string[] {
  const towns = aiOwnTowns(ctx).filter((t) => t.faction === town.faction);
  const need = new Map<string, number>();
  for (const own of ownArmies(ctx)) {
    const goes = headsFor(own, towns);
    if (goes && goes !== town) continue;
    for (const stack of own.army) {
      const def = CREATURES[stack.creature];
      if (def?.faction !== town.faction || !aiClose(stack)) continue;
      const stage = nextStage(stack.creature)!;
      if (standsSomewhere(ctx, town.faction, def.tier, stage)) continue;
      const id = dwellingId(def.tier, stage);
      need.set(id, Math.max(need.get(id) ?? 0, worth(stack)));
    }
  }
  return [...need].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** What has to be built for the building, itself included, that can be ordered as the requirements stand: the nearest things first. */
export function aiOpenSteps(town: TownObject, id: string): string[] {
  const def = TOWN_BUILDINGS[town.faction]?.[id];
  if (!def || town.built.includes(id)) return [];
  const missing = def.requires.filter((r) => !town.built.includes(r));
  return missing.length === 0 ? [id] : [...new Set(missing.flatMap((r) => aiOpenSteps(town, r)))];
}

/** Whether the upgrade can stand in the town within `days` days: a building day comes, its requirements are met, it is paid now, no dwelling goes before it and no other own town has it (then this one does not build it: aiNeededUpgrades). */
export function aiUpgradeBy(ctx: AiContext, town: TownObject, id: string, days: number): boolean {
  const def = TOWN_BUILDINGS[town.faction]?.[id];
  const { state, level } = ctx;
  if (!def?.tier || !aiMayBuild(ctx, def) || standsSomewhere(ctx, town.faction, def.tier, dwellingStage(def)) || !def.requires.every((r) => town.built.includes(r)) || !aiCanPay(ctx, def.cost) || aiDwellingFirst(ctx, town)) return false;
  for (let d = town.builtToday ? 1 : 0; d <= days; d++) if ((state.day + d) % level.buildEveryDays === 0) return true;
  return false;
}
