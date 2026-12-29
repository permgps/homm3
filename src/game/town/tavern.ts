// The tavern: each player's two hero candidates, their weekly redraw and the
// `hireHero` command. Draws use the game's stored RNG (rollState), so the same
// seed and command log give the same heroes. docs/mechanics/tavern.md#what-we-adopt
import { appendStack, newStack, rollState, type ArmySlot, type CommandOutcome, type GameState, type Hero, type Player, type Rejection, type Rng, type TavernMark } from "../core";
import { FACTIONS, HEROES, isWarMachineId } from "../content";
import { DAYS_PER_WEEK, HERO_ARMY_STACK_CHANCE_PERCENT, HERO_HIRE_COST, MAX_HEROES_PER_PLAYER, TAVERN_REFILL_ARMY_COUNT, TAVERN_SLOTS, WAR_MACHINE_SPECIALIST_START_PERCENT } from "../config";
import { createHero, heroMovementPoints, leadArmy, maxMana } from "../hero";
import { activeBuildings, buildingDef, getTown } from "./buildings";
import type { TownEvent } from "./events";
import { heroesOnMap, visitingPlaceTaken } from "./garrison";

/**
 * The heroes the player's tavern may offer, each with its draw weight (1 for
 * every hero, docs/mechanics/tavern.md#what-we-adopt): every HEROES id that is
 * not a hero in the game, not offered in another player's tavern and not a
 * pool entry whose saved hero belongs to another player. In the game are the
 * heroes on the map and in garrisons, captives, heroes away on a task and the
 * heroes of map prisons (docs/mechanics/captivity.md#edge-cases). In HEROES
 * order. Pure.
 */
export function tavernCandidates(state: GameState, playerId: number): { defId: string; weight: number }[] {
  const inGame = new Set([...state.heroes, ...state.captives.map((c) => c.hero), ...state.absences.map((a) => a.hero)].map((h) => h.defId));
  for (const obj of state.objects) if (obj.kind === "visitable" && obj.prisonHero !== undefined) inGame.add(obj.prisonHero);
  const offeredElsewhere = new Set(state.players.filter((p) => p.id !== playerId).flatMap((p) => p.tavern.filter((id): id is string => id !== null)));
  const savedElsewhere = new Set(state.heroPool.filter((e) => e.saved && e.saved.owner !== playerId).map((e) => e.defId));
  return Object.keys(HEROES)
    .filter((defId) => !inGame.has(defId) && !offeredElsewhere.has(defId) && !savedElsewhere.has(defId))
    .map((defId) => ({ defId, weight: 1 }));
}

/**
 * Draws one candidate for the player's place `slot` and writes it there (null
 * when no eligible candidate is left): the id in the player's other place is
 * excluded; place 0 draws among the heroes of the player's faction while there
 * is one, otherwise like place 1, among all. Mutates (the stored RNG).
 */
function drawTavernSlot(state: GameState, playerId: number, slot: number): void {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return;
  const other = player.tavern.filter((id, i) => i !== slot && id !== null);
  let list = tavernCandidates(state, playerId).filter((c) => !other.includes(c.defId));
  if (slot === 0) {
    const own = list.filter((c) => HEROES[c.defId].faction === player.faction);
    if (own.length > 0) list = own;
  }
  if (list.length === 0) {
    player.tavern[slot] = null;
    return;
  }
  const sum = list.reduce((s, c) => s + c.weight, 0);
  let r = rollState(state) * sum;
  let chosen = list[list.length - 1];
  for (const c of list) {
    if (r < c.weight) {
      chosen = c;
      break;
    }
    r -= c.weight;
  }
  player.tavern[slot] = chosen.defId;
}

/**
 * Whether the mark's hero came back on the day before the present week start after its player's turn: its place then
 * lives through that week start (docs/mechanics/captivity.md#formula). In the regions mode, where every day start is a
 * week start, it is any hero that came back since the last one (docs/mechanics/war-of-lands.md#what-we-adopt).
 */
function keptThroughWeekStart(state: GameState, mark: TavernMark): boolean {
  if (state.lands) return mark.day === state.day - DAYS_PER_WEEK;
  return state.day % DAYS_PER_WEEK === 0 && mark.turnOver && mark.day === state.day - 1;
}

/**
 * Whether a hero that comes back may not push out the hero of this tavern place, so that its player has a turn to
 * hire it: the place holds a free hire, a hero that came back today, or one kept through today's week start.
 * docs/mechanics/captivity.md#formula. Pure.
 */
export function placeProtected(state: GameState, player: Player, place: 0 | 1): boolean {
  const mark = player.tavernMarks[place];
  if (!mark || player.tavern[place] === null) return false;
  return mark.free || mark.day === state.day || keptThroughWeekStart(state, mark);
}

/** Puts a hero of the pool (or nobody) on show in the player's tavern place, with its mark: no refill of a hire. Mutates. */
export function setTavernPlace(player: Player, place: 0 | 1, defId: string | null, mark: TavernMark | null): void {
  const put = <T>(list: readonly T[], value: T): T[] => list.map((v, i) => (i === place ? value : v));
  player.tavern = put(player.tavern, defId);
  player.tavernRefill = put(player.tavernRefill, false);
  player.tavernMarks = put(player.tavernMarks, mark);
}

/**
 * Redraws the player's tavern places: the heroes there go back to the pool, then
 * place 0 and place 1 are drawn in order (so they never hold the same hero; a
 * place stays null when no eligible hero is left). A hero hired for nothing keeps
 * its place until it is hired, and one that came back on the day before, after its
 * player's turn, keeps it this once (docs/mechanics/tavern.md#what-we-adopt). Called at each week start and at the
 * game's creation; the drawn places hold week-start candidates (refill markers
 * and marks cleared). A player out of the game gets no draw. Emits
 * tavernRefreshed. Mutates.
 */
export function refreshTavern(state: GameState, playerId: number): TownEvent[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return [];
  const kept = Array.from({ length: TAVERN_SLOTS }, (_, i) => {
    const mark = player.tavernMarks[i] ?? null;
    return mark !== null && player.tavern[i] !== null && (mark.free || keptThroughWeekStart(state, mark)) ? { defId: player.tavern[i], mark } : null;
  });
  player.tavern = kept.map((k) => k?.defId ?? null);
  player.tavernRefill = kept.map(() => false);
  player.tavernMarks = kept.map((k) => k?.mark ?? null);
  for (let slot = 0; slot < TAVERN_SLOTS; slot++) if (!kept[slot]) drawTavernSlot(state, playerId, slot);
  return [{ type: "tavernRefreshed", playerId }];
}

/** Whether the town has an active building with a tavern effect. Pure. */
export function hasTavern(state: GameState, townId: number): boolean {
  const town = getTown(state, townId)!;
  return activeBuildings(state, townId).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "tavern"));
}

/**
 * The default army of a new hero — a map's starting hero (mapgen) and a tavern
 * hire alike: row k of its definition's `startingArmy` (the faction's tier 1, 2
 * and 3 basic creatures), present with HERO_ARMY_STACK_CHANCE_PERCENT[k] (the
 * first always), with a count drawn uniformly in the row's [min, max]. Draws from
 * `rng`: the generator's stream or the state's (rollState). Unknown id: no army.
 * docs/mechanics/tavern.md#what-we-adopt
 */
export function rollHeroArmy(defId: string, rng: Rng): ArmySlot[] {
  const army: ArmySlot[] = [];
  (HEROES[defId]?.startingArmy ?? []).forEach((row, i) => {
    const chance = HERO_ARMY_STACK_CHANCE_PERCENT[i] ?? 100;
    if (chance < 100 && rng() * 100 >= chance) return;
    appendStack(army, newStack(row.creature, row.min + Math.floor(rng() * (row.max - row.min + 1))));
  });
  return army;
}

/**
 * The army of a hero who refilled a tavern place freed by a hire during the
 * week: TAVERN_REFILL_ARMY_COUNT of the faction's tier-1 basic creature
 * (docs/mechanics/tavern.md#what-we-adopt: 1 tier-1 basic creature).
 */
function refillArmy(faction: string): ArmySlot[] {
  const creature = FACTIONS[faction]?.creatures[1]?.base;
  return creature ? [newStack(creature, TAVERN_REFILL_ARMY_COUNT)] : [];
}

/**
 * A new hero for the player, hired for nothing: it takes place 1 unless that is protected, else place 2 unless that is
 * protected, drawn by the present rule of the place, and stays on offer until it is hired (docs/mechanics/errands.md#what-we-adopt).
 * Returns the hero's id, or null when both places are protected or no eligible hero is left. Mutates (the stored RNG).
 */
export function offerFreeHero(state: GameState, playerId: number): string | null {
  const player = state.players.find((p) => p.id === playerId);
  const place = player && ([0, 1] as const).find((i) => !placeProtected(state, player, i));
  if (!player || place === undefined) return null;
  drawTavernSlot(state, playerId, place);
  const defId = player.tavern[place];
  setTavernPlace(player, place, defId, defId === null ? null : { day: state.day, free: true, turnOver: false });
  return defId;
}

/**
 * Why the hero offered in tavern place `slot` may not be hired in the town by its owner, or null when `hireHero` would
 * be accepted. "invalid": an unknown or ownerless town, no such place; "rule": the town has no active tavern, its
 * visiting place is taken, the place is empty or the owner already has MAX_HEROES_PER_PLAYER heroes: absent ones are
 * counted, garrison heroes only in the regions mode (docs/mechanics/tavern.md#what-we-adopt,
 * docs/mechanics/war-of-lands.md#what-we-adopt); "resources" below HERO_HIRE_COST gold — not asked for a place marked
 * free. Pure.
 */
export function hireRefusal(state: GameState, townId: number, slot: number): Rejection | null {
  const town = getTown(state, townId);
  if (!town || town.owner === null || !Number.isInteger(slot) || slot < 0 || slot >= TAVERN_SLOTS) return "invalid";
  const player = state.players[town.owner];
  if (!hasTavern(state, town.id) || visitingPlaceTaken(state, town)) return "rule";
  const defId = player.tavern[slot];
  if (defId === null || defId === undefined || !HEROES[defId] || state.heroes.some((h) => h.defId === defId)) return "rule";
  if (heroesOnMap(state, player.id) >= MAX_HEROES_PER_PLAYER) return "rule";
  return player.resources.gold < hirePrice(player, slot) ? "resources" : null;
}

/** Gold the hero of the player's tavern place costs: nothing for a place marked free. Pure. */
export function hirePrice(player: Player, slot: number): number {
  return player.tavernMarks[slot]?.free ? 0 : HERO_HIRE_COST;
}

/**
 * Hires the hero offered in tavern place `slot` of the town's owner; refused
 * for the reasons of hireRefusal. On success: pays (nothing for a place marked
 * free), restores the hero's saved state or
 * creates it (createHero) with the default army of its definition (rollHeroArmy)
 * (and its machine, for a war-machine specialist) — or, when the
 * place was refilled after a hire this week, 1 tier-1 basic creature — at the
 * town's entrance as the visiting hero with full mana and a day's movement
 * points; the place is refilled at once by its own rule and marked as a
 * refill. Emits heroHired and
 * tavernRefreshed. Mutates after validating.
 */
export function hireHero(state: GameState, cmd: { townId: number; slot: 0 | 1 }): CommandOutcome<TownEvent> {
  const refusal = hireRefusal(state, cmd.townId, cmd.slot);
  if (refusal !== null) return { ok: false, reason: refusal };
  const town = getTown(state, cmd.townId)!;
  const player = state.players[town.owner!];
  const defId = player.tavern[cmd.slot]!;

  player.resources.gold -= hirePrice(player, cmd.slot);
  const entry = state.heroPool.find((e) => e.defId === defId);
  let hero: Hero;
  if (entry?.saved) {
    hero = JSON.parse(JSON.stringify(entry.saved)) as Hero;
    hero.owner = player.id;
    hero.x = town.x;
    hero.y = town.y;
    hero.path = [];
    delete hero.asleep;
    // It comes with the army it left with and gets nothing more: within its Authority, or no heavier than it was.
    leadArmy(hero, hero.army);
  } else {
    const def = HEROES[defId];
    const refill = player.tavernRefill[cmd.slot] === true;
    hero = createHero({ id: state.nextId++, defId, owner: player.id, at: { x: town.x, y: town.y }, army: refill ? refillArmy(def.faction) : rollHeroArmy(defId, () => rollState(state)) });
    const machine = !refill && def.specialty.kind === "warMachine" ? def.specialty.machine : null;
    if (machine !== null && isWarMachineId(machine) && rollState(state) * 100 < WAR_MACHINE_SPECIALIST_START_PERCENT) hero.artifacts.equipped[machine] = machine;
  }
  state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  state.heroes.push(hero);
  hero.maxMp = heroMovementPoints(state, hero);
  hero.mp = hero.maxMp;
  hero.mana = Math.max(hero.mana, maxMana(state, hero));
  town.visitingHeroId = hero.id;
  setTavernPlace(player, cmd.slot, null, null);
  drawTavernSlot(state, player.id, cmd.slot);
  player.tavernRefill[cmd.slot] = player.tavern[cmd.slot] !== null;
  return {
    ok: true,
    events: [
      { type: "heroHired", townId: town.id, heroId: hero.id },
      { type: "tavernRefreshed", playerId: player.id },
    ],
  };
}
