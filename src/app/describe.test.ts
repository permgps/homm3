// The lines of a building card («Что даёт»): every building says each thing once.
import { describe, expect, it } from "vitest";
import { TOWN_BUILDINGS } from "../game";
import { t } from "../i18n";
import { buildingCard, effectLines } from "./describe";

const buildings = Object.entries(TOWN_BUILDINGS).flatMap(([faction, defs]) => Object.keys(defs).map((building) => [faction, building] as const));

describe("building card lines", () => {
  it.each(buildings)("%s %s says each thing once", (faction, building) => {
    const lines = effectLines(faction, building);
    expect(lines.length).toBeGreaterThan(0);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it.each(Object.keys(TOWN_BUILDINGS))("%s: the fort chain names its walls and its fortification level once", (faction) => {
    ["fort", "citadel", "castle"].forEach((building, i) => {
      const { lines } = buildingCard(faction, building);
      expect(lines?.filter((l) => l === t.town.effect.walls(i + 1))).toHaveLength(1);
      expect(lines?.filter((l) => l === t.town.grid.fortLevel(i + 1))).toHaveLength(1);
    });
  });
});
