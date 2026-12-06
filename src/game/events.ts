import type { AdventureEvent } from "./adventure";
import type { BattleEvent } from "./battle";

/**
 * Everything a command can report. Each module owns its event union; the
 * shell switches on `type`, which is unique across modules.
 */
export type GameEvent = AdventureEvent | BattleEvent;
export type GameEventType = GameEvent["type"];
