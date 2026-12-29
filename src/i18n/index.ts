// Player-facing text. The shell (app, ui, render) takes every string from
// here; src/game holds ids and numbers only. Switching locale later means
// picking another object of the same shape.
import { TOWN_BUILDINGS, dwellingId, dwellingStage, stackSizeTier } from "../game";
import { ru, type ErrandStepText, type ErrandText } from "./ru";

export type Strings = typeof ru;

export const t: Strings = ru;

export function creatureName(id: string): string {
  return t.creatures[id] ?? id;
}

/** The texts of a building; those of an upgrade of a dwelling are the dwelling's: it is the same place. */
function buildingText(faction: string, id: string): { name: string; description: string } | undefined {
  const def = TOWN_BUILDINGS[faction]?.[id];
  const texts = t.buildings[faction];
  return def?.kind === "dwelling" && def.tier ? texts?.[dwellingId(def.tier)] : texts?.[id];
}

/** What stands at a dwelling: «жилище» or «улучшение I»; null for a building that is none. */
function dwellingWord(faction: string, id: string): string | null {
  const def = TOWN_BUILDINGS[faction]?.[id];
  if (def?.kind !== "dwelling") return null;
  const stage = dwellingStage(def);
  return stage === 0 ? t.town.dwelling.base : t.town.dwelling.upgrade(t.stages.signs[stage] ?? String(stage));
}

/** The name of a building; an upgrade of a dwelling is named after it: «Стрельбище · улучшение I». */
export function buildingName(faction: string, id: string): string {
  const name = buildingText(faction, id)?.name ?? id;
  const def = TOWN_BUILDINGS[faction]?.[id];
  return def && dwellingStage(def) > 0 ? t.town.dwelling.name(name, dwellingWord(faction, id)!) : name;
}

/** What a building is, in a sentence. */
export function buildingDescription(faction: string, id: string): string | undefined {
  return buildingText(faction, id)?.description;
}

/** The line under the name of a dwelling, the same everywhere: «Существа 2 уровня · улучшение I»; null for any other building. */
export function buildingLine(faction: string, id: string): string | null {
  const word = dwellingWord(faction, id);
  const tier = TOWN_BUILDINGS[faction]?.[id]?.tier;
  return word === null || tier === undefined ? null : t.town.dwelling.line(tier, word);
}

/** The name with its line, for a place with one line of text. */
export function buildingInline(faction: string, id: string): string {
  const line = buildingLine(faction, id);
  return line === null ? buildingName(faction, id) : t.town.dwelling.inline(buildingName(faction, id), line);
}

/** The texts of an errand (`step` null) or of a chain's step (0-based), with its title; undefined for an id without texts. */
export function errandText(errand: string, step: number | null): (ErrandStepText & { title: string }) | undefined {
  const entry: ErrandText | undefined = (t.errands.entries as Record<string, ErrandText>)[errand];
  const text = entry?.steps[step ?? 0];
  return text && { ...text, title: step === null ? entry.name : t.errands.stepTitle(entry.name, text.name) };
}

/** Vague size word for a neutral stack: exact counts stay hidden. */
export function stackSizeWord(count: number): string {
  return t.stackSizes[stackSizeTier(count)];
}
