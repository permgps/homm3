// The adventure AI's town decisions, town by town in id order: build the next building of AI_BUILD_ORDER,
// recruit from the highest tier down, hand the garrison to the visiting hero, buy a spell book, hire a hero.
// Each command is checked with the pure queries the rules use (canBuild, the stock and the army's room, the
// tavern's place), and every payment keeps AI_GOLD_RESERVE gold. docs/mechanics/adventure-ai.md
import type { Command, TownObject } from "../core";
import { CREATURES, HEROES, TOWN_BUILDINGS, type BuildingDef } from "../content";
import { AI_BUILD_ORDER, AI_GOLD_RESERVE, HERO_HIRE_COST, MAX_ARMY_SLOTS, MAX_HEROES_PER_PLAYER, SPELL_BOOK_PRICE, TAVERN_SLOTS, type AiBuildStep } from "../config";
import { armyStrength } from "../hero";
import { hasSpellBook } from "../magic";
import { activeBuildings, buildingDef, canBuild, garrisonHero, garrisonRow, hasMageGuild, heroesOnMap, isGarrisonHero, visitingHero, visitingPlaceTaken } from "../town";
import { aiAffordableCount, aiArmyFits, aiCanPay, aiHireable, aiOwnTowns, aiPick, aiTownThreatened, type AiContext } from "./goals";

/** Whether the tree row is what the build step names (its kind, and its level, tier and upgrade when given). */
function matches(step: AiBuildStep, def: BuildingDef): boolean {
  return (
    def.kind === step.kind &&
    (step.level === undefined || def.level === step.level) &&
    (step.tier === undefined || def.tier === step.tier) &&
    (step.upgraded === undefined || (def.upgraded ?? false) === step.upgraded)
  );
}

/** The best basic dwelling tier any human player has built in a town the player sees (0 when none). */
function humanDwellingTier(ctx: AiContext): number {
  let best = 0;
  for (const obj of ctx.state.objects) {
    if (obj.kind !== "town" || obj.owner === null || !ctx.visible.has(obj.id) || !ctx.state.players.find((p) => p.id === obj.owner)?.isHuman) continue;
    for (const id of obj.built) {
      const def = buildingDef(obj, id);
      if (def?.kind === "dwelling" && !def.upgraded && def.tier) best = Math.max(best, def.tier);
    }
  }
  return best;
}

/**
 * The building to order in the town today: on a building day of the difficulty (days 0, k, 2k, … for
 * buildEveryDays k), the first row of AI_BUILD_ORDER that canBuild allows and the player can pay keeping the reserve;
 * dwellings above the difficulty's topDwellingTier (or above the best human dwelling, when capped) are skipped.
 */
function buildCommand(ctx: AiContext, town: TownObject): Command | null {
  const { state, level } = ctx;
  if (town.builtToday || state.day % level.buildEveryDays !== 0) return null;
  const tree = TOWN_BUILDINGS[town.faction] ?? {};
  const cap = level.dwellingsCappedByHuman ? humanDwellingTier(ctx) : Infinity;
  for (const step of AI_BUILD_ORDER) {
    for (const [id, def] of Object.entries(tree)) {
      if (!matches(step, def)) continue;
      if (def.kind === "dwelling" && (def.tier ?? 0) > Math.min(level.topDwellingTier, cap)) continue;
      if (canBuild(state, town.id, id) === "ok" && aiCanPay(ctx, def.cost)) return { type: "build", townId: town.id, building: id };
    }
  }
  return null;
}

/**
 * Recruiting, from the highest tier down: the tier's creature (the upgraded one when its dwelling stands), as
 * many as the stock and the reserve allow, into the visiting hero's army when it has room, else the garrison.
 */
function recruitCommand(ctx: AiContext, town: TownObject): Command | null {
  const visitor = visitingHero(ctx.state, town);
  for (const hire of aiHireable(town)) {
    const count = aiAffordableCount(ctx, CREATURES[hire.creature].cost, hire.stock);
    if (count < 1) continue;
    const to = visitor && aiArmyFits(visitor.army, hire.creature) ? "visiting" : aiArmyFits(garrisonRow(ctx.state, town), hire.creature) ? "garrison" : null;
    if (!to) continue;
    return { type: "recruit", townId: town.id, tier: hire.tier as 1 | 2 | 3 | 4 | 5 | 6 | 7, upgraded: hire.upgraded, count, to };
  }
  return null;
}

/**
 * The visiting hero takes the garrison's stacks (without a garrison hero) when the difficulty merges armies
 * and the town is not threatened: each stack merges into the same creature or takes a free slot.
 */
function pickUpCommand(ctx: AiContext, town: TownObject): Command | null {
  if (!ctx.level.mergesArmies || town.garrisonHeroId !== null || town.garrison.length === 0) return null;
  const hero = visitingHero(ctx.state, town);
  if (!hero || aiTownThreatened(ctx, town)) return null;
  for (let slot = 0; slot < town.garrison.length; slot++) {
    const same = hero.army.findIndex((s) => s.creature === town.garrison[slot].creature);
    const toSlot = same >= 0 ? same : hero.army.length < MAX_ARMY_SLOTS ? hero.army.length : -1;
    if (toSlot >= 0) return { type: "moveStack", from: { kind: "garrison", townId: town.id }, fromSlot: slot, to: { kind: "hero", heroId: hero.id }, toSlot };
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
 * Hiring a hero in the town's tavern: its visiting place free, the player below the difficulty's maxHeroes
 * (and the rules' MAX_HEROES_PER_PLAYER) on the map, all players together below mapHeroLimit, and
 * HERO_HIRE_COST + AI_GOLD_RESERVE gold; the place whose hero comes with the stronger army (a saved hero's
 * army; a new hero's is drawn at hire), a tie by the seeded draw.
 */
function hireCommand(ctx: AiContext, town: TownObject): Command | null {
  const { state, player, level } = ctx;
  const tavern = activeBuildings(state, town.id).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "tavern"));
  if (!tavern || visitingPlaceTaken(state, town)) return null;
  if (heroesOnMap(state, ctx.playerId) >= Math.min(level.maxHeroes, MAX_HEROES_PER_PLAYER)) return null;
  if (state.heroes.filter((h) => !isGarrisonHero(state, h.id)).length >= level.mapHeroLimit) return null;
  if (player.resources.gold < HERO_HIRE_COST + AI_GOLD_RESERVE) return null;
  const places: { slot: 0 | 1; value: number }[] = [];
  for (let slot = 0; slot < TAVERN_SLOTS; slot++) {
    const defId = player.tavern[slot];
    if (defId === null || defId === undefined || !HEROES[defId] || state.heroes.some((h) => h.defId === defId)) continue;
    const saved = state.heroPool.find((e) => e.defId === defId)?.saved;
    places.push({ slot: slot as 0 | 1, value: saved ? armyStrength(state, saved.army, null) : 0 });
  }
  if (places.length === 0) return null;
  const best = Math.max(...places.map((p) => p.value));
  return { type: "hireHero", townId: town.id, slot: aiPick(ctx, places.filter((p) => p.value === best)).slot };
}

/** Second concern: each own town in id order — build, recruit, hand over the garrison, a spell book, hire. */
export function aiTownCommand(ctx: AiContext): Command | null {
  for (const town of aiOwnTowns(ctx)) {
    const cmd = buildCommand(ctx, town) ?? recruitCommand(ctx, town) ?? pickUpCommand(ctx, town) ?? spellBookCommand(ctx, town) ?? hireCommand(ctx, town);
    if (cmd) return cmd;
  }
  return null;
}
