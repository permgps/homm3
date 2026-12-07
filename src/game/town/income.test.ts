import { describe, expect, it } from "vitest";
import type { GameState, Resources } from "../core";
import { dailyIncome, endTurn, visitObject } from "../adventure";
import { addHero, addTown, flatWorld } from "../testing";
import { build, canBuild } from "./buildings";
import { townIncome } from "./income";

const RICH: Resources = { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 };

/** A flat world with players 0 and 1, both rich. */
function twoPlayers(): GameState {
  const state = flatWorld(16, 16);
  state.players[0].resources = { ...RICH };
  state.players.push({ ...state.players[0], id: 1, color: "red", isHuman: false, resources: { ...RICH }, explored: [...state.players[0].explored] });
  return state;
}

const HALLS = ["villageHall", "townHall", "cityHall", "capitol"];
/** Everything a capitol needs (so the tested towns are complete). */
const CAPITOL_CHAIN = ["villageHall", "tavern", "townHall", "blacksmith", "mageGuild1", "marketplace", "cityHall", "fort", "citadel", "castle"];

describe("income", () => {
  it("pays the active hall's gold: 500, 1000, 2000, 4000", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (income per hall level)
    const expected = [500, 1000, 2000, 4000];
    for (const faction of ["order", "forest"]) {
      for (let level = 1; level <= 4; level++) {
        const state = twoPlayers();
        const town = addTown(state, faction, HALLS.slice(0, level), { x: 5, y: 5, owner: 0 });
        expect(townIncome(state, town.id).gold, `${faction} hall ${level}`).toBe(expected[level - 1]);
        // The player's gold rises by exactly that at the next day start.
        expect(dailyIncome(state, 0).gold).toBe(expected[level - 1]);
        const before = state.players[0].resources.gold;
        endTurn(state);
        expect(state.players[0].resources.gold - before).toBe(expected[level - 1]);
      }
    }
  });

  it("a town without an owner pays nothing", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (income per hall level)
    const state = twoPlayers();
    const town = addTown(state, "order", HALLS, { x: 5, y: 5, owner: null });
    expect(townIncome(state, town.id)).toEqual({ gold: 0, wood: 0, ore: 0, mercury: 0, sulfur: 0, crystal: 0, gems: 0 });
  });

  it("a second capitol of the same player is refused until the first is lost", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (second capitol refused); MAX_CAPITOLS_PER_PLAYER = 1
    const state = twoPlayers();
    const a = addTown(state, "order", [...CAPITOL_CHAIN, "capitol"], { x: 3, y: 3, owner: 0 });
    const b = addTown(state, "forest", CAPITOL_CHAIN, { x: 10, y: 10, owner: 0 });
    expect(canBuild(state, b.id, "capitol")).toBe("capitolTaken");
    const before = JSON.stringify(state);
    expect(build(state, b.id, "capitol")).toEqual({ ok: false, reason: "rule" });
    expect(JSON.stringify(state)).toBe(before);

    // Player 1 captures town A; on a new day town B may build its capitol.
    const hero = addHero(state, { x: a.x, y: a.y, owner: 1 });
    visitObject(state, hero, a);
    expect(a.owner).toBe(1);
    endTurn(state);
    expect(canBuild(state, b.id, "capitol")).toBe("ok");
    expect(build(state, b.id, "capitol").ok).toBe(true);
  });

  it("a captured capitol drops to the city hall when the capturer already has one", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (captured capitol), #edge-cases
    const state = twoPlayers();
    addTown(state, "order", [...CAPITOL_CHAIN, "capitol"], { x: 3, y: 3, owner: 1 });
    const c = addTown(state, "forest", [...CAPITOL_CHAIN, "capitol"], { x: 10, y: 10, owner: 0 });
    const hero = addHero(state, { x: c.x, y: c.y, owner: 1 });
    visitObject(state, hero, c);
    expect(c.owner).toBe(1);
    expect(c.built).not.toContain("capitol");
    expect(c.built).toContain("cityHall");
    expect(townIncome(state, c.id).gold).toBe(2000);
  });

  it("a captured capitol stays when the capturer has none", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (captured capitol)
    const state = twoPlayers();
    const c = addTown(state, "forest", [...CAPITOL_CHAIN, "capitol"], { x: 10, y: 10, owner: 0 });
    const hero = addHero(state, { x: c.x, y: c.y, owner: 1 });
    visitObject(state, hero, c);
    expect(c.owner).toBe(1);
    expect(c.built).toContain("capitol");
    expect(townIncome(state, c.id).gold).toBe(4000);
  });
});
