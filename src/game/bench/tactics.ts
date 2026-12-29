// The tactics of auto-battle on the same battles: who meets whom, and what each tactic wins and loses there.
// docs/mechanics/battle-ai.md#bench-of-the-tactics
import { BATTLE_TACTICS, type ArmySlot, type BattleState, type BattleTactic, type Side } from "../core";
import { CREATURES, FACTIONS, freshStack, stackAiValue, type FactionId } from "../content";
import { MAX_BATTLE_ROUNDS } from "../config";
import { benchArmy } from "./armies";

/**
 * The meetings: the drawn armies of the usual run in the field, attacking a town and defending one; half shooters
 * against melee stacks of equal strength and against their like; a wandering pack weaker than the army that meets it.
 */
export const TACTIC_MEETINGS = ["field", "siegeAttack", "siegeDefence", "halfAgainstMelee", "halfAgainstHalf", "pack", "shooterPack"] as const;
export type TacticMeeting = (typeof TACTIC_MEETINGS)[number];

/** What a tactic did in the battles of one meeting. Own losses and the own army in AI value. */
export interface TacticCount {
  battles: number;
  wins: number;
  lost: number;
  army: number;
  /** Battles won without the loss of a single creature. */
  unhurt: number;
  rounds: number;
  capped: number;
}

export type TacticsTally = Record<TacticMeeting, Record<BattleTactic, TacticCount>>;

const noCount = (): TacticCount => ({ battles: 0, wins: 0, lost: 0, army: 0, unhurt: 0, rounds: 0, capped: 0 });
export const noTactics = (): TacticsTally =>
  Object.fromEntries(TACTIC_MEETINGS.map((m) => [m, Object.fromEntries(BATTLE_TACTICS.map((t) => [t, noCount()]))])) as TacticsTally;

/** The creature stacks the side began with. */
const ownStacks = (b: BattleState, side: Side) => b.units.filter((u) => u.side === side && u.machine === null && !u.summoned && u.cloneOf === undefined);

/** Counts a finished battle for the tactic of `side`; `begun` is the battle before its first action. */
export function countTactic(count: TacticCount, begun: BattleState, ended: BattleState, side: Side): void {
  let lost = 0;
  for (const u of ownStacks(begun, side)) {
    const left = ended.units.find((e) => e.id === u.id)?.count ?? 0;
    const value = stackAiValue(u.creature, u.path);
    count.army += u.count * value;
    lost += Math.max(0, u.count - left) * value;
  }
  count.battles += 1;
  count.lost += lost;
  count.rounds += ended.round;
  if (ended.round >= MAX_BATTLE_ROUNDS) count.capped += 1;
  if (ended.winner !== side) return;
  count.wins += 1;
  if (lost === 0) count.unhurt += 1;
}

/** What part of the army's AI value a wandering pack has, and into how many stacks it splits. */
const PACK_PART = 0.4;
const PACK_STACKS = 4;

/** The two armies of a drawn-up meeting, the army with the tactic first; `index` counts the battles of the meeting. */
export function tacticArmies(meeting: "halfAgainstMelee" | "halfAgainstHalf" | "pack" | "shooterPack", index: number, factions: readonly FactionId[]): ArmySlot[][] {
  const faction = factions[index % factions.length];
  const stage = Math.floor(index / 2) % 2 === 0 ? 0 : 1;
  const own = benchArmy("halfShooters", faction, stage);
  if (meeting === "halfAgainstMelee") return [own, benchArmy("meleeOnly", faction, stage)];
  if (meeting === "halfAgainstHalf") return [own, benchArmy("halfShooters", faction, stage)];
  // A pack of one creature: every line of the other faction in turn, those that shoot in a meeting of their own.
  const other = factions[(index + 1) % factions.length];
  const lines = Object.values(FACTIONS[other].creatures).map((line) => line.base).filter((id) => CREATURES[id].shots > 0 === (meeting === "shooterPack"));
  const creature = lines[Math.floor(index / 2) % lines.length];
  const value = own.reduce((sum, s) => sum + s.count * stackAiValue(s.creature, s.path), 0) * PACK_PART;
  const each = Math.max(1, Math.round(value / PACK_STACKS / CREATURES[creature].aiValue));
  return [own, Array.from({ length: PACK_STACKS }, () => freshStack(creature, each))];
}
