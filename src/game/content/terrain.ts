import type { TerrainId } from "../core";

export interface TerrainDef {
  /** Movement cost of a straight step that starts on this terrain. */
  moveCost: number;
  passable: boolean;
}

export const TERRAIN: Record<TerrainId, TerrainDef> = {
  grass: { moveCost: 100, passable: true },
  dirt: { moveCost: 100, passable: true },
  sand: { moveCost: 150, passable: true },
  rough: { moveCost: 125, passable: true },
  snow: { moveCost: 150, passable: true },
  swamp: { moveCost: 175, passable: true },
  water: { moveCost: 100, passable: false },
  lava: { moveCost: 100, passable: true },
  subterranean: { moveCost: 100, passable: true },
};

export const TERRAIN_IDS = Object.keys(TERRAIN) as TerrainId[];
