// The mage guild, stage-3 part: one spell shelf per built guild level (empty
// until the spells of stage 4 roll them) and the test for a guild town where a
// hero's mana is restored. Guild levels are found by their `guildLevel`
// effect, never by building id. docs/mechanics/mage-guild.md#what-we-adopt
import type { GameState, TownObject } from "../core";
import { TOWN_BUILDINGS } from "../content";
import { activeBuildings, buildingDef, getTown } from "./buildings";

/** The highest guild level among the buildings (0 when none is a guild level). */
function guildLevelOf(faction: string, built: readonly string[]): number {
  let level = 0;
  for (const id of built) {
    for (const effect of TOWN_BUILDINGS[faction]?.[id]?.effects ?? []) if (effect.kind === "guildLevel") level = Math.max(level, effect.level);
  }
  return level;
}

/** A guild with one empty spell list per guild level among the buildings (a new town's TownObject.guild). Pure. */
export function guildShelves(faction: string, built: readonly string[]): string[][] {
  return Array.from({ length: guildLevelOf(faction, built) }, () => []);
}

/**
 * Gives the town one spell list per built guild level: lists of lower levels
 * are kept, each missing level gets an empty list. Called when a building is
 * built. Mutates.
 */
export function openGuildLevels(town: TownObject): void {
  const level = guildLevelOf(town.faction, town.built);
  while (town.guild.length < level) town.guild.push([]);
}

/** Whether the town has an active building with a guild-level effect (a mage guild of any level). Pure. */
export function hasMageGuild(state: GameState, townId: number): boolean {
  const town = getTown(state, townId);
  if (!town) return false;
  return activeBuildings(state, townId).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "guildLevel"));
}
