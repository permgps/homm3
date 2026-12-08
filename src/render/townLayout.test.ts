// Every building of both trees has a place in the panorama (BUILDING_SPRITES), inside the view.
import { describe, expect, it } from "vitest";
import { TOWN_BUILDINGS } from "../game";
import { BUILDING_SPRITES, TOWN_VIEW } from "./sprites";

describe("town panorama layout", () => {
  it("every building of every tree has a position inside the view", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      for (const id of Object.keys(tree)) {
        const at = BUILDING_SPRITES[faction]?.[id];
        expect(at !== undefined, `${faction} ${id}`).toBe(true);
        expect(at.x >= 0 && at.x <= TOWN_VIEW.width && at.y > 0 && at.y <= TOWN_VIEW.height, `${faction} ${id} inside`).toBe(true);
      }
    }
  });

  it("the layout names no building outside the tree", () => {
    for (const [faction, places] of Object.entries(BUILDING_SPRITES)) {
      for (const id of Object.keys(places)) expect(TOWN_BUILDINGS[faction][id], `${faction} ${id}`).toBeDefined();
    }
  });

  it("no two buildings of a tree stand on one spot unless they replace one another", () => {
    for (const [faction, places] of Object.entries(BUILDING_SPRITES)) {
      const seen = new Map<string, string>();
      for (const [id, at] of Object.entries(places)) {
        const key = `${at.x},${at.y}`;
        const other = seen.get(key);
        if (other) {
          const a = TOWN_BUILDINGS[faction][id];
          const b = TOWN_BUILDINGS[faction][other];
          expect(a.kind === b.kind && (a.kind === "hall" || a.kind === "fort" || a.kind === "growth" || a.kind === "special"), `${faction} ${id} shares a spot with ${other}`).toBe(true);
        }
        seen.set(key, id);
      }
    }
  });
});
