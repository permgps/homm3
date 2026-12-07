import type { Hex, Side } from "../core";

export type { BattleAction } from "../core";

/**
 * What happened in the battle, for playback. Type names are unique across
 * all core events (GameEvent is the union of every module's events).
 */
export type BattleEvent =
  | { type: "unitMoved"; unitId: number; path: Hex[] }
  | {
      type: "strike";
      attackerId: number;
      targetId: number;
      damage: number;
      killed: number;
      ranged: boolean;
      retaliation: boolean;
    }
  | { type: "unitDied"; unitId: number }
  | { type: "unitWaited"; unitId: number }
  | { type: "unitDefended"; unitId: number }
  | { type: "roundStarted"; round: number }
  | { type: "turnStarted"; unitId: number }
  | { type: "battleEnded"; winner: Side };

/** Every BattleEvent type; the Record type makes the compiler demand new ones here. */
export const BATTLE_EVENT_TYPES: Record<BattleEvent["type"], true> = {
  unitMoved: true,
  strike: true,
  unitDied: true,
  unitWaited: true,
  unitDefended: true,
  roundStarted: true,
  turnStarted: true,
  battleEnded: true,
};

export function isBattleEvent(e: { type: string }): e is BattleEvent {
  return e.type in BATTLE_EVENT_TYPES;
}
