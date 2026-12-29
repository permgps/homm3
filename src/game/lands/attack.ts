// The attack on a neighbouring region: who may be attacked, the battle for its town by the rules of a siege, defending
// heroes without a stack, a region nobody defends, and the coming of the victor into the region.
// docs/mechanics/war-of-lands.md#what-we-adopt
import { BATTLE_TACTICS, regionOf, type ArmySlot, type BattleTactic, type CommandOutcome, type GameState, type Hero, type Rejection, type TownObject } from "../core";
import { beatHero, enterTown, holdUnfought, isDefended, quickBattle, startBattle, visitObject, type BattleCommandEvent, type FinishEvent } from "../adventure";
import { getTown, townDefenders } from "../town";
import type { LandsEvent } from "./events";
import { leaveRegion, regionOfHero } from "./turn";

/** What a won battle or an entry without one may bring in this mode. */
type TakingEvent = LandsEvent | FinishEvent;

/**
 * Why the hero may not attack the region, or null when attackRegion would be accepted in the campaign (the phase, the
 * hero's owner and its waiting choices are checked by dispatch). "invalid": no such hero or region; "rule": the region
 * is its player's own; "notNeighbour": no road joins it to the region where the hero stands; "alreadyAttacked": the
 * hero has attacked this turn, whatever came of it. Pure.
 */
export function attackRefusal(state: GameState, heroId: number, regionId: number): Rejection | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = getTown(state, regionId);
  const from = regionOfHero(state, heroId);
  if (!hero || !from || !town || !state.lands || !regionOf(state, regionId)) return "invalid";
  if (town.owner === hero.owner) return "rule";
  if (!regionOf(state, from.id)!.neighbours.includes(town.id)) return "notNeighbour";
  return state.lands.attacked.includes(heroId) ? "alreadyAttacked" : null;
}

/**
 * The hero attacks a neighbouring region: the ordinary battle for its town, by hand or `quick`, on the region's own
 * land; a region nobody defends is entered without one. Defending heroes without a stack are beaten at once and give no
 * experience; when nobody else defends, the region is entered in the same command. The attack is spent with this command,
 * so a save in the middle of the battle gives no second one. A battle that is over within the command is settled here,
 * one fought by hand by settleRegion after its last action. Mutates after validating.
 */
export function attackRegion(state: GameState, cmd: { heroId: number; regionId: number; quick: boolean; tactic?: BattleTactic }): CommandOutcome<LandsEvent | BattleCommandEvent> {
  if (typeof cmd.quick !== "boolean" || (cmd.tactic !== undefined && !BATTLE_TACTICS.includes(cmd.tactic))) return { ok: false, reason: "invalid" };
  const refusal = attackRefusal(state, cmd.heroId, cmd.regionId);
  if (refusal !== null) return { ok: false, reason: refusal };
  const hero = state.heroes.find((h) => h.id === cmd.heroId)!;
  const town = getTown(state, cmd.regionId)!;
  const target = { kind: "town" as const, id: town.id };
  const beaten: Hero[] = [];
  const fallen: FinishEvent[] = [];
  for (let foe = unarmedDefender(state, hero, town); foe; foe = unarmedDefender(state, hero, town)) {
    beaten.push(foe);
    fallen.push(...beatHero(state, foe, hero, hero.owner, target));
  }
  if (!isDefended(state, town.id)) {
    state.lands!.attacked.push(hero.id);
    moveIn(state, hero, town);
    const [taken, ...gifts] = splitAt(visitObject(state, hero, town), "objectsChanged");
    // The beaten are held where they fell, for the region is the attacker's by now; one objectsChanged tells both.
    const held = holdUnfought(state, beaten, hero, town);
    return { ok: true, events: [...fallen, ...taken.slice(0, -1), ...held, { type: "regionTaken", regionId: town.id, playerId: hero.owner, heroId: hero.id }, ...gifts.flat()] };
  }
  if (beaten.length > 0) {
    state.lands!.attacked.push(hero.id);
    return { ok: true, events: [...fallen, ...holdUnfought(state, beaten, hero, town)] };
  }
  const fought = cmd.quick ? quickBattle(state, hero.id, target, cmd.tactic) : startBattle(state, hero.id, target);
  if (!fought.ok) return fought;
  state.lands!.attacked.push(hero.id);
  return { ok: true, events: [...fought.events, ...settleRegion(state, fought.events)] };
}

/**
 * After a battle that is over (`events`: what finishBattle told of it), whoever fought it and however it was played:
 * when it won the town its attacker leaves its own region and comes in, to the gates, with what a visit gives. Emits
 * regionTaken. Nothing in an ordinary game, or when the town was not taken. Mutates.
 */
export function settleRegion(state: GameState, events: readonly BattleCommandEvent[]): TakingEvent[] {
  if (!state.lands) return [];
  const captured = events.find((e) => e.type === "townCaptured");
  const hero = captured && state.heroes.find((h) => h.id === captured.heroId);
  const town = captured && getTown(state, captured.objectId);
  if (!hero || !town) return [];
  moveIn(state, hero, town);
  town.visitingHeroId = hero.id;
  return [{ type: "regionTaken", regionId: town.id, playerId: hero.owner, heroId: hero.id }, ...enterTown(state, hero, town)];
}

/**
 * The hero that would defend the region against `attacker` with no stack of its own and none of the garrison beside it:
 * there is nobody to fight, so it is beaten at once. Undefined for any other defence, and for an attacker without a
 * stack, which beats nobody. Pure.
 */
function unarmedDefender(state: GameState, attacker: Hero, town: TownObject): Hero | undefined {
  const { heroId, army } = townDefenders(state, town.id);
  const foe = state.heroes.find((h) => h.id === heroId);
  const stacks = (list: ArmySlot[]) => list.some((s) => s.count > 0);
  return foe && stacks(attacker.army) && !stacks(foe.army) && !stacks(army) ? foe : undefined;
}

/** The hero leaves the place it holds and stands where the region's town is. */
function moveIn(state: GameState, hero: Hero, town: TownObject): void {
  leaveRegion(state, hero);
  hero.x = town.x;
  hero.y = town.y;
}

/** The events up to and with the first of the type, and the rest. */
function splitAt<E extends { type: string }>(events: E[], type: E["type"]): [E[], E[]] {
  const at = events.findIndex((e) => e.type === type) + 1;
  return [events.slice(0, at), events.slice(at)];
}
