// The adventure AI's town decisions, town by town in id order: build the next building of AI_BUILD_ORDER or the upgrade a
// stack needs, advance and replenish stacks, recruit from the highest tier down, hand stacks to the heroes in the town, buy
// a spell book, hire a hero.
// Each command is checked with the pure queries the rules use (canBuild, the stock and the army's room, the
// tavern's place), and every payment keeps AI_GOLD_RESERVE gold. docs/mechanics/adventure-ai.md
import type { Command, TownObject } from "../core";
import { CREATURES, TOWN_BUILDINGS, dwellingStage, freshStack, type BuildingDef } from "../content";
import { AI_BUILD_ORDER, AI_GOLD_RESERVE, SPELL_BOOK_PRICE, TAVERN_SLOTS, type AiBuildStep } from "../config";
import { turnDays } from "../adventure";
import { armyStrength } from "../hero";
import { hasSpellBook } from "../magic";
import { canBuild, garrisonHero, garrisonRow, hasMageGuild, heroesOnMap, hirePrice, hireRefusal, isGarrisonHero, visitingHero } from "../town";
import { aiAffordableCount, aiCanPay, aiHireable, aiOwnTowns, aiPick, type AiContext } from "./goals";
import { aiAdvanceCommand, aiGrowthSavings, aiHandOverCommand, aiReplenishCommand } from "./growth";
import { aiGrowthRegion } from "./growthRegion";
import { heroesInTown } from "./armies";
import { aiHeroesInSight } from "./regions";
import { aiPlaceFor, aiTakesRecruits } from "./stacks";
import { aiDwellingFirst, aiMayBuild, aiNeededUpgrades, aiOpenSteps } from "./upgrades";

/** Whether the tree row is what the build step names (its kind, and its level, tier and stage when given). */
function matches(step: AiBuildStep, def: BuildingDef): boolean {
  return (
    def.kind === step.kind &&
    (step.level === undefined || def.level === step.level) &&
    (step.tier === undefined || def.tier === step.tier) &&
    (step.stage === undefined || dwellingStage(def) === step.stage)
  );
}

/** The dwellings of the creature levels and the buildings of income: they go before an upgrade a stack needs. */
const EARLY: readonly AiBuildStep["kind"][] = ["dwelling", "hall", "silo"];

/**
 * The building to order in the town today: on a building day of the difficulty (days 0, k, 2k, … for
 * buildEveryDays k; in the regions mode when one of the turn's days is such a day), the first row of AI_BUILD_ORDER that canBuild allows and the player can pay keeping the reserve;
 * dwellings above the difficulty's cap (aiMayBuild) are skipped. While a stack needs an upgrade of a dwelling
 * (aiNeededUpgrades), the dwellings and the buildings of income of the list come first, then the upgrade or what it still
 * requires, unless a new dwelling is in sight (aiDwellingFirst), then the rest with the gold not kept for growth.
 */
function buildCommand(ctx: AiContext, town: TownObject): Command | null {
  const { state, level } = ctx;
  const nextBuildingDay = Math.ceil(state.day / level.buildEveryDays) * level.buildEveryDays;
  if (town.builtToday || nextBuildingDay >= state.day + turnDays(state)) return null;
  const tree = TOWN_BUILDINGS[town.faction] ?? {};
  const payable = (id: string, kept = 0) => aiMayBuild(ctx, tree[id]) && canBuild(state, town.id, id) === "ok" && aiCanPay(ctx, tree[id].cost, kept);
  /** The first row of the list among those that are, or are not, the early ones. */
  const listed = (early: boolean | null) => {
    for (const step of AI_BUILD_ORDER) {
      const isEarly = EARLY.includes(step.kind);
      if (early !== null && early !== isEarly) continue;
      const id = Object.keys(tree).find((b) => matches(step, tree[b]) && payable(b, isEarly ? 0 : aiGrowthSavings(ctx)));
      if (id !== undefined) return id;
    }
    return undefined;
  };
  const needed = aiNeededUpgrades(ctx, town);
  const upgrade = () => (aiDwellingFirst(ctx, town) ? undefined : needed.flatMap((id) => aiOpenSteps(town, id)).find((id) => payable(id)));
  const building = needed.length === 0 ? listed(null) : (listed(true) ?? upgrade() ?? listed(false));
  return building === undefined ? null : { type: "build", townId: town.id, building };
}

/**
 * Recruiting, from the highest tier down: the tier's base creature, as many as the stock and the gold beside the reserve
 * and what is kept for growth allow, into the visiting hero's army when it takes recruits (aiTakesRecruits), else the garrison.
 * Where the first stack of the kind may not take them in either, they get a place named: another stack of the kind or a free
 * slot (aiPlaceFor), the hero's before the garrison's. Without one they stay in the town.
 */
function recruitCommand(ctx: AiContext, town: TownObject): Command | null {
  const visitor = visitingHero(ctx.state, town);
  const armies = [...(visitor ? [{ to: "visiting" as const, army: visitor.army }] : []), { to: "garrison" as const, army: garrisonRow(ctx.state, town) }];
  for (const { creature, stock } of aiHireable(town)) {
    const count = aiAffordableCount(ctx, CREATURES[creature].cost, stock, aiGrowthSavings(ctx));
    if (count < 1) continue;
    const hire = { type: "recruit", townId: town.id, creature, count } as const;
    const takes = armies.find(({ army }) => aiTakesRecruits(army, creature));
    if (takes) return { ...hire, to: takes.to };
    for (const { to, army } of armies) {
      const toSlot = aiPlaceFor(army, freshStack(creature, 1));
      if (toSlot !== null) return { ...hire, to, toSlot };
    }
  }
  return null;
}

/** A spell book for the town's visiting or garrison hero without one, in a guild town, keeping the reserve. */
function spellBookCommand(ctx: AiContext, town: TownObject): Command | null {
  if (!hasMageGuild(ctx.state, town.id) || !aiCanPay(ctx, { gold: SPELL_BOOK_PRICE })) return null;
  for (const hero of [visitingHero(ctx.state, town), garrisonHero(ctx.state, town)]) {
    if (hero && !hasSpellBook(hero)) return { type: "buySpellBook", townId: town.id, heroId: hero.id };
  }
  return null;
}

/**
 * Hiring a hero in the town's tavern where the rule allows it (hireRefusal): the player below the difficulty's
 * maxHeroes on the map, all players together below mapHeroLimit (in the regions mode: those it sees), and AI_GOLD_RESERVE gold left after the payment.
 * A hero that costs nothing first, at any gold; then the place whose hero comes with the stronger army (a saved
 * hero's army; a new hero's is drawn at hire), a tie by the seeded draw.
 */
function hireCommand(ctx: AiContext, town: TownObject): Command | null {
  const { state, player, level } = ctx;
  if (heroesOnMap(state, ctx.playerId) >= level.maxHeroes) return null;
  const onMap = state.lands ? aiHeroesInSight(ctx) : state.heroes.filter((h) => !isGarrisonHero(state, h.id)).length;
  if (onMap >= level.mapHeroLimit) return null;
  const places: { slot: 0 | 1; value: number }[] = [];
  for (let slot = 0; slot < TAVERN_SLOTS; slot++) {
    if (hireRefusal(state, town.id, slot) !== null) continue;
    const price = hirePrice(player, slot);
    if (price > 0 && player.resources.gold < price + AI_GOLD_RESERVE + aiGrowthSavings(ctx)) continue;
    const saved = state.heroPool.find((e) => e.defId === player.tavern[slot])?.saved;
    places.push({ slot: slot as 0 | 1, value: price === 0 ? Infinity : saved ? armyStrength(state, saved.army, null) : 0 });
  }
  if (places.length === 0) return null;
  const best = Math.max(...places.map((p) => p.value));
  return { type: "hireHero", townId: town.id, slot: aiPick(ctx, places.filter((p) => p.value === best)).slot };
}

/** Second concern: each own town in id order — build, advance and replenish stacks, recruit, hand stacks to its heroes, a spell book, hire. */
export function aiTownCommand(ctx: AiContext): Command | null {
  for (const town of aiOwnTowns(ctx)) {
    const cmd =
      buildCommand(ctx, town) ??
      aiAdvanceCommand(ctx, town) ??
      aiReplenishCommand(ctx, town) ??
      recruitCommand(ctx, town) ??
      aiHandOverCommand(ctx, town, heroesInTown(ctx, town).some((hero) => aiGrowthRegion(ctx, hero) !== null)) ??
      spellBookCommand(ctx, town) ??
      hireCommand(ctx, town);
    if (cmd) return cmd;
  }
  return null;
}
