// Heroes held after a lost battle: their capture, the holder's and the former owner's commands, the escape, what
// happens when a town changes hands or a player leaves the game, and the return of a hero to its tavern (after a
// retreat or a surrender too). docs/mechanics/captivity.md
import {
  newStack,
  roadsFrom,
  type ArmySlot,
  type BonusSpec,
  type Captive,
  type Command,
  type CommandOutcome,
  type GameState,
  type Hero,
  type Player,
  type Point,
  type Rejection,
  type TavernMark,
  type TownObject,
} from "../core";
import { FACTIONS, HEROES } from "../content";
import {
  CAPTIVE_ARMY_COUNT,
  CAPTIVE_ESCAPE_DAYS,
  CAPTIVE_MERCY_MORALE,
  CAPTIVE_SERVICE_DAYS,
  DAYS_PER_WEEK,
  HERO_HIRE_COST,
  MAX_HEROES_PER_PLAYER,
  RANSOM_BASE,
  RANSOM_PER_LEVEL,
  BOND_RANSOM_PERCENT,
} from "../config";
import { addEffect, heroMovementPoints, maxMana, bondBetween, type HeroEvent } from "../hero";
import { getTown } from "./buildings";
import type { TownEvent } from "./events";
import { heroesOnMap, visitingPlaceTaken } from "./garrison";
import { hasTavern, placeProtected, setTavernPlace } from "./tavern";

/** The commands about a hero that is held, not one on the map: they are checked by captiveRefusal alone. */
export type CaptiveCommand = Extract<Command, { type: "ransomHero" | "recruitCaptive" | "releaseCaptive" | "setRansomAllowed" }>;

/** What a holder's heroes get for a captive let go (docs/mechanics/captivity.md#what-may-become-of-a-captive). */
const MERCY: BonusSpec = { type: "morale", value: CAPTIVE_MERCY_MORALE, mode: "add", duration: { kind: "untilEndOfWeek" } };

const isEliminated = (state: GameState, playerId: number): boolean => state.players.find((p) => p.id === playerId)?.eliminated ?? true;

/** Captives in the order of their hero ids: the order in which several are settled at once. */
const byId = (captives: readonly Captive[]): Captive[] => [...captives].sort((a, b) => a.hero.id - b.hero.id);

/** `count` creatures of the first tier of the hero's faction, the army of a hero that comes back without one. */
export function firstTierArmy(defId: string, count: number): ArmySlot[] {
  const creature = FACTIONS[HEROES[defId]?.faction ?? ""]?.creatures[1]?.base;
  return creature ? [newStack(creature, count)] : [];
}

/** The captive's ransom in gold. Pure. docs/mechanics/captivity.md#formula */
export function ransomPrice(_state: GameState, captive: Captive): number {
  const full = RANSOM_BASE + RANSOM_PER_LEVEL * captive.hero.level;
  // Taken by a hero it is bonded to (rivals apart): less is asked, rounded down (docs/mechanics/hero-bonds.md#formula).
  const bond = captive.capturedBy === null ? null : bondBetween(captive.hero.defId, captive.capturedBy);
  return bond && bond.kind !== "rivals" ? Math.floor((full * BOND_RANSOM_PERCENT) / 100) : full;
}

// ---------------------------------------------------------------------------
// Leaving the map and coming back to a tavern

/** The hero is no visiting hero of any town any more. Mutates. */
export function leaveTowns(state: GameState, heroId: number): void {
  for (const obj of state.objects) if (obj.kind === "town" && obj.visitingHeroId === heroId) obj.visitingHeroId = null;
}

/** Takes the hero out of GameState.heroes and out of any town it stood in or led the garrison of. Mutates. */
export function leaveMap(state: GameState, hero: Hero): void {
  state.heroes = state.heroes.filter((h) => h.id !== hero.id);
  leaveTowns(state, hero.id);
  for (const town of state.objects) if (town.kind === "town" && town.garrisonHeroId === hero.id) town.garrisonHeroId = null;
}

/** Puts the hero, as it is now and without a route, into the pool as a saved hero. Mutates. */
export function saveToPool(state: GameState, hero: Hero): void {
  const saved = { ...(JSON.parse(JSON.stringify(hero)) as Hero), path: [] };
  state.heroPool = [...state.heroPool.filter((e) => e.defId !== hero.defId), { defId: hero.defId, saved }];
}

/** Whether the player's turn of the present day is already over. */
function turnOver(state: GameState, playerId: number): boolean {
  const order = state.session.turnOrder;
  const own = order.indexOf(playerId);
  return own >= 0 && own < order.indexOf(state.currentPlayer);
}

/**
 * The return of a hero to its player's tavern (docs/mechanics/captivity.md#formula), saved in the pool as it is
 * now. "freed" (released, escaped, its town retaken, its holder out of the game): place 1 unless protected, else
 * place 2 unless protected, else it waits in the pool. "left" (a retreat, a surrender): place 1 always; a protected
 * hero there moves with its mark to place 2, or waits in the pool when that is protected too, its player then
 * getting HERO_HIRE_COST gold for a free hire. A player out of the game gets nobody: the hero is a novice of the
 * pool. `atDayStart`: called by the day start, when nobody's turn of the day has begun. Mutates.
 */
export function returnToTavern(state: GameState, playerId: number, hero: Hero, how: "freed" | "left", opts: { atDayStart?: boolean } = {}): void {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) {
    state.heroPool = [...state.heroPool.filter((e) => e.defId !== hero.defId), { defId: hero.defId }];
    return;
  }
  saveToPool(state, hero);
  // A place that offered this very hero offers it no more.
  player.tavern.forEach((id, i) => {
    if (id === hero.defId) setTavernPlace(player, i as 0 | 1, null, null);
  });
  const mark: TavernMark = { day: state.day, free: false, turnOver: !opts.atDayStart && turnOver(state, playerId) };
  if (how === "left") {
    if (placeProtected(state, player, 0)) pushOut(state, player);
    setTavernPlace(player, 0, hero.defId, mark);
    return;
  }
  const place = ([0, 1] as const).find((i) => !placeProtected(state, player, i));
  if (place !== undefined) setTavernPlace(player, place, hero.defId, mark);
}

/** The protected hero of place 1 makes room: to place 2 with its mark, or into the pool when that is protected too. */
function pushOut(state: GameState, player: Player): void {
  const mark = player.tavernMarks[0];
  if (!placeProtected(state, player, 1)) setTavernPlace(player, 1, player.tavern[0], mark);
  else if (mark?.free) player.resources.gold += HERO_HIRE_COST;
}

// ---------------------------------------------------------------------------
// The capture

/** The player's town nearest to the point in a straight line, a tie going to the smaller id. Pure. */
export function nearestTown(state: GameState, playerId: number, at: Point): TownObject | undefined {
  const distance = (t: TownObject) => (t.x - at.x) ** 2 + (t.y - at.y) ** 2;
  return state.objects
    .filter((o): o is TownObject => o.kind === "town" && o.owner === playerId)
    .sort((a, b) => distance(a) - distance(b) || a.id - b.id)[0];
}

/** The player's own region with the fewest roads to the region, over any regions, the smaller id on a tie (docs/mechanics/war-of-lands.md#formula). Pure. */
export function nearestRegion(state: GameState, playerId: number, regionId: number): TownObject | undefined {
  const roads = roadsFrom(state.lands?.regions ?? [], regionId);
  const far = (town: TownObject) => roads.get(town.id) ?? Infinity;
  return state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId).sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
}

/**
 * Player `holder` takes the beaten hero: it goes to the battle's town when that is the holder's now, else to the
 * holder's town nearest to the battle (in the regions mode by the number of roads), and loses its army, its timed effects, its route and its sleep mark. The
 * hero must have left the map already. Null when the holder has no town: nothing is changed. Mutates.
 */
export function captureHero(state: GameState, hero: Hero, holder: number, battle: { at: Point; townId: number | null; capturedBy: string | null }): TownEvent[] | null {
  const here = battle.townId === null ? undefined : getTown(state, battle.townId);
  const nearest = () => (state.lands && here ? nearestRegion(state, holder, here.id) : nearestTown(state, holder, battle.at));
  const town = here?.owner === holder ? here : nearest();
  if (!town) return null;
  const held: Hero = { ...hero, army: [], effects: hero.effects.filter((e) => e.duration.kind === "permanent"), path: [] };
  delete held.asleep;
  state.captives.push({
    hero: held,
    holder,
    townId: town.id,
    capturedDay: state.day,
    serviceDay: state.day + CAPTIVE_SERVICE_DAYS,
    escapeDay: state.day + CAPTIVE_ESCAPE_DAYS,
    ransomAllowed: true,
    capturedBy: battle.capturedBy,
  });
  return [{ type: "heroCaptured", heroId: held.id, defId: held.defId, owner: held.owner, holder, townId: town.id, cause: "battle" }];
}

// ---------------------------------------------------------------------------
// The commands

/** The captive the command names, when the player may name it: its former owner for a ransom, its holder otherwise. */
function namedCaptive(state: GameState, playerId: number, cmd: CaptiveCommand): Captive | undefined {
  return state.captives.find((c) => c.hero.id === cmd.heroId && (cmd.type === "ransomHero" ? c.hero.owner : c.holder) === playerId);
}

/** Why a captive may not step out at the town's gates as the player's hero for `price` gold, or null. */
function arrivalRefusal(state: GameState, playerId: number, town: TownObject, price: number): Rejection | null {
  if (visitingPlaceTaken(state, town)) return "placeTaken";
  if (heroesOnMap(state, playerId) >= MAX_HEROES_PER_PLAYER) return "heroLimit";
  return state.players.find((p) => p.id === playerId)!.resources.gold < price ? "resources" : null;
}

/**
 * Why the player's command about a captive is refused, or null when it is accepted
 * (docs/mechanics/captivity.md#what-may-become-of-a-captive). "invalid": no such captive of this player, or no such
 * town; then the conditions in the table's order. Pure.
 */
export function captiveRefusal(state: GameState, playerId: number, cmd: CaptiveCommand): Rejection | null {
  const captive = namedCaptive(state, playerId, cmd);
  if (!captive) return "invalid";
  switch (cmd.type) {
    case "ransomHero": {
      const town = getTown(state, cmd.townId);
      if (town?.owner !== playerId) return "invalid";
      if (!captive.ransomAllowed) return "ransomForbidden";
      if (!hasTavern(state, town.id)) return "rule";
      return arrivalRefusal(state, playerId, town, ransomPrice(state, captive));
    }
    case "recruitCaptive": {
      const town = getTown(state, captive.townId);
      if (!town) return "invalid";
      return state.day < captive.serviceDay ? "tooEarly" : arrivalRefusal(state, playerId, town, HERO_HIRE_COST);
    }
    case "releaseCaptive":
      return null;
    case "setRansomAllowed":
      return typeof cmd.allowed === "boolean" ? null : "invalid";
  }
}

/** The captive is held no more. */
function endCaptivity(state: GameState, captive: Captive): void {
  state.captives = state.captives.filter((c) => c !== captive);
}

/** The captive steps out at the town's gates as the player's hero, as after a hire. Mutates. */
function arrive(state: GameState, captive: Captive, playerId: number, town: TownObject): void {
  endCaptivity(state, captive);
  const { hero } = captive;
  hero.owner = playerId;
  hero.x = town.x;
  hero.y = town.y;
  hero.army = firstTierArmy(hero.defId, CAPTIVE_ARMY_COUNT);
  state.heroes.push(hero);
  hero.maxMp = heroMovementPoints(state, hero);
  hero.mp = hero.maxMp;
  hero.mana = Math.max(hero.mana, maxMana(state, hero));
  town.visitingHeroId = hero.id;
}

/** The captive goes back to its former owner's tavern, or to the pool as a novice when that player is out of the game. Mutates. */
function free(state: GameState, captive: Captive, opts: { atDayStart?: boolean } = {}): void {
  endCaptivity(state, captive);
  captive.hero.army = firstTierArmy(captive.hero.defId, CAPTIVE_ARMY_COUNT);
  returnToTavern(state, captive.hero.owner, captive.hero, "freed", opts);
}

/** The holder's heroes gain their morale for a release, once a week. Mutates. */
function rewardMercy(state: GameState, player: Player): HeroEvent[] {
  const week = Math.floor(state.day / DAYS_PER_WEEK);
  if (player.mercyWeek === week) return [];
  player.mercyWeek = week;
  const heroes = [...state.heroes, ...state.absences.map((a) => a.hero)].filter((h) => h.owner === player.id);
  return heroes.flatMap((h) => addEffect(state, h.id, MERCY, { kind: "captivity", id: "mercy" }));
}

/** Runs the player's command about a captive (docs/mechanics/captivity.md#what-may-become-of-a-captive). Mutates after validating. */
export function captiveCommand(state: GameState, playerId: number, cmd: CaptiveCommand): CommandOutcome<TownEvent | HeroEvent> {
  const refusal = captiveRefusal(state, playerId, cmd);
  if (refusal !== null) return { ok: false, reason: refusal };
  const captive = namedCaptive(state, playerId, cmd)!;
  const { hero, holder } = captive;
  const formerOwner = hero.owner;
  const player = state.players.find((p) => p.id === playerId)!;
  switch (cmd.type) {
    case "ransomHero": {
      const price = ransomPrice(state, captive);
      player.resources.gold -= price;
      state.players.find((p) => p.id === holder)!.resources.gold += price;
      arrive(state, captive, playerId, getTown(state, cmd.townId)!);
      return { ok: true, events: [{ type: "heroRansomed", heroId: hero.id, owner: playerId, holder, townId: cmd.townId, price }] };
    }
    case "recruitCaptive": {
      player.resources.gold -= HERO_HIRE_COST;
      arrive(state, captive, playerId, getTown(state, captive.townId)!);
      return { ok: true, events: [{ type: "captiveJoined", heroId: hero.id, owner: playerId, formerOwner, townId: captive.townId }] };
    }
    case "releaseCaptive":
      free(state, captive);
      return {
        ok: true,
        events: [{ type: "captiveReleased", heroId: hero.id, defId: hero.defId, owner: formerOwner, holder, cause: "released" }, ...rewardMercy(state, player)],
      };
    case "setRansomAllowed":
      captive.ransomAllowed = cmd.allowed;
      return { ok: true, events: [] };
  }
}

// ---------------------------------------------------------------------------
// The day start, a town that changes hands, a player that leaves the game

/**
 * The captives' step of a day start, after the taverns' redraw: those whose escape day has come run away, in the
 * order of their ids; then those whose first day of service is among the `days` that have just passed are announced. Mutates.
 */
export function captivesDayStart(state: GameState, days = 1): TownEvent[] {
  const events: TownEvent[] = [];
  for (const captive of byId(state.captives)) {
    if (state.day < captive.escapeDay) continue;
    const { hero, holder } = captive;
    free(state, captive, { atDayStart: true });
    events.push({ type: "captiveEscaped", heroId: hero.id, defId: hero.defId, owner: hero.owner, holder });
  }
  for (const captive of byId(state.captives)) if (captive.serviceDay <= state.day && captive.serviceDay > state.day - days) events.push({ type: "captiveReady", heroId: captive.hero.id });
  return events;
}

/**
 * Settles the captives of a town that has just got its present owner: those of that very player are free; the
 * others pass to it, their service term anew (at once when their former owner is out of the game), their escape
 * as before, their ransom allowed. Mutates.
 */
export function captivesOfTakenTown(state: GameState, townId: number): TownEvent[] {
  const owner = getTown(state, townId)?.owner ?? null;
  const events: TownEvent[] = [];
  if (owner === null) return events;
  for (const captive of byId(state.captives)) {
    const { hero, holder } = captive;
    if (captive.townId !== townId || holder === owner) continue;
    if (hero.owner === owner) {
      free(state, captive);
      events.push({ type: "captiveReleased", heroId: hero.id, defId: hero.defId, owner, holder, cause: "townRetaken" });
      continue;
    }
    captive.holder = owner;
    captive.serviceDay = isEliminated(state, hero.owner) ? state.day : state.day + CAPTIVE_SERVICE_DAYS;
    captive.ransomAllowed = true;
    events.push({ type: "heroCaptured", heroId: hero.id, defId: hero.defId, owner: hero.owner, holder: owner, townId, cause: "townTaken" });
  }
  return events;
}

/**
 * The player leaves the game: the captives it holds go back to their living owners' taverns, the others to the pool
 * as novices; its own heroes in captivity may serve their holders from today on; its saved and absent heroes become
 * novices of the pool; its tavern is emptied. Changes nothing the second time. Mutates.
 */
export function captivesOfLeavingPlayer(state: GameState, playerId: number): TownEvent[] {
  const events: TownEvent[] = [];
  for (const captive of byId(state.captives)) {
    const { hero, holder } = captive;
    if (holder === playerId) {
      free(state, captive);
      events.push({ type: "captiveReleased", heroId: hero.id, defId: hero.defId, owner: hero.owner, holder, cause: "holderEliminated" });
    } else if (hero.owner === playerId && captive.serviceDay > state.day) {
      captive.serviceDay = state.day;
      events.push({ type: "captiveReady", heroId: hero.id });
    }
  }
  state.heroPool = state.heroPool.map((e) => (e.saved?.owner === playerId ? { defId: e.defId } : e));
  const away = state.absences.filter((a) => a.owner === playerId).map((a) => ({ defId: a.hero.defId }));
  if (away.length > 0) {
    state.absences = state.absences.filter((a) => a.owner !== playerId);
    state.heroPool = [...state.heroPool, ...away];
  }
  const player = state.players.find((p) => p.id === playerId);
  if (player) for (const place of [0, 1] as const) setTavernPlace(player, place, null, null);
  return events;
}
