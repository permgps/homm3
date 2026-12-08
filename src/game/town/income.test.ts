import { describe, expect, it } from "vitest";
import type { GameState, Resources } from "../core";
import { dailyIncome, kingdomIncome, startNewDay, visitObject } from "../adventure";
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
        startNewDay(state);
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
    startNewDay(state);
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

describe("silo", () => {
  /** A rich player-0 town of the faction with its silo and everything below it built, ordered on an earlier day. */
  function siloTown(faction: string): { state: GameState; townId: number } {
    const state = twoPlayers();
    const town = addTown(state, faction, ["villageHall", "marketplace", "resourceSilo"], { x: 5, y: 5, owner: 0 });
    return { state, townId: town.id };
  }

  it("an order town with its silo gives +1 ore and +1 wood a day", () => {
    // brief: docs/mechanics/marketplace.md#content-tables (silo rows: 1 wood and 1 ore, fixed by the user CL-213; assumption A7)
    const { state, townId } = siloTown("order");
    const income = townIncome(state, townId);
    expect(income.wood).toBe(1);
    expect(income.ore).toBe(1);
    expect(income.gems).toBe(0);
    const before = { ...state.players[0].resources };
    startNewDay(state);
    expect(state.players[0].resources.wood - before.wood).toBe(1);
    expect(state.players[0].resources.ore - before.ore).toBe(1);
    expect(state.players[0].resources.gems - before.gems).toBe(0);
  });

  it("a forest town with its silo gives +1 gem a day", () => {
    // brief: docs/mechanics/marketplace.md#content-tables (silo row: 1 gems, fixed by the user CL-216; assumption A7)
    const { state, townId } = siloTown("forest");
    const income = townIncome(state, townId);
    expect(income.gems).toBe(1);
    expect(income.wood).toBe(0);
    expect(income.ore).toBe(0);
    const before = { ...state.players[0].resources };
    startNewDay(state);
    expect(state.players[0].resources.gems - before.gems).toBe(1);
    expect(state.players[0].resources.wood - before.wood).toBe(0);
  });

  it("a silo built today pays from the next day start, not at once", () => {
    // brief: docs/mechanics/marketplace.md#what-we-change-and-why (the silo pays from the next day start)
    const state = twoPlayers();
    const town = addTown(state, "order", ["villageHall", "marketplace"], { x: 5, y: 5, owner: 0 });
    expect(build(state, town.id, "resourceSilo").ok).toBe(true);
    const paid = { ...state.players[0].resources };
    startNewDay(state);
    expect(state.players[0].resources.ore - paid.ore).toBe(1);
    expect(state.players[0].resources.wood - paid.wood).toBe(1);
  });
});

describe("kingdom", () => {
  const ZERO: Resources = { gold: 0, wood: 0, ore: 0, mercury: 0, sulfur: 0, crystal: 0, gems: 0 };
  const sum = (...parts: Resources[]): Resources => {
    const out = { ...ZERO };
    for (const p of parts) for (const r of Object.keys(out) as (keyof Resources)[]) out[r] += p[r];
    return out;
  };

  /** Player 0 with an order town (city hall, silo: +1 wood, +1 ore), a forest town (village hall, silo: +1 gems), mines and an estates hero. */
  function kingdom(): GameState {
    const state = twoPlayers();
    addTown(state, "order", ["villageHall", "townHall", "cityHall", "marketplace", "resourceSilo"], { x: 3, y: 3, owner: 0 });
    addTown(state, "forest", ["villageHall", "marketplace", "resourceSilo"], { x: 10, y: 3, owner: 0 });
    // A town of the other player pays nothing to player 0.
    addTown(state, "order", ["villageHall"], { x: 3, y: 10, owner: 1 });
    state.objects.push(
      { id: state.nextId++, kind: "mine", x: 6, y: 6, resource: "ore", owner: 0 },
      { id: state.nextId++, kind: "mine", x: 7, y: 6, resource: "gold", owner: 0 },
      { id: state.nextId++, kind: "mine", x: 8, y: 6, resource: "gold", owner: 0 },
      { id: state.nextId++, kind: "mine", x: 9, y: 6, resource: "crystal", owner: 1 },
    );
    const hero = addHero(state, { x: 5, y: 8, owner: 0 });
    hero.skills = [{ id: "estates", level: 2 }];
    return state;
  }

  it("splits the daily income into towns, mines, silos and specialties", () => {
    // brief: docs/mechanics/town-hall-fort.md#tests (city hall 2000, village hall 500); mines 1000 gold, 2 ore (MINE_INCOME); estates advanced 250
    const state = kingdom();
    const income = kingdomIncome(state, 0);
    expect(income.towns).toEqual({ ...ZERO, gold: 2000 + 500 });
    expect(income.silos).toEqual({ ...ZERO, wood: 1, ore: 1, gems: 1 });
    expect(income.mines).toEqual({ ...ZERO, gold: 2000, ore: 2 });
    expect(income.specialties).toEqual({ ...ZERO, gold: 250 });
  });

  it("the total is the per-resource sum of the parts and equals dailyIncome", () => {
    const state = kingdom();
    const income = kingdomIncome(state, 0);
    expect(income.total).toEqual(sum(income.towns, income.mines, income.silos, income.specialties));
    expect(income.total).toEqual({ ...ZERO, gold: 2500 + 2000 + 250, wood: 1, ore: 3, gems: 1 });
    expect(dailyIncome(state, 0)).toEqual(income.total);
    // The player's stock rises by exactly the total at the next day start.
    const before = { ...state.players[0].resources };
    startNewDay(state);
    for (const r of Object.keys(ZERO) as (keyof Resources)[]) expect(state.players[0].resources[r] - before[r]).toBe(income.total[r]);
  });

  it("a player with nothing earns nothing", () => {
    const state = twoPlayers();
    const income = kingdomIncome(state, 1);
    for (const part of [income.towns, income.mines, income.silos, income.specialties, income.total]) expect(part).toEqual(ZERO);
  });
});
