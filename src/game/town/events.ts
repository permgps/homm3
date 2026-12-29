import type { ArmyRef, PrimarySkills, ResourceId, Resources } from "../core";

/** One thing a hero brought back from an errand, after every conversion (creatures without room become gold). */
export type ErrandGain =
  | { kind: "experience" | "gold"; amount: number }
  | { kind: "resource"; resource: ResourceId; amount: number }
  | { kind: "creatures"; creature: string; count: number; to: "army" | "garrison" }
  | { kind: "artifact"; artifact: string }
  | { kind: "primary"; skill: keyof PrimarySkills; amount: number }
  /** The hero waits in the player's tavern and is hired for nothing. */
  | { kind: "hero"; heroDefId: string };

/** How an errand ended; `noTown`: its player had no town to come back to, nothing was rolled and the hero went to the pool. */
export type ErrandOutcome = "success" | "nothing" | "wound" | "noTown";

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
  /** A stack became the creature `to` of its next stage, for `cost`. */
  | { type: "stackAdvanced"; townId: number; ref: ArmyRef; slot: number; from: string; to: string; count: number; cost: Partial<Resources> }
  /** `count` base creatures joined the advanced stack, which stands in `slot` now and has the stack level `level`; `from`: the town's stock or another stack. */
  | { type: "stackReplenished"; townId: number; ref: ArmyRef; slot: number; creature: string; count: number; from: "stock" | "stack"; level: number; cost: Partial<Resources> }
  /** A marketplace trade: the player paid `gave` of `give` and received `got` of `take`. */
  | { type: "resourcesTraded"; playerId: number; give: ResourceId; take: ResourceId; gave: number; got: number }
  /** A hero was hired in the town's tavern; it stands at the town's entrance as the visiting hero. */
  | { type: "heroHired"; townId: number; heroId: number }
  /** The player's tavern places were drawn anew (at a week start, at the game's start, or a place after a hire). */
  | { type: "tavernRefreshed"; playerId: number }
  /** A war machine was bought at the town's blacksmith and put in the hero's slot of that machine. */
  | { type: "warMachineBought"; townId: number; heroId: number; machine: string; price: number }
  /** The town's garrison hero and visiting hero changed places (either may be null). `stayed`: creatures of the garrison that did not fit into the army of a hero that went inside. */
  | { type: "townHeroesSwapped"; townId: number; garrisonHeroId: number | null; visitingHeroId: number | null; stayed?: number }
  /** A guild level's spells were rolled (when it was built, or at game creation). */
  | { type: "guildSpellsRolled"; townId: number; level: number; spells: string[] }
  /** The hero bought a spell book in the town's guild. */
  | { type: "spellBookBought"; townId: number; heroId: number }
  /**
   * The hero of player `owner` is held by player `holder` in the town: taken in a battle, or passed on with a
   * town that changed hands (`cause`). `defId` names the hero, who is not on the map.
   */
  | { type: "heroCaptured"; heroId: number; defId: string; owner: number; holder: number; townId: number; cause: "battle" | "townTaken" }
  /** The former owner paid `price` gold to the holder: the hero stands at the gates of its town `townId`. */
  | { type: "heroRansomed"; heroId: number; owner: number; holder: number; townId: number; price: number }
  /** The captive left player `formerOwner` and serves its holder `owner` now, at the gates of the town `townId`. */
  | { type: "captiveJoined"; heroId: number; owner: number; formerOwner: number; townId: number }
  /** The captive is back in player `owner`'s tavern (or the pool): let go, its town retaken, or its holder out of the game. */
  | { type: "captiveReleased"; heroId: number; defId: string; owner: number; holder: number; cause: "released" | "townRetaken" | "holderEliminated" }
  /** The captive ran away after CAPTIVE_ESCAPE_DAYS: it is back in player `owner`'s tavern (or the pool). */
  | { type: "captiveEscaped"; heroId: number; defId: string; owner: number; holder: number }
  /** From today on the holder may take the captive into service. */
  | { type: "captiveReady"; heroId: number }
  /** The player's errand board has new offers: drawn anew, or the next step of its chain came. */
  | { type: "errandsRefreshed"; playerId: number }
  /** The hero of player `owner` left the map from the town `townId` until the start of day `returnDay` (`step`: 0-based, null for a single errand). */
  | { type: "heroSentOnErrand"; heroId: number; owner: number; townId: number; errand: string; step: number | null; returnDay: number }
  /**
   * The hero of player `owner` came back to the town `townId` (null when the outcome is noTown: it is in the pool);
   * `reward` is what was really received, empty when nothing was; `stayed`: creatures of the garrison that did not fit into its army when it went inside.
   */
  | { type: "heroReturned"; heroId: number; defId: string; owner: number; townId: number | null; errand: string; step: number | null; outcome: ErrandOutcome; reward: ErrandGain[]; stayed?: number };

/** Every TownEvent type; the Record type makes the compiler demand new ones here. */
export const TOWN_EVENT_TYPES: Record<TownEvent["type"], true> = {
  buildingBuilt: true,
  townGrowth: true,
  creaturesRecruited: true,
  stackAdvanced: true,
  stackReplenished: true,
  resourcesTraded: true,
  heroHired: true,
  tavernRefreshed: true,
  warMachineBought: true,
  townHeroesSwapped: true,
  guildSpellsRolled: true,
  spellBookBought: true,
  heroCaptured: true,
  heroRansomed: true,
  captiveJoined: true,
  captiveReleased: true,
  captiveEscaped: true,
  captiveReady: true,
  errandsRefreshed: true,
  heroSentOnErrand: true,
  heroReturned: true,
};
