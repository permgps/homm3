// The adventure AI's view of the map and its goals: what a computer player knows of its rivals (their
// armies only through visibleArmy, map objects only through visibleObjects, heroes only on its explored
// tiles), every army rated by the one estimate armyStrength, how far its heroes walk (the rules' own step
// cost), the threats to its towns, and the scored goals of one hero. Pure: reads the world, changes nothing,
// and draws ties only from createRng(hashSeed(seed, day, player, commandCount)).
// docs/mechanics/adventure-ai.md
import {
  DIRS8,
  createRng,
  hashSeed,
  inBounds,
  newStack,
  tileIndex,
  type ArmySlot,
  type GameState,
  type Hero,
  type MapObject,
  type MonsterObject,
  type Player,
  type Point,
  type Resources,
  type Tier,
  type TownObject,
  type VisitableObject,
} from "../core";
import { CREATURES, RESOURCE_IDS, freshStack, mapObjectDef, spellDef } from "../content";
import {
  AI_ATTACK_RATIO,
  AI_CAPTIVE_TOWN_VALUE,
  AI_DIFFICULTY,
  AI_GOAL_VALUES,
  AI_GOLD_RESERVE,
  AI_MAX_GOAL_DAYS,
  AI_NEUTRAL_RATIO,
  AI_RANSOM_MIN_LEVEL,
  AI_THREAT_DAYS,
  HERO_HIRE_COST,
  LEVEL_EXP,
  MAX_HEROES_PER_PLAYER,
  MAX_SECONDARY_SKILLS,
  SPELL_BOOK_PRICE,
  type AiDifficulty,
  type AiGoalKind,
} from "../config";
import { CELL_BLOCKED, CELL_FREE, CELL_MONSTER, CELL_VISIT, isExplored, mineGuard, type Occupancy, type World } from "../world";
import { heroBonuses, total } from "../bonus";
import { armyStrength, maxMana } from "../hero";
import { hasSpellBook, learnableSpellLevel } from "../magic";
import { garrisonRow, hasMageGuild, hasTavern, heroesOnMap, hiredCreature, isGarrisonHero, isWounded, townDefenders, visitingPlaceTaken } from "../town";
import {
  findPath,
  guardBlocks,
  hasVisited,
  isDefended,
  movementModes,
  planTurns,
  predictNeutralReaction,
  stepCost,
  visibleArmy,
  visibleObjects,
  visitRefused,
  winTeaches,
  type MovementModes,
} from "../adventure";
import { aiKnownRegions, aiRegionThreatened } from "./regions";
import { aiPlaceFor, aiTakes } from "./stacks";

/** Everything one decision reads, gathered once per call; the caches only avoid recomputing pure values. */
export interface AiContext {
  readonly world: World;
  readonly state: GameState;
  readonly playerId: number;
  readonly player: Player;
  /** The computer's parameters on the game's difficulty (docs/mechanics/difficulty.md). */
  readonly level: AiDifficulty;
  /** Ids of the map objects the player sees (visibleObjects); in the regions mode the towns of the regions it knows. */
  readonly visible: ReadonlySet<number>;
  /** Rival heroes on the map standing on a tile the player has explored, in id order. */
  readonly rivals: readonly Hero[];
  /**
   * Gold every payment keeps: AI_GOLD_RESERVE, plus HERO_HIRE_COST while the player has no hero on the map or away
   * on a task (so the gold for a new hero builds up before anything else is bought).
   */
  readonly reserve: number;
  /** The seeded tie-break draw in [0, 1): createRng(hashSeed(seed, day, playerId, commandCount)). */
  draw(): number;
  readonly cache: Map<string, unknown>;
}

/** The decision context of `playerId` on the world. Pure. */
export function aiContext(world: World, playerId: number): AiContext {
  const { state } = world;
  const player = state.players.find((p) => p.id === playerId)!;
  // In the regions mode what is seen are regions, and no hero walks the map.
  const visible = new Set(state.lands ? aiKnownRegions(state, playerId) : visibleObjects(state, playerId));
  const rivals = (state.lands ? [] : state.heroes)
    .filter((h) => h.owner !== playerId && !isGarrisonHero(state, h.id) && isExplored(state.map, player, h.x, h.y))
    .sort((a, b) => a.id - b.id);
  let rng: (() => number) | null = null;
  return {
    world,
    state,
    playerId,
    player,
    level: AI_DIFFICULTY[state.session.difficulty],
    visible,
    rivals,
    reserve: AI_GOLD_RESERVE + (heroesOnMap(state, playerId) === 0 ? HERO_HIRE_COST : 0),
    draw: () => (rng ??= createRng(hashSeed(state.seed, state.day, playerId, state.commandCount)))(),
    cache: new Map(),
  };
}

/** Memoizes a pure value of the context under `key`. */
export function cached<T>(ctx: AiContext, key: string, make: () => T): T {
  if (!ctx.cache.has(key)) ctx.cache.set(key, make());
  return ctx.cache.get(key) as T;
}

/** One of `items` by the seeded draw (the only item when there is one). */
export function aiPick<T>(ctx: AiContext, items: readonly T[]): T {
  return items.length === 1 ? items[0] : items[Math.min(items.length - 1, Math.floor(ctx.draw() * items.length))];
}

// ---------------------------------------------------------------------------
// Strength: armyStrength is the one estimate (hero/strength.ts)

/** An own hero's army with the hero. */
export function aiHeroStrength(ctx: AiContext, hero: Hero): number {
  return cached(ctx, `own:${hero.id}`, () => armyStrength(ctx.state, hero.army, hero.id));
}

/** An army as the player sees it (visibleArmy), as stacks: the count the view gives, also when not exact. */
function viewStacks(ctx: AiContext, ref: { kind: "hero"; heroId: number } | { kind: "monster"; monsterId: number }): ArmySlot[] {
  return visibleArmy(ctx.state, ctx.playerId, ref).map((s) => newStack(s.creature, s.count, s.exp, s.path));
}

/** A rival hero's army as the player sees it, rated without its hero, times the difficulty's enemyStrengthPercent. */
export function aiSeenStrength(ctx: AiContext, rivalId: number): number {
  return cached(ctx, `seen:${rivalId}`, () =>
    Math.floor((armyStrength(ctx.state, viewStacks(ctx, { kind: "hero", heroId: rivalId }), null) * ctx.level.enemyStrengthPercent) / 100),
  );
}

/** A wandering stack as the player sees it. */
export function aiStackStrength(ctx: AiContext, monsterId: number): number {
  return cached(ctx, `stack:${monsterId}`, () => armyStrength(ctx.state, viewStacks(ctx, { kind: "monster", monsterId }), null));
}

/** The guard of a dwelling or a map artifact. */
export function aiGuardStrength(ctx: AiContext, obj: MapObject): number {
  return obj.kind === "dwelling" || obj.kind === "artifact" ? armyStrength(ctx.state, obj.guard ?? [], null) : 0;
}

/** The defenders of a rival or neutral town: its garrison stacks and its defending hero as seen. */
export function aiTownDefence(ctx: AiContext, town: TownObject): number {
  return cached(ctx, `town:${town.id}`, () => {
    const d = townDefenders(ctx.state, town.id);
    return armyStrength(ctx.state, d.army, null) + (d.heroId !== null ? aiSeenStrength(ctx, d.heroId) : 0);
  });
}

/** What holds an own town without any visiting hero: its garrison row (with the garrison hero, when there is one). */
export function aiGarrisonStrength(ctx: AiContext, town: TownObject): number {
  const rest = town.garrisonHeroId === null ? 0 : armyStrength(ctx.state, town.garrison, null);
  return armyStrength(ctx.state, garrisonRow(ctx.state, town), town.garrisonHeroId) + rest;
}

/** Whether the hero may fight the wandering stack: own strength ≥ AI_NEUTRAL_RATIO × the stack's. */
export function aiMayFightStack(ctx: AiContext, hero: Hero, monsterId: number): boolean {
  return aiHeroStrength(ctx, hero) >= AI_NEUTRAL_RATIO * aiStackStrength(ctx, monsterId);
}

/** Whether beating the wandering stack would bring the hero's stacks experience (the rule of the battle's gain, on the strengths as seen). */
export function aiStackTeaches(ctx: AiContext, hero: Hero, monsterId: number): boolean {
  return winTeaches(aiHeroStrength(ctx, hero), aiStackStrength(ctx, monsterId));
}

/** Whether the hero may fight the guard of a dwelling or map artifact. */
export function aiMayFightGuard(ctx: AiContext, hero: Hero, obj: MapObject): boolean {
  return aiHeroStrength(ctx, hero) >= AI_NEUTRAL_RATIO * aiGuardStrength(ctx, obj);
}

/** Whether the hero may attack the rival hero: own strength ≥ AI_ATTACK_RATIO × the rival's as seen. */
export function aiMayAttackHero(ctx: AiContext, hero: Hero, rivalId: number): boolean {
  return aiHeroStrength(ctx, hero) >= AI_ATTACK_RATIO * aiSeenStrength(ctx, rivalId);
}

/** Whether the hero may attack the defended town: own strength ≥ AI_ATTACK_RATIO × its defenders'. */
export function aiMayAttackTown(ctx: AiContext, hero: Hero, town: TownObject): boolean {
  return aiHeroStrength(ctx, hero) >= AI_ATTACK_RATIO * aiTownDefence(ctx, town);
}

// ---------------------------------------------------------------------------
// Resources

/** The player's resources after keeping the context's gold reserve, and `kept` gold more. */
export function aiSpendable(ctx: AiContext, kept = 0): Resources {
  const out = { ...ctx.player.resources };
  out.gold -= ctx.reserve + kept;
  return out;
}

/** Whether the player can pay `cost` and keep the context's gold reserve, and `kept` gold more. */
export function aiCanPay(ctx: AiContext, cost: Partial<Resources>, kept = 0): boolean {
  const have = aiSpendable(ctx, kept);
  return RESOURCE_IDS.every((r) => have[r] >= (cost[r] ?? 0));
}

/** How many units priced `cost` each the player can pay while keeping the reserve (`cap` when the price is nothing), and `kept` gold more. */
export function aiAffordableCount(ctx: AiContext, cost: Partial<Resources>, cap: number, kept = 0): number {
  const have = aiSpendable(ctx, kept);
  let n = cap;
  for (const r of RESOURCE_IDS) {
    const price = cost[r] ?? 0;
    if (price > 0) n = Math.min(n, Math.floor(have[r] / price));
  }
  return Math.max(0, n);
}

// ---------------------------------------------------------------------------
// Walking: a Dijkstra flood with the rules' step cost

/** What a flood may do on a tile: not enter it, enter it and stop there, or pass through it. */
type Entry = "no" | "stop" | "pass";

/**
 * The cheapest movement-point cost from `start` to every tile within `limit` (Infinity beyond), over the
 * 8 neighbours, with `step` pricing each step and `enter` deciding the tiles. Pure.
 */
function flood(state: GameState, start: Point, limit: number, step: (from: Point, to: Point) => number, enter: (i: number) => Entry): Float64Array {
  const { map } = state;
  const w = map.width;
  const cost = new Float64Array(w * map.height).fill(Infinity);
  const done = new Uint8Array(w * map.height);
  const s = tileIndex(map, start.x, start.y);
  cost[s] = 0;
  const heap = new Heap();
  heap.push(s, 0);
  while (heap.size > 0) {
    const cur = heap.pop();
    if (done[cur]) continue;
    done[cur] = 1;
    if (cur !== s && enter(cur) === "stop") continue;
    const from = { x: cur % w, y: Math.floor(cur / w) };
    for (const d of DIRS8) {
      const nx = from.x + d.x;
      const ny = from.y + d.y;
      if (!inBounds(map, nx, ny)) continue;
      const ni = ny * w + nx;
      if (done[ni] || enter(ni) === "no") continue;
      const c = cost[cur] + step(from, { x: nx, y: ny });
      if (c <= limit && c < cost[ni]) {
        cost[ni] = c;
        heap.push(ni, c);
      }
    }
  }
  return cost;
}

/** The hero's terrainPenaltyReduction total and movement modes: what planRoute and stepHero price steps with. */
export function aiWalker(ctx: AiContext, hero: Hero): { pathfinding: number; modes: MovementModes } {
  return cached(ctx, `walker:${hero.id}`, () => ({
    pathfinding: total(heroBonuses(ctx.state, hero.id), "terrainPenaltyReduction"),
    modes: movementModes(ctx.state, hero.id),
  }));
}

/**
 * Movement-point cost from a rival hero to every tile it can reach within `days` (AI_THREAT_DAYS) of its full points
 * (plain walking: the player does not read a rival's bonuses). Heroes of others and visitable objects end its walk;
 * wandering stacks stop it. The player's own heroes do not: one that stands in a pass closes it only while it stays,
 * and a threat that ends where it stands and returns when it goes would send it back and forth.
 */
function rivalReach(ctx: AiContext, rival: Hero, days = AI_THREAT_DAYS): Float64Array {
  return cached(ctx, `reach:${rival.id}:${days}`, () => {
    const { state } = ctx;
    const occ = ctx.world.occ;
    const limit = rival.maxMp * Math.max(1, days);
    const own = new Set(state.heroes.filter((h) => h.owner === ctx.playerId).map((h) => h.id));
    return flood(state, rival, limit, (a, b) => stepCost(state.map, a, b), (i) => {
      if (occ.cell[i] === CELL_BLOCKED || occ.cell[i] === CELL_MONSTER) return "no";
      return (occ.heroAt[i] !== -1 && !own.has(occ.heroAt[i])) || occ.cell[i] === CELL_VISIT ? "stop" : "pass";
    });
  });
}

/** Whether the rival can reach tile `i` within `days` days of its full movement points. */
function rivalReaches(ctx: AiContext, rival: Hero, i: number, days: number): boolean {
  return rivalReach(ctx, rival, Math.max(days, AI_THREAT_DAYS))[i] <= rival.maxMp * days;
}

/**
 * Tiles the hero keeps off: every tile within one step of a rival hero much stronger than it (the rival's
 * strength as seen ≥ AI_ATTACK_RATIO × the hero's).
 */
export function aiDangerTiles(ctx: AiContext, hero: Hero): ReadonlySet<number> {
  return cached(ctx, `danger:${hero.id}`, () => {
    const { map } = ctx.state;
    const out = new Set<number>();
    const own = aiHeroStrength(ctx, hero);
    for (const rival of ctx.rivals) {
      if (aiSeenStrength(ctx, rival.id) < AI_ATTACK_RATIO * own) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inBounds(map, rival.x + dx, rival.y + dy)) out.add(tileIndex(map, rival.x + dx, rival.y + dy));
    }
    return out;
  });
}

/** Whether a goal tile lies where a rival the hero cannot beat may walk today (difficulty's avoidsEnemyHeroes). */
function avoided(ctx: AiContext, hero: Hero, i: number): boolean {
  if (!ctx.level.avoidsEnemyHeroes) return false;
  return ctx.rivals.some((rival) => !aiMayAttackHero(ctx, hero, rival.id) && rivalReaches(ctx, rival, i, 1));
}

/** The wandering stack whose zone of control covers tile `i`, when the hero may not fight it (the tile is kept off). */
function badGuard(ctx: AiContext, hero: Hero, occ: Occupancy, i: number): boolean {
  const m = occ.guard[i];
  return m !== -1 && !aiMayFightStack(ctx, hero, m);
}

/** Whether the hero may step onto tile `i` of a route: not a danger tile, not a zone of a stack it may not fight. */
export function aiStepSafe(ctx: AiContext, hero: Hero, i: number): boolean {
  return !aiDangerTiles(ctx, hero).has(i) && !badGuard(ctx, hero, ctx.world.occ, i);
}

/**
 * Movement-point cost from the hero to every tile it may walk to within AI_MAX_GOAL_DAYS days (Infinity
 * beyond): the rules' step cost; blocked tiles, own heroes, danger tiles and the zones of stacks it may not
 * fight are not entered; visitable objects, wandering stacks and rival heroes end the walk.
 */
function heroReach(ctx: AiContext, hero: Hero): Float64Array {
  return cached(ctx, `heroReach:${hero.id}`, () => {
    const { state } = ctx;
    const occ = ctx.world.occ;
    const { pathfinding, modes } = aiWalker(ctx, hero);
    const danger = aiDangerTiles(ctx, hero);
    const limit = hero.mp + AI_MAX_GOAL_DAYS * hero.maxMp;
    return flood(state, hero, limit, (a, b) => stepCost(state.map, a, b, pathfinding, [], modes, occ), (i) => {
      if (danger.has(i) || occ.cell[i] === CELL_BLOCKED) return "no";
      const other = occ.heroAt[i];
      if (other !== -1) return state.heroes.find((h) => h.id === other)?.owner === ctx.playerId ? "no" : "stop";
      if (occ.cell[i] === CELL_MONSTER || occ.cell[i] === CELL_VISIT) return "stop";
      return badGuard(ctx, hero, occ, i) ? "no" : "pass";
    });
  });
}

/** Days until the hero gets there with `cost` movement points: 0 within today's points, then one per full day. */
function daysFor(hero: Hero, cost: number): number {
  if (cost <= hero.mp) return 0;
  return hero.maxMp > 0 ? Math.ceil((cost - hero.mp) / hero.maxMp) : Infinity;
}

// ---------------------------------------------------------------------------
// Towns

/** The player's towns in id order. */
export function aiOwnTowns(ctx: AiContext): TownObject[] {
  return ctx.state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === ctx.playerId).sort((a, b) => a.id - b.id);
}

/**
 * Whether an own town is threatened: a rival hero can reach its entrance within AI_THREAT_DAYS days and its
 * strength as seen exceeds what holds the town without a visiting hero (so the hero standing there stays).
 * With `leaving`: as the town stands once that hero is gone; a garrison hero takes the garrison with it.
 * In the regions mode a threat is what aiRegionThreatened says.
 */
export function aiTownThreatened(ctx: AiContext, town: TownObject, leaving?: Hero): boolean {
  if (ctx.state.lands) return aiRegionThreatened(ctx, town.id, leaving);
  return aiThreats(ctx, town, leaving).length > 0;
}

/** The rival heroes that threaten the own town on the adventure map, in id order; `leaving` as in aiTownThreatened. */
export function aiThreats(ctx: AiContext, town: TownObject, leaving?: Hero): readonly Hero[] {
  const emptied = leaving !== undefined && town.garrisonHeroId === leaving.id;
  return cached(ctx, `threat:${town.id}${emptied ? ":emptied" : ""}`, () => {
    const i = tileIndex(ctx.state.map, town.x, town.y);
    const held = emptied ? armyStrength(ctx.state, town.garrison, null) : aiGarrisonStrength(ctx, town);
    return ctx.rivals.filter((rival) => rivalReaches(ctx, rival, i, AI_THREAT_DAYS) && aiSeenStrength(ctx, rival.id) > held);
  });
}

/** Whether the own town would stand without defence once its visiting hero is gone: nobody in its garrison, or a rival stronger than what stays within `days` days of it. */
export function aiLeftOpen(ctx: AiContext, town: TownObject, days: number): boolean {
  if (garrisonRow(ctx.state, town).length === 0) return true;
  const i = tileIndex(ctx.state.map, town.x, town.y);
  const held = aiGarrisonStrength(ctx, town);
  return ctx.rivals.some((rival) => aiSeenStrength(ctx, rival.id) > held && rivalReaches(ctx, rival, i, days));
}

/** The town whose entrance the hero holds while the town is threatened (the hero stays there), or undefined. */
export function aiGuardedTown(ctx: AiContext, hero: Hero): TownObject | undefined {
  return aiOwnTowns(ctx).find((t) => t.x === hero.x && t.y === hero.y && aiTownThreatened(ctx, t));
}

/** What the town can hire now, from the highest tier down: the base creature of every tier with a built dwelling and stock. */
export function aiHireable(town: TownObject): { creature: string; stock: number }[] {
  const out: { creature: string; stock: number }[] = [];
  for (let tier = 7; tier >= 1; tier--) {
    const stock = town.available[tier - 1] ?? 0;
    const creature = hiredCreature(town, tier as Tier);
    if (stock > 0 && creature !== null) out.push({ creature, stock });
  }
  return out;
}

/** Whether the hero has a reason to go to the own town to recruit: creatures for hire, half of them payable, room. */
function recruitDraws(ctx: AiContext, hero: Hero, town: TownObject): boolean {
  const hire = aiHireable(town).filter(({ creature }) => aiPlaceFor(hero.army, freshStack(creature, 1)) !== null);
  if (hire.length === 0) return false;
  const half: Partial<Resources> = {};
  for (const h of hire) {
    for (const r of RESOURCE_IDS) half[r] = (half[r] ?? 0) + ((CREATURES[h.creature].cost[r] ?? 0) * h.stock) / 2;
  }
  return aiCanPay(ctx, half);
}

/** Whether the own town's mage guild holds spells the hero may learn (with its book, or one it can buy there). */
function learnDraws(ctx: AiContext, hero: Hero, town: TownObject): boolean {
  if (!hasMageGuild(ctx.state, town.id)) return false;
  if (!hasSpellBook(hero) && !aiCanPay(ctx, { gold: SPELL_BOOK_PRICE })) return false;
  const limit = learnableSpellLevel(ctx.state, hero.id);
  return town.guild.flat().some((id) => !hero.spells.includes(id) && (spellDef(id)?.level ?? Infinity) <= limit);
}

// ---------------------------------------------------------------------------
// Goals

/** A target tile a hero may walk to, its kind and its score (value ÷ (days + 1), a town with a valuable captive a little more); `cost` in movement points. */
export interface AiGoal {
  kind: AiGoalKind | "advanceInTown";
  tile: Point;
  days: number;
  cost: number;
  score: number;
}

/** Whether a visit to the object gives this hero something now (its visit rule and the effects that can act). */
function visitGives(ctx: AiContext, hero: Hero, obj: VisitableObject): boolean {
  const { state } = ctx;
  const def = mapObjectDef(obj.type);
  if (!def || hasVisited(state, obj.id, hero.id) || visitRefused(state, hero.id, obj.id)) return false;
  return def.effects.every((effect) => {
    switch (effect.kind) {
      case "levelUp":
        return hero.level + 1 < LEVEL_EXP.length && aiCanPay(ctx, effect.fee[(obj.level ?? 1) - 1] ?? {});
      case "learnSkill":
        return hero.skills.length < MAX_SECONDARY_SKILLS && (obj.skill === undefined || !hero.skills.some((s) => s.id === obj.skill));
      case "learnSpell":
        return (
          hasSpellBook(hero) &&
          (obj.spell === undefined || (!hero.spells.includes(obj.spell) && (spellDef(obj.spell)?.level ?? Infinity) <= learnableSpellLevel(state, hero.id)))
        );
      case "freeHero":
        return heroesOnMap(state, ctx.playerId) < MAX_HEROES_PER_PLAYER;
      default:
        // The effect that refills spell points (its kind ends in "Mana") gives nothing at full mana.
        return !effect.kind.endsWith("Mana") || hero.mana < maxMana(state, hero);
    }
  });
}

/** Whether the hero has a place for the wandering stack where it costs no close stack experience. */
export const aiJoins = (hero: Hero, monster: MonsterObject): boolean => aiTakes(hero.army, freshStack(monster.creature, monster.count, monster.path));

/** Whether the stack will surely join the hero (a sure join, or a sure offer for gold the player keeps the reserve after). */
function joinsSurely(ctx: AiContext, hero: Hero, monster: MonsterObject): boolean {
  if (!ctx.level.acceptsJoiners || !aiJoins(hero, monster)) return false;
  return predictNeutralReaction(ctx.state, hero.id, monster.id).every(
    (o) => o.reaction.kind === "join" || (o.reaction.kind === "joinForGold" && aiCanPay(ctx, { gold: o.reaction.cost })),
  );
}

/**
 * What the captives held in a town add to the value of capturing it: AI_CAPTIVE_TOWN_VALUE when one of them has level
 * AI_RANSOM_MIN_LEVEL or higher, whoever's it is (the card of a town in sight names its captives to everyone; docs/mechanics/captivity.md).
 */
function aiCaptiveTownValue(ctx: AiContext, town: TownObject): number {
  return ctx.state.captives.some((c) => c.townId === town.id && c.hero.level >= AI_RANSOM_MIN_LEVEL) ? AI_CAPTIVE_TOWN_VALUE : 0;
}

/**
 * Whether the player may let this hero go on an errand: it has no wound, another hero of the player stays on the map
 * and none of the player's towns is threatened, as they stand once it is gone. docs/mechanics/errands.md#the-computer-player
 */
export function aiMaySend(ctx: AiContext, hero: Hero): boolean {
  const { state, playerId } = ctx;
  if (isWounded(hero) || !state.heroes.some((h) => h.owner === playerId && h.id !== hero.id && !isGarrisonHero(state, h.id))) return false;
  return !aiOwnTowns(ctx).some((town) => aiTownThreatened(ctx, town, hero));
}

/** Whether a hero with these goals has nothing better to do than to explore: no goal but takeErrand scores above its best explore goal. */
export function aiIdle(goals: readonly AiGoal[]): boolean {
  const best = Math.max(-Infinity, ...goals.filter((g) => g.kind === "explore").map((g) => g.score));
  return goals.every((g) => g.kind === "explore" || g.kind === "takeErrand" || g.score <= best);
}

/** The goal kind the map object offers this hero, or null. */
function objectGoal(ctx: AiContext, hero: Hero, obj: MapObject): AiGoalKind | null {
  const me = ctx.playerId;
  switch (obj.kind) {
    case "town":
      if (obj.owner === me) return null;
      return !isDefended(ctx.state, obj.id) || aiMayAttackTown(ctx, hero, obj) ? "captureTown" : null;
    case "mine": {
      if (obj.owner === me) return null;
      // Its guard is met whatever way the hero comes (docs/mechanics/map-generator.md#guards-of-mines).
      const guard = mineGuard(ctx.state, obj);
      return !guard || aiMayFightStack(ctx, hero, guard.id) ? "captureMine" : null;
    }
    case "dwelling":
      if (obj.owner === me) return null;
      return !guardBlocks(obj, me) || aiMayFightGuard(ctx, hero, obj) ? "captureDwelling" : null;
    case "artifact":
      return !guardBlocks(obj, me) || aiMayFightGuard(ctx, hero, obj) ? "pickArtifact" : null;
    case "visitable":
      return visitGives(ctx, hero, obj) ? "visitObject" : null;
    case "chest":
      return "collectChest";
    case "pile":
    case "campfire":
      return "collectPile";
    case "monster":
      if (joinsSurely(ctx, hero, obj)) return "fightStack";
      if (!aiMayFightStack(ctx, hero, obj.id)) return null;
      return aiStackTeaches(ctx, hero, obj.id) ? "fightForExperience" : "fightStack";
    default:
      return null;
  }
}

/**
 * Every goal the hero may take now, with its score: seen map objects, rival heroes it may attack, own towns
 * to defend, to recruit in or to learn spells in, the nearest tiles next to unexplored land and, for a hero with
 * nothing better to do, the own towns with a tavern and free gates while the board has an errand. A goal must
 * be reachable within AI_MAX_GOAL_DAYS by the hero's flood, off danger tiles and, on difficulties that avoid
 * enemy heroes, off tiles a rival it may not beat can reach today (defending an own town excepted). The hero's
 * own tile is no goal.
 */
export function aiHeroGoals(ctx: AiContext, hero: Hero): readonly AiGoal[] {
  return cached(ctx, `goals:${hero.id}`, () => heroGoals(ctx, hero));
}

/** The way to the tile as the goals measure it: movement points and days; null when it is out of reach or a stronger rival reaches it today. */
export function aiWay(ctx: AiContext, hero: Hero, tile: Point): { cost: number; days: number } | null {
  const i = tileIndex(ctx.state.map, tile.x, tile.y);
  const cost = heroReach(ctx, hero)[i];
  const days = daysFor(hero, cost);
  return Number.isFinite(cost) && days <= AI_MAX_GOAL_DAYS && !avoided(ctx, hero, i) ? { cost, days } : null;
}

function heroGoals(ctx: AiContext, hero: Hero): AiGoal[] {
  const { state } = ctx;
  const { map } = state;
  const reach = heroReach(ctx, hero);
  const here = tileIndex(map, hero.x, hero.y);
  const goals: AiGoal[] = [];
  const add = (kind: AiGoalKind, p: Point, extra = 0) => {
    if (!inBounds(map, p.x, p.y)) return;
    const i = tileIndex(map, p.x, p.y);
    const cost = reach[i];
    if (i === here || !Number.isFinite(cost) || (kind !== "defendTown" && avoided(ctx, hero, i))) return;
    const days = daysFor(hero, cost);
    if (days > AI_MAX_GOAL_DAYS) return;
    goals.push({ kind, tile: { x: p.x, y: p.y }, days, cost, score: (AI_GOAL_VALUES[kind] + extra) / (days + 1) });
  };

  for (const obj of state.objects) {
    if (!ctx.visible.has(obj.id)) continue;
    const kind = objectGoal(ctx, hero, obj);
    // A town that holds a hero worth a ransom is worth a little more to everyone.
    if (kind) add(kind, obj, kind === "captureTown" && obj.kind === "town" ? aiCaptiveTownValue(ctx, obj) : 0);
  }
  for (const rival of ctx.rivals) {
    const onTown = state.objects.some((o) => o.kind === "town" && o.x === rival.x && o.y === rival.y);
    if (!onTown && aiMayAttackHero(ctx, hero, rival.id)) add("attackHero", rival);
  }
  for (const town of aiOwnTowns(ctx)) {
    if (aiTownThreatened(ctx, town)) add("defendTown", town);
    else if (recruitDraws(ctx, hero, town)) add("recruitInTown", town);
    else if (learnDraws(ctx, hero, town)) add("learnSpells", town);
  }

  // Exploring: the nearest explored free tiles next to unexplored land.
  let best = Infinity;
  const near: number[] = [];
  const occ = ctx.world.occ;
  for (let i = 0; i < reach.length; i++) {
    const c = reach[i];
    if (!Number.isFinite(c) || c > best || i === here || occ.cell[i] !== CELL_FREE || occ.guard[i] !== -1 || occ.heroAt[i] !== -1) continue;
    const x = i % map.width;
    const y = Math.floor(i / map.width);
    if (!DIRS8.some((d) => inBounds(map, x + d.x, y + d.y) && !isExplored(map, ctx.player, x + d.x, y + d.y))) continue;
    if (c < best) {
      best = c;
      near.length = 0;
    }
    near.push(i);
  }
  for (const i of near) add("explore", { x: i % map.width, y: Math.floor(i / map.width) });

  if (ctx.player.errands.some((offer) => offer !== null) && aiIdle(goals) && aiMaySend(ctx, hero)) {
    for (const town of aiOwnTowns(ctx)) if (hasTavern(state, town.id) && !visitingPlaceTaken(state, town)) add("takeErrand", town);
  }
  return goals;
}

/** The route planRoute would plan for the hero to `tile` (a hero standing there counts as the route's end). */
function routeTo(ctx: AiContext, hero: Hero, tile: Point): Point[] | null {
  const { state } = ctx;
  let occ = ctx.world.occ;
  const i = tileIndex(state.map, tile.x, tile.y);
  if (occ.heroAt[i] !== -1 && occ.heroAt[i] !== hero.id) {
    const heroAt = occ.heroAt.slice();
    heroAt[i] = -1;
    occ = { ...occ, heroAt };
  }
  const { pathfinding, modes } = aiWalker(ctx, hero);
  return findPath(state.map, occ, hero, tile, pathfinding, [], modes);
}

/** The way to the tile (aiWay) when the route the hero would walk there is safe and no longer than the goals allow, else null. */
export function aiWalkTo(ctx: AiContext, hero: Hero, tile: Point): { cost: number; days: number } | null {
  return cached(ctx, `walkTo:${hero.id}:${tile.x},${tile.y}`, () => {
    const way = aiWay(ctx, hero, tile);
    const path = way && routeTo(ctx, hero, tile);
    return path && aiRouteFits(ctx, hero, path, AI_MAX_GOAL_DAYS) ? way : null;
  });
}

/** Whether the route keeps off danger tiles and unfightable zones and ends within `days` days (planTurns), 0 for today. */
export function aiRouteFits(ctx: AiContext, hero: Hero, path: Point[], days: number): boolean {
  const { map } = ctx.state;
  if (path.length === 0) return false;
  for (let k = 0; k < path.length; k++) {
    const i = tileIndex(map, path[k].x, path[k].y);
    if (!aiStepSafe(ctx, hero, i)) return false;
  }
  const { pathfinding, modes } = aiWalker(ctx, hero);
  const plan = planTurns(map, hero, path, pathfinding, [], modes, ctx.world.occ);
  return plan[plan.length - 1].turn <= days;
}

const samePoint = (a: Point | undefined, b: Point): boolean => !!a && a.x === b.x && a.y === b.y;

/** A goal with the route the hero would walk to it. */
export interface AiChoice {
  goal: AiGoal;
  path: Point[];
}

/**
 * The hero's goal, of all it has or of those in `among`: the highest score, then the lowest cost; on a full tie the end
 * of the hero's current route stays chosen, else the seeded draw decides. A goal whose route (findPath, as planRoute) is
 * missing, unsafe or longer than `days` days is dropped and the next one taken. Null when no goal is left.
 */
export function aiChooseGoal(ctx: AiContext, hero: Hero, among: readonly AiGoal[] = aiHeroGoals(ctx, hero), days = AI_MAX_GOAL_DAYS): AiChoice | null {
  const goals = [...among].sort((a, b) => b.score - a.score || a.cost - b.cost);
  const current = hero.path[hero.path.length - 1];
  while (goals.length > 0) {
    const top = goals.filter((g) => g.score === goals[0].score && g.cost === goals[0].cost);
    const goal = top.find((g) => samePoint(current, g.tile)) ?? aiPick(ctx, top);
    const path = routeTo(ctx, hero, goal.tile);
    if (path && aiRouteFits(ctx, hero, path, days)) return { goal, path };
    goals.splice(goals.indexOf(goal), 1);
  }
  return null;
}

// ---------------------------------------------------------------------------

/** Binary min-heap of tile indices by priority. */
class Heap {
  private items: number[] = [];
  private prio: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, priority: number): void {
    this.items.push(item);
    this.prio.push(priority);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.prio[p] <= this.prio[i]) break;
      this.swap(i, p);
      i = p;
    }
  }

  pop(): number {
    const top = this.items[0];
    const lastItem = this.items.pop()!;
    const lastPrio = this.prio.pop()!;
    if (this.items.length > 0) {
      this.items[0] = lastItem;
      this.prio[0] = lastPrio;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.prio[l] < this.prio[m]) m = l;
        if (r < this.items.length && this.prio[r] < this.prio[m]) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    [this.prio[a], this.prio[b]] = [this.prio[b], this.prio[a]];
  }
}
