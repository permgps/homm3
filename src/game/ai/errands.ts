// The adventure AI and errands: an idle hero in an own town with a tavern takes the offer worth most per day, and a
// hero that came back into a garrison goes on or steps out. What brings an idle hero to a board is the goal
// takeErrand (aiHeroGoals). docs/mechanics/errands.md#the-computer-player
import type { Command, Hero, TownObject } from "../core";
import { CREATURES, FACTIONS, errandStep, type ErrandReward, type ErrandStep } from "../content";
import { GOLD_VALUES, MAX_HEROES_PER_PLAYER } from "../config";
import { errandChance, errandRefusal, garrisonHero, heroesOnMap, visitingHero, visitingPlaceTaken, type ErrandCommand } from "../town";
import { regionMoveRefusal } from "../lands";
import { aiHeroGoals, aiHeroStrength, aiIdle, aiMaySend, aiOwnTowns, aiPick, aiTownThreatened, type AiContext } from "./goals";
import { aiGrowthWalk } from "./growthWalk";
import { aiRegionTarget } from "./regions";

/** What one reward of the table is worth to the player in gold (GOLD_VALUES); of several creature tiers, their mean. */
function rewardValue(ctx: AiContext, reward: ErrandReward): number {
  switch (reward.kind) {
    case "gold":
      return reward.amount;
    case "resource":
      return (reward.amount * reward.pool.reduce((sum, r) => sum + GOLD_VALUES.resource[r], 0)) / reward.pool.length;
    case "creatures": {
      const prices = reward.tiers.map((tier) => {
        const def = CREATURES[FACTIONS[ctx.player.faction].creatures[tier].base];
        return reward.weeks * def.growth * (def.cost.gold ?? 0);
      });
      return prices.reduce((sum, p) => sum + p, 0) / prices.length;
    }
    case "artifact":
      return GOLD_VALUES.artifact[reward.class];
    case "primary":
      return GOLD_VALUES.primarySkill * reward.amount;
    case "hero":
      return GOLD_VALUES.hero;
  }
}

/** The reward of the errand (or of the chain's step) in gold; its experience has no price and is left out. Pure. */
export function aiErrandValue(ctx: AiContext, task: ErrandStep): number {
  return task.reward.reduce((sum, r) => sum + rewardValue(ctx, r), 0);
}

/** The offer with the highest chance × value ÷ days among those the hero may take in the town, a tie by the seeded draw. */
function sendCommand(ctx: AiContext, town: TownObject, hero: Hero): Command | null {
  const offers: { cmd: ErrandCommand; rate: number }[] = [];
  ctx.player.errands.forEach((offer, slot) => {
    const cmd: ErrandCommand = { type: "sendOnErrand", heroId: hero.id, townId: town.id, slot };
    if (!offer || errandRefusal(ctx.state, ctx.playerId, cmd) !== null) return;
    const task = errandStep(offer.errand, offer.step)!;
    offers.push({ cmd, rate: (errandChance(hero, offer.errand, offer.step) * aiErrandValue(ctx, task)) / task.days });
  });
  if (offers.length === 0) return null;
  const best = Math.max(...offers.map((o) => o.rate));
  return aiPick(ctx, offers.filter((o) => o.rate === best)).cmd;
}

/** The garrison hero steps out at the free gates of a town that is not threatened: the computer keeps no hero inside. */
function stepOutCommand(ctx: AiContext, town: TownObject): Command | null {
  if (!garrisonHero(ctx.state, town) || visitingPlaceTaken(ctx.state, town) || aiTownThreatened(ctx, town)) return null;
  return heroesOnMap(ctx.state, ctx.playerId) < MAX_HEROES_PER_PLAYER ? { type: "swapTownHeroes", townId: town.id } : null;
}

/** Whether the hero has nothing better to do: in the regions mode, no region to attack from anywhere it could go. */
function idle(ctx: AiContext, hero: Hero, town: TownObject): boolean {
  if (!ctx.state.lands) return aiIdle(aiHeroGoals(ctx, hero));
  const stands = [town, ...aiOwnTowns(ctx).filter((t) => regionMoveRefusal(ctx.state, hero.id, t.id) === null)];
  return aiRegionTarget(ctx, aiHeroStrength(ctx, hero), stands.map((t) => t.id)) === null;
}

/** After the towns' business, town by town in id order: the visiting, then the garrison hero is sent when it is idle; a garrison hero that stays steps out. */
export function aiErrandCommand(ctx: AiContext): Command | null {
  for (const town of aiOwnTowns(ctx)) {
    for (const hero of [visitingHero(ctx.state, town), garrisonHero(ctx.state, town)]) {
      if (!hero || !aiMaySend(ctx, hero) || !idle(ctx, hero, town) || (!ctx.state.lands && aiGrowthWalk(ctx, hero))) continue;
      const cmd = sendCommand(ctx, town, hero);
      if (cmd) return cmd;
    }
    const out = stepOutCommand(ctx, town);
    if (out) return out;
  }
  return null;
}
