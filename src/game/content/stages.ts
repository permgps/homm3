// The growth of a stack: how many stages a creature line has and what each of them asks and allows, the directions a
// stack may take at every stage, and what a stack that went a certain way can do. The only place that knows the number of
// stages and directions; their signs and names are in src/i18n/ru.ts (ru.stages, ru.directions).
// docs/mechanics/creature-growth-paths.md
import { expOfLevel, newStack, type ArmySlot } from "../core";
import type { AbilitySpec } from "./abilities";
import { CREATURES, type CreatureDef } from "./creatures";
import type { FactionLine } from "./factions";

const DIRECTION_IDS = ["onslaught", "fortitude"] as const;

/** One of the ways to advance at every stage. */
export type DirectionId = (typeof DIRECTION_IDS)[number];

/** Every direction, in the order in which they are offered. */
export const DIRECTIONS: readonly DirectionId[] = [...DIRECTION_IDS];

export interface StageDef {
  /** The stack level needed to enter the stage. */
  level: number;
  /** The highest stack level of the stage. */
  levelLimit: number;
  /** The most experience a stack of the stage keeps; what is won beyond it is lost. */
  expLimit: number;
  /** The price of advancing into the stage, percent of the gold price of the base creature, per creature. */
  pricePercent: number;
  /** How many times its base value a stack of the stage weighs on the Authority of a hero. */
  weightFactor: number;
  /** The cost of the upgrade of the dwelling, percent of the cost of the first one. */
  dwellingCostPercent: number;
  /** The building the upgrade of the dwelling needs besides the upgrade before it; null for none. */
  requires: string | null;
}

/** The stages by their number; 0 is the base creature. docs/mechanics/creature-growth-paths.md#content-tables */
export const STAGES: readonly StageDef[] = [
  { level: 1, levelLimit: 10, expLimit: 30, pricePercent: 0, weightFactor: 0, dwellingCostPercent: 0, requires: null },
  { level: 10, levelLimit: 20, expLimit: 80, pricePercent: 50, weightFactor: 1, dwellingCostPercent: 100, requires: null },
  { level: 20, levelLimit: 30, expLimit: 150, pricePercent: 75, weightFactor: 2, dwellingCostPercent: 150, requires: "citadel" },
  { level: 30, levelLimit: 30, expLimit: 230, pricePercent: 100, weightFactor: 3, dwellingCostPercent: 225, requires: "castle" },
];

/** The creatures of a stage of a line, in the order of DIRECTIONS; a direction without its creature is left out. */
export function stageForms(line: FactionLine, stage: number): string[] {
  if (stage === 0) return [line.base];
  const forms = line.stages[stage - 1] ?? {};
  return DIRECTIONS.flatMap((direction) => forms[direction] ?? []);
}

/** The row of STAGES a creature stands on; that of the base for an unknown one. */
function stageOf(creature: string): StageDef {
  return STAGES[CREATURES[creature]?.stage ?? 0];
}

/** The most experience a stack of the creature keeps. */
export function expLimit(creature: string): number {
  return stageOf(creature).expLimit;
}

/** The least experience of a stack of the creature: that of the level its stage is entered with. */
export function entryExp(creature: string): number {
  return expOfLevel(stageOf(creature).level);
}

/** A stack as it comes into being or is met, with the least experience of its stage. */
export function freshStack(creature: string, count: number, path?: readonly string[]): ArmySlot {
  return newStack(creature, count, entryExp(creature), path);
}

/** Whether the stack has all the experience of its stage and another stage follows; never a creature of no faction. */
export function stackReady(stack: Pick<ArmySlot, "creature" | "exp">): boolean {
  const def = CREATURES[stack.creature];
  return !!def && def.faction !== "neutral" && def.stage + 1 < STAGES.length && (stack.exp ?? 0) >= STAGES[def.stage].expLimit;
}

// ---------------------------------------------------------------------------
// Abilities of a stack. docs/mechanics/creature-growth-paths.md#formula

/** The stronger of two values of one parameter: "unlimited", the greater size of a number, all entries of two lists; else that of the present creature. */
function stronger(own: unknown, other: unknown): unknown {
  if (own === undefined || other === "unlimited") return other;
  if (typeof own === "number" && typeof other === "number") return Math.abs(other) > Math.abs(own) ? other : own;
  if (Array.isArray(own) && Array.isArray(other)) return [...new Set([...own, ...other])];
  return own;
}

/** Two traits are the same when the ability is, and for an aura also the side it reaches. */
const sameTrait = (a: AbilitySpec, b: AbilitySpec): boolean => a.id === b.id && a.params?.side === b.params?.side;

/** Adds the ability to the list; a trait that is there already takes the stronger value of every parameter. */
function join(list: readonly AbilitySpec[], added: AbilitySpec): AbilitySpec[] {
  const at = list.findIndex((a) => sameTrait(a, added));
  if (at < 0) return [...list, added];
  const { params: own } = list[at];
  const { params: other } = added;
  if (!own || !other) return [...list];
  const keys = [...new Set([...Object.keys(own), ...Object.keys(other)])];
  const params = Object.fromEntries(keys.map((key) => [key, key in other ? stronger(own[key], other[key]) : own[key]]));
  return list.map((a, i) => (i === at ? { ...a, params } : a));
}

/** The abilities of a stack: its creature's own, joined with the trait of every creature of its path. Pure. */
export function stackAbilities(creature: string, path: readonly string[] = []): readonly AbilitySpec[] {
  return path
    .flatMap((id) => {
      const { trait = [], abilities = [] } = CREATURES[id] ?? {};
      return abilities.filter((a) => trait.includes(a.id));
    })
    .reduce(join, CREATURES[creature]?.abilities ?? []);
}

/** Definitions of stacks with a path, by creature and path; an entry holds while the tables it was made of do. */
const joined = new Map<string, { of: (readonly AbilitySpec[] | undefined)[]; base: CreatureDef; def: CreatureDef }>();

/**
 * The definition rules read a stack by: its creature's, with the abilities of the whole stack (stackAbilities). Asked
 * through hasAbility and abilityParam like any definition. Undefined for an unknown creature or a war machine.
 */
export function stackDef(creature: string, path?: readonly string[]): CreatureDef | undefined {
  const base = CREATURES[creature];
  if (!base || !path?.length) return base;
  const key = `${creature}|${path.join()}`;
  const of = [creature, ...path].map((id) => CREATURES[id]?.abilities);
  const known = joined.get(key);
  if (known && known.base === base && known.of.every((a, i) => a === of[i])) return known.def;
  const def = { ...base, abilities: [...stackAbilities(creature, path)] };
  joined.set(key, { of, base, def });
  return def;
}

/** What one creature of the stack is worth to the computer player: the AI value of its creature. */
export function stackAiValue(creature: string, _path?: readonly string[]): number {
  return CREATURES[creature]?.aiValue ?? 0;
}
