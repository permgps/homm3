// Relief of a battlefield: kinds of passable hexes and where they occur.
// docs/mechanics/battle-relief.md#content-tables. Pure data: the rules and the
// computer player read an entry's fields, never its id; texts are in i18n
// (ru.battle.relief), pictures in render/sprites.ts (BATTLE_RELIEF_FRAMES).
import type { TerrainId } from "../core";

export interface BattleReliefDef {
  /** The change of a shot made from the hex, in whole percent of the damage. */
  shotFromPercent: number;
  /** The change of a shot at a stack on the hex, in whole percent of the damage. */
  shotAtPercent: number;
  /** The change of a melee strike, a retaliation too, at a stack on the hex, in whole percent of the damage. */
  meleeAtPercent: number;
  /** Speed points a walker pays to enter the hex; plain ground costs 1. */
  enterCost: number;
  /** Creatures of a faction at home on this ground pay 1. */
  nativeTerrain?: TerrainId;
}

const NO_EFFECT: BattleReliefDef = { shotFromPercent: 0, shotAtPercent: 0, meleeAtPercent: 0, enterCost: 1 };

export const BATTLE_RELIEF: Record<string, BattleReliefDef> = {
  forest: { ...NO_EFFECT, shotAtPercent: -25 },
  hill: { ...NO_EFFECT, shotFromPercent: 15, meleeAtPercent: -10 },
  swamp: { ...NO_EFFECT, enterCost: 2, nativeTerrain: "swamp" },
};

/** The kinds (BATTLE_RELIEF keys) a battle on a terrain may have; no kind means no relief. */
export const BATTLE_RELIEF_KINDS: Record<TerrainId, readonly string[]> = {
  grass: ["forest", "hill"],
  dirt: ["forest", "hill"],
  snow: ["forest", "hill"],
  sand: ["hill"],
  rough: ["hill"],
  lava: ["hill"],
  subterranean: ["hill"],
  swamp: ["swamp", "forest"],
  water: [],
};
