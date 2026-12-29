// The view model of the advancement window (docs/mechanics/town-buildings.md#the-advancement-window): the stack now, a card
// per direction with what it brings and costs, and what waits further on each road. What is allowed, the price, the number
// Authority lets advance and the weights are the core's (advanceCheck, weightAfter); nothing of it is decided here.
import {
  CREATURES,
  DIRECTIONS,
  FACTIONS,
  MAX_ARMY_SLOTS,
  STAGES,
  advanceCheck,
  newStack,
  stackAbilities,
  stackWeight,
  stepsOfSpeed,
  weightAfter,
  type AdvanceOption,
  type ArmyRef,
  type GameState,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { phaseReason } from "../lands/shell";
import { authorityOf, stacksOf, townOfRef } from "./stackModel";

export interface StatLine {
  key: "attack" | "defense" | "damage" | "health" | "speed" | "steps" | "shots";
  label: string;
  value: string;
  /** Against the creature of the stack now: "up", "down", or nothing changed. */
  change: "up" | "down" | null;
}

export interface TraitLine {
  name: string;
  /** What it does, in one phrase. */
  text: string;
}

export interface AdvanceCard {
  to: string;
  /** The creatures of the stages the stack will have gone through. */
  path: readonly string[] | undefined;
  name: string;
  direction: string;
  stats: StatLine[];
  traits: TraitLine[];
  /** How many of the stack the button advances: the whole stack, or the part Authority allows. */
  count: number;
  /** Authority allows a part only: that part is split off first. */
  partial: boolean;
  cost: number;
  /** The weight of those `count` creatures now and after it. */
  weight: { now: number; after: number };
  /** What the hero's army weighs after it; null for a garrison. */
  authorityAfter: number | null;
  button: string;
  /** Why the button is muted, in words; null when it may be pressed. */
  reason: string | null;
  /** That only a part advances. */
  note: string | null;
}

export interface Road {
  direction: string;
  name: string;
  steps: { sign: string; id: string; name: string; traits: string[] }[];
}

export interface AdvanceModel {
  now: { id: string; path: readonly string[] | undefined; name: string; stats: StatLine[]; abilities: string[] };
  cards: AdvanceCard[];
  further: Road[];
  authority: { weight: number; limit: number } | null;
  gold: number;
}

type Words = Record<string, { name: string; description: string } | undefined>;

/** The abilities of a stack by name, with the number that goes with one: «Пробивной удар 20 %», «Ответные удары ×2». */
export function abilityNames(creature: string, path?: readonly string[], only?: readonly string[]): string[] {
  const words = t.abilities as Words;
  return stackAbilities(creature, path)
    .filter((a) => !only || only.includes(a.id))
    .map((a) => {
      const name = words[a.id]?.name ?? a.id;
      const params = ("params" in a ? a.params : undefined) as { percent?: number; chance?: number; count?: number } | undefined;
      const percent = params?.percent ?? params?.chance;
      if (percent !== undefined) return `${name} ${percent} %`;
      return params?.count !== undefined ? `${name} ×${params.count}` : name;
    });
}

/** The numbers of a creature beside those of the creature of the stack; «Выстрелы» only where one of `ids` shoots. */
export function statLines(id: string, now: string, ids: readonly string[]): StatLine[] {
  const b = t.ui.battle;
  const [d, from] = [CREATURES[id], CREATURES[now]];
  const shots = ids.some((other) => CREATURES[other].shots > 0);
  const line = (key: StatLine["key"], label: string, value: string, n: number, was: number): StatLine => ({ key, label, value, change: n > was ? "up" : n < was ? "down" : null });
  return [
    line("attack", b.attack, String(d.attack), d.attack, from.attack),
    line("defense", b.defense, String(d.defense), d.defense, from.defense),
    line("damage", b.damage, `${d.minDamage}–${d.maxDamage}`, d.minDamage + d.maxDamage, from.minDamage + from.maxDamage),
    line("health", b.health, String(d.hp), d.hp, from.hp),
    line("speed", b.speed, String(d.speed), d.speed, from.speed),
    line("steps", b.steps, String(stepsOfSpeed(d.speed)), stepsOfSpeed(d.speed), stepsOfSpeed(from.speed)),
    ...(shots ? [line("shots", b.shots, d.shots > 0 ? String(d.shots) : "—", d.shots, from.shots)] : []),
  ];
}

const directionName = (id: string): string => t.directions[id] ?? id;

/** The stages beyond the next one, a road per direction. */
function furtherRoads(creature: string): Road[] {
  const def = CREATURES[creature];
  const line = FACTIONS[def.faction]?.creatures[def.tier];
  if (!line) return [];
  return DIRECTIONS.map((direction) => ({
    direction,
    name: directionName(direction),
    steps: STAGES.flatMap((_, stage) => {
      const id = stage > def.stage + 1 ? line.stages[stage - 1]?.[direction] : undefined;
      return id ? [{ sign: t.stages.signs[stage] ?? String(stage), id, name: creatureName(id), traits: abilityNames(id, undefined, CREATURES[id].trait) }] : [];
    }),
  })).filter((road) => road.steps.length > 0);
}

/** Refusals that hold whatever the number of creatures: with one of them no part is offered either. */
const WHATEVER_THE_NUMBER: ReadonlySet<AdvanceOption["refusal"]> = new Set(["wrongPhase", "wrongTown", "level", "building"]);

export function advanceModel(state: GameState, ref: ArmyRef, slot: number): AdvanceModel | null {
  const army = stacksOf(state, ref);
  const stack = army[slot];
  if (!stack || !CREATURES[stack.creature]) return null;
  const townId = townOfRef(state, ref)?.id ?? -1;
  const whole = advanceCheck(state, townId, ref, slot);
  const ids = [stack.creature, ...whole.map((o) => o.to)];
  const authority = authorityOf(state, ref);
  const def = CREATURES[stack.creature];
  // The creature the stack leaves joins its path from stage I on.
  const path = def.stage > 0 ? [...(stack.path ?? []), stack.creature] : stack.path;
  const phase = phaseReason(state, "advanceStack");

  const cards = whole.map((all): AdvanceCard => {
    const partial = all.most > 0 && all.most < stack.count && !WHATEVER_THE_NUMBER.has(all.refusal);
    const count = partial ? all.most : stack.count;
    const option = partial ? advanceCheck(state, townId, ref, slot, count).find((o) => o.to === all.to)! : all;
    const part = newStack(stack.creature, count);
    const full = partial && army.length >= MAX_ARMY_SLOTS;
    const reason = phase ?? (full ? t.town.advance.partNoRoom(count, stack.count) : option.refusal && t.town.rejection[option.refusal]);
    return {
      to: option.to,
      path,
      name: creatureName(option.to),
      direction: directionName(CREATURES[option.to].direction ?? ""),
      stats: statLines(option.to, stack.creature, ids),
      traits: CREATURES[option.to].trait.map((id) => ({ name: abilityNames(option.to, path, [id])[0], text: (t.abilities as Words)[id]?.description ?? "" })),
      count,
      partial,
      cost: option.cost,
      weight: { now: stackWeight(part), after: option.weight },
      authorityAfter: authority ? weightAfter(army, newStack(option.to, count), part) : null,
      button: partial ? t.town.advance.goPart(count, stack.count) : t.town.advance.go,
      reason,
      note: partial && !full ? t.town.advance.partOnly(count, stack.count) : null,
    };
  });

  return {
    now: { id: stack.creature, path: stack.path, name: creatureName(stack.creature), stats: statLines(stack.creature, stack.creature, ids), abilities: abilityNames(stack.creature, stack.path) },
    cards,
    further: furtherRoads(stack.creature),
    authority,
    gold: state.players[state.currentPlayer].resources.gold,
  };
}

/** What the hero's army weighs once `count` creatures have joined the stack; null for a garrison. */
export function replenishedWeight(state: GameState, ref: ArmyRef, slot: number, count: number): number | null {
  const army = stacksOf(state, ref);
  const stack = army[slot];
  return stack && authorityOf(state, ref) ? weightAfter(army, newStack(stack.creature, count)) : null;
}
