// The tavern: each player's two hero candidates, their weekly redraw and the
// `hireHero` command. Draws use the game's stored RNG (rollState), so the same
// seed and command log give the same heroes. docs/mechanics/tavern.md#what-we-adopt
import { rollState, type ArmySlot, type CommandOutcome, type GameState, type Hero, type Tier } from "../core";
import { FACTIONS, HEROES, isWarMachineId } from "../content";
import { HERO_ARMY_STACK_CHANCE_PERCENT, HERO_ARMY_STACK_COUNTS, HERO_HIRE_COST, MAX_HEROES_PER_PLAYER, TAVERN_REFILL_ARMY_COUNT, TAVERN_SLOTS, WAR_MACHINE_SPECIALIST_START_PERCENT } from "../config";
import { createHero, heroMovementPoints, maxMana } from "../hero";
import { activeBuildings, buildingDef, getTown } from "./buildings";
import type { TownEvent } from "./events";
import { heroesOnMap, visitingPlaceTaken } from "./garrison";

/**
 * The heroes the player's tavern may offer, each with its draw weight (1 for
 * every hero, docs/mechanics/tavern.md#what-we-adopt): every HEROES id that is
 * not a hero in the game, not offered in another player's tavern and not a
 * pool entry whose saved hero belongs to another player. In HEROES order. Pure.
 */
export function tavernCandidates(state: GameState, playerId: number): { defId: string; weight: number }[] {
  const inGame = new Set(state.heroes.map((h) => h.defId));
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
 * Redraws both of the player's tavern places: the heroes there go back to the
 * pool, then place 0 and place 1 are drawn in order (so they never hold the
 * same hero; a place stays null when no eligible hero is left). Called at each
 * week start and at the game's creation; both places hold week-start
 * candidates (refill markers cleared). Emits tavernRefreshed. Mutates.
 */
export function refreshTavern(state: GameState, playerId: number): TownEvent[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return [];
  player.tavern = new Array<string | null>(TAVERN_SLOTS).fill(null);
  player.tavernRefill = new Array<boolean>(TAVERN_SLOTS).fill(false);
  for (let slot = 0; slot < TAVERN_SLOTS; slot++) drawTavernSlot(state, playerId, slot);
  return [{ type: "tavernRefreshed", playerId }];
}

/** Whether the town has an active building with a tavern effect. */
function hasTavern(state: GameState, townId: number): boolean {
  const town = getTown(state, townId)!;
  return activeBuildings(state, townId).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "tavern"));
}

/** A whole number in [min, max] from the stored RNG. */
function rollCount(state: GameState, min: number, max: number): number {
  return min + Math.floor(rollState(state) * (max - min + 1));
}

/**
 * The default army of a hired hero: the faction's tier 1, 2 and 3 basic
 * creatures, each present with its HERO_ARMY_STACK_CHANCE_PERCENT and with a
 * count in its HERO_ARMY_STACK_COUNTS range. Mutates (the stored RNG).
 */
function rollHeroArmy(state: GameState, faction: string): ArmySlot[] {
  const army: ArmySlot[] = [];
  HERO_ARMY_STACK_CHANCE_PERCENT.forEach((chance, i) => {
    const creature = FACTIONS[faction]?.creatures[(i + 1) as Tier]?.base;
    if (!creature) return;
    if (chance < 100 && rollState(state) * 100 >= chance) return;
    const [min, max] = HERO_ARMY_STACK_COUNTS[i];
    army.push({ creature, count: rollCount(state, min, max) });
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
  return creature ? [{ creature, count: TAVERN_REFILL_ARMY_COUNT }] : [];
}

/**
 * Hires the hero offered in tavern place `slot` of the town's owner. Refused:
 * "invalid" for an unknown town or place; "rule" when the town has no active
 * tavern, its visiting place is taken, the place is empty or the owner already
 * has MAX_HEROES_PER_PLAYER heroes on the map (garrison heroes are not
 * counted, docs/mechanics/tavern.md#what-we-adopt); "resources" below
 * HERO_HIRE_COST gold. On success: pays, restores the hero's saved state or
 * creates it (createHero) with a default army rolled from its faction's
 * creatures (and its machine, for a war-machine specialist) — or, when the
 * place was refilled after a hire this week, 1 tier-1 basic creature — at the
 * town's entrance as the visiting hero with full mana and a day's movement
 * points; the place is refilled at once by its own rule and marked as a
 * refill. Emits heroHired and
 * tavernRefreshed. Mutates after validating.
 */
export function hireHero(state: GameState, cmd: { townId: number; slot: 0 | 1 }): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town || town.owner === null || !Number.isInteger(cmd.slot) || cmd.slot < 0 || cmd.slot >= TAVERN_SLOTS) return { ok: false, reason: "invalid" };
  const player = state.players[town.owner];
  if (!hasTavern(state, town.id) || visitingPlaceTaken(state, town)) return { ok: false, reason: "rule" };
  const defId = player.tavern[cmd.slot];
  if (defId === null || defId === undefined || !HEROES[defId] || state.heroes.some((h) => h.defId === defId)) return { ok: false, reason: "rule" };
  if (heroesOnMap(state, player.id) >= MAX_HEROES_PER_PLAYER) return { ok: false, reason: "rule" };
  if (player.resources.gold < HERO_HIRE_COST) return { ok: false, reason: "resources" };

  player.resources.gold -= HERO_HIRE_COST;
  const entry = state.heroPool.find((e) => e.defId === defId);
  let hero: Hero;
  if (entry?.saved) {
    hero = JSON.parse(JSON.stringify(entry.saved)) as Hero;
    hero.owner = player.id;
    hero.x = town.x;
    hero.y = town.y;
    hero.path = [];
    delete hero.asleep;
  } else {
    const def = HEROES[defId];
    const refill = player.tavernRefill[cmd.slot] === true;
    hero = createHero({ id: state.nextId++, defId, owner: player.id, at: { x: town.x, y: town.y }, army: refill ? refillArmy(def.faction) : rollHeroArmy(state, def.faction) });
    const machine = !refill && def.specialty.kind === "warMachine" ? def.specialty.machine : null;
    if (machine !== null && isWarMachineId(machine) && rollState(state) * 100 < WAR_MACHINE_SPECIALIST_START_PERCENT) hero.artifacts.equipped[machine] = machine;
  }
  state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  state.heroes.push(hero);
  hero.maxMp = heroMovementPoints(state, hero);
  hero.mp = hero.maxMp;
  hero.mana = Math.max(hero.mana, maxMana(state, hero));
  town.visitingHeroId = hero.id;
  player.tavern[cmd.slot] = null;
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
