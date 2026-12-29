// What the construction grid shows: which buildings get a cell, and the state
// of a cell from the core's `canBuild` verdict. Pure, so both are unit-tested.
import { TOWN_BUILDINGS, buildingChain, type BuildCheck } from "../../game";

/** The states of a grid cell ("today": the one-building-a-day rule; "phase": it could be built, but not in this phase of a turn of regions). */
export type CellState = "built" | "available" | "resources" | "requirements" | "today" | "phase";

/** Glyph of each state (shown with its label: a state is never told by colour alone). */
export const CELL_ICONS: Record<CellState, string> = {
  built: "✓",
  available: "+",
  resources: "$",
  requirements: "✕",
  today: "◷",
  phase: "◷",
};

/**
 * The cell state of a `canBuild` verdict: "ok" is available, "built" built,
 * "resources" not enough resources, "requirements" and "capitolTaken" missing
 * requirements, "builtToday" already built today. "notInFaction" never reaches
 * the grid (it lists only the faction's own buildings); it reads as missing
 * requirements, the nearest honest answer. `refused`: the phase of the turn takes no building order now.
 */
export function cellState(check: BuildCheck, refused = false): CellState {
  switch (check) {
    case "ok":
      return refused ? "phase" : "available";
    case "built":
      return "built";
    case "resources":
      return "resources";
    case "builtToday":
      return "today";
    case "requirements":
    case "capitolTaken":
    case "notInFaction":
      return "requirements";
  }
}

/**
 * The buildings that get a cell: for each chain the highest built step and the
 * next one, and every other building of the tree. In tree order (the first
 * step of a chain marks its place).
 */
export function gridBuildings(faction: string, built: readonly string[]): string[] {
  const chains = new Map<string, string[]>();
  for (const id of Object.keys(TOWN_BUILDINGS[faction] ?? {})) {
    const { key } = buildingChain(faction, id);
    chains.set(key, [...(chains.get(key) ?? []), id]);
  }
  const shown: string[] = [];
  for (const members of chains.values()) {
    const steps = [...members].sort((a, b) => buildingChain(faction, a).step - buildingChain(faction, b).step);
    let top = -1;
    steps.forEach((id, i) => {
      if (built.includes(id)) top = i;
    });
    if (top >= 0) shown.push(steps[top]);
    if (top + 1 < steps.length) shown.push(steps[top + 1]);
  }
  return shown;
}
