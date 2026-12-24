// Player-facing text. The shell (app, ui, render) takes every string from
// here; src/game holds ids and numbers only. Switching locale later means
// picking another object of the same shape.
import { stackSizeTier } from "../game";
import { ru, type ErrandStepText, type ErrandText } from "./ru";

export type Strings = typeof ru;

export const t: Strings = ru;

export function creatureName(id: string): string {
  return t.creatures[id] ?? id;
}

/** The names of the creatures a choice is made between, in one line. */
export function creatureNames(ids: readonly string[]): string {
  return ids.map(creatureName).join(" / ");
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
