// The adventure AI's hero decisions: the pending choices of its heroes (level-up skill, a visit's choice, a
// wandering stack's answer), fights with what stands next to a hero, hiring at a map dwelling it stands on,
// and walking toward the best goal with planRoute and moveStep. Each command is checked with the pure
// queries the rules use, so the core accepts it. docs/mechanics/adventure-ai.md#one-command-at-a-time
import { DIRS8, inBounds, tileIndex, type Command, type Hero, type MapObject, type MonsterObject, type Point } from "../core";
import { CREATURES, freshStack, mapObjectDef } from "../content";
import { AI_GOLD_RESERVE, AI_SKILL_PRIORITY, DWELLING_FREE_TIER } from "../config";
import { CELL_VISIT, metStack } from "../world";
import { pendingRank } from "../hero";
import { isGarrisonHero } from "../town";
import { crossable, guardBlocks, isDefended, predictNeutralReaction, stepCost, threatLevel, visitRefused } from "../adventure";
import {
  aiAffordableCount,
  aiCanPay,
  aiChooseGoal,
  aiGuardedTown,
  aiJoins,
  aiMayAttackHero,
  aiMayAttackTown,
  aiMayFightGuard,
  aiMayFightStack,
  aiPick,
  aiStackTeaches,
  aiStepSafe,
  aiWalker,
  type AiContext,
} from "./goals";
import { bestRank } from "./ranks";
import { aiGrowthWalk } from "./growthWalk";
import { aiSally } from "./sally";
import { aiPlaceFor, aiTakesRecruits } from "./stacks";

/** The player's heroes in id order (garrison heroes included). */
function ownHeroes(ctx: AiContext): Hero[] {
  return ctx.state.heroes.filter((h) => h.owner === ctx.playerId).sort((a, b) => a.id - b.id);
}

/** The offer index of the first offered skill in AI_SKILL_PRIORITY (an unlisted skill last; a tie by the seeded draw). */
function levelUpChoice(ctx: AiContext, hero: Hero): 0 | 1 | null {
  const skills = hero.levelUps[0].skills;
  if (skills.length === 0) return null;
  const rank = (id: string) => {
    const i = AI_SKILL_PRIORITY.indexOf(id);
    return i < 0 ? AI_SKILL_PRIORITY.length : i;
  };
  const best = Math.min(...skills.map((s) => rank(s.skill)));
  const tied = skills.map((s, i) => ({ s, i })).filter(({ s }) => rank(s.skill) === best);
  return aiPick(ctx, tied).i as 0 | 1;
}

/**
 * The answer to the hero's pending visit (docs/mechanics/adventure-ai.md#one-command-at-a-time): a chest's gold
 * while the player has less than AI_GOLD_RESERVE gold, else its experience; a fee for a level the player pays
 * when it keeps the reserve (else declines); a primary skill choice takes attack; any other choice the first option.
 */
function visitCommand(ctx: AiContext, hero: Hero): Command | null {
  const pending = hero.pendingVisit!;
  const obj = ctx.state.objects.find((o) => o.id === pending.objectId);
  if (obj?.kind === "chest") {
    return { type: "resolveChest", heroId: hero.id, objectId: obj.id, choice: ctx.player.resources.gold < AI_GOLD_RESERVE ? "gold" : "exp" };
  }
  const def = obj?.kind === "visitable" ? mapObjectDef(obj.type) : undefined;
  if (!obj || obj.kind !== "visitable" || !def) return null;
  let choice: number | null = pending.options > 0 ? 0 : null;
  for (const effect of def.effects) {
    if (effect.kind === "primaryChoice") {
      choice = Math.max(0, effect.options.indexOf("attack"));
      break;
    }
    if (effect.kind === "levelUp") {
      const fee = effect.fee[(obj.level ?? 1) - 1] ?? {};
      choice = aiCanPay(ctx, fee) || !pending.declinable ? 0 : null;
      break;
    }
    if (effect.kind === "learnSkill") break;
  }
  if (choice === null && !pending.declinable) return null;
  return { type: "resolveVisit", heroId: hero.id, objectId: obj.id, choice };
}

/**
 * The answer to a wandering stack's reaction stored for this hero today: a joiner is taken when the
 * difficulty accepts joiners, the army has room and the price keeps the reserve; a fleeing stack is fought for
 * its experience when harmless (threatLevel 0) or when the hero may fight it and its stacks learn from it, else let go; otherwise the stack is fought when the hero may
 * fight it. Null: the hero leaves it.
 */
function reactionCommand(ctx: AiContext, hero: Hero, monster: MonsterObject): Command | null {
  // The stored answer as it stands with the hero's army of now: an offer its Authority leaves nobody of is none.
  const [{ reaction }] = predictNeutralReaction(ctx.state, hero.id, monster.id);
  const fight: Command = { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } };
  const joins = ctx.level.acceptsJoiners && aiJoins(hero, monster);
  switch (reaction.kind) {
    case "join":
      if (joins) return { type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: false };
      break;
    case "joinForGold":
      if (joins && aiCanPay(ctx, { gold: reaction.cost })) return { type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: true };
      break;
    case "flee":
      return threatLevel(ctx.state, hero.id, monster.id) === 0 || (aiMayFightStack(ctx, hero, monster.id) && aiStackTeaches(ctx, hero, monster.id)) ? fight : { type: "letFlee", heroId: hero.id, monsterId: monster.id };
    case "fight":
      break;
  }
  return aiMayFightStack(ctx, hero, monster.id) ? fight : null;
}

/**
 * First concern: the decisions the player's heroes wait on, hero by hero in id order — a title or a level-up
 * offer, whichever is due, a pending visit, then a wandering stack next to it that holds its answer for this hero today.
 */
export function aiPendingCommand(ctx: AiContext): Command | null {
  const { state } = ctx;
  for (const hero of ownHeroes(ctx)) {
    const rank = pendingRank(hero);
    if (rank) return { type: "chooseRank", heroId: hero.id, rank: bestRank(state, hero, rank.titles) };
    if (hero.levelUps.length > 0) return { type: "chooseLevelUpSkill", heroId: hero.id, choice: levelUpChoice(ctx, hero) };
    if (hero.pendingVisit) {
      const cmd = visitCommand(ctx, hero);
      if (cmd) return cmd;
    }
  }
  for (const hero of ownHeroes(ctx)) {
    if (isGarrisonHero(state, hero.id)) continue;
    for (const obj of state.objects) {
      if (obj.kind !== "monster") continue;
      const p = obj.pendingReaction;
      if (!p || p.heroId !== hero.id || p.day !== state.day || !metStack(state, hero, obj)) continue;
      const cmd = reactionCommand(ctx, hero, obj);
      if (cmd) return cmd;
    }
  }
  return null;
}

/**
 * A fight with what stands next to the hero (no movement needed): a defended rival or neutral town at its
 * entrance it may attack, the guard of a dwelling or map artifact it may fight, a rival hero it may attack.
 */
function engageCommand(ctx: AiContext, hero: Hero): Command | null {
  const { state } = ctx;
  const { map } = state;
  const occ = ctx.world.occ;
  for (const d of DIRS8) {
    const x = hero.x + d.x;
    const y = hero.y + d.y;
    if (!inBounds(map, x, y)) continue;
    const i = tileIndex(map, x, y);
    const obj: MapObject | undefined = occ.cell[i] === CELL_VISIT ? state.objects.find((o) => o.id === occ.objectAt[i]) : undefined;
    if (obj?.kind === "town") {
      if (obj.owner !== ctx.playerId && isDefended(state, obj.id) && aiMayAttackTown(ctx, hero, obj)) {
        return { type: "startBattle", heroId: hero.id, target: { kind: "town", id: obj.id } };
      }
      continue;
    }
    if (obj && guardBlocks(obj, ctx.playerId) && aiMayFightGuard(ctx, hero, obj)) {
      return { type: "startBattle", heroId: hero.id, target: { kind: "guard", id: obj.id } };
    }
    const rivalId = occ.heroAt[i];
    const rival = rivalId !== -1 ? ctx.rivals.find((h) => h.id === rivalId) : undefined;
    if (rival && aiMayAttackHero(ctx, hero, rival.id)) return { type: "startBattle", heroId: hero.id, target: { kind: "hero", id: rival.id } };
  }
  return null;
}

/**
 * Hiring at the own map dwelling the hero stands on: as many as the stock and the reserve allow. When the first stack of the
 * kind is close to its next stage, the command names another one or a free place (aiPlaceFor); without one they stay.
 */
function dwellingCommand(ctx: AiContext, hero: Hero): Command | null {
  const obj = ctx.state.objects.find((o) => o.kind === "dwelling" && o.x === hero.x && o.y === hero.y);
  if (obj?.kind !== "dwelling" || obj.owner !== ctx.playerId || obj.available <= 0) return null;
  const def = CREATURES[obj.creature];
  const toSlot = def ? aiPlaceFor(hero.army, freshStack(obj.creature, 1)) : null;
  if (toSlot === null) return null;
  const count = def.tier === DWELLING_FREE_TIER ? obj.available : aiAffordableCount(ctx, def.cost, obj.available);
  return count > 0 ? { type: "recruitAtDwelling", heroId: hero.id, objectId: obj.id, count, ...(!aiTakesRecruits(hero.army, obj.creature) && { toSlot }) } : null;
}

/**
 * Whether moveStep would walk the first step of the hero's route now (stepHero's refusals): the step and,
 * over water or an obstacle, the whole crossing fit in the hero's points; a prison the player cannot use is
 * not entered. A step onto an own hero (a meeting) is always taken.
 */
function canStep(ctx: AiContext, hero: Hero, path: readonly Point[]): boolean {
  const { state } = ctx;
  const { map } = state;
  const occ = ctx.world.occ;
  const next = path[0];
  if (!next) return false;
  const i = tileIndex(map, next.x, next.y);
  const friend = occ.heroAt[i] !== -1 ? state.heroes.find((h) => h.id === occ.heroAt[i]) : undefined;
  if (friend && friend.owner === hero.owner) return true;
  if (occ.cell[i] === CELL_VISIT && visitRefused(state, hero.id, occ.objectAt[i])) return false;
  const { pathfinding, modes } = aiWalker(ctx, hero);
  let need = stepCost(map, hero, next, pathfinding, [], modes, occ);
  if (need > hero.mp) return false;
  let prev = next;
  for (let k = 1; k < path.length && crossable(map, occ, tileIndex(map, prev.x, prev.y), modes); k++) {
    need += stepCost(map, prev, path[k], pathfinding, [], modes, occ);
    prev = path[k];
  }
  return need <= hero.mp;
}

/**
 * The hero's walk toward its goal: the next step of its route when the route still leads to the chosen goal
 * and the step is safe, else a new route (planRoute) when its first step can be walked today. Null: the hero
 * stays (no goal, no points for the next step, it waits for a building its stack needs, or it holds a threatened own town
 * and has no sure victory to leave it for: aiSally). A stack to advance comes before the ordinary goals (aiGrowthWalk).
 */
function walkCommand(ctx: AiContext, hero: Hero): Command | null {
  const chosen = aiSally(ctx, hero) ?? (aiGuardedTown(ctx, hero) ? null : (aiGrowthWalk(ctx, hero) ?? aiChooseGoal(ctx, hero)));
  if (!chosen || chosen === "stay") return null;
  const { map } = ctx.state;
  const route = hero.path;
  const end = route[route.length - 1];
  const keeps = route.length > 0 && end.x === chosen.goal.tile.x && end.y === chosen.goal.tile.y && aiStepSafe(ctx, hero, tileIndex(map, route[0].x, route[0].y));
  if (keeps) return canStep(ctx, hero, route) ? { type: "moveStep", heroId: hero.id } : null;
  return canStep(ctx, hero, chosen.path) ? { type: "planRoute", heroId: hero.id, target: chosen.goal.tile } : null;
}

/**
 * Third concern: the player's heroes on the map in id order — a fight next to the hero, hiring at the
 * dwelling it stands on, then (with movement points left) a step toward its goal.
 */
export function aiHeroCommand(ctx: AiContext): Command | null {
  const { state } = ctx;
  for (const hero of ownHeroes(ctx)) {
    if (isGarrisonHero(state, hero.id)) continue;
    const cmd = engageCommand(ctx, hero) ?? dwellingCommand(ctx, hero) ?? (hero.mp > 0 ? walkCommand(ctx, hero) : null);
    if (cmd) return cmd;
  }
  return null;
}
