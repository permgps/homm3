// Artifacts on the map: a lying or guarded artifact picked up by a visit and a
// chest holding an artifact. The artifact goes through hero.giveArtifact (a free
// fitting slot, else the backpack) and a completed combination is assembled by
// the hero module's assembleCompleted straight after. No artifact merchant exists. docs/mechanics/map-artifacts.md#formula
import type { ArtifactObject, ChestObject, GameState, Hero } from "../core";
import { assembleCompleted, giveArtifact, type HeroEvent } from "../hero";
import type { AdventureEvent } from "./events";
import { guardStrength } from "./dwellings";

/**
 * The hero takes the artifact of `obj`, which is removed from the map: it is
 * equipped when a fitting slot is free (a part that completes a combination
 * too), else put at the end of the backpack. Emits artifactFound (where it
 * went), then the hero module's artifactAssembled when a combination was
 * completed, then objectsChanged. Mutates; the caller has checked the guard.
 */
function take(state: GameState, hero: Hero, obj: ArtifactObject | ChestObject, artifact: string): (AdventureEvent | HeroEvent)[] {
  const location = giveArtifact(state, hero.id, artifact);
  state.objects = state.objects.filter((o) => o.id !== obj.id);
  return [
    { type: "artifactFound", heroId: hero.id, objectId: obj.id, artifact, location },
    // Only the combination of the part just put on may assemble (a backpack landing puts nothing on).
    ...("slot" in location ? assembleCompleted(state, hero.id, [location.slot]) : []),
    { type: "objectsChanged" },
  ];
}

/**
 * The hero visits a map artifact: with no guard standing it takes the artifact
 * (an artifact whose guard still stands is left alone: []). Mutates.
 */
export function pickUpArtifact(state: GameState, hero: Hero, obj: ArtifactObject): (AdventureEvent | HeroEvent)[] {
  if (guardStrength(obj) > 0) return [];
  return take(state, hero, obj, obj.artifact);
}

/** The hero opens a chest that holds an artifact: it takes the artifact, no choice is offered. Mutates. */
export function takeChestArtifact(state: GameState, hero: Hero, chest: ChestObject & { artifact: string }): (AdventureEvent | HeroEvent)[] {
  return take(state, hero, chest, chest.artifact);
}
