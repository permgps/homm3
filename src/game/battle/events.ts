import type { Hex, Side } from "../core";
import type { AbilityId } from "../content";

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
  | { type: "battleEnded"; winner: Side }
  /** A chance-based ability fired, or an ability changed an outcome that no strike or move shows. */
  | { type: "abilityTriggered"; unitId: number; ability: AbilityId; targetId?: number }
  /** Health restored to a stack (regeneration, life drain, rebirth, revival); `resurrected` creatures came back. */
  | { type: "unitHealed"; unitId: number; hp: number; resurrected: number }
  /** Morale acted: an extra action (good) or a lost turn (bad). */
  | { type: "moraleTriggered"; unitId: number; good: boolean }
  /** Luck acted on a strike: a lucky (good) or unlucky (bad) blow. */
  | { type: "luckTriggered"; unitId: number; good: boolean };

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
  abilityTriggered: true,
  unitHealed: true,
  moraleTriggered: true,
  luckTriggered: true,
};

export function isBattleEvent(e: { type: string }): e is BattleEvent {
  return e.type in BATTLE_EVENT_TYPES;
}
