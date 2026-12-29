// Armies of the later stages for the bench battles: which way every line went. docs/mechanics/creature-growth-paths.md#the-bench
import type { ArmySlot, Tier } from "../core";
import { DIRECTIONS, FACTIONS, freshStack, linePaths, stackAiValue, type DirectionId, type FactionId } from "../content";

/** What the armies of a run are made of besides the budget: their stage, and one direction against the other. */
export interface StageArmies {
  stage: number;
  /** The first side goes this way at every stage, the second the other; both are of one faction. */
  direction?: DirectionId;
}

/** The two sides of a draw: whose creatures, and which way of linePaths every line of the side went. */
export type StageSides = [{ faction: FactionId; way: number }, { faction: FactionId; way: number }];

/** The way of linePaths that goes in one direction at every stage. */
const straight = (faction: FactionId, stage: number, direction: DirectionId): number =>
  linePaths(FACTIONS[faction].creatures[1], stage).findIndex(({ creature, path }) => [...path, creature].every((id) => Object.values(FACTIONS[faction].creatures[1].stages).some((forms) => forms[direction] === id)));

/**
 * The sides of draw `n` among the draws of its kind (field or siege). Without a direction the factions meet, the first
 * with way n mod P, the second with floor(n / P) mod P of the P ways to the stage; with one the factions take turns, each
 * against itself.
 */
export function stageSides(n: number, factions: readonly FactionId[], { stage, direction }: StageArmies): StageSides {
  if (direction) {
    const faction = factions[n % factions.length];
    const other = DIRECTIONS.find((d) => d !== direction)!;
    return [{ faction, way: straight(faction, stage, direction) }, { faction, way: straight(faction, stage, other) }];
  }
  const ways = linePaths(FACTIONS[factions[0]].creatures[1], stage).length;
  return [
    { faction: factions[0], way: n % ways },
    { faction: factions[1], way: Math.floor(n / ways) % ways },
  ];
}

/** One stack of the line of the level that went this way, of the number nearest to this value. */
export function stageStack(faction: FactionId, tier: Tier, stage: number, way: number, value: number): ArmySlot {
  const { creature, path } = linePaths(FACTIONS[faction].creatures[tier], stage)[way];
  return freshStack(creature, Math.max(1, Math.round(value / stackAiValue(creature, path))), path);
}
