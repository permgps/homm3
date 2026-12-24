// A new game of regions: its map of towns, the players' starts, the session, the income of a region, refused setups.
// Oracle: docs/mechanics/war-of-lands.md#what-we-adopt; the expected values are written out here.
import { describe, expect, it } from "vitest";
import { regionOf, type GameState, type Resources, type TerrainId, type TownObject } from "../core";
import { FACTIONS, FACTION_SPELL_WEIGHTS, GENERATED_TOWN_NAMES, HEROES } from "../content";
import { startNewDay } from "../adventure";
import { newGame } from "../session";
import { TEST_FACTION, installTestFaction, misplacedHeroes } from "../testing";
import { generateRegions, newLandsGame, type LandsSetup } from "./index";

const setup = (extra: Partial<LandsSetup> = {}): LandsSetup => ({
  players: [
    { color: "blue", faction: "order", isHuman: true },
    { color: "red", faction: "forest", isHuman: false },
  ],
  difficulty: 1,
  goal: "lastRuler",
  seed: 5,
  cheats: false,
  ...extra,
});
const townsOf = (state: GameState) => state.objects.filter((o): o is TownObject => o.kind === "town");
const terrainOf = (state: GameState, town: TownObject) => regionOf(state, town.id)!.terrain;

/** The starting resources of difficulty 1: docs/mechanics/difficulty.md#content-tables. */
const HUMAN: Resources = { gold: 20000, wood: 20, ore: 20, crystal: 10, gems: 10, sulfur: 10, mercury: 10 };
const COMPUTER: Resources = { gold: 7500, wood: 10, ore: 10, crystal: 4, gems: 4, sulfur: 4, mercury: 4 };
/** What a region with a village hall gives in a turn: 7 × 500 gold and the share of its terrain. */
const TURN_INCOME: [TerrainId, Partial<Resources>][] = [
  ["grass", { gold: 3500, wood: 4 }],
  ["dirt", { gold: 3500, ore: 4 }],
  ["rough", { gold: 3500, ore: 2, gems: 2 }],
  ["swamp", { gold: 3500, wood: 2, mercury: 2 }],
  ["snow", { gold: 3500, crystal: 3 }],
  ["sand", { gold: 3500, sulfur: 3 }],
];
/** The buildings of a town by its fortification. */
const BUILT = [
  ["villageHall", "tavern", "dwelling1"],
  ["villageHall", "tavern", "dwelling1", "fort"],
  ["villageHall", "tavern", "dwelling1", "fort", "citadel"],
  ["villageHall", "tavern", "dwelling1", "fort", "citadel", "castle"],
];

describe("newLandsGame", () => {
  it("makes twelve towns of the regions' plan, each with its own name of ours, and nothing else on the map", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = newLandsGame(setup({ seed }));
      const plans = generateRegions(seed, ["order", "forest"]);
      const towns = townsOf(state);
      expect(towns).toHaveLength(12);
      expect(state.objects).toHaveLength(12);
      expect(new Set(towns.map((t) => t.name)).size).toBe(12);
      for (const t of towns) expect(GENERATED_TOWN_NAMES).toContain(t.name);
      state.lands!.regions.forEach((region, i) => {
        const plan = plans[i];
        const town = towns.find((t) => t.id === region.townId)!;
        expect(region).toMatchObject({ terrain: plan.terrain, cell: plan.cell, outline: plan.outline });
        expect(region.neighbours).toEqual(plan.neighbours.map((n) => state.lands!.regions[n].townId));
        expect([town.owner, town.faction, town.garrison]).toEqual([plan.start, plan.faction, plan.garrison]);
        expect([...town.built].sort()).toEqual([...BUILT[plan.fortification]].sort());
        expect(state.map.tiles[town.y * state.map.width + town.x].terrain).toBe(plan.terrain);
      });
    }
  });

  it("opens with the gathering of turn 1, the first seat to move, no attack made", () => {
    const state = newLandsGame(setup());
    expect(state.lands).toMatchObject({ phase: "gathering", turn: 1, attacked: [] });
    expect([state.day, state.currentPlayer, state.session.turnOrder, state.battle, state.commandCount]).toEqual([0, 0, [0, 1], null, 0]);
    expect(state.session).toMatchObject({ difficulty: 1, phase: "playing", winner: null, outcome: null, challenge: { id: "lastRuler", dayLimit: null, daysHeld: 0, hunts: [] } });
    expect(newLandsGame(setup({ goal: "crownLands" })).session.challenge.id).toBe("crownLands");
    expect([state.cheats, newLandsGame(setup({ cheats: true })).cheats]).toEqual([false, true]);
  });

  it("a game without a human has the goal of the last ruler, whatever was chosen", () => {
    const players = setup().players.map((p) => ({ ...p, isHuman: false })) as LandsSetup["players"];
    expect(newLandsGame(setup({ players, goal: "crownLands" })).session.challenge.id).toBe("lastRuler");
  });

  it("gives each player two regions, its resources, a hero with the ordinary army in the grass one, a tavern and a board", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const state = newLandsGame(setup({ seed }));
      expect(state.players.map((p) => p.resources)).toEqual([HUMAN, COMPUTER]);
      expect(state.heroes).toHaveLength(2);
      for (const player of state.players) {
        const own = townsOf(state).filter((t) => t.owner === player.id);
        expect(own.map((t) => terrainOf(state, t)).sort()).toEqual(["dirt", "grass"]);
        const grass = own.find((t) => terrainOf(state, t) === "grass")!;
        const hero = state.heroes.find((h) => h.owner === player.id)!;
        expect(HEROES[hero.defId].faction).toBe(player.faction);
        expect([grass.visitingHeroId, hero.x, hero.y]).toEqual([hero.id, grass.x, grass.y]);
        // The first row of the definition's army always comes, the others by chance (docs/mechanics/tavern.md).
        const [first] = HEROES[hero.defId].startingArmy;
        expect(hero.army[0].creature).toBe(first.creature);
        expect(hero.army[0].count >= first.min && hero.army[0].count <= first.max).toBe(true);
        expect(player.tavern.filter(Boolean)).toHaveLength(2);
        expect(player.errands).toHaveLength(3);
      }
      expect(misplacedHeroes(state)).toEqual([]);
    }
  });

  it("gives the starting resources of every difficulty, the human's falling and the computer's rising", () => {
    // Gold, wood and one of the rare resources (docs/mechanics/difficulty.md#how-the-reference-game-does-it).
    const rows = [
      [[30000, 30, 15], [5000, 5, 2]],
      [[20000, 20, 10], [7500, 10, 4]],
      [[15000, 15, 7], [10000, 15, 7]],
      [[10000, 10, 4], [10000, 15, 7]],
      [[0, 0, 0], [10000, 15, 7]],
    ];
    rows.forEach((row, difficulty) => {
      const state = newLandsGame(setup({ difficulty: difficulty as LandsSetup["difficulty"] }));
      expect(state.players.map(({ resources }) => [resources.gold, resources.wood, resources.gems]), `${difficulty}`).toEqual(row);
      expect(state.session.difficulty).toBe(difficulty);
    });
  });

  it("starts with the heroes the seats name", () => {
    const [a, b] = ["order", "forest"].map((faction) => Object.keys(HEROES).filter((id) => HEROES[id].faction === faction)[1]);
    const state = newLandsGame(setup({ players: [{ color: "green", faction: "order", isHuman: false, heroDefId: a }, { color: "red", faction: "forest", isHuman: true, heroDefId: b }] }));
    expect(state.heroes.map((h) => h.defId)).toEqual([a, b]);
    expect(state.players.map((p) => p.isHuman)).toEqual([false, true]);
  });

  it("pays each terrain's income of a turn: seven days of the town and the share of the mines", () => {
    for (const [terrain, income] of TURN_INCOME) {
      const state = newLandsGame(setup());
      const [town, ...others] = townsOf(state).filter((t) => t.owner === null);
      for (const t of townsOf(state)) t.owner = null;
      expect(others.length).toBe(7);
      town.owner = 0;
      regionOf(state, town.id)!.terrain = terrain;
      state.heroes = [];
      startNewDay(state, 7);
      const got = Object.fromEntries((Object.keys(HUMAN) as (keyof Resources)[]).map((r) => [r, state.players[0].resources[r] - HUMAN[r]]).filter(([, n]) => n !== 0));
      expect(got, terrain).toEqual(income);
    }
  });

  it("the same setup gives the same state, another seed another one; the ordinary game has no regions", () => {
    expect(JSON.stringify(newLandsGame(setup()))).toBe(JSON.stringify(newLandsGame(setup())));
    expect(JSON.stringify(newLandsGame(setup()))).not.toBe(JSON.stringify(newLandsGame(setup({ seed: 6 }))));
    expect(newGame({ size: "S", players: setup().players, difficulty: 1, seed: 5, cheats: false }).lands).toBeNull();
  });

  it("fills the shelves of a guild a faction starts with, as an ordinary game does", () => {
    // No faction of the game starts with one: a faction of the test does, with two levels and the spells of the order.
    const remove = installTestFaction();
    FACTION_SPELL_WEIGHTS[TEST_FACTION] = FACTION_SPELL_WEIGHTS.order;
    FACTIONS[TEST_FACTION].startingBuildings.push("mageGuild1", "mageGuild2");
    try {
      const shelves = Array.from({ length: 10 }, (_, seed) => townsOf(newLandsGame(setup({ seed })))).flat().filter((t) => t.faction === TEST_FACTION).map((t) => t.guild);
      expect(shelves.length).toBeGreaterThan(5);
      // Five spells of the first level, four of the second (docs/mechanics/mage-guild.md#formula).
      for (const guild of shelves) expect(guild.map((level) => new Set(level).size)).toEqual([5, 4]);
    } finally {
      delete FACTION_SPELL_WEIGHTS[TEST_FACTION];
      remove();
    }
  });

  it("refuses a setup that makes no game of regions", () => {
    const [blue, red] = setup().players;
    const bad: [Partial<LandsSetup>, RegExp][] = [
      [{ players: [blue] as unknown as LandsSetup["players"] }, /2 players/],
      [{ players: [blue, red, { ...red, color: "green" }] as unknown as LandsSetup["players"] }, /2 players/],
      [{ players: [blue, { ...red, isHuman: true }] }, /human/],
      [{ players: [blue, { ...red, color: "blue" }] }, /used twice/],
      [{ players: [blue, { ...red, faction: "nobody" }] }, /unknown faction/],
      [{ goal: "treasury" as LandsSetup["goal"] }, /goal/],
      [{ goal: "nothing" as LandsSetup["goal"] }, /goal/],
      [{ difficulty: 9 as LandsSetup["difficulty"] }, /difficulty/],
    ];
    for (const [change, message] of bad) expect(() => newLandsGame(setup(change)), JSON.stringify(change)).toThrow(message);
  });
});
