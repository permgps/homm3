// The dwellings of both trees and their three upgrades: every row is written out by hand from the brief, none is computed.
// docs/mechanics/town-buildings.md#upgrades-of-the-dwellings
import { afterEach, describe, expect, it } from "vitest";
import type { Resources, Tier } from "../core";
import { STAGE_FACTION, installStageFaction } from "../testing";
import { FACTIONS, STAGES, TOWN_BUILDINGS, type StageDef } from ".";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];
const undo: (() => void)[] = [];
afterEach(() => {
  while (undo.length > 0) undo.pop()!();
});

/** The prices of the upgrades I, II and III of every level. */
const PRICES: Record<Tier, Partial<Resources>[]> = {
  1: [{ gold: 1000, wood: 5 }, { gold: 1500, wood: 8 }, { gold: 2250, wood: 12 }],
  2: [{ gold: 1000, wood: 5 }, { gold: 1500, wood: 8 }, { gold: 2250, wood: 12 }],
  3: [{ gold: 1500, ore: 1, mercury: 1 }, { gold: 2250, ore: 2, mercury: 2 }, { gold: 3375, ore: 3, mercury: 3 }],
  4: [{ gold: 2000, wood: 5, ore: 5 }, { gold: 3000, wood: 8, ore: 8 }, { gold: 4500, wood: 12, ore: 12 }],
  5: [{ gold: 2000, ore: 2 }, { gold: 3000, ore: 3 }, { gold: 4500, ore: 5 }],
  6: [{ gold: 3000, mercury: 3, sulfur: 2, gems: 2 }, { gold: 4500, mercury: 5, sulfur: 3, gems: 3 }, { gold: 6750, mercury: 7, sulfur: 5, gems: 5 }],
  7: [{ gold: 15000, wood: 5, ore: 10 }, { gold: 22500, wood: 8, ore: 15 }, { gold: 33750, wood: 12, ore: 23 }],
};

describe("the dwellings of a tree", () => {
  it("each faction has seven dwellings, each with the upgrades I, II and III", () => {
    for (const faction of ["order", "forest"]) {
      const ids = Object.keys(TOWN_BUILDINGS[faction]).filter((id) => TOWN_BUILDINGS[faction][id].kind === "dwelling");
      expect(ids.sort(), faction).toEqual(TIERS.flatMap((t) => [`dwelling${t}`, `dwelling${t}Upgrade1`, `dwelling${t}Upgrade2`, `dwelling${t}Upgrade3`]).sort());
      for (const id of ids) expect(FACTIONS[faction].buildings).toContain(id);
    }
  });

  it("the dwelling hires its level, an upgrade only opens its stage", () => {
    for (const faction of ["order", "forest"])
      for (const tier of TIERS) {
        const effects = (id: string) => TOWN_BUILDINGS[faction][id]?.effects;
        expect(effects(`dwelling${tier}`)).toEqual([{ kind: "dwelling", tier }]);
        for (const stage of [1, 2, 3]) expect(effects(`dwelling${tier}Upgrade${stage}`), `${faction} ${tier} ${stage}`).toEqual([{ kind: "advancement", tier, stage }]);
      }
  });

  it("upgrade I keeps its price, II costs half as much again and III two and a quarter times it, every resource rounded up", () => {
    for (const faction of ["order", "forest"])
      for (const tier of TIERS)
        expect([1, 2, 3].map((stage) => TOWN_BUILDINGS[faction][`dwelling${tier}Upgrade${stage}`]?.cost), `${faction} ${tier}`).toEqual(PRICES[tier]);
  });

  it("II needs the citadel besides I, III the castle besides II", () => {
    for (const faction of ["order", "forest"])
      for (const tier of TIERS) {
        const requires = (stage: number) => TOWN_BUILDINGS[faction][`dwelling${tier}Upgrade${stage}`]?.requires;
        expect([...(requires(1) ?? [])].sort()).toEqual(faction === "forest" && tier === 7 ? ["dwelling7", "mageGuild3"] : [`dwelling${tier}`]);
        expect([...(requires(2) ?? [])].sort(), `${faction} ${tier}`).toEqual(["citadel", `dwelling${tier}Upgrade1`]);
        expect([...(requires(3) ?? [])].sort(), `${faction} ${tier}`).toEqual(["castle", `dwelling${tier}Upgrade2`]);
      }
  });

  it("a fifth stage has its buildings by its row alone", () => {
    const stages = STAGES as StageDef[];
    stages.push({ level: 30, levelLimit: 30, expLimit: 320, pricePercent: 125, weightFactor: 4, dwellingCostPercent: 300, requires: "capitol" });
    undo.push(() => void stages.pop());
    undo.push(installStageFaction());
    const tree = TOWN_BUILDINGS[STAGE_FACTION];
    expect(tree.dwelling1Upgrade4).toMatchObject({ kind: "dwelling", tier: 1, cost: { gold: 3000, wood: 15 }, effects: [{ kind: "advancement", tier: 1, stage: 4 }] });
    expect([...tree.dwelling1Upgrade4.requires].sort()).toEqual(["capitol", "dwelling1Upgrade3"]);
    expect(tree.dwelling7Upgrade4.cost).toEqual({ gold: 45000, wood: 15, ore: 30 });
    expect(tree.dwelling1Upgrade5).toBeUndefined();
  });
});
