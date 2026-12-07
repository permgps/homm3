// Artifact definitions. Stage 1 holds only the spell book; tests inject their
// own artifacts, and the final set comes with stage 6. An artifact's effects
// are bonuses (docs/mechanics/artifacts.md#shapes); no rule reads an id.
import type { BonusSpec, SlotId } from "../core";

/** The kind of slot an artifact fits (docs/mechanics/artifacts.md#slot-fits). */
export type ArtifactSlotKind = "head" | "neck" | "shoulders" | "torso" | "hand" | "ring" | "feet" | "misc" | "spellbook";

export interface ArtifactDef {
  slot: ArtifactSlotKind;
  /** Value class; it sets how rare the artifact is, not what it does. */
  class: "treasure" | "minor" | "major" | "relic";
  /** Gold value. */
  value: number;
  /** What the artifact does while equipped. */
  bonuses: BonusSpec[];
  /** A combination's parts (artifact ids). The combination's `slot` is the kind of its main part. */
  parts?: string[];
}

export const ARTIFACTS = {
  // Bought in a mage guild for 500 gold (docs/mechanics/artifacts.md#spell-book-and-war-machines); the class is our value.
  spellbook: { slot: "spellbook", class: "treasure", value: 500, bonuses: [] },
} satisfies Record<string, ArtifactDef>;

export type ArtifactId = keyof typeof ARTIFACTS;

/** The definition of an artifact id (the table is open: tests add their own), or undefined for an unknown id. */
export function artifactDef(id: string): ArtifactDef | undefined {
  const table = ARTIFACTS as Record<string, ArtifactDef>;
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;
}

/** What each slot takes: an artifact kind, or a war machine (never an artifact). */
export const SLOT_KIND_OF: Record<SlotId, ArtifactSlotKind | "warMachine"> = {
  head: "head",
  neck: "neck",
  shoulders: "shoulders",
  torso: "torso",
  rightHand: "hand",
  leftHand: "hand",
  ring1: "ring",
  ring2: "ring",
  feet: "feet",
  misc1: "misc",
  misc2: "misc",
  misc3: "misc",
  misc4: "misc",
  misc5: "misc",
  ballista: "warMachine",
  ammoCart: "warMachine",
  firstAidTent: "warMachine",
  catapult: "warMachine",
  spellbook: "spellbook",
};
