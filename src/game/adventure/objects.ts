// Map objects: lookup, removal and what happens when a hero visits one.
import type { CommandOutcome, GameState, Hero, MapObject, TownObject } from "../core";
import { STACK_SIZE_TIERS } from "../config";
import { addExperience, restoreMana, type HeroEvent } from "../hero";
import { learnGuildSpells, type MagicEvent } from "../magic";
import { applyVisitBonuses, captivesOfTakenTown, dropCapitolOnCapture, hasMageGuild, type TownEvent } from "../town";
import type { AdventureEvent } from "./events";
import { visitDwelling } from "./dwellings";
import { findHero } from "./heroes";
import { pickUpArtifact, takeChestArtifact } from "./mapArtifacts";
import { visitVisitable } from "./visitables";

export function getObject(state: GameState, id: number): MapObject | undefined {
  return state.objects.find((o) => o.id === id);
}

export function removeObject(state: GameState, id: number): void {
  state.objects = state.objects.filter((o) => o.id !== id);
}

/** Size tier of a neutral stack (index into STACK_SIZE_TIERS): what a player may know without scouting. */
export function stackSizeTier(count: number): number {
  let tier = 0;
  STACK_SIZE_TIERS.forEach((min, i) => {
    if (count >= min) tier = i;
  });
  return tier;
}

export function visitObject(state: GameState, hero: Hero, obj: MapObject): (AdventureEvent | HeroEvent | MagicEvent | TownEvent)[] {
  const res = state.players[hero.owner].resources;
  switch (obj.kind) {
    case "pile":
      res[obj.resource] += obj.amount;
      removeObject(state, obj.id);
      return [
        { type: "pickup", heroId: hero.id, resource: obj.resource, amount: obj.amount },
        { type: "objectsChanged" },
      ];
    case "campfire":
      res.gold += obj.gold;
      res[obj.resource] += obj.amount;
      removeObject(state, obj.id);
      return [
        { type: "campfire", heroId: hero.id, gold: obj.gold, resource: obj.resource, amount: obj.amount },
        { type: "objectsChanged" },
      ];
    case "chest":
      // A chest holding an artifact gives it at once: no choice, no pending visit (docs/mechanics/map-artifacts.md#what-we-adopt).
      if (obj.artifact !== undefined) return takeChestArtifact(state, hero, { ...obj, artifact: obj.artifact });
      // The choice waits as the hero's pending visit (PD-4), resolved by resolveChest() once the player chooses.
      hero.pendingVisit = { objectId: obj.id, options: 2, declinable: false };
      return [{ type: "chest", heroId: hero.id, objectId: obj.id, gold: obj.gold, exp: obj.exp }];
    case "visitable":
      return visitVisitable(state, hero, obj);
    case "dwelling":
      return visitDwelling(hero, obj);
    case "artifact":
      return pickUpArtifact(state, hero, obj);
    case "mine":
      if (obj.owner !== hero.owner) {
        obj.owner = hero.owner;
        return [
          { type: "mineCaptured", heroId: hero.id, objectId: obj.id, resource: obj.resource },
          { type: "objectsChanged" },
        ];
      }
      return [{ type: "mineVisited", heroId: hero.id, objectId: obj.id, resource: obj.resource }];
    case "town": {
      // The hero stands at the entrance: it is the town's visiting hero (when the place is free) and takes its visit bonuses.
      if (obj.visitingHeroId === null) obj.visitingHeroId = hero.id;
      const events: (AdventureEvent | HeroEvent | MagicEvent | TownEvent)[] = [];
      if (obj.owner !== hero.owner) {
        // A second capitol of the capturer drops to the hall below (docs/mechanics/town-hall-fort.md#edge-cases).
        dropCapitolOnCapture(state, obj, hero.owner);
        obj.owner = hero.owner;
        events.push({ type: "townCaptured", heroId: hero.id, objectId: obj.id, name: obj.name }, { type: "objectsChanged" });
        // The captives held there go free or pass to the new owner (docs/mechanics/captivity.md#edge-cases).
        events.push(...captivesOfTakenTown(state, obj.id));
      } else {
        events.push({ type: "townVisited", heroId: hero.id, objectId: obj.id, name: obj.name });
      }
      events.push(...enterTown(state, hero, obj));
      return events;
    }
    default:
      return [];
  }
}

/**
 * What a hero has from coming into its player's town: the visit bonuses of the buildings; in a town with a guild its
 * spell points in full on every visit and the guild's spells its book and Wisdom allow
 * (docs/mechanics/mage-guild.md#what-we-adopt). Mutates.
 */
export function enterTown(state: GameState, hero: Hero, town: TownObject): (HeroEvent | MagicEvent | TownEvent)[] {
  const events: (HeroEvent | MagicEvent | TownEvent)[] = applyVisitBonuses(state, town.id, hero.id);
  if (!hasMageGuild(state, town.id)) return events;
  return [...events, ...restoreMana(state, hero.id, "full"), ...learnGuildSpells(state, hero.id, town.id)];
}

/**
 * The player's choice at a treasure chest the hero's pending visit waits at:
 * gold for the player, or experience for the hero. Refused with "invalid"
 * (state unchanged) unless the hero's pendingVisit names this object and it is
 * a chest, and the choice is "gold" or "exp". Removes the chest and clears
 * pendingVisit. Mutates after validating.
 */
export function resolveChest(state: GameState, heroId: number, objectId: number, choice: "gold" | "exp"): CommandOutcome<AdventureEvent | HeroEvent> {
  const hero = findHero(state, heroId);
  const obj = getObject(state, objectId);
  if (!hero || hero.pendingVisit?.objectId !== objectId || obj?.kind !== "chest" || (choice !== "gold" && choice !== "exp")) {
    return { ok: false, reason: "invalid" };
  }
  hero.pendingVisit = null;
  removeObject(state, objectId);
  const removed: AdventureEvent = { type: "objectsChanged" };
  if (choice === "gold") {
    state.players[hero.owner].resources.gold += obj.gold;
    return { ok: true, events: [{ type: "goldGained", heroId, amount: obj.gold }, removed] };
  }
  return { ok: true, events: [...addExperience(state, hero.id, obj.exp), removed] };
}
