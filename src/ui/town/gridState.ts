// What the construction grid shows: which buildings get a cell, and the state
// of a cell from the core's `canBuild` verdict. Pure, so both are unit-tested.
import { TOWN_BUILDINGS, type BuildCheck } from "../../game";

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

/** The key of the chain a building belongs to (halls, forts, guild levels, a tier's dwellings), or its own id. */
function chainKey(faction: string, id: string): string {
  const def = TOWN_BUILDINGS[faction]?.[id];
  if (!def) return id;
  switch (def.kind) {
    case "hall":
    case "fort":
      return def.kind;
    case "mageGuild":
      return "guild";
    case "dwelling":
      return `dwelling${def.tier}`;
    default:
      return id;
  }
}

/** Order of a building inside its chain: the step, or base before upgraded. */
function chainStep(faction: string, id: string): number {
  const def = TOWN_BUILDINGS[faction]?.[id];
  return def?.kind === "dwelling" ? (def.upgraded ? 1 : 0) : (def?.level ?? 0);
}

/**
 * The buildings that get a cell: for each chain the highest built step and the
 * next one, and every other building of the tree. In tree order (the first
 * step of a chain marks its place).
 */
export function gridBuildings(faction: string, built: readonly string[]): string[] {
  const chains = new Map<string, string[]>();
  for (const id of Object.keys(TOWN_BUILDINGS[faction] ?? {})) {
    const key = chainKey(faction, id);
    chains.set(key, [...(chains.get(key) ?? []), id]);
  }
  const shown: string[] = [];
  for (const members of chains.values()) {
    const steps = [...members].sort((a, b) => chainStep(faction, a) - chainStep(faction, b));
    let top = -1;
    steps.forEach((id, i) => {
      if (built.includes(id)) top = i;
    });
    if (top >= 0) shown.push(steps[top]);
    if (top + 1 < steps.length) shown.push(steps[top + 1]);
  }
  return shown;
}
