import type { ArtifactLocation, BattleTarget, BeatenHero, NeutralReaction, Point, ResourceId, Resources } from "../core";
import type { BattleResult } from "../battle";

/** Where the scene of a bond plays: before a battle of the two, or at a day start in one town. */
export type BondOccasion = "battle" | "town";

/** What a battle's gain made of the level of one stack. */
export interface LeveledStack {
  creature: string;
  /** Its levels: before the battle, the one the gain reached, and now, after raised creatures joined it. */
  before: number;
  gained: number;
  now: number;
  /** It has all the experience of its stage, and another stage follows. */
  ready: boolean;
}

/**
 * What happened on the adventure map. Type names are unique across all core
 * events (GameEvent is the union of every module's events).
 */
export type AdventureEvent =
  | { type: "heroMoved"; heroId: number; from: Point; to: Point }
  /** The planned route hit something that now stands in the way; it was cleared. */
  | { type: "routeBlocked"; heroId: number }
  /** Map objects were added, removed or changed owner: views must resync. */
  | { type: "objectsChanged" }
  | { type: "fogChanged" }
  | { type: "pickup"; heroId: number; resource: ResourceId; amount: number }
  | { type: "campfire"; heroId: number; gold: number; resource: ResourceId; amount: number }
  | { type: "chest"; heroId: number; objectId: number; gold: number; exp: number }
  | { type: "mineCaptured"; heroId: number; objectId: number; resource: ResourceId }
  | { type: "mineVisited"; heroId: number; objectId: number; resource: ResourceId }
  | { type: "townCaptured"; heroId: number; objectId: number; name: string; unplaced?: number }
  | { type: "townVisited"; heroId: number; objectId: number; name: string }
  /** The hero came at a wandering stack (`reaction`: what it does, drawn once per hero and day), an enemy hero or a defended enemy town (`reaction` null). */
  | { type: "encounter"; heroId: number; target: BattleTarget; reaction: NeutralReaction | null }
  /** A wandering stack joined the hero's army, for `cost` gold (0 for a free join). */
  | { type: "neutralJoined"; heroId: number; monsterId: number; creature: string; count: number; cost: number; left?: number }
  /** The hero let a fleeing wandering stack go; it left the map. */
  | { type: "neutralFled"; heroId: number; monsterId: number }
  /** The attacking hero `heroId` started a battle against `target`. */
  | { type: "battleStarted"; heroId: number; target: BattleTarget }
  /** A battle is over and its result is applied to the map (followed by battleWon / heroDefeated); names: the attacking and the defending hero (null without one); `beaten`: the hero of the losing side, when it had one. */
  | { type: "battleFinished"; heroId: number; heroName: string; defenderName: string | null; target: BattleTarget; result: BattleResult; beaten?: BeatenHero }
  /** The winning side's hero beat the other side (`creature`: the beaten wandering stack's creature, else ""; `count`: the enemy creatures at the start). */
  | { type: "battleWon"; heroId: number; target: BattleTarget; creature: string; count: number; exp: number }
  /** The hero (of player `owner`) lost a battle against or for `target` (no retreat, no surrender) and left the map; `winnerPlayerId`: the player that won it (null: neutrals). */
  | { type: "heroDefeated"; heroId: number; name: string; owner: number; target: BattleTarget; winnerPlayerId: number | null }
  /**
   * The battle just finished took stacks of its winner, the player `owner`, to a higher level or found them ready for
   * their next stage.
   */
  | { type: "stacksLeveled"; owner: number; stacks: LeveledStack[] }
  | { type: "goldGained"; heroId: number; amount: number }
  /** Two heroes of one player met (`heroId` came to `otherId`): the exchange may begin. */
  | { type: "heroesMet"; heroId: number; otherId: number }
  /** The hero visited a visitable object (`objectType`: its MAP_OBJECTS key); what it gained follows as the owners' events. */
  | { type: "objectVisited"; heroId: number; objectId: number; objectType: string }
  /** The object's visit rule turns this visit away: nothing happens. */
  | { type: "objectAlreadyVisited"; heroId: number; objectId: number }
  /** The object waits for the player's choice (Hero.pendingVisit): `options` names each choice for display. */
  | { type: "visitChoiceOffered"; heroId: number; objectId: number; options: string[] }
  /** The prison's hero `heroId` was freed and joined the visitor's player; the prison is gone. */
  | { type: "heroFreed"; heroId: number; objectId: number }
  /** The hero flagged the dwelling `objectId` for its player (its guard, if any, was gone). */
  | { type: "dwellingCaptured"; heroId: number; objectId: number }
  /** The hero hired `count` of `creature` at the dwelling `objectId`; `cost` is the total charged. */
  | { type: "dwellingRecruited"; heroId: number; objectId: number; creature: string; count: number; cost: Partial<Resources> }
  /** The hero took the artifact (an ARTIFACTS id) from the map object `objectId` (a lying artifact or a chest); `location` is where it went. */
  | { type: "artifactFound"; heroId: number; objectId: number; artifact: string; location: ArtifactLocation }
  /**
   * Two bonded heroes, one of them a human's, stand against each other in battle or together in one town at a day start
   * for the first time: their scene. `heroIds` in the order of the bond's heroes (HERO_BONDS).
   */
  | { type: "bondScene"; bond: string; occasion: BondOccasion; heroIds: [number, number] }
  /** The bond's meeting in the town `townId` gave its effect (once a game); `heroIds` as in bondScene. */
  | { type: "bondMet"; bond: string; townId: number; heroIds: [number, number] }
  /** A part of the challenge's combination (an ARTIFACTS id) lost its carrier and lies unguarded on the tile now. */
  | { type: "regaliaPartFell"; artifact: string; x: number; y: number }
  | { type: "newDay"; day: number }
  | { type: "newWeek"; week: number }
  /** The new week brought `count` new wandering stacks to the map; guards that came back to mines are not among them. */
  | { type: "packsAppeared"; count: number }
  | { type: "income"; resources: Resources };

/** Every AdventureEvent type; the Record type makes the compiler demand new ones here. */
export const ADVENTURE_EVENT_TYPES: Record<AdventureEvent["type"], true> = {
  heroMoved: true,
  routeBlocked: true,
  objectsChanged: true,
  fogChanged: true,
  pickup: true,
  campfire: true,
  chest: true,
  mineCaptured: true,
  mineVisited: true,
  townCaptured: true,
  townVisited: true,
  encounter: true,
  neutralJoined: true,
  neutralFled: true,
  battleStarted: true,
  battleFinished: true,
  battleWon: true,
  heroDefeated: true,
  stacksLeveled: true,
  goldGained: true,
  heroesMet: true,
  objectVisited: true,
  objectAlreadyVisited: true,
  visitChoiceOffered: true,
  heroFreed: true,
  dwellingCaptured: true,
  dwellingRecruited: true,
  artifactFound: true,
  bondScene: true,
  bondMet: true,
  regaliaPartFell: true,
  newDay: true,
  newWeek: true,
  packsAppeared: true,
  income: true,
};
