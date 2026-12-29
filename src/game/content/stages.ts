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

/** Every way through the line to a creature of the stage: one creature of every stage before it from I on, all directions with all. */
export function linePaths(line: FactionLine, stage: number): { creature: string; path: string[] }[] {
  let ways: string[][] = [[]];
  for (let s = 1; s < stage; s++) ways = ways.flatMap((way) => stageForms(line, s).map((id) => [...way, id]));
  return ways.flatMap((path) => stageForms(line, stage).map((creature) => ({ creature, path })));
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

/** The stage a stack of the creature may advance into; null after the last one and for a creature of no faction. */
export function nextStage(creature: string): number | null {
  const def = CREATURES[creature];
  return def && def.faction !== "neutral" && def.stage + 1 < STAGES.length ? def.stage + 1 : null;
}

/** Whether the stack has all the experience of its stage and another stage follows; never a creature of no faction. */
export function stackReady(stack: Pick<ArmySlot, "creature" | "exp">): boolean {
  return nextStage(stack.creature) !== null && (stack.exp ?? 0) >= expLimit(stack.creature);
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

/** What the stage of the creature brings and a stack that goes on keeps. */
function traitsOf(id: string): AbilitySpec[] {
  const { trait = [], abilities = [] } = CREATURES[id] ?? {};
  return abilities.filter((a) => trait.includes(a.id));
}

/** The abilities of a stack: its creature's own, joined with the trait of every creature of its path. Pure. */
export function stackAbilities(creature: string, path: readonly string[] = []): readonly AbilitySpec[] {
  return path.flatMap(traitsOf).reduce(join, CREATURES[creature]?.abilities ?? []);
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

// ---------------------------------------------------------------------------
// What a stack is worth. docs/mechanics/creature-growth-paths.md#what-a-trait-of-the-path-is-worth

/** What the traits a creature brings add to the value of a stack that went on from it, in percent; measured by duels of the bench. */
export const TRAIT_VALUE_PERCENT: Readonly<Record<string, number>> = {
  // Order.
  hurler: 40, accurateHurler: 3, shieldSlinger: 3, watchSlinger: 0,
  spearman: 29, halberdier: 11, ironclad: 3, lineGuard: 3,
  warhound: 37, dawnHound: 7, watchdog: 1, chainDog: 2,
  siegeCrossbowman: 10, masterCrossbowman: 42, heavyCrossbowman: 0, paviseBearer: 3,
  vanguardBearer: 30, commander: 15, guardCaptain: 3, bannerKeeper: 0,
  paladin: 35, dawnKnight: 5, oathkeeper: 3, faithShield: 3,
  giantLion: 1, fireManeLion: 11, guardianLion: 0, stoneManeLion: 3,
  // Forest.
  poisonSwarm: 31, bloodSwarm: 22, royalSwarm: 2, denseSwarm: 0,
  masterFalconer: 43, eagler: 42, forestFalconer: 2, watchFalconer: 0,
  tusker: 6, ironBoar: 3, bristleback: 10, seasonedBoar: 0,
  rogueBear: 21, caveBear: 33, stoneBear: 0, sleepingMountain: 1,
  thornDruid: 4, thunderDruid: 76, archdruid: 0, groveKeeper: 0,
  packLeader: 37, greyHunter: 4, moonWerewolf: 41, oldWerewolf: 3,
  fangedSerpent: 17, stormSerpent: 0, ancientSerpent: 3, scalySerpent: 6,
};

/** Does the trait change what the creature can do by itself: is it new to it, or stronger than its own in some parameter? */
function adds(own: readonly AbilitySpec[], trait: AbilitySpec): boolean {
  const same = own.find((a) => sameTrait(a, trait));
  return !same || Object.entries(trait.params ?? {}).some(([key, value]) => JSON.stringify(stronger(same.params?.[key], value)) !== JSON.stringify(same.params?.[key]));
}

/**
 * What one creature of the stack is worth to the computer player: the AI value of its creature, more by
 * TRAIT_VALUE_PERCENT for every creature of its path whose traits change the creature's own abilities. Whole numbers.
 */
export function stackAiValue(creature: string, path?: readonly string[]): number {
  const def = CREATURES[creature];
  if (!def) return 0;
  if (!path?.length) return def.aiValue;
  const factor = path.reduce((product, id) => (traitsOf(id).some((trait) => adds(def.abilities, trait)) ? product * (1 + (TRAIT_VALUE_PERCENT[id] ?? 0) / 100) : product), 1);
  return Math.round(def.aiValue * factor);
}
