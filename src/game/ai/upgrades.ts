// Which upgrade of a dwelling a computer player needs for its stacks, when it can stand, and what goes before it. The order
// of building is in ./town. Pure. docs/mechanics/adventure-ai.md#building
import type { Hero, Point, Resources, TownObject } from "../core";
import { CREATURES, RESOURCE_IDS, TOWN_BUILDINGS, dwellingId, dwellingStage, nextStage, stackReady, type BuildingDef } from "../content";
import { AI_DWELLING_INCOME_DAYS, AI_LEAVE_DAYS, DAYS_PER_WEEK } from "../config";
import { aiIncome, calendar, dailyIncome, regionMines, turnDays, weeklyIncome } from "../adventure";
import { regionOfHero } from "../lands";
import { buildingDef, isGarrisonHero } from "../town";
import { ownArmies, worth, type OwnArmy } from "./armies";
import { aiCanPay, aiLeftOpen, aiOwnTowns, aiSpendable, aiWalkTo, cached, type AiContext } from "./goals";
import { aiMayGo, aiRegionLeftOpen } from "./regions";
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

const at = (a: Point | undefined, b: Point): boolean => !!a && a.x === b.x && a.y === b.y;
const goesTo = (hero: Hero, town: TownObject): boolean => at(hero.path[hero.path.length - 1], town);

/** The town in which the army is, else the one to which its hero is on its way. */
function townOf({ ref, hero }: OwnArmy, towns: readonly TownObject[]): TownObject | undefined {
  if (!hero) return towns.find((t) => ref.kind === "garrison" && t.id === ref.townId);
  return towns.find((t) => t.garrisonHeroId === hero.id) ?? towns.find((t) => at(hero, t)) ?? towns.find((t) => goesTo(hero, t));
}

/**
 * In the regions mode: the slot of the least stack that the hero at the gates can leave as the garrison of a region where
 * nobody else stays, so that the region is not without defence; never one close to its next stage. Null when there is none.
 */
export function aiGuardFor(ctx: AiContext, hero: Hero, here: TownObject): number | null {
  if (here.visitingHeroId !== hero.id || here.garrisonHeroId !== null || here.garrison.length > 0 || hero.army.length < 2) return null;
  const slots = hero.army.map((_, slot) => slot).filter((slot) => !aiClose(hero.army[slot]) && !aiRegionLeftOpen(ctx, here.id, hero, hero.army[slot]));
  return slots.sort((a, b) => worth(hero.army[a]) - worth(hero.army[b]) || a - b)[0] ?? null;
}

/** Whether the hero may leave the own town or region it is in for a stage: that is not without defence then, or the hero can leave a garrison. */
export function aiMayLeave(ctx: AiContext, hero: Hero, here: TownObject): boolean {
  if (!ctx.state.lands) return !aiLeftOpen(ctx, here, AI_LEAVE_DAYS);
  return !aiRegionLeftOpen(ctx, here.id, hero) || aiGuardFor(ctx, hero, here) !== null;
}

/**
 * Whether the hero is in the own town or can go there now. For a stage it does not leave a town without defence (aiMayLeave);
 * with `ready` false, for a stack that is only close to one, that is not asked: until then the hero goes about its business.
 */
function reaches(ctx: AiContext, hero: Hero, town: TownObject, ready = true): boolean {
  return cached(ctx, `reaches:${hero.id}:${town.id}:${ready}`, () => {
    const { state } = ctx;
    const here = state.lands ? regionOfHero(state, hero.id) : aiOwnTowns(ctx).find((t) => t.garrisonHeroId === hero.id || at(hero, t));
    if (here?.id === town.id) return true;
    if (ready && here && !aiMayLeave(ctx, hero, here)) return false;
    return state.lands ? aiMayGo(ctx, hero, town) : !isGarrisonHero(state, hero.id) && aiWalkTo(ctx, hero, town) !== null;
  });
}

/** The own towns of the faction that have the building. */
const standsIn = (ctx: AiContext, faction: string, id: string): TownObject[] => aiOwnTowns(ctx).filter((t) => t.faction === faction && t.built.includes(id));

/**
 * Whether the town may build the upgrade for a stack of the hero, one that is `ready` or only close: no own town the hero can get to has it. It is cheaper
 * to go there than to build a second one; a hero on its way to this town for a ready stack keeps to it.
 */
export function aiBuildsFor(ctx: AiContext, hero: Hero, town: TownObject, id: string, ready = true): boolean {
  const stands = standsIn(ctx, town.faction, id);
  return stands.length === 0 || (ready && goesTo(hero, town)) || !stands.some((t) => reaches(ctx, hero, t, ready));
}

/**
 * The upgrades the town should build for the player's stacks close to their next stage, those of the dearest stack first.
 * The first of a kind serves every army that is in no other town. A second one is built for the stacks of the town's garrison
 * and for a hero that can get to this town and to none that has it.
 */
export function aiNeededUpgrades(ctx: AiContext, town: TownObject): string[] {
  const towns = aiOwnTowns(ctx).filter((t) => t.faction === town.faction);
  const need = new Map<string, number>();
  for (const own of ownArmies(ctx)) {
    const { hero } = own;
    const goes = townOf(own, towns);
    if (goes && goes !== town) continue;
    for (const stack of own.army) {
      const def = CREATURES[stack.creature];
      if (def?.faction !== town.faction || !aiClose(stack)) continue;
      const id = dwellingId(def.tier, nextStage(stack.creature)!);
      if (town.built.includes(id)) continue;
      const ready = stackReady(stack);
      const second = standsIn(ctx, town.faction, id).length > 0;
      if (second && (hero ? !aiBuildsFor(ctx, hero, town, id, ready) || !(goes || reaches(ctx, hero, town, ready)) : !goes)) continue;
      need.set(id, Math.max(need.get(id) ?? 0, worth(stack)));
    }
  }
  return [...need].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/**
 * Where the army is to find the upgrade: a town it can get to has it (`stands`), or it is still to be built in one of `towns`.
 * As long as no own town has it, any town of the faction may be the one. Neither when the only ones that have it are out of
 * reach and no other can be reached.
 */
export function aiUpgradePlace(ctx: AiContext, own: OwnArmy, faction: string, id: string): { stands: boolean; towns: TownObject[] } {
  const all = aiOwnTowns(ctx).filter((t) => t.faction === faction);
  const { hero } = own;
  if (!hero) {
    const home = townOf(own, all);
    return { stands: !!home?.built.includes(id), towns: home ? [home] : [] };
  }
  const stands = standsIn(ctx, faction, id);
  if (stands.length === 0) return { stands: false, towns: all };
  const lacking = all.filter((t) => !t.built.includes(id));
  const begun = lacking.filter((t) => goesTo(hero, t));
  if (begun.length > 0) return { stands: false, towns: begun };
  if (stands.some((t) => reaches(ctx, hero, t))) return { stands: true, towns: [] };
  return { stands: false, towns: lacking.filter((t) => reaches(ctx, hero, t)) };
}

/** What has to be built for the building, itself included, that can be ordered as the requirements stand: the nearest things first. */
export function aiOpenSteps(town: TownObject, id: string): string[] {
  const def = TOWN_BUILDINGS[town.faction]?.[id];
  if (!def || town.built.includes(id)) return [];
  const missing = def.requires.filter((r) => !town.built.includes(r));
  return missing.length === 0 ? [id] : [...new Set(missing.flatMap((r) => aiOpenSteps(town, r)))];
}

/** Whether the upgrade can stand in the town within `days` days: a building day comes, its requirements are met, it is paid now and no dwelling goes before it. Whether it is wanted there: aiBuildsFor. */
export function aiUpgradeBy(ctx: AiContext, town: TownObject, id: string, days: number): boolean {
  const def = TOWN_BUILDINGS[town.faction]?.[id];
  const { state, level } = ctx;
  if (!def?.tier || !aiMayBuild(ctx, def) || !def.requires.every((r) => town.built.includes(r)) || !aiCanPay(ctx, def.cost) || aiDwellingFirst(ctx, town)) return false;
  for (let d = town.builtToday ? 1 : 0; d <= days; d++) if ((state.day + d) % level.buildEveryDays === 0) return true;
  return false;
}
