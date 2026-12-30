// The growth of the computer player's stacks: what of an army can advance and which way, what gold is kept for it, and the
// steps in a town: advance, replenish, give the stacks to its heroes. The upgrades of the dwellings are in ./upgrades, the
// way of a hero to such a town in ./growthWalk. Pure; nothing is drawn. docs/mechanics/adventure-ai.md#growth-of-stacks
import { kindKey, newStack, stackLevel, type ArmyRef, type ArmySlot, type Command, type Hero, type RecruitSource, type TownObject } from "../core";
import { CREATURES, DIRECTIONS, TOWN_BUILDINGS, dwellingId, nextStage, stackReady } from "../content";
import { AI_COVER_STEPS, AI_REPLENISH_LEVELS, MAX_ARMY_SLOTS } from "../config";
import { stepsOfSpeed } from "../battle";
import { mostOfWeight, mostThatFits, stackWeight } from "../hero";
import { hasStageUpgrade, nextForms, replenishCheck, stagePrice } from "../town";
import { armiesInTown, heroArmy, heroesInTown, ownArmies, worth, type OwnArmy } from "./armies";
import { aiAffordableCount, aiSpendable, aiTownThreatened, cached, type AiContext } from "./goals";
import { aiClose, aiMayMerge, aiPlaceFor, aiReplenished } from "./stacks";
import { aiBuildsFor, aiMayBuild, aiOpenSteps, aiUpgradeBy, aiUpgradePlace, incomeWithin } from "./upgrades";

// ---------------------------------------------------------------------------
// Advancing

/** What part of which stack of an army advances, into what, for how much gold. */
export interface AiAdvance {
  slot: number;
  to: string;
  count: number;
  cost: number;
}

/**
 * The creature of the next stage the stack goes for in its army: onslaught for one that shoots; fortitude for a melee stack
 * of AI_COVER_STEPS steps or fewer beside a shooter; else onslaught. The other direction where the line lacks this one.
 */
export function aiDirection(army: readonly ArmySlot[], creature: string): string {
  const [onslaught, fortitude] = DIRECTIONS;
  const def = CREATURES[creature];
  const covers = def.shots === 0 && stepsOfSpeed(def.speed) <= AI_COVER_STEPS && army.some((s) => (CREATURES[s.creature]?.shots ?? 0) > 0);
  const forms = nextForms(creature);
  return forms.find((id) => CREATURES[id].direction === (covers ? fortitude : onslaught)) ?? forms[0];
}

/** How many creatures of the stack Authority lets advance. */
function mostByAuthority({ army, hero }: OwnArmy, stack: ArmySlot, to: string): number {
  if (!hero) return stack.count;
  return mostOfWeight(army, stackWeight(newStack(to, 1)) - stackWeight(newStack(stack.creature, 1)), stack.count, hero.level);
}

/**
 * What of the army advances next in the town: a stack that goes whole before a part of one, then the dearest. `price` tells
 * the gold the upgrade of a creature level into a stage still costs there, null when it cannot be had; `gold` is what there
 * is for both. Null when nothing can.
 */
function nextAdvance(own: OwnArmy, town: TownObject, gold: number, price: (building: string) => number | null): AiAdvance | null {
  const plans = own.army.flatMap((stack, slot) => {
    const def = CREATURES[stack.creature];
    if (def?.faction !== town.faction || !stackReady(stack)) return [];
    const stage = nextStage(stack.creature)!;
    const building = hasStageUpgrade(town, def.tier, stage) ? 0 : price(dwellingId(def.tier, stage));
    if (building === null) return [];
    const to = aiDirection(own.army, stack.creature);
    const each = stagePrice(to, stage);
    const count = Math.min(mostByAuthority(own, stack, to), each > 0 ? Math.floor((gold - building) / each) : stack.count);
    const whole = count >= stack.count;
    if (count < 1 || (!whole && (!own.splits || own.army.length >= MAX_ARMY_SLOTS))) return [];
    return [{ slot, to, count, cost: each * count, whole, worth: worth(stack) }];
  });
  plans.sort((a, b) => Number(b.whole) - Number(a.whole) || b.worth - a.worth || a.slot - b.slot);
  return plans[0] ?? null;
}

/** What of the hero's army would advance in the town after `days` days of walking; `earned`: with the gold that comes until then. */
export function aiAdvanceAt(ctx: AiContext, hero: Hero, town: TownObject, days: number, earned = false): AiAdvance | null {
  const gold = aiSpendable(ctx).gold + (earned ? incomeWithin(ctx, days).gold : 0);
  return nextAdvance(heroArmy(hero), town, gold, (id) => (aiBuildsFor(ctx, hero, town, id) && aiUpgradeBy(ctx, town, id, days) ? (TOWN_BUILDINGS[town.faction][id].cost.gold ?? 0) : null));
}

/**
 * The gold kept for stacks that are ready: their stage, as many as Authority lets advance, and where the upgrade is still to be
 * built (aiUpgradePlace), what a town of theirs has to build next for it, a missing requirement first. Nothing for a stack
 * that can get to no such town. It is not spent on recruits, on
 * buildings of lesser use or on a new hero.
 */
export function aiGrowthSavings(ctx: AiContext): number {
  return cached(ctx, "savings", () => {
    let sum = 0;
    const buildings = new Set<string>();
    for (const own of ownArmies(ctx)) {
      for (const stack of own.army) {
        if (!stackReady(stack)) continue;
        const { tier, faction } = CREATURES[stack.creature];
        const stage = nextStage(stack.creature)!;
        const most = mostByAuthority(own, stack, aiDirection(own.army, stack.creature));
        if (most < 1) continue;
        const { stands, towns } = aiUpgradePlace(ctx, own, faction, dwellingId(tier, stage));
        const steps = stands ? [] : towns.map((t) => aiOpenSteps(t, dwellingId(tier, stage)).filter((id) => aiMayBuild(ctx, TOWN_BUILDINGS[faction][id])));
        const next = steps.sort((x, y) => x.length - y.length).find((ids) => ids.length > 0)?.[0];
        if (!stands && next === undefined) continue;
        // The stage itself is paid only once the upgrade can be ordered.
        if (stands || next === dwellingId(tier, stage)) sum += most * stagePrice(stack.creature, stage);
        if (next !== undefined && !buildings.has(`${faction}:${next}`)) sum += TOWN_BUILDINGS[faction][next].cost.gold ?? 0;
        if (next !== undefined) buildings.add(`${faction}:${next}`);
      }
    }
    return sum;
  });
}

/** Army by army, the strongest hero's first, the garrison's last: the next stack advances; a part of one is split off first. */
export function aiAdvanceCommand(ctx: AiContext, town: TownObject): Command | null {
  for (const own of armiesInTown(ctx, town)) {
    const plan = nextAdvance(own, town, aiSpendable(ctx).gold, () => null);
    if (!plan) continue;
    if (plan.count < own.army[plan.slot].count) return { type: "splitArmyStack", ref: own.ref, fromSlot: plan.slot, toSlot: own.army.length, count: plan.count };
    return { type: "advanceStack", townId: town.id, ref: own.ref, slot: plan.slot, to: plan.to };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Replenishing

/**
 * The first advanced stack that recruits may join: not close to its next stage, not replenished this turn. From the
 * source that gives the most, the stock before a base stack of its line in the town (never a close one), as many as keep it
 * within AI_REPLENISH_LEVELS levels and are paid beside what is kept for growth.
 */
export function aiReplenishCommand(ctx: AiContext, town: TownObject): Command | null {
  const { state, player } = ctx;
  const armies = armiesInTown(ctx, town);
  const marks = player.replenished ?? [];
  const all = ownArmies(ctx).flatMap((own) => own.army);
  for (const { ref, army } of armies) {
    for (const [slot, stack] of army.entries()) {
      const def = CREATURES[stack.creature];
      if (!def || def.stage === 0 || def.faction !== town.faction || aiClose(stack) || aiReplenished(marks, stack, all)) continue;
      const sources: RecruitSource[] = ["stock", ...armies.flatMap((own) => own.army.flatMap((s, i) => (s.creature === def.line && !aiClose(s) ? [{ ref: own.ref, slot: i }] : [])))];
      const least = stackLevel(stack.exp) - AI_REPLENISH_LEVELS;
      let best: { source: RecruitSource; count: number } | null = null;
      for (const source of sources) {
        const check = replenishCheck(state, town.id, ref, slot, source);
        if (check.most < 1) continue;
        const cost = { ...(source === "stock" ? CREATURES[def.line].cost : {}), gold: check.cost(1) };
        let count = 0;
        for (let most = aiAffordableCount(ctx, cost, check.most, aiGrowthSavings(ctx)); count < most; ) {
          const half = Math.ceil((count + most) / 2);
          if (check.level(half) >= least) count = half;
          else most = half - 1;
        }
        if (count > (best?.count ?? 0)) best = { source, count };
      }
      if (best) return { type: "replenishStack", townId: town.id, ref, slot, count: best.count, source: best.source };
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Giving stacks to heroes

/** Where and how many of the stack the hero takes: all of it, or, with a free place, the part its Authority allows. */
export function aiShareFor(hero: Hero, stack: ArmySlot): { toSlot: number; count: number } | null {
  const toSlot = aiPlaceFor(hero.army, stack);
  const count = mostThatFits(hero.army, stack, hero.level);
  if (toSlot === null || count < 1 || (count < stack.count && hero.army.length >= MAX_ARMY_SLOTS)) return null;
  return { toSlot, count };
}

/**
 * Where the difficulty merges armies: the advanced stacks of the town, the dearest first, go to its strongest hero as far as
 * they fit, the rest to its other hero; then the base stacks of the garrison find a place the same way. A garrison gives
 * nothing while the town is threatened or it is to hold the region that a hero leaves for a stage (`held`). Last, two stacks of one kind in a hero's army become one.
 */
export function aiHandOverCommand(ctx: AiContext, town: TownObject, held = false): Command | null {
  if (!ctx.level.mergesArmies) return null;
  const heroes = heroesInTown(ctx, town);
  if (heroes.length === 0) return null;
  const stage = (s: ArmySlot) => Number((CREATURES[s.creature]?.stage ?? 0) > 0);
  const givers = armiesInTown(ctx, town).filter((own) => (own.hero ? heroes.length > 1 : own.army.length > 0 && !held && !aiTownThreatened(ctx, town)));
  const stacks = givers.flatMap((own) => own.army.flatMap((stack, slot) => (own.hero && !stage(stack) ? [] : [{ own, stack, slot }])));
  stacks.sort((a, b) => stage(b.stack) - stage(a.stack) || (stage(a.stack) ? worth(b.stack) - worth(a.stack) : 0));
  for (const { own, stack, slot } of stacks) {
    for (const hero of heroes) {
      if (hero === own.hero) break;
      const share = aiShareFor(hero, stack);
      if (!share || (own.hero && own.army.length === 1 && share.count === stack.count)) continue;
      return { type: "moveStack", from: own.ref, fromSlot: slot, to: { kind: "hero", heroId: hero.id }, toSlot: share.toSlot, ...(share.count < stack.count && { count: share.count }) };
    }
  }
  for (const hero of heroes) {
    for (const [slot, stack] of hero.army.entries()) {
      const into = hero.army.findIndex((s, i) => i < slot && kindKey(s) === kindKey(stack) && aiMayMerge(s, stack));
      const ref: ArmyRef = { kind: "hero", heroId: hero.id };
      if (into >= 0) return { type: "moveStack", from: ref, fromSlot: slot, to: ref, toSlot: into };
    }
  }
  return null;
}
