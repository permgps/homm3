// Errands: the board of a player, sending a hero away and what happens when it comes back — the outcome, its reward
// and the wound. A hero away is in GameState.absences and nowhere else. docs/mechanics/errands.md
import { addStack, newStack, roadsFrom, rollState, type Absence, type BonusSpec, type Command, type CommandOutcome, type ErrandOffer, type GameState, type Hero, type Player, type Point, type Rejection, type TownObject } from "../core";
import { CREATURES, ERRANDS, FACTIONS, errandDef, errandStep, goalParts, randomArtifacts, type ErrandReward } from "../content";
import {
  DAYS_PER_WEEK,
  ERRAND_CHANCE_BASE,
  ERRAND_CHANCE_FIT,
  ERRAND_CHANCE_MAX,
  ERRAND_CHANCE_MIN,
  ERRAND_CHANCE_PER_LEVEL,
  ERRAND_EXPERIENCE,
  ERRAND_OFFERS,
  HERO_HIRE_COST,
  MAX_HEROES_PER_PLAYER,
  WOUND_DAYS,
  WOUND_MOVEMENT_PERCENT,
} from "../config";
import { addEffect, addExperience, addPrimary, assembleCompleted, giveArtifact, hasPendingChoice, type HeroEvent } from "../hero";
import { getTown } from "./buildings";
import { leaveMap, nearestTown, saveToPool } from "./captivity";
import { garrisonRow } from "./defense";
import type { ErrandGain, ErrandOutcome, TownEvent } from "./events";
import { heroesOnMap, joinedArmy, visitingPlaceTaken } from "./garrison";
import { hasTavern, offerFreeHero } from "./tavern";

/** The command that sends a hero away: errandRefusal alone checks it. */
export type ErrandCommand = Extract<Command, { type: "sendOnErrand" }>;

/** The wound of a failed errand (docs/mechanics/errands.md#what-we-adopt), and where it comes from. */
const WOUND: BonusSpec = { type: "movementLandPercent", value: WOUND_MOVEMENT_PERCENT, mode: "add", duration: { kind: "days", days: WOUND_DAYS } };
const WOUND_SOURCE = { kind: "errand", id: "wound" } as const;

const playerOf = (state: GameState, playerId: number): Player | undefined => state.players.find((p) => p.id === playerId);

/** One of `items` drawn with equal chance from the game's stored RNG. Mutates the RNG. */
const draw = <T>(state: GameState, items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(rollState(state) * items.length))];

// ---------------------------------------------------------------------------
// The chance

/** The chance of a success in percent from its parts, held within its bounds. Pure. docs/mechanics/errands.md#formula */
export function chanceWithin(base: number, level: number, fits: boolean): number {
  const chance = base + ERRAND_CHANCE_PER_LEVEL * (level - 1) + (fits ? ERRAND_CHANCE_FIT : 0);
  return Math.min(ERRAND_CHANCE_MAX, Math.max(ERRAND_CHANCE_MIN, chance));
}

/** Whether the hero fits the errand: of a class it names, or with a skill it names at any level. Pure. */
export function fitsErrand(hero: Hero, errandId: string): boolean {
  const fits = errandDef(errandId)?.fits;
  return !!fits && (fits.classes.includes(hero.classId) || hero.skills.some((s) => fits.skills.includes(s.id)));
}

/** The hero's chance of a success in percent on the errand, or on the chain's step (0-based); 0 for an unknown one. Pure. */
export function errandChance(hero: Hero, errandId: string, step: number | null): number {
  const task = errandStep(errandId, step);
  return task ? chanceWithin(ERRAND_CHANCE_BASE[task.difficulty], hero.level, fitsErrand(hero, errandId)) : 0;
}

/** Whether the hero carries the wound of a failed errand. Pure. */
export function isWounded(hero: Hero): boolean {
  return hero.effects.some((e) => e.source.kind === WOUND_SOURCE.kind && e.source.id === WOUND_SOURCE.id);
}

// ---------------------------------------------------------------------------
// The board

/** Whether a hero of the player is away on the errand (on any step of a chain). */
const underWay = (state: GameState, playerId: number, errandId: string): boolean => state.absences.some((a) => a.owner === playerId && a.errand === errandId);

/** The next step of the player's active chain as an offer, or null: no chain is active, or a hero is away on it. */
function nextStep(state: GameState, player: Player): ErrandOffer | null {
  const chain = player.errandChain;
  return chain && !underWay(state, player.id, chain.errand) ? { errand: chain.errand, step: chain.step } : null;
}

/**
 * Draws the player's board anew: the next step of its active chain in the first place, the other places with
 * distinct errands of equal weight — none under way, no finished chain, no other chain while one is active or
 * already on the board. A place stays empty when nothing is left. Heroes under way are not touched. A player out of
 * the game gets no board. Called at the game's creation and at every week start. Emits errandsRefreshed. Mutates.
 */
export function refreshErrands(state: GameState, playerId: number): TownEvent[] {
  const player = playerOf(state, playerId);
  if (!player || player.eliminated) return [];
  const first = nextStep(state, player);
  const board: (ErrandOffer | null)[] = first ? [first] : [];
  let open = Object.keys(ERRANDS).filter((id) => !underWay(state, playerId, id));
  if (player.errandChain) open = open.filter((id) => !errandDef(id)!.chain);
  else open = open.filter((id) => !player.errandChainsDone.includes(id));
  while (board.length < ERRAND_OFFERS) {
    if (open.length === 0) {
      board.push(null);
      continue;
    }
    const id = draw(state, open);
    const { chain } = errandDef(id)!;
    board.push({ errand: id, step: chain ? 0 : null });
    open = open.filter((other) => other !== id && !(chain && errandDef(other)!.chain));
  }
  player.errands = board;
  return [{ type: "errandsRefreshed", playerId }];
}

/**
 * The player's hero succeeded in the chain's step: the next one comes to the first empty place at once, the last one
 * ends the chain. On the first day of a week the redraw that follows announces the board, so nothing is told twice. Mutates.
 */
function advanceChain(state: GameState, player: Player, errandId: string, step: number): TownEvent[] {
  if (step + 1 >= errandDef(errandId)!.steps.length) {
    player.errandChain = null;
    player.errandChainsDone.push(errandId);
    return [];
  }
  player.errandChain = { errand: errandId, step: step + 1 };
  const place = player.errands.indexOf(null);
  if (place < 0) return [];
  player.errands[place] = nextStep(state, player);
  return state.day % DAYS_PER_WEEK === 0 ? [] : [{ type: "errandsRefreshed", playerId: player.id }];
}

// ---------------------------------------------------------------------------
// Sending

/**
 * Why the player may not send the hero on the errand, or null when the command is accepted. "invalid": not its hero
 * on the map, not its town, no such place of a board; "rule": the town has no tavern, the hero is neither its
 * visiting nor its garrison hero, the place is empty; "pendingChoice"; "wounded"; "heroLimit": a garrison hero would
 * be one more than MAX_HEROES_PER_PLAYER (never in the regions mode, which counts it already). Pure. docs/mechanics/errands.md#what-we-adopt
 */
export function errandRefusal(state: GameState, playerId: number, cmd: ErrandCommand): Rejection | null {
  const player = playerOf(state, playerId);
  const hero = state.heroes.find((h) => h.id === cmd.heroId);
  const town = getTown(state, cmd.townId);
  if (!player || hero?.owner !== playerId || town?.owner !== playerId) return "invalid";
  if (!Number.isInteger(cmd.slot) || cmd.slot < 0 || cmd.slot >= ERRAND_OFFERS) return "invalid";
  const inside = town.garrisonHeroId === hero.id;
  if (!hasTavern(state, town.id) || (!inside && town.visitingHeroId !== hero.id)) return "rule";
  const offer = player.errands[cmd.slot];
  if (!offer || !errandStep(offer.errand, offer.step)) return "rule";
  if (hasPendingChoice(state, hero.id)) return "pendingChoice";
  if (isWounded(hero)) return "wounded";
  return inside && !state.lands && heroesOnMap(state, playerId) >= MAX_HEROES_PER_PLAYER ? "heroLimit" : null;
}

/**
 * Sends the visiting or garrison hero of the town on the errand of the board's place: it leaves the map with its army
 * and artifacts, without a route or a sleep mark, until the day of return. The place stays empty; the first step of
 * a chain makes the chain active. Emits heroSentOnErrand. Mutates after validating.
 */
export function sendOnErrand(state: GameState, playerId: number, cmd: ErrandCommand): CommandOutcome<TownEvent> {
  const refusal = errandRefusal(state, playerId, cmd);
  if (refusal !== null) return { ok: false, reason: refusal };
  const player = playerOf(state, playerId)!;
  const hero = state.heroes.find((h) => h.id === cmd.heroId)!;
  const { errand, step } = player.errands[cmd.slot]!;
  const returnDay = state.day + errandStep(errand, step)!.days;
  player.errands[cmd.slot] = null;
  if (step !== null) player.errandChain = { errand, step };
  leaveMap(state, hero);
  hero.path = [];
  delete hero.asleep;
  state.absences.push({ hero, owner: playerId, errand, step, townId: cmd.townId, returnDay });
  return { ok: true, events: [{ type: "heroSentOnErrand", heroId: hero.id, owner: playerId, townId: cmd.townId, errand, step, returnDay }] };
}

// ---------------------------------------------------------------------------
// The reward

/** Creatures for the hero: its army, else the garrison of the town, else their hiring price in gold. Mutates. */
function giveCreatures(state: GameState, player: Player, hero: Hero, town: TownObject, creature: string, count: number): ErrandGain {
  for (const [army, to] of [[hero.army, "army"], [garrisonRow(state, town), "garrison"]] as const) {
    if (!addStack(army, newStack(creature, count))) continue;
    return { kind: "creatures", creature, count, to };
  }
  return giveGold(player, count * (CREATURES[creature].cost.gold ?? 0));
}

function giveGold(player: Player, amount: number): ErrandGain {
  player.resources.gold += amount;
  return { kind: "gold", amount };
}

/** Gives the hero, back in the town, one thing of the table; returns what was really received and the hero's events. Mutates. */
function giveReward(state: GameState, player: Player, hero: Hero, town: TownObject, reward: ErrandReward): { gain: ErrandGain; events: HeroEvent[] } {
  switch (reward.kind) {
    case "gold":
      return { gain: giveGold(player, reward.amount), events: [] };
    case "resource": {
      const resource = reward.pool.length > 1 ? draw(state, reward.pool) : reward.pool[0];
      player.resources[resource] += reward.amount;
      return { gain: { kind: "resource", resource, amount: reward.amount }, events: [] };
    }
    case "creatures": {
      const tier = reward.tiers.length > 1 ? draw(state, reward.tiers) : reward.tiers[0];
      const creature = FACTIONS[player.faction].creatures[tier].base;
      return { gain: giveCreatures(state, player, hero, town, creature, reward.weeks * CREATURES[creature].growth), events: [] };
    }
    case "artifact": {
      const artifact = draw(state, randomArtifacts(reward.class, goalParts(state.session.challenge.id)));
      const location = giveArtifact(state, hero.id, artifact);
      return { gain: { kind: "artifact", artifact }, events: "slot" in location ? assembleCompleted(state, hero.id, [location.slot]) : [] };
    }
    case "primary": {
      const skill = reward.options.length > 1 ? draw(state, reward.options) : reward.options[0];
      return { gain: { kind: "primary", skill, amount: reward.amount }, events: addPrimary(state, hero.id, skill, reward.amount) };
    }
    case "hero": {
      const heroDefId = offerFreeHero(state, player.id);
      return { gain: heroDefId === null ? giveGold(player, HERO_HIRE_COST) : { kind: "hero", heroDefId }, events: [] };
    }
  }
}

// ---------------------------------------------------------------------------
// The return

/** The hero steps out at the town's gates, or into its garrison when they are taken; false when neither has room. Mutates. */
function arrive(state: GameState, absence: Absence, town: TownObject): boolean {
  const { hero } = absence;
  const inside = visitingPlaceTaken(state, town);
  if (inside) {
    const army = town.garrisonHeroId === null ? joinedArmy(hero.army, town.garrison) : null;
    if (!army) return false;
    hero.army = army;
    town.garrison = [];
    town.garrisonHeroId = hero.id;
  } else {
    town.visitingHeroId = hero.id;
  }
  hero.x = town.x;
  hero.y = town.y;
  state.absences = state.absences.filter((a) => a !== absence);
  state.heroes.push(hero);
  return true;
}

/** Where a hero comes home when its town is lost: the player's nearest town, in the regions mode by the number of roads, the smaller id on a tie. */
function homeInstead(state: GameState, playerId: number, left: TownObject | undefined, at: Point): TownObject | undefined {
  if (!state.lands || !left) return nearestTown(state, playerId, left ?? at);
  const roads = roadsFrom(state.lands.regions, left.id);
  const far = (town: TownObject) => roads.get(town.id) ?? Infinity;
  return state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId).sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
}

/** The absence is due: the hero comes back and its errand's outcome is rolled, or it waits, or it has nowhere to go. Mutates. */
function comeHome(state: GameState, absence: Absence): (TownEvent | HeroEvent)[] {
  const { hero, owner, errand, step } = absence;
  const player = playerOf(state, owner)!;
  const back = (townId: number | null, outcome: ErrandOutcome, reward: ErrandGain[]): TownEvent => ({ type: "heroReturned", heroId: hero.id, defId: hero.defId, owner, townId, errand, step, outcome, reward });

  const left = getTown(state, absence.townId);
  const town = left?.owner === owner ? left : homeInstead(state, owner, left, hero);
  if (!town) {
    state.absences = state.absences.filter((a) => a !== absence);
    saveToPool(state, hero);
    return [back(null, "noTown", [])];
  }
  if (!arrive(state, absence, town)) return [];

  const task = errandStep(errand, step);
  if (!task || rollState(state) * 100 >= errandChance(hero, errand, step)) {
    if (task && rollState(state) < 0.5) return [back(town.id, "wound", []), ...addEffect(state, hero.id, WOUND, WOUND_SOURCE)];
    return [back(town.id, "nothing", [])];
  }
  const before = hero.exp;
  const events: (TownEvent | HeroEvent)[] = addExperience(state, hero.id, ERRAND_EXPERIENCE[task.difficulty]);
  // What the hero really got, with its own experience bonus.
  const gains: ErrandGain[] = [{ kind: "experience", amount: hero.exp - before }];
  for (const reward of task.reward) {
    const given = giveReward(state, player, hero, town, reward);
    gains.push(given.gain);
    events.push(...given.events);
  }
  if (step !== null) events.push(...advanceChain(state, player, errand, step));
  return [back(town.id, "success", gains), ...events];
}

/**
 * The errands' step of a day start, after the captives' escapes: the heroes whose day of return has come, in the order
 * of their ids. A hero for whom there is no room in its town waits and tries again the next day; its outcome is
 * rolled only when it is back. Emits heroReturned, then what followed from the reward. Mutates.
 */
export function errandsDayStart(state: GameState): (TownEvent | HeroEvent)[] {
  const due = state.absences.filter((a) => state.day >= a.returnDay).sort((a, b) => a.hero.id - b.hero.id);
  return due.flatMap((absence) => comeHome(state, absence));
}
