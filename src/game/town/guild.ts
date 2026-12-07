// The mage guild: one spell shelf per built guild level, the roll of a
// level's spells by the faction's weights, the spell book's purchase, and the
// test for a guild town where a hero's mana is restored. Guild levels are
// found by their `guildLevel` effect, never by building id.
// docs/mechanics/mage-guild.md#what-we-adopt, docs/mechanics/spell-book.md#formula
import { rollState, type CommandOutcome, type GameState, type TownObject } from "../core";
import { ARTIFACTS, FACTION_SPELL_WEIGHTS, TOWN_BUILDINGS, spellDef, spellIds } from "../content";
import { GUILD_SPELLS_PER_LEVEL, SPELL_BOOK_PRICE } from "../config";
import { giveArtifact } from "../hero";
import { hasSpellBook, learnGuildSpells, type MagicEvent } from "../magic";
import { activeBuildings, buildingDef, getTown } from "./buildings";
import { garrisonHero, visitingHero } from "./defense";
import type { TownEvent } from "./events";

/** The artifact that is a spell book: the one that fits the book slot (found by its slot, never by id). */
const BOOK_ARTIFACT = Object.keys(ARTIFACTS).find((id) => ARTIFACTS[id as keyof typeof ARTIFACTS].slot === "spellbook")!;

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

/**
 * Rolls the spells of one guild level of the town: GUILD_SPELLS_PER_LEVEL of
 * that level, drawn without repeats from the SPELLS of that spell level that
 * lack the "noGuild" tag, each with probability weight / sum of the remaining
 * weights of FACTION_SPELL_WEIGHTS[faction] (a spell of weight 0 or absent is
 * never drawn), with the game's stored RNG; a slot stays empty when no
 * candidate is left. Stores the list in town.guild[level − 1] and returns
 * guildSpellsRolled. Called by `build` for a guild-level building and by the
 * generator for starting guild levels. Mutates.
 * docs/mechanics/mage-guild.md#formula
 */
export function rollGuildLevel(state: GameState, townId: number, level: number): TownEvent[] {
  const town = getTown(state, townId);
  if (!town || !isGuildLevel(level)) return [];
  const weights: Partial<Record<string, number>> = FACTION_SPELL_WEIGHTS[town.faction] ?? {};
  const pool = spellIds().filter((id) => {
    const def = spellDef(id)!;
    return def.level === level && !def.tags.includes("noGuild") && (weights[id] ?? 0) > 0;
  });
  const chosen: string[] = [];
  for (let slot = 0; slot < GUILD_SPELLS_PER_LEVEL[level] && pool.length > 0; slot++) {
    const sum = pool.reduce((s, id) => s + weights[id]!, 0);
    let r = rollState(state) * sum;
    let pick = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[pool[i]]!;
      if (r < 0) {
        pick = i;
        break;
      }
    }
    chosen.push(pool.splice(pick, 1)[0]);
  }
  while (town.guild.length < level) town.guild.push([]);
  town.guild[level - 1] = chosen;
  return [{ type: "guildSpellsRolled", townId, level, spells: [...chosen] }];
}

function isGuildLevel(level: number): level is 1 | 2 | 3 | 4 | 5 {
  return Object.prototype.hasOwnProperty.call(GUILD_SPELLS_PER_LEVEL, level);
}

/** The guild levels a building opens (its guildLevel effects). Pure. */
export function guildLevelsOf(town: Pick<TownObject, "faction">, building: string): number[] {
  return (buildingDef(town, building)?.effects ?? []).flatMap((e) => (e.kind === "guildLevel" ? [e.level] : []));
}

/**
 * Buys a spell book for the town's visiting or garrison hero: refused with
 * "invalid" for an unknown town or hero; "rule" when the hero is not one of
 * the town's two heroes, the town has no built guild level or the hero has a
 * book (hasSpellBook); "resources" when the owner's gold is below
 * SPELL_BOOK_PRICE — all before any change. Then pays, puts the book in the
 * hero's spellbook slot (hero.giveArtifact) and the hero learns the guild's
 * spells it may learn. Emits spellBookBought, then the forwarded
 * spellsLearned. Mutates after validating. docs/mechanics/spell-book.md#formula
 */
export function buySpellBook(state: GameState, cmd: { townId: number; heroId: number }): CommandOutcome<TownEvent | MagicEvent> {
  const town = getTown(state, cmd.townId);
  const hero = state.heroes.find((h) => h.id === cmd.heroId);
  if (!town || town.owner === null || !hero) return { ok: false, reason: "invalid" };
  const inTown = [visitingHero(state, town), garrisonHero(state, town)].some((h) => h?.id === hero.id);
  if (!inTown || !hasMageGuild(state, town.id) || hasSpellBook(hero)) return { ok: false, reason: "rule" };
  const owner = state.players[town.owner];
  if (owner.resources.gold < SPELL_BOOK_PRICE) return { ok: false, reason: "resources" };
  owner.resources.gold -= SPELL_BOOK_PRICE;
  giveArtifact(state, hero.id, BOOK_ARTIFACT);
  return { ok: true, events: [{ type: "spellBookBought", townId: town.id, heroId: hero.id }, ...learnGuildSpells(state, hero.id, town.id)] };
}
