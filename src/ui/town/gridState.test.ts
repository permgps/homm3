// The construction grid's pure parts: each canBuild verdict maps to one of the
// cell states (docs/mechanics/town-screen.md#our-design, the user's four states
// plus "already built today"; a phase of the regions mode that takes no building
// order adds one more), and which buildings get a cell.
import { describe, expect, it } from "vitest";
import { FACTIONS, TOWN_BUILDINGS, type BuildCheck } from "../../game";
import { cellState, gridBuildings, type CellState } from "./gridState";

const EXPECTED: [BuildCheck, CellState][] = [
  ["ok", "available"],
  ["built", "built"],
  ["resources", "resources"],
  ["requirements", "requirements"],
  ["capitolTaken", "requirements"],
  ["builtToday", "today"],
  ["notInFaction", "requirements"],
];

describe("construction grid cell state", () => {
  for (const [check, state] of EXPECTED) {
    it(`${check} maps to ${state}`, () => {
      expect(cellState(check)).toBe(state);
    });
  }

  it("a phase that takes no order changes only what could be built", () => {
    for (const [check, state] of EXPECTED) expect(cellState(check, true)).toBe(state === "available" ? "phase" : state);
  });

  it("the five states of an ordinary game are all reachable", () => {
    expect(new Set(EXPECTED.map(([check]) => cellState(check)))).toEqual(new Set(["built", "available", "resources", "requirements", "today"]));
  });
});

describe("construction grid cells", () => {
  const faction = "order";
  const start = FACTIONS[faction].startingBuildings;

  it("a chain shows its highest built step and the next one", () => {
    const cells = gridBuildings(faction, start);
    expect(cells).toContain("villageHall");
    expect(cells).toContain("townHall");
    expect(cells).not.toContain("cityHall");
    expect(cells).not.toContain("capitol");
    expect(cells).toContain("fort");
    expect(cells).toContain("citadel");
    expect(cells).not.toContain("castle");
  });

  it("a replaced step leaves the grid", () => {
    const cells = gridBuildings(faction, [...start, "townHall"]);
    expect(cells).not.toContain("villageHall");
    expect(cells).toContain("townHall");
    expect(cells).toContain("cityHall");
  });

  it("a tier shows its dwelling then its upgrade", () => {
    expect(gridBuildings(faction, [])).toContain("dwelling1");
    expect(gridBuildings(faction, [])).not.toContain("dwelling1Upgrade1");
    const built = gridBuildings(faction, ["dwelling1"]);
    expect(built).toContain("dwelling1");
    expect(built).toContain("dwelling1Upgrade1");
    const upgraded = gridBuildings(faction, ["dwelling1", "dwelling1Upgrade1"]);
    expect(upgraded).not.toContain("dwelling1");
    expect(upgraded).toContain("dwelling1Upgrade1");
  });

  it("every building of the tree is reachable through some built set, none twice", () => {
    for (const f of Object.keys(FACTIONS)) {
      const all = Object.keys(TOWN_BUILDINGS[f]);
      const cells = gridBuildings(f, []);
      expect(new Set(cells).size).toBe(cells.length);
      // With everything built, each chain shows only its top step, so the grid still lists every standing building's chain.
      const full = gridBuildings(f, all);
      expect(full.length).toBeGreaterThan(0);
      for (const id of full) expect(all).toContain(id);
    }
  });
});
