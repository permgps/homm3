// The view model of the building screen (docs/mechanics/town-screen.md#our-design): a row per creature level
// (the dwelling with its upgrades and the growth building) and a row per group of the town's other buildings.
// The state of every building is the core's verdict (`canBuild`, and the phase of a turn of regions); no rule
// of building is repeated here.
import {
  FACTIONS,
  RESOURCE_IDS,
  STAGES,
  TOWN_BUILDINGS,
  canBuild,
  dwellingStage,
  stacksWaiting,
  type BuildCheck,
  type BuildingDef,
  type GameState,
  type ResourceId,
  type Resources,
  type Tier,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import { phaseReason } from "../lands/shell";

/** The states of a building ("today": the town has built already; "phase": it could be built, but not in this phase of a turn of regions). */
export type StepState = "built" | "available" | "resources" | "requirements" | "today" | "phase";

/** Glyph of each state, always shown with its word: a state is never told by colour alone. */
export const STATE_ICONS: Record<StepState, string> = {
  built: "✓",
  available: "+",
  resources: "$",
  requirements: "✕",
  today: "◷",
  phase: "‖",
};

/**
 * The state of a `canBuild` verdict. "capitolTaken" reads as missing requirements; "notInFaction" never reaches
 * the screen, which lists only the faction's own buildings. `refused`: the phase of the turn takes no building order now.
 */
export function stepState(check: BuildCheck, refused = false): StepState {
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

/** The word of a state; a turn of the regions mode is a week, so it has one building where a day of an ordinary game has. */
export function stateWord(game: GameState, state: StepState): string {
  if (state === "phase") return t.town.grid.states.phase;
  return state === "today" && game.lands ? t.lands.builtBadge : t.town.grid.states[state];
}

export interface BuildStep {
  id: string;
  state: StepState;
  cost: Partial<Resources>;
  /** The resources of the price the owner lacks. */
  short: ResourceId[];
}

export interface StageStep extends BuildStep {
  /** 0 for the dwelling, then the stage its upgrade opens. */
  stage: number;
  /** The stack level the stage is entered at; null for the dwelling. */
  level: number | null;
  /** The own stacks that wait for this upgrade. */
  waiting: number;
}

export interface CreatureRow {
  tier: Tier;
  /** The base creature of the level. */
  creature: string;
  stages: StageStep[];
  /** The growth buildings of the level. */
  growth: BuildStep[];
}

export type TownGroup = "hall" | "defence" | "magic" | "trade" | "special";

export interface TownRow {
  group: TownGroup;
  /** The steps follow one another (each needs the one before). */
  chain: boolean;
  steps: BuildStep[];
}

export interface BuildRows {
  creatures: CreatureRow[];
  town: TownRow[];
  /** The buildings that can be ordered now, in the order of the screen. */
  ready: string[];
}

/** The rows of the «Город» group, in the order of the screen, with the building kinds each one holds. */
const TOWN_GROUPS: { group: TownGroup; chain: boolean; kinds: BuildingDef["kind"][] }[] = [
  { group: "hall", chain: true, kinds: ["hall"] },
  { group: "defence", chain: true, kinds: ["fort"] },
  { group: "magic", chain: true, kinds: ["mageGuild"] },
  { group: "trade", chain: false, kinds: ["tavern", "marketplace", "silo", "blacksmith"] },
  { group: "special", chain: false, kinds: ["special"] },
];

/** The building screen of the town; empty for an unknown town. Pure. */
export function buildRows(state: GameState, townId: number): BuildRows {
  const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.id === townId);
  if (!town) return { creatures: [], town: [], ready: [] };
  const refused = phaseReason(state, "build") !== null;
  const have = town.owner === null ? undefined : state.players[town.owner]?.resources;
  const tree = Object.entries(TOWN_BUILDINGS[town.faction] ?? {});
  const step = (id: string, def: BuildingDef): BuildStep => ({
    id,
    state: stepState(canBuild(state, townId, id), refused),
    cost: def.cost,
    short: RESOURCE_IDS.filter((r) => (have?.[r] ?? 0) < (def.cost[r] ?? 0)),
  });

  const creatures = Object.entries(FACTIONS[town.faction]?.creatures ?? {}).map(([key, line]): CreatureRow => {
    const tier = Number(key) as Tier;
    const stages = tree
      .filter(([, def]) => def.kind === "dwelling" && def.tier === tier)
      .map(([id, def]): StageStep => {
        const stage = dwellingStage(def);
        return { ...step(id, def), stage, level: stage === 0 ? null : STAGES[stage].level, waiting: stage === 0 ? 0 : stacksWaiting(state, townId, tier, stage) };
      })
      .sort((a, b) => a.stage - b.stage);
    const growth = tree.filter(([, def]) => def.kind === "growth" && def.tier === tier).map(([id, def]) => step(id, def));
    return { tier, creature: line.base, stages, growth };
  });

  const rows = TOWN_GROUPS.map(({ group, chain, kinds }): TownRow => {
    const steps = tree.filter(([, def]) => kinds.includes(def.kind)).sort(([, a], [, b]) => (a.level ?? 0) - (b.level ?? 0));
    return { group, chain, steps: steps.map(([id, def]) => step(id, def)) };
  }).filter((row) => row.steps.length > 0);

  const all = [...creatures.flatMap((row) => [...row.stages, ...row.growth]), ...rows.flatMap((row) => row.steps)];
  return { creatures, town: rows, ready: all.filter((s) => s.state === "available").map((s) => s.id) };
}
