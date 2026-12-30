// The pictures of the creatures: every one of the 111 has its own figure, portrait and stance on the map, chosen by its
// id and by nothing else. docs/mechanics/visual-study.md#loading-per-screen-our-value
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS } from "../../game";
import { CREATURE_ATLASES } from "../creatureAtlases";
import { STAND_INS } from "../map/standIns";
import { CREATURE_ANIMATIONS, MONSTER_SPRITES, PORTRAITS, creatureFigures, mapStance } from "../sprites";

const LINES = Object.values(FACTIONS).flatMap((faction) => Object.values(faction.creatures));

describe("the pictures of the 111 creatures", () => {
  it("every one has a portrait of its own", () => {
    expect(Object.keys(CREATURES)).toHaveLength(111);
    for (const id of Object.keys(CREATURES)) expect(PORTRAITS.creatures[id]?.frame, id).toBe(`portrait_creature_${id}`);
  });

  it("every one has a figure of its own, and nothing else is listed", () => {
    expect(Object.keys(CREATURE_ATLASES).sort()).toEqual(Object.keys(CREATURES).sort());
    for (const id of Object.keys(CREATURES)) expect(CREATURE_ANIMATIONS[id], id).toMatchObject({ atlas: `creatures/${id}`, idle: `${id}_idle` });
  });

  it("when a figure or a stance cannot be loaded, the base of its line stands in", () => {
    expect(LINES).toHaveLength(14);
    for (const line of LINES)
      for (const id of [line.base, ...line.stages.flatMap((forms) => Object.values(forms))]) {
        expect(creatureFigures(id).map((f) => f.idle), id).toEqual(id === line.base ? [`${id}_idle`] : [`${id}_idle`, `${line.base}_idle`]);
        expect(MONSTER_SPRITES[id], id).toBe(`monster_${line.base}_idle`);
        expect(mapStance(id), id).toEqual({ atlas: `creatures/map/${id}`, idle: `${id}_idle`, shadow: `${id}_shadow` });
      }
    // Each that stands on the map has the fit of its stand-in, made from the atlases.
    expect(Object.keys(STAND_INS).sort()).toEqual(Object.keys(MONSTER_SPRITES).sort());
  });

  it("a shooter has a shot and what flies from it", () => {
    for (const [id, def] of Object.entries(CREATURES)) {
      expect(CREATURE_ANIMATIONS[id].shoot !== undefined, id).toBe(def.shots > 0);
      expect(CREATURE_ANIMATIONS[id].projectile !== undefined, id).toBe(def.shots > 0);
    }
  });
});
