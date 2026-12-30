// The growth of the computer player's stacks in the regions mode, where a turn is a week: decision by decision through aiStep.
// docs/mechanics/adventure-ai.md#growth-of-stacks. The open map is in src/game/ai/growth.test.ts.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import { aiStep, chooseAction, createWorld, dispatch, regionOfHero, stackLevel, type ArmySlot, type Command, type GameState, type Hero, type Resources, type TownObject, type World } from "../game";
import { addRegionHero, openLands, regionTown } from "./testing";

const AI = 1;
const NOTHING: Resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
const BASE = ["villageHall", "fort", "dwelling1"];
const UPGRADED = [...BASE, "dwelling1Upgrade1"];
const slingers = (count: number, exp = 30): ArmySlot => ({ creature: "slinger", count, exp });
/** Neutral and advanced stacks that leave no free place. */
const FILLED: ArmySlot[] = ["militia", "tusker", "poisonSwarm", "rogueBear", "bristleback", "royalSwarm"].map((creature) => ({ creature, count: 1 }));

let world: World;
let state: GameState;
/** The computer's regions: `home` with its hero at the gates and `upper`; both towns are the Order's and have built nothing but a hall. */
let home: TownObject;
let upper: TownObject;
let hero: Hero;

beforeEach(() => {
  world = createWorld(openLands());
  state = world.state;
  state.currentPlayer = AI;
  home = regionTown(state, 3, 2);
  upper = regionTown(state, 3, 1);
  hero = state.heroes.find((h) => h.owner === AI)!;
  for (const o of state.objects) {
    if (o.kind !== "town") continue;
    o.available = o.available.map(() => 0);
    // Nobody is worth an attack.
    o.garrison = o.owner === AI ? [] : [{ creature: "paladin", count: 500 }];
  }
  for (const town of [home, upper]) {
    town.faction = "order";
    town.built = ["villageHall"];
    town.builtToday = true;
  }
  for (const player of state.players) {
    player.resources = { ...NOTHING };
    player.errands = player.errands.map(() => null);
  }
});

/** The computer's commands to the end of its turn. */
function turn(): Command[] {
  const commands: Command[] = [];
  for (let i = 0; i < 300; i++) {
    const s = aiStep(world, AI)!;
    expect(s.result.ok, JSON.stringify(s.command)).toBe(true);
    commands.push(s.command);
    if (s.stop === "endTurn" || s.stop === "gameOver") return commands;
    for (let k = 0; k < 5000 && state.battle; k++) expect(dispatch(world, { type: "battleAction", action: chooseAction(state, state.battle) }).ok).toBe(true);
  }
  throw new Error("the turn does not end");
}

describe("the growth of stacks with a turn of a week", () => {
  it("a hero goes to the own region whose upgrade stands and advances its stack there", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10)];
    home.garrison = [{ creature: "crossbowman", count: 5 }];
    const commands = turn();
    expect(commands.filter((c) => c.type === "advanceStack")).toEqual([{ type: "advanceStack", townId: upper.id, ref: { kind: "hero", heroId: hero.id }, slot: 0, to: "hurler" }]);
    expect(hero.army).toContainEqual({ creature: "hurler", count: 10, exp: 30 });
    // While it was away the crossbowmen held the home.
    const gone = commands.findIndex((c) => c.type === "moveHeroToRegion");
    expect(commands[gone]).toMatchObject({ regionId: upper.id });
    expect(commands.slice(0, gone).some((c) => c.type === "moveStack")).toBe(false);
  });

  it("it does not leave a region with nobody in it", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10)];
    const commands = turn();
    expect(commands.filter((c) => c.type === "moveHeroToRegion" || c.type === "advanceStack")).toEqual([]);
    expect(hero.army).toEqual([slingers(10)]);
  });

  it("with another stack it leaves that one as the garrison, goes, and fetches it again", () => {
    upper.built = [...UPGRADED];
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(10), { creature: "crossbowman", count: 9 }, { creature: "militia", count: 4 }];
    const commands = turn();
    expect(commands.slice(0, 3)).toMatchObject([
      { type: "moveStack", from: { kind: "hero", heroId: hero.id }, fromSlot: 2, to: { kind: "garrison", townId: home.id } },
      { type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id },
      { type: "advanceStack", townId: upper.id, to: "hurler" },
    ]);
    expect(hero.army.map((s) => s.creature).sort()).toEqual(["crossbowman", "hurler", "militia"]);
  });

  describe("when another own region has the upgrade", () => {
    let third: TownObject;
    beforeEach(() => {
      third = regionTown(state, 2, 2);
      Object.assign(third, { owner: AI, faction: "order", built: [...UPGRADED], garrison: [], builtToday: true });
      addRegionHero(state, third, "visiting");
      // The hero stands on the border above, where nothing else calls it away; the home could order the upgrade.
      home.built = [...BASE, "tavern", "blacksmith", "marketplace", "mageGuild1", "knightsCourt", "drillYard", "dwelling2", "dwelling3", "dwelling4", "dwelling5", "dwelling6"];
      home.builtToday = false;
      home.visitingHeroId = null;
      upper.visitingHeroId = hero.id;
      Object.assign(hero, { x: upper.x, y: upper.y, army: [slingers(3)] });
      // The region it leaves keeps a garrison that finds no place with the hero.
      hero.army.push(...FILLED);
      upper.garrison = [{ creature: "crossbowman", count: 5 }];
      state.players[AI].resources = { ...NOTHING, gold: 2200, wood: 5 };
    });

    it("it goes there while there is a place: no second one is built", () => {
      expect(aiStep(world, AI)!.command).toEqual({ type: "moveHeroToRegion", heroId: hero.id, regionId: third.id });
    });

    it("it goes to a region that can build one when that region is full", () => {
      addRegionHero(state, third, "garrison");
      expect(turn().filter((c) => c.type !== "beginCampaign").slice(0, 3)).toMatchObject([
        { type: "moveHeroToRegion", heroId: hero.id, regionId: home.id },
        { type: "build", townId: home.id, building: "dwelling1Upgrade1" },
        { type: "advanceStack", townId: home.id },
      ]);
    });
  });

  it("it does not leave a region beside which a stronger rival stands", () => {
    for (const [count, goes] of [[1, true], [400, false]] as const) {
      upper.built = [...UPGRADED];
      state.players[AI].resources.gold = 5000;
      hero.army = [slingers(10), ...FILLED];
      home.garrison = [{ creature: "crossbowman", count: 30 }];
      // The region left of the home becomes the human's, with a hero in it.
      const beside = regionTown(state, 2, 2);
      beside.owner = 0;
      if (state.heroes.every((h) => regionOfHero(state, h.id)?.id !== beside.id)) addRegionHero(state, beside, "visiting");
      state.heroes.find((h) => regionOfHero(state, h.id)?.id === beside.id)!.army = [{ creature: "crossbowman", count }];
      const first = aiStep(createWorld(structuredClone(state)), AI)!.command;
      expect(JSON.stringify(first).includes(String(upper.id)), `${count} crossbowmen`).toBe(goes);
    }
  });

  it("recruits go into no close stack: they are led out of the garrison beside it", () => {
    home.built = [...BASE];
    home.available[0] = 10;
    state.players[AI].resources.gold = 5000;
    hero.army = [slingers(5, 20)];
    turn();
    expect(hero.army).toEqual([slingers(5, 20), { creature: "slinger", count: 10 }]);
  });

  it("a hero does not go inside to a garrison that would join its close stack, except to defend the region", () => {
    // The hero at the gates of the upper region has no place for the recruits there.
    addRegionHero(state, upper, "visiting").army = [{ creature: "spearman", count: 1 }, ...FILLED];
    hero.army = [slingers(5, 20), { creature: "crossbowman", count: 60 }];
    upper.garrison = [{ creature: "slinger", count: 10 }];
    turn();
    expect(hero.army).toContainEqual(slingers(5, 20));
    // Under threat the region comes before the experience.
    const beside = regionTown(state, 2, 1);
    beside.owner = 0;
    addRegionHero(state, beside, "visiting").army = [{ creature: "crossbowman", count: 40 }];
    state.currentPlayer = AI;
    state.lands!.phase = "gathering";
    expect(aiStep(createWorld(state), AI)!.command).toEqual({ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id });
  });

  it("an upgrade waits for a new dwelling that the income of the coming turn pays", () => {
    // 4000 beside the reserve and seven days of 1000 pay the 10 000 of the seventh dwelling, three days would not.
    const built = [...BASE, "tavern", "townHall", "dwelling2", "blacksmith", "dwelling4", "dwelling3", "mageGuild1", "dwelling5", "dwelling6"];
    const ordered = (ore: number) => {
      home.built = [...built];
      home.builtToday = false;
      state.players[AI].resources = { ...NOTHING, gold: 5000, wood: 10, ore };
      hero.army = [slingers(5, 20)];
      const { command } = aiStep(createWorld(structuredClone(state)), AI)!;
      return command.type === "build" ? command.building : null;
    };
    expect(ordered(10)).not.toBe("dwelling1Upgrade1");
    // Without the ore the dwelling is out of sight.
    expect(ordered(0)).toBe("dwelling1Upgrade1");
  });

  it("an advanced stack is replenished by two levels a turn, the garrison's go to the hero", () => {
    home.built = [...UPGRADED];
    home.available[0] = 100;
    state.players[AI].resources.gold = 60_000;
    hero.army = [{ creature: "hurler", count: 20, exp: 60 }];
    home.garrison = [{ creature: "spearman", count: 3 }];
    const commands = turn();
    expect(commands.filter((c) => c.type === "replenishStack")).toHaveLength(1);
    expect(hero.army[0].count).toBeGreaterThan(20);
    expect(stackLevel(hero.army[0].exp)).toBe(stackLevel(60) - 2);
    expect(hero.army.some((s) => s.creature === "spearman" && s.count === 3)).toBe(true);
  });
});
