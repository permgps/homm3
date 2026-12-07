import type { ArmyRef, ResourceId, Resources } from "../core";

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
  | { type: "stackUpgraded"; townId: number; ref: ArmyRef; slot: number; from: string; to: string; count: number; cost: Partial<Resources> }
  /** A marketplace trade: the player paid `gave` of `give` and received `got` of `take`. */
  | { type: "resourcesTraded"; playerId: number; give: ResourceId; take: ResourceId; gave: number; got: number }
  /** A hero was hired in the town's tavern; it stands at the town's entrance as the visiting hero. */
  | { type: "heroHired"; townId: number; heroId: number }
  /** The player's tavern places were drawn anew (at a week start, at the game's start, or a place after a hire). */
  | { type: "tavernRefreshed"; playerId: number }
  /** A war machine was bought at the town's blacksmith and put in the hero's slot of that machine. */
  | { type: "warMachineBought"; townId: number; heroId: number; machine: string; price: number }
  /** The town's garrison hero and visiting hero changed places (either may be null). */
  | { type: "townHeroesSwapped"; townId: number; garrisonHeroId: number | null; visitingHeroId: number | null }
  /** A guild level's spells were rolled (when it was built, or at game creation). */
  | { type: "guildSpellsRolled"; townId: number; level: number; spells: string[] }
  /** The hero bought a spell book in the town's guild. */
  | { type: "spellBookBought"; townId: number; heroId: number };

/** Every TownEvent type; the Record type makes the compiler demand new ones here. */
export const TOWN_EVENT_TYPES: Record<TownEvent["type"], true> = {
  buildingBuilt: true,
  townGrowth: true,
  creaturesRecruited: true,
  stackUpgraded: true,
  resourcesTraded: true,
  heroHired: true,
  tavernRefreshed: true,
  warMachineBought: true,
  townHeroesSwapped: true,
  guildSpellsRolled: true,
  spellBookBought: true,
};
