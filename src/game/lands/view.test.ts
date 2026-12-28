// What a player may know of a region: its own ones and their neighbours in full, the name and the shape of the others.
// Oracle: docs/mechanics/war-of-lands.md#what-we-adopt; the expected values are written out here.
import { beforeEach, describe, expect, it } from "vitest";
import { regionOf, type GameState, type Resources, type TownObject } from "../core";
import { visibleArmy } from "../adventure";
import { FOREST_HEROES, ORDER_HEROES, addRegionHero, holdHero, openLands, regionTown } from "../testing";
import { regionView } from "./index";

const ME = 0;
const FOE = 1;
const NOTHING: Resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };

let state: GameState;
let beside: TownObject;
beforeEach(() => {
  state = openLands();
  beside = regionTown(state, 1, 0);
});
const known = (town: TownObject, player = ME) => regionView(state, player, town.id).known;
const spare = (ids: string[]) => ids.find((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id)))!;

describe("regionView", () => {
  it("knows the own regions and those a road joins to them, nobody else's", () => {
    // The human has (0, 0) and (0, 1), the other (3, 1) and (3, 2).
    const seen = (player: number) => state.lands!.regions.filter((r) => regionView(state, player, r.townId).known).map((r) => `${r.cell.column}${r.cell.row}`).sort();
    expect(seen(ME)).toEqual(["00", "01", "02", "10", "11"]);
    expect(seen(FOE)).toEqual(["21", "22", "30", "31", "32"]);
    // A region taken shows its neighbours at once.
    regionTown(state, 1, 1).owner = ME;
    expect(seen(ME)).toEqual(["00", "01", "02", "10", "11", "12", "21"]);
  });

  it("a closed border shows nothing of the region behind it", () => {
    for (const [a, b] of [[regionTown(state, 0, 0), beside], [beside, regionTown(state, 0, 0)]]) {
      const region = regionOf(state, a.id)!;
      region.neighbours = region.neighbours.filter((id) => id !== b.id);
    }
    expect(known(beside)).toBeNull();
  });

  it("of every other region only the name, the shape and the neighbours", () => {
    const far = regionTown(state, 2, 0);
    const region = regionOf(state, far.id)!;
    expect(regionView(state, ME, far.id)).toEqual({ regionId: far.id, name: far.name, outline: region.outline, neighbours: region.neighbours, known: null });
    expect(regionView(state, ME, beside.id)).toMatchObject({ regionId: beside.id, name: beside.name, outline: regionOf(state, beside.id)!.outline, neighbours: regionOf(state, beside.id)!.neighbours });
  });

  it("owner, land, faction, fortification, buildings and the garrison with its numbers", () => {
    beside.owner = FOE;
    beside.faction = "forest";
    regionOf(state, beside.id)!.terrain = "snow";
    beside.garrison = [{ creature: "boar", count: 7, exp: 30 }, { creature: "falconer", count: 3 }];
    [["villageHall"], ["villageHall", "fort"], ["villageHall", "fort", "citadel"], ["villageHall", "fort", "citadel", "castle"]].forEach((built, level) => {
      beside.built = built;
      expect(known(beside)).toMatchObject({ owner: FOE, terrain: "snow", faction: "forest", fortification: level, buildings: built });
    });
    expect(known(beside)!.garrison).toEqual([{ creature: "boar", count: 7, exp: 30 }, { creature: "falconer", count: 3 }]);
    expect(known(beside)!.heroes).toEqual([]);
  });

  it("the income of a turn: seven days of the town's buildings and the share of its land, also of a region of nobody", () => {
    beside.owner = null;
    beside.built = ["villageHall"];
    regionOf(state, beside.id)!.terrain = "rough";
    expect(known(beside)!.income).toEqual({ ...NOTHING, gold: 3500, ore: 2, gems: 2 });
    // The town hall's 1000 a day in place of the village hall's 500.
    beside.built = ["villageHall", "tavern", "townHall"];
    regionOf(state, beside.id)!.terrain = "swamp";
    beside.owner = FOE;
    expect(known(beside)!.income).toEqual({ ...NOTHING, gold: 7000, wood: 2, mercury: 2 });
  });

  it("the heroes, the one at the gates first, with level, titles and the army as others see it", () => {
    beside.owner = FOE;
    const inside = addRegionHero(state, beside, "garrison", { defId: spare(FOREST_HEROES), army: [{ creature: "boar", count: 4 }] });
    const outside = addRegionHero(state, beside, "visiting", { defId: spare(FOREST_HEROES), army: [{ creature: "hornetSwarm", count: 20 }, { creature: "rogueBear", count: 4 }] });
    outside.level = 7;
    outside.ranks = ["warden"];
    // A disguise of the second degree: every stack as the strongest creature of the army, without its number.
    outside.effects.push({ type: "disguised", value: 2, mode: "add", source: { kind: "spell", id: "disguise" }, duration: { kind: "permanent" } });
    expect(known(beside)!.heroes).toEqual([
      { heroId: outside.id, defId: outside.defId, level: 7, ranks: ["warden"], place: "visiting", army: [{ creature: "rogueBear", count: 0, exp: 30, exact: true }, { creature: "rogueBear", count: 0, exp: 30, exact: true }] },
      { heroId: inside.id, defId: inside.defId, level: 1, ranks: [], place: "garrison", army: [{ creature: "boar", count: 4, exact: true }] },
    ]);
    expect(known(beside)!.heroes[0].army).toEqual(visibleArmy(state, ME, { kind: "hero", heroId: outside.id }));
    // Its owner sees the army itself.
    regionTown(state, 1, 1).owner = FOE;
    expect(known(beside, FOE)!.heroes[0].army).toEqual([{ creature: "hornetSwarm", count: 20, exact: true }, { creature: "rogueBear", count: 4, exact: true }]);
  });

  it("the captives held there, with their level", () => {
    beside.owner = FOE;
    const defId = spare(ORDER_HEROES);
    holdHero(state, { defId, owner: ME, town: beside, level: 6 });
    holdHero(state, { defId: spare(ORDER_HEROES), owner: ME, town: regionTown(state, 3, 1), level: 3 });
    const other = spare(ORDER_HEROES);
    holdHero(state, { defId: other, owner: ME, town: beside, level: 2 });
    expect(known(beside)!.captives).toEqual([{ defId, level: 6 }, { defId: other, level: 2 }]);
  });

  it("is a copy: changing it changes nothing in the game, and asking changes nothing either", () => {
    beside.garrison = [{ creature: "boar", count: 7 }];
    addRegionHero(state, beside.owner === null ? regionTown(state, 0, 1) : beside, "visiting");
    const before = JSON.stringify(state);
    for (const town of [beside, regionTown(state, 0, 1), regionTown(state, 2, 1)]) {
      const view = regionView(state, ME, town.id);
      view.outline.length = 0;
      view.neighbours.push(1);
      if (!view.known) continue;
      view.known.buildings.push("x");
      view.known.garrison.forEach((s) => (s.count = 0));
      view.known.heroes.forEach((h) => (h.ranks.push("x"), (h.army.length = 0)));
      view.known.income.gold = 0;
    }
    expect(JSON.stringify(state)).toBe(before);
  });
});
