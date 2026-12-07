// Map objects: lookup, removal and what happens when a hero visits one.
import type { GameState, Hero, MapObject } from "../core";
import { STACK_SIZE_TIERS } from "../config";
import { addExperience, restoreMana, type HeroEvent } from "../hero";
import { learnGuildSpells, type MagicEvent } from "../magic";
import { applyVisitBonuses, dropCapitolOnCapture, hasMageGuild } from "../town";
import type { AdventureEvent } from "./events";
import { getHero } from "./heroes";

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

/** The hero no longer stands at any town's entrance (it moved away or left the map). Mutates. */
export function leaveTowns(state: GameState, heroId: number): void {
  for (const obj of state.objects) if (obj.kind === "town" && obj.visitingHeroId === heroId) obj.visitingHeroId = null;
}

export function visitObject(state: GameState, hero: Hero, obj: MapObject): (AdventureEvent | HeroEvent | MagicEvent)[] {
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
      // Resolved later by resolveChest() once the player chooses.
      return [{ type: "chest", heroId: hero.id, objectId: obj.id, gold: obj.gold, exp: obj.exp }];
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
      const events: (AdventureEvent | HeroEvent | MagicEvent)[] = [];
      if (obj.owner !== hero.owner) {
        // A second capitol of the capturer drops to the hall below (docs/mechanics/town-hall-fort.md#edge-cases).
        dropCapitolOnCapture(state, obj, hero.owner);
        obj.owner = hero.owner;
        events.push({ type: "townCaptured", heroId: hero.id, objectId: obj.id, name: obj.name }, { type: "objectsChanged" });
      } else {
        events.push({ type: "townVisited", heroId: hero.id, objectId: obj.id, name: obj.name });
      }
      events.push(...applyVisitBonuses(state, obj.id, hero.id));
      // A guild town restores the visitor's mana in full on every visit (docs/mechanics/mage-guild.md#what-we-adopt).
      // It also learns the guild's spells its book and Wisdom allow (docs/mechanics/mage-guild.md#what-we-adopt).
      if (hasMageGuild(state, obj.id)) {
        events.push(...restoreMana(state, hero.id, "full"));
        events.push(...learnGuildSpells(state, hero.id, obj.id));
      }
      return events;
    }
    default:
      return [];
  }
}

/** The player's choice at a treasure chest: gold, or experience for the hero. */
export function resolveChest(
  state: GameState,
  heroId: number,
  objectId: number,
  choice: "gold" | "exp",
): (AdventureEvent | HeroEvent)[] {
  const hero = getHero(state, heroId);
  const obj = getObject(state, objectId);
  if (!obj || obj.kind !== "chest") return [];
  removeObject(state, objectId);
  const removed: AdventureEvent = { type: "objectsChanged" };
  if (choice === "gold") {
    state.players[hero.owner].resources.gold += obj.gold;
    return [{ type: "goldGained", heroId, amount: obj.gold }, removed];
  }
  return [...addExperience(state, hero.id, obj.exp), removed];
}
