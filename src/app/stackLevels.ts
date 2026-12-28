// What the player is told of the levels of stacks: the mark on a stack's picture, the lines of its card, the question
// before a command that costs a stack an increase or its readiness, and the lines of the result window. The rules are
// the core's (docs/mechanics/creature-growth-paths.md).
import {
  CREATURES,
  LEVEL_INCREASES,
  MAX_STACK_LEVEL,
  actingLevelBonuses,
  expLimit,
  expOfLevel,
  levelLosses,
  stackLevel,
  stackReady,
  type ArmySlot,
  type BattleUnit,
  type Command,
  type GameEvent,
  type GameState,
  type LevelLoss,
} from "../game";
import { creatureName, t } from "../i18n";
import { ask } from "./feedback";

type Leveled = Pick<ArmySlot, "creature" | "exp" | "path">;

/** What stands on the picture of a stack instead of words: its level and the sign of its stage ("" for a base creature). */
export interface StackMark {
  level: number;
  sign: string;
}

export function stackMark({ creature, exp }: Leveled): StackMark {
  return { level: stackLevel(exp), sign: t.stages.signs[CREATURES[creature]?.stage ?? 0] ?? "" };
}

/** The mark of a stack on the battlefield; none for a war machine and a summoned stack, a copy has that of its original. */
export function unitMark(unit: BattleUnit): StackMark | null {
  return unit.machine !== null || (unit.summoned && unit.cloneOf === undefined) ? null : stackMark(unit);
}

/** A label with the mark in words after it, for a reader of the screen. */
export function withMark(label: string, mark: StackMark | null): string {
  return mark ? `${label}, ${t.levels.aloud(mark.level, mark.sign)}` : label;
}

/** What a stack's slot is called: its name, number, level and stage. */
export function stackLabel(stack: Pick<ArmySlot, "count"> & Leveled): string {
  return withMark(t.info.armySlot(creatureName(stack.creature), stack.count), stackMark(stack));
}

/**
 * The lines of a stack's card: its level and stage with what the level gives it and, for a stack that can gain, the way
 * to the next level or the reason why it grows no further.
 */
export function levelLines(stack: Leveled, gains = true): string[] {
  const l = t.levels;
  const { level, sign } = stackMark(stack);
  const direction = CREATURES[stack.creature]?.direction;
  const stage = sign ? l.stage(sign, direction ? (t.directions[direction] ?? direction) : "") : "";
  const gives = actingLevelBonuses(stack).map(({ type, value }) => `${l.bonuses[type as keyof typeof l.bonuses]} +${value}`);
  const lines = [l.level(level, stage, gives.length > 0 ? gives.join(", ") : l.none(LEVEL_INCREASES[0].level))];
  if (gains) lines.push(wayOn(stack, level));
  return lines;
}

function wayOn(stack: Leveled, level: number): string {
  const l = t.levels;
  const exp = stack.exp ?? 0;
  const limit = expLimit(stack.creature);
  if (stackReady(stack)) return l.atLimit(exp);
  if (exp >= limit) return l.full(exp);
  return level >= MAX_STACK_LEVEL ? l.reserve(exp, limit) : l.next(exp, level + 1, expOfLevel(level + 1) - exp);
}

const lossLine = ({ creature, from, to, readiness }: LevelLoss): string => t.levels.loss(creatureName(creature), from, to, readiness);

/**
 * The question before a command whose merge costs a stack an increase of its level or its readiness for the next stage:
 * resolves whether the player goes on. Null when nothing is lost and nothing needs asking.
 */
export function askMerge(state: GameState, cmd: Command): Promise<boolean> | null {
  const losses = levelLosses(state, cmd);
  if (losses.length === 0) return null;
  const l = t.levels;
  let agreed = false;
  return ask({
    title: l.askTitle,
    text: `${losses.map(lossLine).join("\n")}\n\n${l.askText}`,
    icon: "hero",
    buttons: [
      { label: l.merge, primary: true, action: () => void (agreed = true) },
      { label: t.common.cancel, escape: true },
    ],
  }).then(() => agreed);
}

/** The lines of the result window for player `me`: the stacks with a higher level than before the battle, then those ready for their next stage; "" for none. */
export function leveledLine(events: readonly GameEvent[], me: number): string {
  const stacks = events.flatMap((e) => (e.type === "stacksLeveled" && e.owner === me ? e.stacks : []));
  const risen = stacks.filter((s) => s.now > s.before);
  const ready = stacks.filter((s) => s.ready);
  return [
    ...(risen.length > 0 ? [t.levels.risen(risen.map((s) => t.levels.risenStack(creatureName(s.creature), s.now)).join(", "))] : []),
    ...(ready.length > 0 ? [t.levels.ready(ready.map((s) => creatureName(s.creature)).join(", "))] : []),
  ].join("\n");
}
