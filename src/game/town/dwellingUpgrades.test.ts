// What the upgrades of a dwelling do in a town: they are built one after another, change neither growth nor hiring, and
// know how many stacks wait for them. docs/mechanics/town-buildings.md#what-we-change-and-why
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ArmySlot, GameState, TownObject } from "../core";
import { STAGE_FACTION, addHero, addTown, flatWorld, installStageFaction, stageCreature } from "../testing";
import { activeBuildings, applyWeeklyGrowth, build, canBuild, hiredCreature, recruit, shownBuildings, stacksWaiting, weeklyGrowth } from ".";

let cleanup: () => void = () => {};
beforeEach(() => void (cleanup = installStageFaction()));
afterEach(() => cleanup());

const UPGRADES = ["dwelling2Upgrade1", "dwelling2Upgrade2", "dwelling2Upgrade3"];

function townOf(built: string[], faction = STAGE_FACTION): { state: GameState; town: TownObject } {
  const state = flatWorld(16, 16);
  Object.assign(state.players[0].resources, { gold: 1_000_000, wood: 1000, ore: 1000, mercury: 1000, sulfur: 1000, crystal: 1000, gems: 1000 });
  return { state, town: addTown(state, faction, built, { x: 5, y: 5, owner: 0 }) };
}

describe("building the upgrades", () => {
  it("one after another, II only with the citadel and III only with the castle", () => {
    const { state, town } = townOf(["villageHall", "fort", "dwelling1", "dwelling2"], "order");
    const can = (id: string) => canBuild(state, town.id, id);
    const next = (id: string) => {
      town.builtToday = false;
      return build(state, town.id, id).ok;
    };
    expect([can(UPGRADES[0]), can(UPGRADES[1]), can(UPGRADES[2])]).toEqual(["ok", "requirements", "requirements"]);
    expect(next(UPGRADES[0])).toBe(true);
    expect(next(UPGRADES[1])).toBe(false);
    expect(next("citadel")).toBe(true);
    const { gold, wood } = state.players[0].resources;
    expect(next(UPGRADES[1])).toBe(true);
    expect([gold - state.players[0].resources.gold, wood - state.players[0].resources.wood]).toEqual([1500, 8]);
    expect(next(UPGRADES[2])).toBe(false);
    expect(next("castle")).toBe(true);
    expect(next(UPGRADES[2])).toBe(true);
    expect(can(UPGRADES[2])).toBe("built");
  });

  it("changes neither growth nor stock nor what is hired and for how much", () => {
    const seen = [0, 1, 2, 3].map((n) => {
      const { state, town } = townOf(["villageHall", "fort", "citadel", "castle", "dwelling2", ...UPGRADES.slice(0, n)], "order");
      town.available = [0, 8, 0, 0, 0, 0, 0];
      const growth = weeklyGrowth(state, town.id, 2);
      const events = applyWeeklyGrowth(state);
      const { gold } = state.players[0].resources;
      const hired = recruit(state, { type: "recruit", townId: town.id, creature: "shieldbearer", count: 3, to: "garrison" }).ok;
      const refused = recruit(state, { type: "recruit", townId: town.id, creature: "ironclad", count: 1, to: "garrison" });
      return { growth, events, creature: hiredCreature(town, 2), hired, refused, price: gold - state.players[0].resources.gold, stock: town.available, garrison: town.garrison };
    });
    expect(seen[0]).toMatchObject({ growth: 16, creature: "shieldbearer", hired: true, refused: { ok: false, reason: "rule" }, price: 330, stock: [0, 21, 0, 0, 0, 0, 0] });
    for (const other of seen.slice(1)) expect({ ...other, events: null }).toEqual({ ...seen[0], events: null });
    // Building one puts nothing in stock either.
    const { state, town } = townOf(["villageHall", "fort", "dwelling2"], "order");
    const before = [...town.available];
    expect(build(state, town.id, UPGRADES[0]).ok).toBe(true);
    expect(town.available).toEqual(before);
  });

  it("the town shows the highest step of every chain, and the effects of all stay", () => {
    const { state, town } = townOf(["villageHall", "fort", "dwelling1", "dwelling2", ...UPGRADES.slice(0, 2), "mageGuild1", "mageGuild2", "townHall", "dwelling1Upgrade1"], "order");
    expect([...shownBuildings(state, town.id)].sort()).toEqual(["dwelling1Upgrade1", "dwelling2Upgrade2", "fort", "mageGuild2", "townHall"]);
    expect(activeBuildings(state, town.id)).toContain("dwelling2");
    expect(shownBuildings(state, 9999)).toEqual([]);
  });
});

describe("the stacks that wait for an upgrade", () => {
  const base = (exp: number, count = 5): ArmySlot => ({ creature: stageCreature(2), count, exp });

  it("counts own stacks of the line one stage below at the level of the stage, in garrisons and with heroes on the map", () => {
    const { state, town } = townOf(["villageHall", "fort", "dwelling2"]);
    const waiting = (stage: number) => stacksWaiting(state, town.id, 2, stage);
    expect([1, 2, 3].map(waiting)).toEqual([0, 0, 0]);
    // Level 10 needs 30 of experience.
    town.garrison = [base(30), base(29), { creature: stageCreature(1), count: 5, exp: 30 }];
    expect(waiting(1)).toBe(1);
    const other = addTown(state, "forest", ["villageHall"], { x: 10, y: 10, owner: 0 });
    other.garrison = [base(30)];
    addHero(state, { x: 2, y: 2, army: [base(30, 1), { creature: stageCreature(2, 1), count: 3, exp: 80 }, { creature: stageCreature(2, 2), count: 3, exp: 150 }, { creature: stageCreature(2, 1), count: 3, exp: 79 }] });
    expect([1, 2, 3].map(waiting)).toEqual([3, 1, 1]);
  });

  it("asks for no gold, Authority or building", () => {
    const { state, town } = townOf(["villageHall", "fort"]);
    state.players[0].resources.gold = 0;
    addHero(state, { x: 2, y: 2, army: [base(30, 5000)] }).level = 1;
    expect(stacksWaiting(state, town.id, 2, 1)).toBe(1);
  });

  it("leaves out captives, absent heroes and the stacks of others", () => {
    const { state, town } = townOf(["villageHall", "fort", "dwelling2"]);
    state.players.push({ ...structuredClone(state.players[0]), id: 1 });
    const theirs = addTown(state, STAGE_FACTION, ["villageHall"], { x: 10, y: 10, owner: 1 });
    theirs.garrison = [base(30)];
    const held = addHero(state, { x: 3, y: 3, army: [base(30)] });
    const away = addHero(state, { x: 4, y: 4, army: [base(30)] });
    addHero(state, { x: 6, y: 6, army: [base(30)] }).owner = 1;
    expect(stacksWaiting(state, town.id, 2, 1)).toBe(2);
    state.heroes = state.heroes.filter((h) => h !== held && h !== away);
    state.captives.push({ hero: held, townId: theirs.id } as never);
    state.absences.push({ hero: away } as never);
    expect(stacksWaiting(state, town.id, 2, 1)).toBe(0);
    expect(stacksWaiting(state, theirs.id, 2, 1)).toBe(2);
    town.owner = null;
    expect(stacksWaiting(state, town.id, 2, 1)).toBe(0);
    expect(stacksWaiting(state, 9999, 2, 1)).toBe(0);
  });
});
