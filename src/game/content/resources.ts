import type { ResourceId, Resources } from "../core";

export const RESOURCE_IDS: readonly ResourceId[] = ["gold", "wood", "ore", "crystal", "gems", "sulfur", "mercury"];

export function emptyResources(): Resources {
  return { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
}
