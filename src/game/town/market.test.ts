// The marketplace: rates by the number of marketplaces, the count, whole-lot
// trades and refusals. Expected values are the brief's table, kept here.
import { describe, expect, it } from "vitest";
import type { GameState, ResourceId, Resources } from "../core";
import { addTown, flatWorld } from "../testing";
import { build } from "./buildings";
import { marketCount, marketRate, trade } from "./market";

type Cell = [give: number, take: number];

/**
 * The rate table: per marketplace count 1…9, the cells of goldToCommon,
 * goldToRare, commonToGold, commonToCommon, commonToRare, rareToGold,
 * rareToCommon, rareToRare ("give → take").
 */
// brief: docs/mechanics/marketplace.md#content-tables
const TABLE: Record<number, Cell[]> = {
  1: [[2500, 1], [5000, 1], [1, 25], [10, 1], [20, 1], [1, 50], [5, 1], [10, 1]],
  2: [[1667, 1], [3333, 1], [1, 37], [7, 1], [13, 1], [1, 75], [3, 1], [7, 1]],
  3: [[1250, 1], [2500, 1], [1, 50], [5, 1], [10, 1], [1, 100], [3, 1], [5, 1]],
  4: [[1000, 1], [2000, 1], [1, 62], [4, 1], [8, 1], [1, 125], [2, 1], [4, 1]],
  5: [[833, 1], [1667, 1], [1, 75], [3, 1], [7, 1], [1, 150], [2, 1], [3, 1]],
  6: [[714, 1], [1429, 1], [1, 88], [3, 1], [6, 1], [1, 175], [1, 1], [3, 1]],
  7: [[625, 1], [1250, 1], [1, 100], [3, 1], [5, 1], [1, 200], [1, 1], [3, 1]],
  8: [[556, 1], [1111, 1], [1, 112], [2, 1], [4, 1], [1, 225], [1, 1], [2, 1]],
  9: [[500, 1], [1000, 1], [1, 125], [2, 1], [4, 1], [1, 250], [1, 1], [2, 1]],
};

/** One concrete pair per class, in the column order of TABLE (the brief's examples where it names one). */
const PAIRS: [ResourceId, ResourceId][] = [
  ["gold", "ore"], // goldToCommon
  ["gold", "mercury"], // goldToRare
  ["wood", "gold"], // commonToGold
  ["wood", "ore"], // commonToCommon
  ["wood", "gems"], // commonToRare
  ["crystal", "gold"], // rareToGold
  ["gems", "wood"], // rareToCommon
  ["sulfur", "crystal"], // rareToRare
];

/** Every other pair of each class must give the same cell: the full set of 42 ordered pairs. */
const RESOURCES: ResourceId[] = ["gold", "wood", "ore", "mercury", "sulfur", "crystal", "gems"];
const classOf = (r: ResourceId) => (r === "gold" ? "gold" : r === "wood" || r === "ore" ? "common" : "rare");
const columnOf = (give: ResourceId, take: ResourceId) =>
  PAIRS.findIndex(([g, t]) => classOf(g) === classOf(give) && classOf(t) === classOf(take));

const RICH: Resources = { gold: 100_000, wood: 100, ore: 100, mercury: 100, sulfur: 100, crystal: 100, gems: 100 };

/** Player 0 owns `count` towns with a marketplace (and one without); player 1 owns one with a marketplace. */
function world(count: number): { state: GameState; towns: number[]; bare: number } {
  const state = flatWorld(40, 12);
  state.players[0].resources = { ...RICH };
  state.players.push({ ...state.players[0], id: 1, color: "red", isHuman: false, resources: { ...RICH } });
  const towns: number[] = [];
  for (let i = 0; i < count; i++) towns.push(addTown(state, "order", ["villageHall", "marketplace"], { x: 2 + i * 4, y: 3, owner: 0 }).id);
  const bare = addTown(state, "order", ["villageHall"], { x: 2, y: 8, owner: 0 }).id;
  addTown(state, "forest", ["villageHall", "marketplace"], { x: 10, y: 8, owner: 1 });
  return { state, towns, bare };
}

function expectRefused(state: GameState, run: () => { ok: boolean; reason?: string }, reason: string): void {
  const before = JSON.stringify(state);
  expect(run()).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

describe("marketRate", () => {
  it("equals the brief's cell for every pair class with 1 … 9 marketplaces, and 10 trades like 9", () => {
    for (const count of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const row = TABLE[Math.min(count, 9)];
      PAIRS.forEach(([give, take], i) => {
        expect(marketRate(give, take, count), `${count} marketplaces, ${give} → ${take}`).toEqual({ give: row[i][0], take: row[i][1] });
      });
    }
  });

  it("gives every pair of a class the same rate", () => {
    for (const give of RESOURCES) {
      for (const take of RESOURCES) {
        if (give === take) continue;
        const [g, t] = TABLE[1][columnOf(give, take)];
        expect(marketRate(give, take, 1), `${give} → ${take}`).toEqual({ give: g, take: t });
      }
    }
  });
});

describe("marketCount", () => {
  it("counts the player's towns with a marketplace, not other players' or towns without one", () => {
    // brief: docs/mechanics/marketplace.md#tests (count: 3 of 4 towns, example)
    const { state } = world(3);
    expect(marketCount(state, 0)).toBe(3);
    expect(marketCount(state, 1)).toBe(1);
  });
});

describe("trade", () => {
  it("trades whole lots: 3 ore for 7500 gold, 4 gems for 200 gold with one marketplace", () => {
    // brief: docs/mechanics/marketplace.md#tests (whole lots)
    const { state, towns } = world(1);
    const res = state.players[0].resources;
    expect(trade(state, { townId: towns[0], give: "gold", take: "ore", amount: 3 })).toEqual({
      ok: true,
      events: [{ type: "resourcesTraded", playerId: 0, give: "gold", take: "ore", gave: 7500, got: 3 }],
    });
    expect(res.gold).toBe(100_000 - 7500);
    expect(res.ore).toBe(100 + 3);
    expect(trade(state, { townId: towns[0], give: "gems", take: "gold", amount: 4 }).ok).toBe(true);
    expect(res.gems).toBe(100 - 4);
    expect(res.gold).toBe(100_000 - 7500 + 200);
  });

  it("with two marketplaces, 2 lots of wood → ore take 14 wood and give 2 ore", () => {
    // brief: docs/mechanics/marketplace.md#tests (whole lots)
    const { state, towns } = world(2);
    const res = state.players[0].resources;
    expect(trade(state, { townId: towns[1], give: "wood", take: "ore", amount: 2 }).ok).toBe(true);
    expect(res.wood).toBe(100 - 14);
    expect(res.ore).toBe(100 + 2);
  });

  it("changes the resources by exactly amount × rate for every pair class and count", () => {
    for (const count of [1, 4, 9]) {
      PAIRS.forEach(([give, take], i) => {
        const { state, towns } = world(count);
        const res = state.players[0].resources;
        const [g, t] = TABLE[count][i];
        const before = { ...res };
        expect(trade(state, { townId: towns[0], give, take, amount: 2 }).ok, `${count}: ${give} → ${take}`).toBe(true);
        expect(res[give]).toBe(before[give] - 2 * g);
        expect(res[take]).toBe(before[take] + 2 * t);
      });
    }
  });

  it("moves to the next row as soon as another marketplace is built", () => {
    // brief: docs/mechanics/marketplace.md#tests (count changes at once)
    const { state, towns, bare } = world(1);
    const res = state.players[0].resources;
    expect(trade(state, { townId: towns[0], give: "gold", take: "wood", amount: 1 }).ok).toBe(true);
    expect(res.gold).toBe(100_000 - 2500);
    expect(build(state, bare, "marketplace").ok).toBe(true);
    const gold = res.gold;
    expect(trade(state, { townId: towns[0], give: "gold", take: "wood", amount: 1 }).ok).toBe(true);
    expect(gold - res.gold).toBe(1667);
  });

  it("is refused with the state unchanged", () => {
    // brief: docs/mechanics/marketplace.md#tests (refused)
    const { state, towns, bare } = world(1);
    expectRefused(state, () => trade(state, { townId: bare, give: "gold", take: "wood", amount: 1 }), "rule");
    expectRefused(state, () => trade(state, { townId: towns[0], give: "wood", take: "wood", amount: 1 }), "invalid");
    expectRefused(state, () => trade(state, { townId: towns[0], give: "gold", take: "ore", amount: 0 }), "invalid");
    expectRefused(state, () => trade(state, { townId: towns[0], give: "gold", take: "ore", amount: 1.5 }), "invalid");
    expectRefused(state, () => trade(state, { townId: towns[0], give: "mana" as ResourceId, take: "ore", amount: 1 }), "invalid");
    expectRefused(state, () => trade(state, { townId: 424242, give: "gold", take: "ore", amount: 1 }), "invalid");
    state.players[0].resources.gold = 7499;
    expectRefused(state, () => trade(state, { townId: towns[0], give: "gold", take: "ore", amount: 3 }), "resources");
  });

  it("is refused for a player without any marketplace", () => {
    // brief: docs/mechanics/marketplace.md#tests (0 marketplaces)
    const { state, bare } = world(0);
    expect(marketCount(state, 0)).toBe(0);
    expectRefused(state, () => trade(state, { townId: bare, give: "gold", take: "ore", amount: 1 }), "rule");
  });
});
