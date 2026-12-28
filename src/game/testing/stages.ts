// A test faction whose lines have every stage of STAGES in every direction of DIRECTIONS, with every upgrade of the
// dwellings: made of these tables as they are at the call, so a stage or a direction a test adds to them is there too.
// Injected into the content tables, removed again by the returned cleanup. Test-only.
import type { Tier } from "../core";
import { CREATURES, DIRECTIONS, FACTIONS, STAGES, TOWN_BUILDINGS, type AbilitySpec, type BuildingDef, type CreatureDef, type DirectionId, type FactionLine } from "../content";

/** Key of the faction in FACTIONS and TOWN_BUILDINGS. */
export const STAGE_FACTION = "stageFaction";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The creature of a stage of the line; the direction means nothing for stage 0. */
export function stageCreature(tier: Tier, stage = 0, direction: DirectionId = DIRECTIONS[0]): string {
  return stage === 0 ? `stageTier${tier}` : `stageTier${tier}_${direction}${stage}`;
}

/** The building of an upgrade of a dwelling. */
export const stageUpgrade = (tier: Tier, stage: number): string => `dwelling${tier}Upgrade${stage}`;

/** What a stage of each direction brings, in turn; the retaliations of the second grow with the stage and meet on one path. */
const TRAITS: AbilitySpec[][] = [
  [{ id: "noRetaliation" }, { id: "chargeBonus" }, { id: "doubleStrike" }],
  [{ id: "retaliations", params: { count: 2 } }, { id: "magicResistance", params: { percent: 20 } }, { id: "fearless" }],
  [{ id: "flying" }, { id: "moraleAura", params: { value: 1, side: "own" } }, { id: "luckAura", params: { value: 1, side: "own" } }],
];

/** The trait of a creature of the faction. */
export function stageTrait(stage: number, direction: DirectionId): AbilitySpec {
  const own = TRAITS[Math.max(0, DIRECTIONS.indexOf(direction)) % TRAITS.length];
  return own[(stage - 1) % own.length];
}

/** Installs the faction; returns the cleanup. */
export function installStageFaction(): () => void {
  const proto = CREATURES[Object.keys(CREATURES)[0]];
  const firstFaction = Object.keys(FACTIONS)[0];
  const later = STAGES.map((_, stage) => stage).slice(1);
  const creatureIds: string[] = [];
  const add = (tier: Tier, stage: number, direction: DirectionId | null): string => {
    const id = stageCreature(tier, stage, direction ?? undefined);
    const trait = direction && stageTrait(stage, direction);
    const def: CreatureDef = {
      ...proto,
      faction: STAGE_FACTION,
      tier,
      line: stageCreature(tier),
      stage,
      direction,
      attack: proto.attack + stage,
      aiValue: 100 * tier * tier * (stage + 1),
      cost: { gold: 100 * tier * (stage + 1) },
      abilities: trait ? [trait] : [],
      trait: trait ? [trait.id] : [],
    };
    CREATURES[id] = def;
    creatureIds.push(id);
    return id;
  };
  const lineOf = (tier: Tier): FactionLine => ({
    base: add(tier, 0, null),
    stages: later.map((stage) => Object.fromEntries(DIRECTIONS.map((direction) => [direction, add(tier, stage, direction)]))),
  });

  const tree: Record<string, BuildingDef> = {};
  for (const [id, row] of Object.entries(TOWN_BUILDINGS[firstFaction])) {
    if (row.kind === "growth" || row.kind === "special" || (row.kind === "dwelling" && row.upgraded)) continue;
    tree[id] = row.kind === "dwelling" ? { ...row, requires: ["fort"] } : row;
  }
  for (const tier of TIERS) {
    const { cost } = TOWN_BUILDINGS[firstFaction][stageUpgrade(tier, 1)];
    for (const stage of later) {
      const { dwellingCostPercent, requires } = STAGES[stage];
      tree[stageUpgrade(tier, stage)] = {
        kind: "dwelling",
        tier,
        upgraded: true,
        cost: Object.fromEntries(Object.entries(cost).map(([resource, amount]) => [resource, Math.ceil((amount * dwellingCostPercent) / 100)])),
        requires: [stage === 1 ? `dwelling${tier}` : stageUpgrade(tier, stage - 1), ...(requires ? [requires] : [])],
        effects: [...(stage === 1 ? [{ kind: "dwelling" as const, tier, upgraded: true }] : []), { kind: "advancement", tier, stage }],
      };
    }
  }
  TOWN_BUILDINGS[STAGE_FACTION] = tree;
  FACTIONS[STAGE_FACTION] = {
    ...FACTIONS[firstFaction],
    creatures: Object.fromEntries(TIERS.map((tier) => [tier, lineOf(tier)])) as Record<Tier, FactionLine>,
    buildings: Object.keys(tree),
    startingBuildings: ["villageHall", "fort", "tavern", "dwelling1"],
  };

  return () => {
    for (const id of creatureIds) delete CREATURES[id];
    delete TOWN_BUILDINGS[STAGE_FACTION];
    delete FACTIONS[STAGE_FACTION];
  };
}
