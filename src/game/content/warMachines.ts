// War machines: what a blacksmith sells, which secondary skill controls each
// machine in battle (docs/mechanics/blacksmith.md#content-tables) and the
// machine's battle numbers and action (docs/mechanics/war-machines.md#content-tables).
// No display text here: names and descriptions are in src/i18n/ru.ts (ru.warMachines).
import type { SkillId } from "./skills";

/** A war machine; each has a slot of the same name on the paper doll (SlotId). */
export type WarMachineId = "ballista" | "ammoCart" | "firstAidTent" | "catapult";

/** A machine's numbers as a battle unit (one hex, count 1); shots "unlimited" are Number.MAX_SAFE_INTEGER, as castsLeft. */
export interface WarMachineStats {
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  speed: number;
  shots: number;
  aiValue: number;
}

/** What the machine does on its turn: shoot an enemy stack, heal an own stack, keep shooters supplied (never takes a turn), or shoot the walls. */
export type WarMachineAction = "shoot" | "heal" | "supply" | "siegeShot";

export interface WarMachineDef {
  /** Gold a blacksmith charges for it. */
  price: number;
  /** The secondary skill that lets the hero direct it in battle; null when no skill does (it acts on its own). */
  controlledBy: SkillId | null;
  /** Its battle numbers (docs/mechanics/war-machines.md#content-tables). */
  creatureStats: WarMachineStats;
  action: WarMachineAction;
}

const UNLIMITED = Number.MAX_SAFE_INTEGER;

export const WAR_MACHINES: Record<WarMachineId, WarMachineDef> = {
  // brief: docs/mechanics/blacksmith.md#content-tables (price, controlledBy); docs/mechanics/war-machines.md#content-tables (stats, action)
  ballista: {
    price: 2500,
    controlledBy: "artillery",
    creatureStats: { attack: 10, defense: 10, minDamage: 2, maxDamage: 3, hp: 250, speed: 0, shots: UNLIMITED, aiValue: 600 },
    action: "shoot",
  },
  ammoCart: {
    price: 1000,
    controlledBy: null,
    creatureStats: { attack: 0, defense: 5, minDamage: 0, maxDamage: 0, hp: 100, speed: 0, shots: 0, aiValue: 400 },
    action: "supply",
  },
  firstAidTent: {
    price: 750,
    controlledBy: "firstAid",
    creatureStats: { attack: 0, defense: 0, minDamage: 0, maxDamage: 0, hp: 75, speed: 0, shots: 0, aiValue: 300 },
    action: "heal",
  },
  // price: our value (not sold)
  catapult: {
    price: 0,
    controlledBy: "ballistics",
    creatureStats: { attack: 10, defense: 10, minDamage: 0, maxDamage: 0, hp: 1000, speed: 0, shots: 0, aiValue: 500 },
    action: "siegeShot",
  },
};

/** Every war machine id, in table order. */
export const WAR_MACHINE_IDS = Object.keys(WAR_MACHINES) as WarMachineId[];

/** Whether the string is a key of WAR_MACHINES. */
export function isWarMachineId(id: string): id is WarMachineId {
  return Object.prototype.hasOwnProperty.call(WAR_MACHINES, id);
}

/**
 * Spells no war machine can be affected by (docs/mechanics/war-machines.md#machine-immunities).
 * createBattle gives each machine unit one `immunity` effect per id (source: the machine), which the
 * spell rules already read.
 */
export const MACHINE_IMMUNE_SPELLS: readonly string[] = [
  "implosion",
  "clone",
  "bloodlust",
  "berserk",
  "blind",
  "forgetfulness",
  "frenzy",
  "hypnotize",
  "mirth",
  "sorrow",
  "deathRipple",
  "destroyUndead",
  "slow",
  "haste",
  "teleport",
  "resurrection",
  "sacrifice",
  "counterstrike",
];
