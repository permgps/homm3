// War machines: what a blacksmith sells and which secondary skill controls each
// machine in battle. docs/mechanics/blacksmith.md#content-tables. The battle
// numbers and behaviour come in stage 5. No display text here: names and
// descriptions are in src/i18n/ru.ts (ru.warMachines).
import type { SkillId } from "./skills";

/** A war machine; each has a slot of the same name on the paper doll (SlotId). */
export type WarMachineId = "ballista" | "ammoCart" | "firstAidTent" | "catapult";

export interface WarMachineDef {
  /** Gold a blacksmith charges for it. */
  price: number;
  /** The secondary skill that lets the hero direct it in battle; null when no skill does (it acts on its own). */
  controlledBy: SkillId | null;
}

export const WAR_MACHINES: Record<WarMachineId, WarMachineDef> = {
  ballista: { price: 2500, controlledBy: "artillery" }, // brief: docs/mechanics/blacksmith.md#content-tables
  ammoCart: { price: 1000, controlledBy: null }, // brief: docs/mechanics/blacksmith.md#content-tables
  firstAidTent: { price: 750, controlledBy: "firstAid" }, // brief: docs/mechanics/blacksmith.md#content-tables
  catapult: { price: 0, controlledBy: "ballistics" }, // our value: not sold
};

/** Every war machine id, in table order. */
export const WAR_MACHINE_IDS = Object.keys(WAR_MACHINES) as WarMachineId[];

/** Whether the string is a key of WAR_MACHINES. */
export function isWarMachineId(id: string): id is WarMachineId {
  return Object.prototype.hasOwnProperty.call(WAR_MACHINES, id);
}
