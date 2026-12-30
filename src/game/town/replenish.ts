// Replenishing an advanced stack: base creatures of its line join it in a town where it could have advanced to its stage,
// for the price of the stages it went through. docs/mechanics/creature-growth-paths.md#formula
import { joinStack, mergeStacks, newStack, splitOff, stackLevel, stackMark, type ArmyRef, type ArmySlot, type Command, type CommandOutcome, type GameState, type RecruitSource, type Rejection, type Resources } from "../core";
import { CREATURES, RESOURCE_IDS, entryExp } from "../content";
import { mostThatFits } from "../hero";
import { hasStageUpgrade, outOfPhase, placeInTown, stackAt, stagePrice, type AdvanceRefusal, type StackPlace } from "./advance";
import { canAfford, getTown, payCost } from "./buildings";
import type { TownEvent } from "./events";
import { costTimes, hasDwelling } from "./recruit";

export type ReplenishRefusal = Extract<Rejection, "noExperience" | "resources" | "garrisonRest" | "noCreatures"> | AdvanceRefusal;

export interface ReplenishCheck {
  /** The most recruits by experience, Authority and the creatures at hand; gold is not asked. */
  most: number;
  /** The stack level after so many recruits. */
  level: (count: number) => number;
  /** Gold for so many recruits: the stages, and the hiring price of those from the town's stock. */
  cost: (count: number) => number;
  /** The first reason against so many recruits. */
  refusal: (count: number) => ReplenishRefusal | null;
}

/** The recruits at hand and the experience each brings. */
interface Recruits {
  count: number;
  exp: number;
}

/** What the source holds for a stack of the creature: the town's stock, or a base stack of its line in the town, a hero's last one but for one creature. */
function recruitsOf(state: GameState, townId: number, creature: string, source: RecruitSource): Recruits {
  const town = getTown(state, townId);
  const { line, tier } = CREATURES[creature];
  if (!town || !source) return { count: 0, exp: 0 };
  if (source === "stock") return { count: hasDwelling(town, tier) ? (town.available[tier - 1] ?? 0) : 0, exp: 0 };
  const place = placeInTown(state, town, source.ref);
  const stack = place && stackAt(state, source.ref, source.slot);
  if (!stack || stack.creature !== line) return { count: 0, exp: 0 };
  return { count: place.hero && place.army.length === 1 ? stack.count - 1 : stack.count, exp: stack.exp ?? 0 };
}

/** How many recruits the experience of the stack bears: the average may not fall below the least of its stage. */
function mostByExperience(stack: ArmySlot, recruitExp: number): number {
  const least = entryExp(stack.creature);
  if (recruitExp >= least) return Infinity;
  return Math.max(0, Math.floor((stack.count * ((stack.exp ?? 0) - least)) / (least - recruitExp)));
}

/** The whole price of `count` recruits, per resource. */
function priceOf(creature: string, source: RecruitSource, count: number): Partial<Resources> {
  const { line, stage } = CREATURES[creature];
  let stages = 0;
  for (let s = 1; s <= stage; s++) stages += stagePrice(creature, s);
  const hiring = source === "stock" ? costTimes(CREATURES[line].cost, count) : {};
  return { ...hiring, gold: (hiring.gold ?? 0) + stages * count };
}

/** Why the stack may take no recruits at all in the town, whatever their number. */
function standingRefusal(state: GameState, townId: number, ref: ArmyRef, stack: ArmySlot, place: StackPlace | undefined): ReplenishRefusal | null {
  const town = getTown(state, townId);
  const def = CREATURES[stack.creature];
  if (outOfPhase(state)) return "wrongPhase";
  if (!town || town.owner === null || !place || town.faction !== def.faction || (place.hero && place.hero.owner !== town.owner)) return "wrongTown";
  if (ref.kind === "garrison" && town.garrisonHeroId !== null) return "garrisonRest";
  if (def.stage === 0) return "level";
  for (let s = 1; s <= def.stage; s++) if (!hasStageUpgrade(town, def.tier, s)) return "building";
  return null;
}

/**
 * What the stack may be replenished with from the source, for any number of recruits. Refusals, in order: "wrongPhase"; "wrongTown"; "garrisonRest", for the
 * rest of a garrison a hero leads; "level", for a stack of stage 0; "building", when an upgrade up to its stage is missing;
 * "noExperience"; "noCreatures"; "authority"; "gold", for the gold of the whole price; "resources", for another resource of the hiring price. Pure.
 */
export function replenishCheck(state: GameState, townId: number, ref: ArmyRef, slot: number, source: RecruitSource): ReplenishCheck {
  const stack = stackAt(state, ref, slot);
  if (!stack || !CREATURES[stack.creature]) return { most: 0, level: () => 1, cost: () => 0, refusal: () => "wrongTown" };
  const town = getTown(state, townId);
  const place = town && placeInTown(state, town, ref);
  const standing = standingRefusal(state, townId, ref, stack, place);
  const recruits = recruitsOf(state, townId, stack.creature, source);
  const byExperience = mostByExperience(stack, recruits.exp);
  const joining = (count: number) => newStack(stack.creature, count, recruits.exp, stack.path);
  const byAuthority = place?.hero ? mostThatFits(place.hero.army, joining(recruits.count), place.hero.level) : Infinity;
  const have = town && town.owner !== null ? state.players[town.owner]?.resources : undefined;
  return {
    most: standing ? 0 : Math.min(byExperience, byAuthority, recruits.count),
    level: (count) => stackLevel(mergeStacks(stack, joining(count)).exp),
    cost: (count) => priceOf(stack.creature, source, count).gold ?? 0,
    refusal: (count) => {
      if (standing) return standing;
      if (count > byExperience) return "noExperience";
      if (count > recruits.count) return "noCreatures";
      if (count > byAuthority) return "authority";
      const price = priceOf(stack.creature, source, count);
      if (!have || have.gold < (price.gold ?? 0)) return "gold";
      return canAfford(have, price) ? null : "resources";
    },
  };
}

/**
 * `count` base creatures of its line join the advanced stack in `slot` and become its creature: the experience is the average, rounded
 * down. A stack of recruits that is used up leaves its place. Refused: "invalid" for an unknown town, stack, source or number; else as replenishCheck says,
 * "authority" with the greatest number. Mutates after validating.
 */
export function replenishStack(state: GameState, cmd: Extract<Command, { type: "replenishStack" }>): CommandOutcome<TownEvent> {
  const { townId, ref, slot, count, source } = cmd;
  const town = getTown(state, townId);
  const stack = stackAt(state, ref, slot);
  if (!town || !stack || !Number.isInteger(count) || count < 1) return { ok: false, reason: "invalid" };
  if (source !== "stock" && !stackAt(state, source?.ref, source?.slot)) return { ok: false, reason: "invalid" };
  const check = replenishCheck(state, townId, ref, slot, source);
  const refusal = check.refusal(count);
  if (refusal) return { ok: false, reason: refusal, ...(refusal === "authority" && { most: check.most }) };

  const price = priceOf(stack.creature, source, count);
  const owner = state.players[town.owner!];
  payCost(owner.resources, price);
  const { army } = placeInTown(state, town, ref)!;
  let exp: number | undefined;
  if (source === "stock") town.available[CREATURES[stack.creature].tier - 1] -= count;
  else {
    const giving = placeInTown(state, town, source.ref)!.army;
    const from = giving[source.slot];
    exp = from.exp;
    if (count === from.count) giving.splice(source.slot, 1);
    else splitOff(from, count);
  }
  joinStack(stack, newStack(stack.creature, count, exp, stack.path));
  owner.replenished = [...new Set([...(owner.replenished ?? []), stackMark(stack)])];
  // Only what was paid, and the place the stack has now: a used-up stack before it is gone.
  const cost = Object.fromEntries(RESOURCE_IDS.filter((r) => price[r]).map((r) => [r, price[r]])) as Partial<Resources>;
  return {
    ok: true,
    events: [{ type: "stackReplenished", townId, ref, slot: army.indexOf(stack), creature: stack.creature, count, from: source === "stock" ? "stock" : "stack", level: stackLevel(stack.exp), cost }],
  };
}
