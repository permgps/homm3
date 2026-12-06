// Player-facing text. The shell (app, ui, render) takes every string from
// here; src/game holds ids and numbers only. Switching locale later means
// picking another object of the same shape.
import { stackSizeTier } from "../game";
import { ru } from "./ru";

export type Strings = typeof ru;

export const t: Strings = ru;

export function creatureName(id: string): string {
  return t.creatures[id] ?? id;
}

/** Vague size word for a neutral stack: exact counts stay hidden. */
export function stackSizeWord(count: number): string {
  return t.stackSizes[stackSizeTier(count)];
}
