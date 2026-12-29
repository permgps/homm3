// Advancing a stack in a town: the whole stack becomes a creature of its next stage, in the direction the player chooses,
// for a share of the gold price of its base creature. docs/mechanics/creature-growth-paths.md#formula
import { newStack, replaceStack, stackLevel, type ArmyRef, type ArmySlot, type Command, type CommandOutcome, type GameState, type Hero, type Rejection, type Tier, type TownObject } from "../core";
import { CREATURES, FACTIONS, STAGES, stageForms } from "../content";
import { mostOfWeight, stackWeight } from "../hero";
import { buildingDef, getTown, payCost } from "./buildings";
import { garrisonHero, visitingHero } from "./defense";
import type { TownEvent } from "./events";

/** Why a stack may not advance; "lastStage" is answered by the command alone, the query then has nothing to offer. */
export type AdvanceRefusal = Extract<Rejection, "wrongTown" | "level" | "building" | "gold" | "authority" | "wrongPhase" | "lastStage">;

/** One creature a stack may become. */
export interface AdvanceOption {
  to: string;
  /** Gold for the creatures asked about. */
  cost: number;
  /** Their weight after it. */
  weight: number;
  /** How many creatures of the stack the hero's Authority lets advance. */
  most: number;
  refusal: AdvanceRefusal | null;
}

/** Where a stack stands: its army and the hero who leads it, null for a garrison. */
export interface StackPlace {
  army: ArmySlot[];
  hero: Hero | null;
}

/** The stacks the reference names in the town: its garrison (while a hero leads it, the rest of it), or its visiting or garrison hero's army. Pure. */
export function placeInTown(state: GameState, town: TownObject, ref: ArmyRef): StackPlace | undefined {
  if (ref?.kind === "garrison") return ref.townId === town.id ? { army: town.garrison, hero: null } : undefined;
  const hero = [visitingHero(state, town), garrisonHero(state, town)].find((h) => h !== undefined && h.id === ref?.heroId);
  return hero && { army: hero.army, hero };
}

/** The stack the reference names, wherever it stands. */
export function stackAt(state: GameState, ref: ArmyRef, slot: number): ArmySlot | undefined {
  const army = ref?.kind === "garrison" ? getTown(state, ref.townId)?.garrison : state.heroes.find((h) => h.id === ref?.heroId)?.army;
  return Number.isInteger(slot) && slot >= 0 ? army?.[slot] : undefined;
}

/** Whether the phase of the regions mode is not the one in which towns are used; never in an ordinary game. */
export const outOfPhase = (state: GameState): boolean => state.lands !== null && state.lands.phase !== "gathering";

/** Whether the town lets stacks of the creature level advance into the stage. */
export function hasStageUpgrade(town: TownObject, tier: Tier, stage: number): boolean {
  return town.built.some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "advancement" && e.tier === tier && e.stage === stage) ?? false);
}

/**
 * How many stacks wait for the upgrade of the town's dwelling: those of the town's owner of the line of the creature
 * level, one stage below, at the stack level the stage asks, in the garrisons of all its towns and with its heroes on the
 * map (captives and absent heroes are not there). Gold, Authority and buildings are not asked. 0 for a town of nobody. Pure.
 */
export function stacksWaiting(state: GameState, townId: number, tier: Tier, stage: number): number {
  const town = getTown(state, townId);
  const needed = STAGES[stage];
  if (!town || town.owner === null || !needed) return 0;
  const armies = [
    ...state.objects.flatMap((o) => (o.kind === "town" && o.owner === town.owner ? [o.garrison] : [])),
    ...state.heroes.flatMap((h) => (h.owner === town.owner ? [h.army] : [])),
  ];
  return armies.flat().filter((stack) => {
    const def = CREATURES[stack.creature];
    return def?.faction === town.faction && def.tier === tier && def.stage === stage - 1 && stackLevel(stack.exp) >= needed.level;
  }).length;
}

/** Gold for one creature of the line to advance into the stage. Pure. */
export function stagePrice(creature: string, stage: number): number {
  const base = CREATURES[CREATURES[creature]?.line];
  return Math.ceil(((base?.cost.gold ?? 0) * STAGES[stage].pricePercent) / 100);
}

/** The creatures of the next stage of the creature's line, in the order of the directions; none after the last stage and for a creature of no faction. */
export function nextForms(creature: string): string[] {
  const def = CREATURES[creature];
  const line = def && FACTIONS[def.faction]?.creatures[def.tier];
  return line ? stageForms(line, def.stage + 1) : [];
}

/**
 * Every creature the stack may become next, with the price, the weight and the first reason against it, for `count`
 * creatures of the stack (the whole stack without it). Refusals, in order: "wrongPhase"; "wrongTown", when the stack does
 * not stand in the town or the town is not of its faction or not its player's; "level"; "building"; "gold"; "authority". Empty for no
 * stack, the last stage and a creature of no faction. Pure.
 */
export function advanceCheck(state: GameState, townId: number, ref: ArmyRef, slot: number, count?: number): AdvanceOption[] {
  const stack = stackAt(state, ref, slot);
  if (!stack) return [];
  const def = CREATURES[stack.creature];
  const town = getTown(state, townId);
  const place = town && placeInTown(state, town, ref);
  const owner = town && town.owner !== null ? state.players[town.owner] : undefined;
  const asked = count ?? stack.count;
  const stage = def ? def.stage + 1 : 0;
  return nextForms(stack.creature).map((to) => {
    const cost = stagePrice(to, stage) * asked;
    const heavier = stackWeight(newStack(to, 1)) - stackWeight(newStack(stack.creature, 1));
    const most = place?.hero ? mostOfWeight(place.hero.army, heavier, stack.count, place.hero.level) : stack.count;
    let refusal: AdvanceRefusal | null = null;
    if (outOfPhase(state)) refusal = "wrongPhase";
    else if (!town || !place || !owner || town.faction !== def.faction || (place.hero && place.hero.owner !== town.owner)) refusal = "wrongTown";
    else if (stackLevel(stack.exp) < STAGES[stage].level) refusal = "level";
    else if (!hasStageUpgrade(town, def.tier, stage)) refusal = "building";
    else if (owner.resources.gold < cost) refusal = "gold";
    else if (asked > most) refusal = "authority";
    return { to, cost, weight: stackWeight(newStack(to, asked)), most, refusal };
  });
}

/**
 * The whole stack in `slot` becomes `to`: it keeps its place, number, level and experience, and the creature it was joins
 * its path when that is of stage I or higher. Refused: "invalid" for an unknown town, stack or creature; "lastStage" when nothing
 * follows; "rule" when `to` is no creature of the next stage of the line; else as advanceCheck says ("authority" with the number that may advance). Mutates after validating.
 */
export function advanceStack(state: GameState, cmd: Extract<Command, { type: "advanceStack" }>): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  const stack = stackAt(state, cmd.ref, cmd.slot);
  if (!town || !stack || !CREATURES[cmd.to]) return { ok: false, reason: "invalid" };
  const options = advanceCheck(state, town.id, cmd.ref, cmd.slot);
  if (options.length === 0) return { ok: false, reason: "lastStage" };
  const option = options.find((o) => o.to === cmd.to);
  if (!option) return { ok: false, reason: "rule" };
  if (option.refusal) return { ok: false, reason: option.refusal, ...(option.refusal === "authority" && { most: option.most }) };

  const { army } = placeInTown(state, town, cmd.ref)!;
  const cost = { gold: option.cost };
  payCost(state.players[town.owner!].resources, cost);
  const { creature: from, exp, path = [] } = stack;
  replaceStack(army, cmd.slot, newStack(option.to, stack.count, exp, CREATURES[from].stage > 0 ? [...path, from] : path));
  return { ok: true, events: [{ type: "stackAdvanced", townId: town.id, ref: cmd.ref, slot: cmd.slot, from, to: option.to, count: stack.count, cost }] };
}
