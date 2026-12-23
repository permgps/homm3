// The adventure AI and captives: it ransoms its own heroes worth their price, then takes into service whom it may.
// It never forbids a ransom and never lets a captive go. (A town that holds a valuable captive: aiHeroGoals.)
// docs/mechanics/captivity.md#the-computer-player
import type { Captive, Command } from "../core";
import { AI_GOLD_RESERVE, AI_RANSOM_MIN_LEVEL, HERO_HIRE_COST } from "../config";
import { captiveRefusal, heroesOnMap, ransomPrice, type CaptiveCommand } from "../town";
import { aiOwnTowns, type AiContext } from "./goals";

/** The highest level first, a tie going to the smaller id. */
const byWorth = (a: Captive, b: Captive): number => b.hero.level - a.hero.level || a.hero.id - b.hero.id;

/**
 * Whether the player may spend `price` on one more hero: fewer heroes than its difficulty's limit, and AI_GOLD_RESERVE
 * left after the payment — the plain reserve, not the one raised for a player without heroes: this is that hero.
 */
function affords(ctx: AiContext, price: number): boolean {
  return heroesOnMap(ctx.state, ctx.playerId) < ctx.level.maxHeroes && ctx.player.resources.gold - price >= AI_GOLD_RESERVE;
}

const accepted = (ctx: AiContext, cmd: CaptiveCommand): CaptiveCommand | null => (captiveRefusal(ctx.state, ctx.playerId, cmd) === null ? cmd : null);

/** The ransom of the best own captive of AI_RANSOM_MIN_LEVEL or higher, into the first own town (by id) that may receive it. */
function ransomCommand(ctx: AiContext): Command | null {
  const own = ctx.state.captives.filter((c) => c.hero.owner === ctx.playerId && c.hero.level >= AI_RANSOM_MIN_LEVEL).sort(byWorth);
  for (const captive of own) {
    if (!affords(ctx, ransomPrice(ctx.state, captive))) continue;
    for (const town of aiOwnTowns(ctx)) {
      const cmd = accepted(ctx, { type: "ransomHero", heroId: captive.hero.id, townId: town.id });
      if (cmd) return cmd;
    }
  }
  return null;
}

/** The best captive it holds that may enter its service now. */
function serviceCommand(ctx: AiContext): Command | null {
  if (!affords(ctx, HERO_HIRE_COST)) return null;
  const held = ctx.state.captives.filter((c) => c.holder === ctx.playerId).sort(byWorth);
  for (const captive of held) {
    const cmd = accepted(ctx, { type: "recruitCaptive", heroId: captive.hero.id });
    if (cmd) return cmd;
  }
  return null;
}

/** Captives come before the towns' other business: a ransom, then a service. */
export function aiCaptivityCommand(ctx: AiContext): Command | null {
  return ransomCommand(ctx) ?? serviceCommand(ctx);
}
