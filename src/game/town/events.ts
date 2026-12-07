import type { ArmyRef, Resources } from "../core";

/**
 * What happened in a town. Type names are unique across all core events
 * (GameEvent is the union of every module's events).
 */
export type TownEvent =
  /** A building was ordered and stands now. */
  | { type: "buildingBuilt"; townId: number; building: string }
  /** The week's growth was added to the town's stock; `added[tier − 1]` creatures per tier. */
  | { type: "townGrowth"; townId: number; added: number[] }
  /** Creatures were hired from the town's stock into the garrison or the visiting hero's army. */
  | { type: "creaturesRecruited"; townId: number; creature: string; count: number; to: "garrison" | "visiting"; cost: Partial<Resources> }
  /** A stack became its upgraded creature, for `cost`. */
  | { type: "stackUpgraded"; townId: number; ref: ArmyRef; slot: number; from: string; to: string; count: number; cost: Partial<Resources> };

/** Every TownEvent type; the Record type makes the compiler demand new ones here. */
export const TOWN_EVENT_TYPES: Record<TownEvent["type"], true> = {
  buildingBuilt: true,
  townGrowth: true,
  creaturesRecruited: true,
  stackUpgraded: true,
};
