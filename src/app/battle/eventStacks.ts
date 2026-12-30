// Every battle event that names a stack, by the field that names it, and what the field shows when that stack fell earlier
// in the same action. The type asks for a row for each event and each such field, so a new one cannot be forgotten.
// Test-only. docs/mechanics/visual-study.md#the-bodies-of-the-fallen
import type { BattleEvent } from "../../game";

type Naming = "unitId" | "attackerId" | "targetId" | "affected" | "caster";
type EventOf<K extends BattleEvent["type"]> = Extract<BattleEvent, { type: K }>;

export interface StackRow<K extends BattleEvent["type"]> {
  /** An event that names the stack `id` in this field, and the stack `other` in the other one. */
  event: (id: number, other: number) => EventOf<K>;
  /** A fallen stack named here goes on lying, or gets up. */
  fallen: "lies" | "rises";
  /** What the player sees and reads of it then. */
  seen: string;
}

export type EventStacks = { [K in BattleEvent["type"]]: { [F in Extract<keyof EventOf<K>, Naming>]-?: StackRow<K> } };

const at = { x: 7, y: 5 };
const strike = (attackerId: number, targetId: number): EventOf<"strike"> => ({ type: "strike", attackerId, targetId, damage: 5, killed: 1, ranged: false, retaliation: false, surround: 0 });
const breathHit = (attackerId: number, targetId: number): EventOf<"breathHit"> => ({ type: "breathHit", attackerId, targetId, element: "fire", damage: 5, killed: 1, immune: false });
const ability = (unitId: number, targetId: number): EventOf<"abilityTriggered"> => ({ type: "abilityTriggered", unitId, ability: "damageReflect", targetId });
const spell = (affected: number[], caster: number): EventOf<"spellCast"> => ({ type: "spellCast", side: 0, caster: { kind: "creature", unitId: caster }, spell: "magicArrow", target: at, affected });

const words = "a badge over the body, a line in the log";
const line = "a line in the log";

export const EVENT_STACKS: EventStacks = {
  unitMoved: { unitId: { event: (unitId) => ({ type: "unitMoved", unitId, path: [at] }), fallen: "lies", seen: "nothing: a body does not walk" } },
  strike: {
    attackerId: { event: strike, fallen: "lies", seen: "the damage over the target, its recoil, the sound, the line in the log" },
    targetId: { event: (id, other) => strike(other, id), fallen: "lies", seen: "no movement of the attacker, the damage over the body, the sound, the line in the log (the rules strike nobody who has fallen)" },
  },
  breathed: { unitId: { event: (unitId) => ({ type: "breathed", unitId, element: "fire", direction: 0, hexes: [82, 83] }), fallen: "lies", seen: "the sound and the line in the log, no jet" } },
  breathHit: {
    attackerId: { event: breathHit, fallen: "lies", seen: "the damage over the target, its recoil, the line in the log" },
    targetId: { event: (id, other) => breathHit(other, id), fallen: "lies", seen: words },
  },
  breathEffect: { unitId: { event: (unitId) => ({ type: "breathEffect", unitId, element: "acid" }), fallen: "lies", seen: line } },
  breathEffectEnded: { unitId: { event: (unitId) => ({ type: "breathEffectEnded", unitId, element: "acid" }), fallen: "lies", seen: line } },
  burned: { unitId: { event: (unitId) => ({ type: "burned", unitId, element: "fire", damage: 5, killed: 1 }), fallen: "lies", seen: words } },
  unitDied: { unitId: { event: (unitId) => ({ type: "unitDied", unitId }), fallen: "lies", seen: "the sound and the line in the log, no second movement" } },
  unitWaited: { unitId: { event: (unitId) => ({ type: "unitWaited", unitId }), fallen: "lies", seen: words } },
  unitDefended: { unitId: { event: (unitId) => ({ type: "unitDefended", unitId }), fallen: "lies", seen: words } },
  roundStarted: {},
  turnStarted: { unitId: { event: (unitId) => ({ type: "turnStarted", unitId }), fallen: "lies", seen: "nothing" } },
  battleEnded: {},
  abilityTriggered: {
    unitId: { event: ability, fallen: "lies", seen: "the badge over the target, the line in the log" },
    targetId: { event: (id, other) => ability(other, id), fallen: "lies", seen: words },
  },
  unitHealed: { unitId: { event: (unitId) => ({ type: "unitHealed", unitId, hp: 50, resurrected: 5 }), fallen: "rises", seen: "the body goes, the figure stands with the number of the risen; the badge, the line in the log" } },
  moraleTriggered: { unitId: { event: (unitId) => ({ type: "moraleTriggered", unitId, good: true }), fallen: "lies", seen: words } },
  luckTriggered: { unitId: { event: (unitId) => ({ type: "luckTriggered", unitId, good: true }), fallen: "lies", seen: words } },
  spellCast: {
    caster: { event: (id, other) => spell([other], id), fallen: "lies", seen: "the effect over the target without a movement of the caster, the line in the log" },
    affected: { event: (id, other) => spell([id], other), fallen: "lies", seen: "the effect and the badge over the body, the line in the log" },
  },
  spellResisted: { unitId: { event: (unitId) => ({ type: "spellResisted", unitId }), fallen: "lies", seen: words } },
  effectApplied: { unitId: { event: (unitId) => ({ type: "effectApplied", unitId, bonusType: "attack", rounds: 2 }), fallen: "lies", seen: line } },
  effectExpired: { unitId: { event: (unitId) => ({ type: "effectExpired", unitId, spell: "haste" }), fallen: "lies", seen: line } },
  unitSummoned: { unitId: { event: (unitId) => ({ type: "unitSummoned", unitId }), fallen: "lies", seen: words } },
  // The rules send it right after the unitHealed that raises the stack.
  unitResurrected: { unitId: { event: (unitId) => ({ type: "unitResurrected", unitId, count: 5 }), fallen: "lies", seen: "the number of the risen, the line in the log; the stack stands since the unitHealed before" } },
  hexObstacleCreated: {},
  hexObstacleRemoved: {},
  tacticsStarted: {},
  tacticsEnded: {},
  heroRetreated: {},
  heroSurrendered: {},
  unitHealedByTent: { unitId: { event: (unitId) => ({ type: "unitHealedByTent", unitId, healed: 5 }), fallen: "lies", seen: words } },
  catapultFired: {},
  towerShot: { targetId: { event: (targetId) => ({ type: "towerShot", tower: "keep", targetId, damage: 5, killed: 1 }), fallen: "lies", seen: "no arrow, the damage over the body, the line in the log" } },
  bannerPassed: { unitId: { event: (unitId) => ({ type: "bannerPassed", side: 0, unitId }), fallen: "lies", seen: words } },
  bannerFallen: { unitId: { event: (unitId) => ({ type: "bannerFallen", side: 0, unitId }), fallen: "lies", seen: "the banner falls where it stood, the line in the log" } },
};
