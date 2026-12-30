// The computer player of the regions mode, one command at a time: in the gathering the ordinary steps (captives, towns,
// errands), then its heroes go where they are needed; in the campaign they attack. Every step is decided anew from the
// state, so nothing has to be kept for a save. Pure. docs/mechanics/war-of-lands.md#the-computer-player
import { roadsFrom, type Command, type Hero, type TownObject } from "../core";
import { regionMoveRefusal, regionOfHero } from "../lands";
import { aiCaptivityCommand } from "./captivity";
import { aiErrandCommand } from "./errands";
import { aiHeroStrength, aiOwnTowns, type AiContext } from "./goals";
import { aiShareFor } from "./growth";
import { aiGrowthRegion } from "./growthRegion";
import { aiPendingCommand } from "./hero";
import { aiIsBorder, aiMayGo, aiNeighbours, aiRegionLeftOpen, aiRegionTarget, aiRegionThreatened } from "./regions";
import { aiTownCommand } from "./town";
import { aiGuardFor } from "./upgrades";

/** The player's heroes in id order. */
const ownHeroes = (ctx: AiContext): Hero[] => ctx.state.heroes.filter((h) => h.owner === ctx.playerId).sort((a, b) => a.id - b.id);

/** The player's heroes, the strongest first, the smaller id of two alike. */
const byStrength = (ctx: AiContext): Hero[] => ownHeroes(ctx).sort((a, b) => aiHeroStrength(ctx, b) - aiHeroStrength(ctx, a) || a.id - b.id);

const go = (hero: Hero, town: TownObject): Command => ({ type: "moveHeroToRegion", heroId: hero.id, regionId: town.id });

/** Whether the hero may leave its region for good: the region is not under threat once it is gone. */
function free(ctx: AiContext, hero: Hero): boolean {
  const here = regionOfHero(ctx.state, hero.id);
  return here !== undefined && !aiRegionThreatened(ctx, here.id, hero);
}

/** The strongest hero that may leave goes to a region under threat, regions in id order; its defence comes before the experience of a stack. */
function reinforceCommand(ctx: AiContext): Command | null {
  for (const town of aiOwnTowns(ctx)) {
    if (!aiRegionThreatened(ctx, town.id)) continue;
    const hero = byStrength(ctx).find((h) => free(ctx, h) && regionMoveRefusal(ctx.state, h.id, town.id) === null);
    if (hero) return go(hero, town);
  }
  return null;
}

/**
 * The first hero with a stack that can advance in another own region goes there (aiGrowthRegion); from a region it would leave
 * without defence only after it has left a stack there as the garrison. collectCommand fetches it again.
 */
function growthCommand(ctx: AiContext): Command | null {
  for (const hero of byStrength(ctx)) {
    const town = aiGrowthRegion(ctx, hero);
    if (!town) continue;
    const here = regionOfHero(ctx.state, hero.id)!;
    if (!aiRegionLeftOpen(ctx, here.id, hero)) return go(hero, town);
    return { type: "moveStack", from: { kind: "hero", heroId: hero.id }, fromSlot: aiGuardFor(ctx, hero, here)!, to: { kind: "garrison", townId: here.id }, toSlot: 0 };
  }
  return null;
}

/**
 * The strongest hero fetches the stacks a garrison holds for it, where nobody threatens the region left empty and the
 * difficulty merges armies. Moves are free and the other player waits, so it may leave a region under threat for this:
 * reinforceCommand brings it, or a stronger one, back within the same gathering.
 */
function collectCommand(ctx: AiContext): Command | null {
  if (!ctx.level.mergesArmies) return null;
  const [hero] = byStrength(ctx);
  if (!hero) return null;
  // The rest of a garrison another hero leads is left alone: what stays there found no room with that hero.
  const town = aiOwnTowns(ctx).find((t) => t.garrisonHeroId === null && t.garrison.some((s) => aiShareFor(hero, s) !== null) && !aiRegionThreatened(ctx, t.id, hero, true) && aiMayGo(ctx, hero, t));
  return town ? go(hero, town) : null;
}

/** Hero by hero in id order: to the own region beside its best target, or, with nothing to attack, to the nearest border. */
function borderCommand(ctx: AiContext): Command | null {
  for (const hero of ownHeroes(ctx)) {
    const here = regionOfHero(ctx.state, hero.id);
    if (!here || !free(ctx, hero)) continue;
    const stands = [here, ...aiOwnTowns(ctx).filter((t) => aiMayGo(ctx, hero, t))];
    const target = aiRegionTarget(ctx, aiHeroStrength(ctx, hero), stands.map((t) => t.id));
    const fits = stands.filter((t) => (target ? aiNeighbours(ctx, t.id).includes(target.regionId) : aiIsBorder(ctx, t)));
    if (fits.length === 0 || fits[0] === here) continue;
    const roads = roadsFrom(ctx.state.lands!.regions, here.id);
    return go(hero, fits.sort((a, b) => roads.get(a.id)! - roads.get(b.id)! || a.id - b.id)[0]);
  }
  return null;
}

/** Hero by hero in id order: the best target beside it; by hand, so that a human defends its region itself. */
function attackCommand(ctx: AiContext): Command | null {
  for (const hero of ownHeroes(ctx)) {
    const here = regionOfHero(ctx.state, hero.id);
    if (!here || ctx.state.lands!.attacked.includes(hero.id)) continue;
    const target = aiRegionTarget(ctx, aiHeroStrength(ctx, hero), [here.id]);
    if (target) return { type: "attackRegion", heroId: hero.id, regionId: target.regionId, quick: false };
  }
  return null;
}

/** The next command of the computer player in the regions mode, or null when its turn is over. */
export function aiLandsCommand(ctx: AiContext): Command | null {
  // A level or a title comes first in both phases: a battle of the other player's turn may have brought it, too.
  const pending = aiPendingCommand(ctx);
  if (pending) return pending;
  if (ctx.state.lands!.phase === "campaign") return attackCommand(ctx);
  return (
    aiCaptivityCommand(ctx) ?? aiTownCommand(ctx) ?? growthCommand(ctx) ?? aiErrandCommand(ctx) ?? collectCommand(ctx) ?? reinforceCommand(ctx) ?? borderCommand(ctx) ?? { type: "beginCampaign" }
  );
}
