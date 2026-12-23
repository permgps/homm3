// What the player is told of stack experience: the words for the stars, the lines of a stack's card, the question
// before a command that costs a stack its rank, and the line of the result window. The rules are the core's
// (docs/mechanics/stack-experience.md).
import { VETERAN_RANKS, actingVeteranBonuses, rankLosses, veteranRank, type ArmySlot, type Command, type GameEvent, type GameState, type RankLoss, type VeteranRank } from "../game";
import { creatureName, t } from "../i18n";
import { ask } from "./feedback";

/** The stars of a rank as text: "★★"; "" for none. */
export const starsText = (rank: VeteranRank): string => "★".repeat(rank);

/** A label with the stars of the stack in words after it, for a reader of the screen. */
export function withStars(label: string, exp: number | undefined): string {
  const words = t.veterans.aloud[veteranRank(exp)];
  return words ? `${label}, ${words}` : label;
}

/** What a stack's slot is called: its name, number and stars. */
export function stackLabel(stack: Pick<ArmySlot, "creature" | "count" | "exp">): string {
  return withStars(t.info.armySlot(creatureName(stack.creature), stack.count), stack.exp);
}

/**
 * The lines of a stack's card: its rank with what it gives a stack of this `creature` and, for a stack that can gain,
 * the way to the next rank.
 */
export function veteranLines(exp: number | undefined, gains = true, creature = ""): string[] {
  const v = t.veterans;
  const rank = veteranRank(exp);
  const bonuses = actingVeteranBonuses(creature, exp);
  const lines = [rank === 0 ? v.none : v.rank(starsText(rank), bonuses.map(({ type, value }) => `${v.bonuses[type as keyof typeof v.bonuses]} +${value}`).join(", "))];
  if (gains) lines.push(rank === 3 ? v.top(exp ?? 0) : v.next(exp ?? 0, starsText((rank + 1) as VeteranRank), VETERAN_RANKS[rank] - (exp ?? 0)));
  return lines;
}

const lossLine = (loss: RankLoss): string => t.veterans.loss(creatureName(loss.creature), starsText(loss.from), starsText(loss.to));

/**
 * Asks before a command of the player whose merge leaves a stack with a lower rank ("★★ → ★"); true when the player
 * agrees. Null for a command that costs no rank: there is nothing to ask and it may be sent at once.
 */
export function askMerge(state: GameState, cmd: Command): Promise<boolean> | null {
  const losses = rankLosses(state, cmd);
  if (losses.length === 0) return null;
  const v = t.veterans;
  let agreed = false;
  return ask({
    title: v.askTitle,
    text: `${losses.map(lossLine).join("\n")}\n\n${v.askText}`,
    icon: "hero",
    buttons: [
      { label: v.merge, primary: true, action: () => void (agreed = true) },
      { label: t.common.cancel, escape: true },
    ],
  }).then(() => agreed);
}

/** The line of the result window for player `me`: the stacks with a higher rank than before the battle; "" for none. */
export function rankedLine(events: readonly GameEvent[], me: number): string {
  const risen = events.flatMap((e) => (e.type === "stacksRanked" && e.owner === me ? e.stacks : [])).filter((s) => s.now > s.before);
  return risen.length === 0 ? "" : t.veterans.ranked(risen.map((s) => `${creatureName(s.creature)} ${starsText(s.now)}`).join(", "));
}
