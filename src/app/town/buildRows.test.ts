// The view model of the building screen: what each row holds and the state of every building, for an empty, a
// middle and a full town of both factions. docs/mechanics/town-screen.md#our-design
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FACTIONS, TOWN_BUILDINGS, newLandsGame, type BuildCheck, type GameState, type TownObject } from "../../game";
import { captivityWorld } from "../testWorld";
import { t } from "../../i18n";
import { buildRows, stateWord, stepState, type BuildRows, type StepState } from "./buildRows";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));

const RICH = { gold: 90_000, wood: 90, ore: 90, mercury: 90, sulfur: 90, crystal: 90, gems: 90 };

let state: GameState;
let town: TownObject;

beforeEach(() => {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  Object.assign(state.players[0].resources, RICH);
});

/** The town becomes a town of the faction with these buildings, nothing built today. */
function set(faction: "order" | "forest", built: string[]): BuildRows {
  Object.assign(town, { faction, built, builtToday: false, garrison: [] });
  return buildRows(state, town.id);
}

const every = (rows: BuildRows) => [...rows.creatures.flatMap((r) => [...r.stages, ...r.growth]), ...rows.town.flatMap((r) => r.steps)];
const stateOf = (rows: BuildRows, id: string) => every(rows).find((s) => s.id === id)!.state;

describe.each(["order", "forest"] as const)("the building screen of a town: %s", (faction) => {
  const all = () => Object.keys(TOWN_BUILDINGS[faction]);

  it.each([
    ["an empty town", () => ["villageHall"]],
    ["a middle town", () => ["villageHall", "tavern", "fort", "dwelling1", "dwelling2", "dwelling2Upgrade1"]],
    ["a full town", () => all()],
  ])("%s shows seven rows of four stages and every building once", (_, built) => {
    const rows = set(faction, built());
    expect(rows.creatures.map((r) => r.tier)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(rows.creatures.map((r) => r.creature)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => FACTIONS[faction].creatures[n as 1].base));
    for (const row of rows.creatures) {
      const n = row.tier;
      expect(row.stages.map((s) => s.id)).toEqual([`dwelling${n}`, `dwelling${n}Upgrade1`, `dwelling${n}Upgrade2`, `dwelling${n}Upgrade3`]);
      expect(row.stages.map((s) => s.level)).toEqual([null, 10, 20, 30]);
    }
    expect(every(rows).map((s) => s.id).sort()).toEqual(all().sort());
  });

  it("puts the growth building in the row of its level and the others in the groups of «Город»", () => {
    const rows = set(faction, ["villageHall"]);
    const growth = faction === "order" ? [2, "drillYard"] : [1, "sanctuaryOfGrowth"];
    expect(rows.creatures.flatMap((r) => r.growth.map((g) => [r.tier, g.id]))).toEqual([growth]);
    const guild = faction === "order" ? 4 : 5;
    expect(rows.town.map((r) => [r.group, r.steps.map((s) => s.id)])).toEqual([
      ["hall", ["villageHall", "townHall", "cityHall", "capitol"]],
      ["defence", ["fort", "citadel", "castle"]],
      ["magic", Array.from({ length: guild }, (_, i) => `mageGuild${i + 1}`)],
      ["trade", ["tavern", "marketplace", "resourceSilo", "blacksmith"]],
      ["special", [faction === "order" ? "knightsCourt" : "springOfLuck"]],
    ]);
  });

  it("an empty town offers what needs the village hall alone", () => {
    const rows = set(faction, ["villageHall"]);
    const offered = ["fort", "mageGuild1", "tavern", "marketplace", "blacksmith", ...(faction === "forest" ? ["springOfLuck"] : [])];
    expect(rows.ready).toEqual(offered);
    expect(stateOf(rows, "villageHall")).toBe("built");
    expect(stateOf(rows, "dwelling1")).toBe("requirements");
    expect(stateOf(rows, "dwelling7Upgrade3")).toBe("requirements");
  });

  it("a middle town tells built, available, short of a resource and built today apart", () => {
    const built = ["villageHall", "tavern", "fort", "dwelling1"];
    let rows = set(faction, built);
    expect(stateOf(rows, "dwelling1")).toBe("built");
    expect(stateOf(rows, "dwelling1Upgrade1")).toBe("available");
    expect(stateOf(rows, "dwelling2")).toBe("available");
    expect(rows.ready.slice(0, 2)).toEqual(["dwelling1Upgrade1", ...(faction === "forest" ? ["sanctuaryOfGrowth"] : ["dwelling2"])]);

    state.players[0].resources.gold = 0;
    rows = buildRows(state, town.id);
    const second = every(rows).find((s) => s.id === "dwelling2")!;
    expect(second.state).toBe("resources");
    expect(second.short).toEqual(["gold"]);
    expect(rows.ready).not.toContain("dwelling2");

    town.builtToday = true;
    rows = buildRows(state, town.id);
    expect(stateOf(rows, "dwelling2")).toBe("today");
    expect(stateOf(rows, "dwelling7")).toBe("today");
    expect(stateOf(rows, "dwelling1")).toBe("built");
    expect(rows.ready).toEqual([]);
  });

  it("a full town has everything built and nothing to build", () => {
    const rows = set(faction, all());
    expect(new Set(every(rows).map((s) => s.state))).toEqual(new Set(["built"]));
    expect(rows.ready).toEqual([]);
  });

  it("marks the upgrade own stacks wait for, built or not", () => {
    const creature = FACTIONS[faction].creatures[2].base;
    const waiting = (built: string[]) => {
      set(faction, built);
      // Two stacks of level 10 or more and one that is not there yet.
      town.garrison = [{ creature, count: 9, exp: 30 }, { creature, count: 4, exp: 35 }, { creature, count: 2 }];
      return buildRows(state, town.id).creatures.map((r) => r.stages.map((s) => s.waiting));
    };
    const expected = [1, 2, 3, 4, 5, 6, 7].map((n) => (n === 2 ? [0, 2, 0, 0] : [0, 0, 0, 0]));
    expect(waiting(["villageHall"])).toEqual(expected);
    expect(waiting(all())).toEqual(expected);
  });
});

describe("«Война земель»", () => {
  it("says the phase where a building could be ordered, and the week for the one building of a turn", () => {
    const lands = newLandsGame({
      players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalHolt" }, { color: "red", faction: "forest", isHuman: false, heroDefId: "forestHunterThorn" }],
      difficulty: 1,
      goal: "crownLands",
      seed: 4,
      cheats: true,
    });
    const own = lands.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0)!;
    Object.assign(lands.players[0].resources, RICH);
    const before = buildRows(lands, own.id);
    expect(before.ready.length).toBeGreaterThan(0);
    lands.lands!.phase = "campaign";
    const after = buildRows(lands, own.id);
    expect(after.ready).toEqual([]);
    expect(every(after).map((s) => s.state)).toEqual(every(before).map((s) => (s.state === "available" ? "phase" : s.state)));
    expect(stateWord(lands, "phase")).toBe("не в этой фазе");
    expect(stateWord(lands, "today")).toBe("на этой неделе уже строили");
  });
});

describe("the states and their words", () => {
  const EXPECTED: [BuildCheck, StepState, string][] = [
    ["ok", "available", "можно построить"],
    ["built", "built", "построено"],
    ["resources", "resources", "не хватает ресурсов"],
    ["requirements", "requirements", "не выполнены требования"],
    ["capitolTaken", "requirements", "не выполнены требования"],
    ["builtToday", "today", "сегодня уже строили"],
  ];

  it.each(EXPECTED)("%s is %s, «%s»", (check, expected, word) => {
    expect(stepState(check)).toBe(expected);
    expect(stateWord(state, stepState(check))).toBe(word);
  });

  it("a phase that takes no order changes only what could be built", () => {
    for (const [check, expected] of EXPECTED) expect(stepState(check, true)).toBe(expected === "available" ? "phase" : expected);
    expect(t.town.grid.states.phase).toBe("не в этой фазе");
  });
});
