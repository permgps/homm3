import type { BonusType, Hex, Side, WallSegmentId } from "../core";
import type { AbilityId } from "../content";
import type { CasterRef } from "../magic";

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
      /** The stacks counted for the surround bonus of this strike, 0 to SURROUND_MAX_ALLIES (./surround). */
      surround: number;
    }
  /** The unit breathed `element` along the line `hexes` (field indices, from it outward); a breathHit for every stack on it follows. */
  | { type: "breathed"; unitId: number; element: string; direction: number; hexes: number[] }
  /** The breath reached a stack; one immune to the element takes nothing. */
  | { type: "breathHit"; attackerId: number; targetId: number; element: string; damage: number; killed: number; immune: boolean }
  /** What the element leaves on a stack that lived through the breath (acid, ice). */
  | { type: "breathEffect"; unitId: number; element: string }
  /** It is over: its time ran out, or a spell took it off. */
  | { type: "breathEffectEnded"; unitId: number; element: string }
  /** Ground burning from a breath hurt the stack that entered it or ended its turn on it. */
  | { type: "burned"; unitId: number; element: string; damage: number; killed: number }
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
  | { type: "luckTriggered"; unitId: number; good: boolean }
  /** A spell was cast at `target` (null: no target); `affected` lists the units it reached, in order (immune ones left out). */
  | { type: "spellCast"; side: Side; caster: CasterRef; spell: string; target: Hex | null; affected: number[] }
  /** The unit shrugged off the spell (magic resistance): nothing else of the cast reaches it. */
  | { type: "spellResisted"; unitId: number }
  /** A spell put a bonus of `bonusType` on the unit for `rounds` rounds (null: until the battle ends). */
  | { type: "effectApplied"; unitId: number; bonusType: BonusType; rounds: number | null }
  /** A spell's effect on the unit ended (its rounds ran out, a dispel or a counter removed it). */
  | { type: "effectExpired"; unitId: number; spell: string }
  /** A summon spell brought a new stack (or more creatures into its stack) onto the field. */
  | { type: "unitSummoned"; unitId: number }
  /** A raising spell brought `count` fallen creatures of the stack back. */
  | { type: "unitResurrected"; unitId: number; count: number }
  /** A spell or a breath put an obstacle on a hex (`side`: the caster's side). */
  | { type: "hexObstacleCreated"; hex: number; obstacle: string; side: Side }
  /** A spell obstacle left its hex (its rounds ran out, it was touched and spent, or a spell removed it). */
  | { type: "hexObstacleRemoved"; hex: number; obstacle: string; side: Side }
  /** The battle opens with a tactics phase: `side` places its stacks within its first `columns` columns. */
  | { type: "tacticsStarted"; side: Side; columns: number }
  /** The tactics phase is over; round 1 follows. */
  | { type: "tacticsEnded" }
  /** The side's hero fled the battle; its army is lost (battleEnded follows). */
  | { type: "heroRetreated"; side: Side; heroId: number }
  /** The side's hero bought its way out for `cost` gold, keeping its army (battleEnded follows). */
  | { type: "heroSurrendered"; side: Side; heroId: number; cost: number }
  /** A first aid tent restored `healed` hit points to the top creature of the stack. */
  | { type: "unitHealedByTent"; unitId: number; healed: number }
  /**
   * One catapult (or wall-breaker) shot aimed at `segment` (a wall segment id, "gate" or a tower id):
   * `hit` whether it struck its aim, `struck` the part that lost `damage` points (a miss turns to a
   * neighbouring segment), `damage` 0…2.
   */
  | { type: "catapultFired"; segment: WallSegmentId; hit: boolean; struck: WallSegmentId; damage: number }
  /** An arrow tower of the besieged town shot the unit for `damage` (no defense, no luck). */
  | { type: "towerShot"; tower: string; targetId: number; damage: number; killed: number }
  /** The side gave its banner to the stack `unitId`. */
  | { type: "bannerPassed"; side: Side; unitId: number }
  /** The stack `unitId` that carried the banner of `side` was wiped out: the banner is lost for the rest of the battle. */
  | { type: "bannerFallen"; side: Side; unitId: number };

/** Every BattleEvent type; the Record type makes the compiler demand new ones here. */
export const BATTLE_EVENT_TYPES: Record<BattleEvent["type"], true> = {
  unitMoved: true,
  strike: true,
  breathed: true,
  breathHit: true,
  breathEffect: true,
  breathEffectEnded: true,
  burned: true,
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
  spellCast: true,
  spellResisted: true,
  effectApplied: true,
  effectExpired: true,
  unitSummoned: true,
  unitResurrected: true,
  hexObstacleCreated: true,
  hexObstacleRemoved: true,
  tacticsStarted: true,
  tacticsEnded: true,
  heroRetreated: true,
  heroSurrendered: true,
  unitHealedByTent: true,
  catapultFired: true,
  towerShot: true,
  bannerPassed: true,
  bannerFallen: true,
};

export function isBattleEvent(e: { type: string }): e is BattleEvent {
  return e.type in BATTLE_EVENT_TYPES;
}
