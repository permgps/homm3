// Factions: the stage-1 fields (hero classes, native terrain, starting armies).
// Town fields come with towns. Names are in i18n (ru.factions).
import type { ArmySlot, TerrainId } from "../core";
import type { HeroClassId } from "./heroClasses";

/** A key of FACTIONS. */
export type FactionId = string;

export interface FactionDef {
  /** The faction's might and magic hero classes (keys of HERO_CLASSES). */
  heroClasses: { might: HeroClassId; magic: HeroClassId };
  /** Its creatures fight better here (config NATIVE_TERRAIN_BONUS). */
  nativeTerrain: TerrainId;
  /** One army per starting hero, in order: the generator gives the i-th starting hero the i-th army. */
  startingArmy: ArmySlot[][];
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  order: {
    heroClasses: { might: "marshal", magic: "chaplain" },
    nativeTerrain: "grass",
    startingArmy: [
      [
        { creature: "militia", count: 30 },
        { creature: "archer", count: 12 },
        { creature: "swordsman", count: 6 },
      ],
      [
        { creature: "militia", count: 16 },
        { creature: "archer", count: 6 },
      ],
    ],
  },
  forest: {
    heroClasses: { might: "hunter", magic: "seer" },
    nativeTerrain: "swamp",
    // Empty until the faction has its own creatures.
    startingArmy: [],
  },
};
