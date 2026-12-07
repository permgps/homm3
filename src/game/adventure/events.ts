import type { NeutralReaction, Point, ResourceId, Resources } from "../core";
import type { BattleResult } from "../battle";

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
  | { type: "townCaptured"; heroId: number; objectId: number; name: string }
  | { type: "townVisited"; heroId: number; objectId: number; name: string }
  /** The hero came at a wandering stack; `reaction` is what the stack does (drawn once per hero and day). */
  | { type: "encounter"; heroId: number; monsterId: number; reaction: NeutralReaction }
  /** A wandering stack joined the hero's army, for `cost` gold (0 for a free join). */
  | { type: "neutralJoined"; heroId: number; monsterId: number; creature: string; count: number; cost: number }
  /** The hero let a fleeing wandering stack go; it left the map. */
  | { type: "neutralFled"; heroId: number; monsterId: number }
  | { type: "battleStarted"; heroId: number; monsterId: number }
  /** A battle is over and its result is applied to the map (followed by battleWon / heroDefeated). */
  | { type: "battleFinished"; heroId: number; heroName: string; monsterId: number; result: BattleResult }
  | { type: "battleWon"; heroId: number; creature: string; count: number; exp: number }
  | { type: "heroDefeated"; heroId: number; name: string }
  | { type: "goldGained"; heroId: number; amount: number }
  | { type: "newDay"; day: number }
  | { type: "newWeek"; week: number }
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
  goldGained: true,
  newDay: true,
  newWeek: true,
  income: true,
};
