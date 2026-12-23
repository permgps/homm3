// Artifact definitions: the spell book, our 36 own artifacts (12 treasures,
// 12 minor, 9 major, 3 relics) and one combination of three of them. An
// artifact's effects are bonuses (docs/mechanics/artifacts.md#shapes); no rule
// reads an id. Values follow docs/mechanics/artifacts.md#content-tables: each
// artifact's gold value lies in its class corridor and equals its bonus amount
// times a gold-per-unit inside that bonus type's corridor, and each bonus type
// is used only in the classes where the reference uses it. Names and
// descriptions are in i18n (ru.artifacts).
import type { BonusSpec, BonusType, SlotId } from "../core";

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

/** A permanent flat bonus of an equipped artifact. */
function plus(type: BonusType, value: number, subtype?: string): BonusSpec {
  return subtype === undefined ? { type, value, mode: "add", duration: { kind: "permanent" } } : { type, subtype, value, mode: "add", duration: { kind: "permanent" } };
}

export const ARTIFACTS = {
  // Bought in a mage guild for 500 gold (docs/mechanics/artifacts.md#spell-book-and-war-machines); the class is our value.
  spellbook: { slot: "spellbook", class: "treasure", value: 500, bonuses: [] },

  // --- Treasures (gold 500–5000) ---
  oakCudgel: { slot: "hand", class: "treasure", value: 2000, bonuses: [plus("attack", 2)] },
  wickerShield: { slot: "hand", class: "treasure", value: 2000, bonuses: [plus("defense", 2)] },
  scholarCap: { slot: "head", class: "treasure", value: 1000, bonuses: [plus("knowledge", 1)] },
  embroideredVest: { slot: "torso", class: "treasure", value: 1000, bonuses: [plus("spellPower", 1)] },
  campPennant: { slot: "misc", class: "treasure", value: 1000, bonuses: [plus("morale", 1)] },
  luckyHorseshoe: { slot: "misc", class: "treasure", value: 1000, bonuses: [plus("luck", 1)] },
  amberBead: { slot: "misc", class: "treasure", value: 500, bonuses: [plus("manaRegen", 1)] },
  sandglassPendant: { slot: "neck", class: "treasure", value: 500, bonuses: [plus("spellDuration", 1)] },
  watchmanLantern: { slot: "misc", class: "treasure", value: 1000, bonuses: [plus("scoutingRadius", 1)] },
  marchingBoots: { slot: "feet", class: "treasure", value: 2000, bonuses: [plus("attack", 1), plus("defense", 1)] },
  apprenticeRing: { slot: "ring", class: "treasure", value: 1000, bonuses: [plus("eagleEyeChance", 5)] },
  fletcherMantle: { slot: "shoulders", class: "treasure", value: 2000, bonuses: [plus("rangedDamagePercent", 5)] },

  // --- Minor artifacts (gold 3000–6000) ---
  steelMace: { slot: "hand", class: "minor", value: 4000, bonuses: [plus("attack", 4)] },
  kiteShield: { slot: "hand", class: "minor", value: 4000, bonuses: [plus("defense", 4)] },
  sageHood: { slot: "head", class: "minor", value: 3750, bonuses: [plus("knowledge", 3)] },
  starRobe: { slot: "torso", class: "minor", value: 3750, bonuses: [plus("spellPower", 3)] },
  courierBoots: { slot: "feet", class: "minor", value: 3000, bonuses: [plus("movementLand", 300)] },
  minerRing: { slot: "ring", class: "minor", value: 5000, bonuses: [plus("resourcePerDay", 1, "ore")] },
  dawnAmulet: { slot: "neck", class: "minor", value: 4000, bonuses: [plus("attack", 1), plus("defense", 1), plus("spellPower", 1), plus("knowledge", 1)] },
  mossCloak: { slot: "shoulders", class: "minor", value: 4000, bonuses: [plus("spellPower", 2), plus("knowledge", 2)] },
  windRing: { slot: "ring", class: "minor", value: 5000, bonuses: [plus("speed", 1)] },
  heartstone: { slot: "misc", class: "minor", value: 5000, bonuses: [plus("hp", 1)] },
  owlFeather: { slot: "misc", class: "minor", value: 3000, bonuses: [plus("eagleEyeChance", 15)] },
  scaleCoat: { slot: "torso", class: "minor", value: 4000, bonuses: [plus("attack", 2), plus("defense", 2)] },

  // --- Major artifacts (gold 2000–10000) ---
  sunBlade: { slot: "hand", class: "major", value: 6000, bonuses: [plus("attack", 6)] },
  towerShield: { slot: "hand", class: "major", value: 6000, bonuses: [plus("defense", 6)] },
  oracleCirclet: { slot: "head", class: "major", value: 6250, bonuses: [plus("knowledge", 5)] },
  stormVestment: { slot: "torso", class: "major", value: 6250, bonuses: [plus("spellPower", 5)] },
  frostCharm: { slot: "misc", class: "major", value: 6000, bonuses: [plus("spellDamagePercent", 50, "water")] },
  wardingTorc: { slot: "neck", class: "major", value: 4000, bonuses: [plus("magicResistance", 10)] },
  truceCape: { slot: "shoulders", class: "major", value: 5000, bonuses: [plus("surrenderCostPercent", -10)] },
  tollCasket: { slot: "misc", class: "major", value: 5000, bonuses: [plus("goldPerDay", 500)] },
  stagGreaves: { slot: "feet", class: "major", value: 10000, bonuses: [plus("speed", 2)] },

  // --- Relics (gold 6000–50000) ---
  ravagerAxe: { slot: "hand", class: "relic", value: 10500, bonuses: [plus("attack", 12), plus("defense", -3)] },
  dawnPlate: { slot: "torso", class: "relic", value: 16000, bonuses: [plus("attack", 4), plus("defense", 4), plus("spellPower", 4), plus("knowledge", 4)] },
  kingsCoffer: { slot: "misc", class: "relic", value: 10000, bonuses: [plus("goldPerDay", 1000)] },

  // --- Combination (relic; gold 3000–84000): the robe is its main part. Its own bonus adds to the parts'
  // (docs/mechanics/artifacts.md#combination-artifacts); its value is the parts' values plus its own bonus at 1000 a point.
  stargazerRegalia: { slot: "torso", class: "relic", value: 17500, bonuses: [plus("spellPower", 3), plus("knowledge", 3)], parts: ["starRobe", "sageHood", "mossCloak"] },
} satisfies Record<string, ArtifactDef>;

export type ArtifactId = keyof typeof ARTIFACTS;

/** The definition of an artifact id (the table is open: tests add their own), or undefined for an unknown id. */
export function artifactDef(id: string): ArtifactDef | undefined {
  const table = ARTIFACTS as Record<string, ArtifactDef>;
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;
}

/**
 * The artifacts of value class `cls` that chance may give, on a map or for an errand: every artifact of the class but
 * the spell book and the combinations (reached through their parts), and those of `except` (goalParts of the game's
 * challenge). docs/mechanics/map-artifacts.md#what-we-adopt
 */
export function randomArtifacts(cls: string, except: readonly string[] = []): string[] {
  return Object.entries(ARTIFACTS as Record<string, ArtifactDef>)
    .filter(([id, def]) => def.class === cls && def.slot !== "spellbook" && !def.parts?.length && !except.includes(id))
    .map(([id]) => id);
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
