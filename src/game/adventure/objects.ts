// Map objects: lookup, removal and what happens when a hero visits one.
import type { GameState, Hero, MapObject } from "../core";
import { STACK_SIZE_TIERS } from "../config";
import { addExperience, type HeroEvent } from "../hero";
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

export function visitObject(state: GameState, hero: Hero, obj: MapObject): AdventureEvent[] {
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
    case "town":
      if (obj.owner !== hero.owner) {
        obj.owner = hero.owner;
        return [
          { type: "townCaptured", heroId: hero.id, objectId: obj.id, name: obj.name },
          { type: "objectsChanged" },
        ];
      }
      return [{ type: "townVisited", heroId: hero.id, objectId: obj.id, name: obj.name }];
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
