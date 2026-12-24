// The computer player of the regions mode, decision by decision through aiStep: a test for every line of
// docs/mechanics/war-of-lands.md#what-we-adopt («The computer player»). The strengths are those of armyStrength, the rule's own estimate.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  HEROES,
  TOWN_BUILDINGS,
  aiStep,
  armyStrength,
  chooseAction,
  createHero,
  createWorld,
  dispatch,
  nextAiCommand,
  newLandsGame,
  regionOf,
  regionView,
  type AiStep,
  type ArmySlot,
  type Command,
  type GameState,
  type Hero,
  type LandsSetup,
  type Resources,
  type TownObject,
  type World,
} from "../game";
import { FOREST_HEROES, ORDER_HEROES, addRegionHero, holdHero, landsSetup, misplacedHeroes, openLands, regionTown } from "./testing";

const ME = 0;
const AI = 1;
const NOTHING: Resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };

let world: World;
let state: GameState;
/** The computer's regions: (3, 2) of grass with its hero at the gates and (3, 1) of dirt. */
let home: TownObject;
let upper: TownObject;
let hero: Hero;

const at = (column: number, row: number) => regionTown(state, column, row);
const militia = (count: number): ArmySlot[] => (count > 0 ? [{ creature: "militia", count }] : []);

/** The computer's turn; nothing to build, to hire or to take on, no garrison anywhere but five hundred paladins in every neutral region. */
function open(extra: Partial<LandsSetup> = {}): void {
  world = createWorld(openLands(extra));
  state = world.state;
  state.currentPlayer = AI;
  home = at(3, 2);
  upper = at(3, 1);
  hero = state.heroes.find((h) => h.owner === AI)!;
  hero.army = militia(100);
  for (const o of state.objects) {
    if (o.kind !== "town") continue;
    o.available = o.available.map(() => 0);
    o.garrison = o.owner === null ? [{ creature: "paladin", count: 500 }] : [];
  }
  for (const player of state.players) {
    player.resources = { ...NOTHING };
    player.errands = player.errands.map(() => null);
  }
}
beforeEach(() => open());

const own = () => armyStrength(state, hero.army, hero.id);
const step = (): AiStep => {
  const s = aiStep(world, AI);
  expect(s, "a step").not.toBeNull();
  expect(s!.result.ok, JSON.stringify(s!.command)).toBe(true);
  return s!;
};
/** The computer's commands to the end of its turn; a battle against the human is played by the battle AI. */
function turn(player = AI): Command[] {
  const commands: Command[] = [];
  for (let i = 0; i < 500; i++) {
    const s = aiStep(world, player)!;
    expect(s.result.ok, JSON.stringify(s.command)).toBe(true);
    commands.push(s.command);
    if (s.stop === "endTurn" || s.stop === "gameOver") return commands;
    for (let k = 0; k < 5000 && state.battle; k++) expect(dispatch(world, { type: "battleAction", action: chooseAction(state, state.battle) }).ok).toBe(true);
  }
  throw new Error("the turn does not end");
}
/** What it attacks first this turn, or null. */
const target = (): number | null => {
  const cmd = turn().find((c) => c.type === "attackRegion");
  return cmd?.type === "attackRegion" ? cmd.regionId : null;
};
/** A full board of errands. */
const offers = () => newLandsGame(landsSetup({ seed: 5 })).players[AI].errands;
const spare = (ids: string[]) => ids.find((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id)))!;

describe("the order of a turn", () => {
  it("the gathering first, then beginCampaign once, then attacks by hand, then the end", () => {
    at(2, 2).garrison = militia(1);
    state.players[AI].resources = { gold: 20_000, wood: 20, ore: 20, crystal: 10, gems: 10, sulfur: 10, mercury: 10 };
    home.available[0] = 14;
    const types = turn().map((c) => c.type);
    const campaign = types.indexOf("beginCampaign");
    expect(types.filter((type) => type === "beginCampaign")).toHaveLength(1);
    expect(types.slice(0, campaign)).toEqual(expect.arrayContaining(["build", "recruit"]));
    expect(types.slice(campaign + 1, -1)).toEqual(["attackRegion"]);
    expect(types.at(-1)).toBe("endTurn");
  });

  it("with nothing to do it still goes through both phases", () => {
    expect(turn()).toEqual([{ type: "beginCampaign" }, { type: "endTurn" }]);
  });

  it("builds on every turn, though the difficulty orders a building on every second day only", () => {
    for (const day of [0, 7, 14, 21]) {
      open();
      state.day = day;
      state.players[AI].resources = { gold: 20_000, wood: 20, ore: 20, crystal: 10, gems: 10, sulfur: 10, mercury: 10 };
      const built = turn().flatMap((c) => (c.type === "build" ? [c.townId] : []));
      expect(built.sort(), `day ${day}`).toEqual([home.id, upper.id].sort());
    }
  });

  it("draws nothing from the state: the next command changes neither the state nor its random numbers", () => {
    for (let seed = 1; seed <= 3; seed++) {
      const fresh = createWorld(newLandsGame(landsSetup({ seed })));
      fresh.state.currentPlayer = AI;
      const before = JSON.stringify(fresh.state);
      const first = nextAiCommand(fresh, AI);
      expect(first).not.toBeNull();
      expect(nextAiCommand(fresh, AI)).toEqual(first);
      expect(JSON.stringify(fresh.state)).toBe(before);
    }
  });
});

describe("the attack", () => {
  /** The most militia that the hero may attack: its strength is at least one and a half times theirs. */
  const limit = () => Math.floor(own() / 1.5 / 85);

  it("at one and a half times the defenders' strength, not below", () => {
    const most = limit();
    expect(own()).toBeGreaterThanOrEqual(1.5 * armyStrength(state, militia(most), null));
    expect(own()).toBeLessThan(1.5 * armyStrength(state, militia(most + 1), null));
    at(2, 2).garrison = militia(most);
    expect(target()).toBe(at(2, 2).id);
    open();
    at(2, 2).garrison = militia(most + 1);
    expect(target()).toBeNull();
  });

  it("the walls are not counted", () => {
    at(2, 2).garrison = militia(limit());
    at(2, 2).built = ["villageHall", "fort", "citadel", "castle"];
    expect(target()).toBe(at(2, 2).id);
  });

  it("the defenders are the garrison and every hero there, each army without its hero's skills", () => {
    const most = limit();
    const prepare = (last: number) => {
      open();
      at(2, 2).owner = ME;
      addRegionHero(state, at(2, 2), "garrison", { army: militia(10) });
      const outside = addRegionHero(state, at(2, 2), "visiting", { army: militia(last) });
      outside.primary = { ...outside.primary, attack: 40, defense: 40 };
      return turn().some((c) => c.type === "attackRegion" && c.regionId === at(2, 2).id);
    };
    expect(prepare(most - 10)).toBe(true);
    expect(prepare(most - 9)).toBe(false);
  });

  it("always by hand, so that the human defends its region itself; its turn goes on after the battle", () => {
    at(2, 2).owner = ME;
    at(2, 2).garrison = militia(5);
    let s = step();
    while (s.command.type !== "attackRegion") s = step();
    expect(s).toMatchObject({ command: { type: "attackRegion", heroId: hero.id, regionId: at(2, 2).id, quick: false }, stop: "humanBattle" });
    expect(state.battle).not.toBeNull();
    expect(aiStep(world, AI)).toBeNull();
    for (let k = 0; k < 5000 && state.battle; k++) dispatch(world, { type: "battleAction", action: chooseAction(state, state.battle) });
    expect(at(2, 2).owner).toBe(AI);
    expect(turn().at(-1)).toEqual({ type: "endTurn" });
  });

  it("each hero once a turn", () => {
    for (const [c, r] of [[2, 2], [2, 1], [3, 0], [1, 2], [1, 1]]) at(c, r).garrison = militia(1);
    const attacks = turn().filter((c) => c.type === "attackRegion");
    expect(attacks).toHaveLength(1);
  });
});

describe("the player's second hero", () => {
  /** The hero of the greater id, at the gates of (3, 1). */
  const secondOf = (count: number): Hero => {
    const second = addRegionHero(state, upper, "visiting", { army: militia(count) });
    expect(second.id).toBeGreaterThan(hero.id);
    return second;
  };

  it("the second hero of the computer player attacks when the first has no target", () => {
    const second = secondOf(100);
    // One militia is too weak for five; (2, 1) lies beside (3, 1) alone.
    hero.army = militia(1);
    at(2, 1).garrison = militia(5);
    state.lands!.phase = "campaign";
    expect(turn()).toEqual([{ type: "attackRegion", heroId: second.id, regionId: at(2, 1).id, quick: false }, { type: "endTurn" }]);
  });

  it("the second hero attacks after the first has, in the same turn", () => {
    const second = secondOf(100);
    at(2, 1).garrison = militia(5);
    at(2, 2).garrison = militia(5);
    state.lands!.phase = "campaign";
    expect(turn()).toEqual([
      { type: "attackRegion", heroId: hero.id, regionId: at(2, 2).id, quick: false },
      { type: "attackRegion", heroId: second.id, regionId: at(2, 1).id, quick: false },
      { type: "endTurn" },
    ]);
  });

  it("the second hero of the computer player goes to the border when the first has nothing to do there", () => {
    for (const town of [at(2, 1), at(2, 2)]) Object.assign(town, { owner: AI, garrison: [] });
    // The first stands at the border in (2, 2); the second in (3, 2), whose neighbours are all its player's.
    const second = addRegionHero(state, home, "visiting", { army: militia(100) });
    at(2, 2).visitingHeroId = hero.id;
    Object.assign(hero, { x: at(2, 2).x, y: at(2, 2).y });
    // (3, 1) and (2, 2) are borders one road away: the smaller id of two as near.
    const [nearest] = [upper.id, at(2, 2).id].sort((a, b) => a - b);
    expect(turn()).toEqual([{ type: "moveHeroToRegion", heroId: second.id, regionId: nearest }, { type: "beginCampaign" }, { type: "endTurn" }]);
  });
});

describe("a second region, a second hero or a tie in the gathering", () => {
  const moves = () => turn().filter((c) => c.type === "moveHeroToRegion");
  /** The human's region (3, 0), too strong to attack, with heroes of these militia: the first at the gates, the second inside. */
  function enemies(...counts: number[]): void {
    at(3, 0).owner = ME;
    at(3, 0).garrison = [{ creature: "paladin", count: 500 }];
    counts.forEach((count, i) => addRegionHero(state, at(3, 0), i === 0 ? "visiting" : "garrison", { army: militia(count) }));
  }

  it("a hero that has to stay does not keep the next one from the border", () => {
    // The first holds (3, 2) against sixty militia in (2, 2); the second stands in (3, 1), in the middle of its player's land.
    for (const town of [at(3, 0), at(2, 1)]) Object.assign(town, { owner: AI, garrison: [] });
    at(2, 1).garrison = militia(60);
    at(2, 2).owner = ME;
    at(2, 2).garrison = [{ creature: "paladin", count: 500 }];
    addRegionHero(state, at(2, 2), "visiting", { army: militia(60) });
    hero.army = militia(80);
    const second = addRegionHero(state, upper, "visiting", { army: militia(5) });
    expect(moves()).toEqual([{ type: "moveHeroToRegion", heroId: second.id, regionId: at(3, 0).id }]);
  });

  it("a region under threat that no hero can reach does not keep one from the next", () => {
    // (2, 0) is cut off from the other two; the enemy stands beside it and beside (3, 1).
    at(2, 0).owner = AI;
    for (const town of [at(2, 0), upper]) town.garrison = militia(10);
    enemies(15);
    expect(at(2, 0).id).toBeLessThan(upper.id);
    expect(moves()).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id }]);
  });

  it("the second own region under threat gets the hero, though the first is not", () => {
    home.visitingHeroId = null;
    upper.visitingHeroId = hero.id;
    Object.assign(hero, { x: upper.x, y: upper.y });
    home.garrison = militia(10);
    at(2, 2).owner = ME;
    at(2, 2).garrison = [{ creature: "paladin", count: 500 }];
    addRegionHero(state, at(2, 2), "visiting", { army: militia(15) });
    expect(moves()).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: home.id }]);
  });

  it("when the strongest hero has to stay, the next one goes to the region under threat", () => {
    enemies(15);
    upper.garrison = militia(10);
    at(2, 2).owner = ME;
    at(2, 2).garrison = [{ creature: "paladin", count: 500 }];
    addRegionHero(state, at(2, 2), "visiting", { army: militia(90) });
    // Without the first, fifty militia would stand against ninety; without the second, two hundred.
    hero.army = militia(200);
    const second = addRegionHero(state, home, "garrison", { army: militia(50) });
    expect(moves()).toEqual([{ type: "moveHeroToRegion", heroId: second.id, regionId: upper.id }]);
  });

  it("of two heroes as strong the smaller id goes", () => {
    enemies(15);
    upper.garrison = militia(10);
    const second = addRegionHero(state, home, "garrison", { army: militia(100) });
    Object.assign(second, { primary: { ...hero.primary }, skills: structuredClone(hero.skills), defId: hero.defId });
    expect(armyStrength(state, second.army, second.id)).toBe(own());
    expect(moves()[0]).toEqual({ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id });
  });

  it("the second hero of a region threatens, too; the two are not added up", () => {
    // Fifteen militia of its own: too few to attack the two.
    hero.army = militia(15);
    enemies(5, 15);
    upper.garrison = militia(10);
    expect(moves()).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id }]);
    open();
    hero.army = militia(15);
    enemies(8, 8);
    upper.garrison = militia(10);
    expect(moves()).toEqual([]);
  });

  it("a garrison is fetched from the second own region as well, by the strongest hero", () => {
    // The first own region by id, (3, 1), has none; the hero stands there.
    const boars = [{ creature: "boar", count: 12 }];
    home.visitingHeroId = null;
    upper.visitingHeroId = hero.id;
    Object.assign(hero, { x: upper.x, y: upper.y });
    home.garrison = structuredClone(boars);
    turn();
    expect([home.garrison, hero.army]).toEqual([[], [...militia(100), ...boars]]);

    open();
    at(2, 1).owner = AI;
    at(2, 1).garrison = structuredClone(boars);
    const second = addRegionHero(state, upper, "visiting", { army: militia(200) });
    turn();
    expect([second.army.length, hero.army.length]).toEqual([2, 1]);
  });

  it("the hero inside the second own region is sent on an errand", () => {
    // Nobody stands in (3, 1); in (3, 2) the hero at the gates is the one that has to stay.
    const inside = addRegionHero(state, home, "garrison", { army: militia(5) });
    state.players[AI].errands = offers();
    expect(turn().filter((c) => c.type === "sendOnErrand")).toMatchObject([{ heroId: inside.id, townId: home.id }]);
  });
});

describe("a region whose heroes have no stack", () => {
  beforeEach(() => {
    at(2, 2).owner = ME;
    addRegionHero(state, at(2, 2), "garrison", { army: [] });
    addRegionHero(state, at(2, 2), "visiting", { army: [] });
    at(2, 2).garrison = [];
  });

  /** (2, 2) is worth more than (2, 1), which is left without anybody. */
  function besideEmpty(): void {
    for (const town of [at(2, 1), at(2, 2)]) regionOf(state, town.id)!.terrain = "grass";
    at(2, 1).built = ["villageHall", "tavern"];
    at(2, 1).garrison = [];
    at(2, 2).built = ["villageHall", "tavern", "townHall"];
  }

  it("is chosen by its value beside one with nobody in it", () => {
    besideEmpty();
    expect(target()).toBe(at(2, 2).id);
  });

  it("an army that hides its numbers is no missing army: the region with nobody comes first", () => {
    besideEmpty();
    for (const h of state.heroes.filter((x) => x.owner === ME && x.army.length === 0)) {
      h.army = militia(1);
      h.effects.push({ type: "disguised", value: 2, mode: "add", source: { kind: "spell", id: "disguise" }, duration: { kind: "permanent" } });
    }
    expect(target()).toBe(at(2, 1).id);
  });

  it("one of its two heroes with a strong army makes it a defended one", () => {
    state.heroes.find((h) => h.id === at(2, 2).garrisonHeroId)!.army = militia(90);
    expect(target()).toBeNull();
  });

  it("counts as an empty one: before a richer region of one militia, and taken in that attack", () => {
    at(2, 1).built = ["villageHall", "tavern", "townHall"];
    at(2, 1).garrison = militia(1);
    expect(target()).toBe(at(2, 2).id);
    expect(at(2, 2).owner).toBe(AI);
  });

  it("is no target of a hero that has no stack itself", () => {
    hero.army = [];
    expect(target()).toBeNull();
    expect(at(2, 2).owner).toBe(ME);
  });

  it("one stack in the garrison makes it a defended one", () => {
    at(2, 2).garrison = militia(90);
    expect(target()).toBeNull();
  });
});

describe("the choice among targets", () => {
  /** The two targets beside the hero's region and its own one: one of plain land and one with a town hall. */
  const poor = () => at(2, 2);
  const rich = () => at(2, 1);
  beforeEach(() => {
    for (const town of [poor(), rich()]) {
      town.built = ["villageHall", "tavern"];
      regionOf(state, town.id)!.terrain = "grass";
    }
    rich().built = ["villageHall", "tavern", "townHall"];
    at(3, 0).garrison = [{ creature: "paladin", count: 500 }];
  });

  it("the highest value of its income for the strength that defends it", () => {
    // A turn of the poor one is worth 7 × 500 + 4 × 250 = 4500 gold, of the rich one 7 × 1000 + 1000 = 8000: 16 to 9.
    poor().garrison = militia(9);
    rich().garrison = militia(17);
    expect(target()).toBe(poor().id);
    open();
    for (const town of [poor(), rich()]) regionOf(state, town.id)!.terrain = "grass";
    poor().built = ["villageHall", "tavern"];
    rich().built = ["villageHall", "tavern", "townHall"];
    poor().garrison = militia(9);
    rich().garrison = militia(15);
    expect(target()).toBe(rich().id);
  });

  it("resources count by the errands' table: 3 crystal for 1500, 4 wood for 1000", () => {
    poor().garrison = militia(10);
    rich().garrison = militia(10);
    rich().built = ["villageHall", "tavern"];
    const [low, high] = [poor(), rich()].sort((a, b) => a.id - b.id);
    regionOf(state, high.id)!.terrain = "snow";
    expect(target()).toBe(high.id);
    expect(low.id).toBeLessThan(high.id);
  });

  /** The two targets with a village hall and with a town hall, whichever of the cells has the richer one. */
  function two(rich: TownObject, poor: TownObject): void {
    for (const town of [rich, poor]) regionOf(state, town.id)!.terrain = "grass";
    rich.built = ["villageHall", "tavern", "townHall"];
    poor.built = ["villageHall", "tavern"];
  }

  it("an empty region before every defended one, whatever it is worth", () => {
    for (const [c, r, c2, r2] of [[2, 1, 2, 2], [2, 2, 2, 1]]) {
      open();
      two(at(c, r), at(c2, r2));
      at(c, r).garrison = militia(1);
      at(c2, r2).garrison = [];
      expect(target()).toBe(at(c2, r2).id);
    }
  });

  it("among empty regions the highest value", () => {
    for (const [c, r, c2, r2] of [[2, 1, 2, 2], [2, 2, 2, 1]]) {
      open();
      two(at(c, r), at(c2, r2));
      at(c, r).garrison = [];
      at(c2, r2).garrison = [];
      expect(target()).toBe(at(c, r).id);
    }
  });

  it("the smaller id of two alike, empty or not", () => {
    for (const garrison of [militia(5), []]) {
      open();
      for (const town of [poor(), rich()]) {
        town.built = ["villageHall", "tavern"];
        town.garrison = structuredClone(garrison);
        regionOf(state, town.id)!.terrain = "sand";
      }
      expect(target()).toBe(Math.min(poor().id, rich().id));
    }
  });
});

describe("heroes in border regions", () => {
  it("a hero in the middle of its own land goes to the border before the campaign", () => {
    // Everything around (3, 2) is its own; the borders are (1, 2), (2, 1), (3, 1) …
    for (const [c, r] of [[2, 2], [2, 1]]) at(c, r).owner = AI;
    for (const [c, r] of [[2, 2], [2, 1]]) at(c, r).garrison = [];
    const moves = turn().filter((c) => c.type === "moveHeroToRegion");
    expect(moves.length).toBeGreaterThan(0);
    const stands = state.objects.find((o): o is TownObject => o.kind === "town" && (o.visitingHeroId === hero.id || o.garrisonHeroId === hero.id))!;
    expect(regionOf(state, stands.id)!.neighbours.some((id) => state.objects.some((o) => o.id === id && o.kind === "town" && o.owner !== AI))).toBe(true);
  });

  it("the hero goes to the border from which it can attack its best target", () => {
    at(3, 0).garrison = militia(1);
    // Only (3, 1) borders it.
    const commands = turn().filter((c) => c.type === "moveHeroToRegion" || c.type === "attackRegion");
    expect(commands).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id }, { type: "attackRegion", heroId: hero.id, regionId: at(3, 0).id, quick: false }]);
  });

  it("without a target to the nearest border, not to one farther off with a smaller id", () => {
    for (const [c, r] of [[3, 0], [2, 0], [2, 1], [2, 2]]) Object.assign(at(c, r), { owner: AI, garrison: [] });
    expect(at(2, 0).id).toBeLessThan(at(2, 2).id);
    // From (3, 2) the border runs along the third column: one road to (2, 2), two to (2, 1), three to (2, 0).
    expect(turn().filter((c) => c.type === "moveHeroToRegion")).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: at(2, 2).id }]);
  });

  it("leaves garrisons alone on a difficulty that merges no armies", () => {
    open({ difficulty: 0 });
    upper.garrison = [{ creature: "boar", count: 12 }];
    expect(turn()).toEqual([{ type: "beginCampaign" }, { type: "endTurn" }]);
    expect(upper.garrison).toEqual([{ creature: "boar", count: 12 }]);
  });

  it("collects the garrison of a region no enemy hero stands beside", () => {
    upper.garrison = [{ creature: "boar", count: 12 }];
    turn();
    expect(upper.garrison).toEqual([]);
    expect(hero.army).toContainEqual({ creature: "boar", count: 12 });
  });
});

describe("a region under threat", () => {
  /** An enemy hero of `count` militia at (3, 0), beside the computer's (3, 1) with ten militia; the computer's hero stands at (3, 2). */
  function threat(count: number): Command[] {
    at(3, 0).owner = ME;
    at(3, 0).garrison = [{ creature: "paladin", count: 500 }];
    addRegionHero(state, at(3, 0), "visiting", { army: militia(count) });
    upper.garrison = militia(10);
    return turn().filter((c) => c.type === "moveHeroToRegion");
  }

  it("gets a hero when the seen enemy is at least one and a half times as strong as its defenders", () => {
    expect(threat(15)).toEqual([{ type: "moveHeroToRegion", heroId: hero.id, regionId: upper.id }]);
    expect(upper.visitingHeroId).toBe(hero.id);
    open();
    expect(threat(14)).toEqual([]);
  });

  it("a hero whose own region would then be under threat stays", () => {
    at(2, 2).owner = ME;
    addRegionHero(state, at(2, 2), "visiting", { army: militia(60) });
    at(2, 2).garrison = [{ creature: "paladin", count: 500 }];
    expect(threat(15)).toEqual([]);
  });

  it("a hero whose army shows no numbers threatens nobody", () => {
    at(3, 0).owner = ME;
    at(3, 0).garrison = [{ creature: "paladin", count: 500 }];
    const disguised = addRegionHero(state, at(3, 0), "visiting", { army: militia(300) });
    disguised.effects.push({ type: "disguised", value: 2, mode: "add", source: { kind: "spell", id: "disguise" }, duration: { kind: "permanent" } });
    expect(turn().filter((c) => c.type === "moveHeroToRegion")).toEqual([]);
  });

  it("the strongest free hero goes", () => {
    const strong = addRegionHero(state, home, "garrison", { army: militia(200) });
    const moves = threat(15);
    expect(moves[0]).toEqual({ type: "moveHeroToRegion", heroId: strong.id, regionId: upper.id });
  });

  it("a stronger hero that is seen beside an empty garrison is no reason to leave the garrison without its hero", () => {
    // The hero in the threatened region itself does not leave it for a target elsewhere.
    upper.visitingHeroId = hero.id;
    home.visitingHeroId = null;
    Object.assign(hero, { x: upper.x, y: upper.y });
    at(2, 2).garrison = militia(1);
    expect(threat(120)).toEqual([]);
  });
});

describe("the ordinary steps in the gathering", () => {
  it("an idle hero takes an errand when another one stays", () => {
    const second = addRegionHero(state, upper, "visiting", { army: militia(5) });
    state.players[AI].errands = offers();
    // The one that stays is the only one left on the map: it is not sent after it.
    expect(turn().filter((c) => c.type === "sendOnErrand")).toMatchObject([{ heroId: second.id, townId: upper.id }]);
  });

  it("a hero that has something to attack takes none", () => {
    addRegionHero(state, upper, "visiting", { army: militia(100) });
    state.players[AI].errands = offers();
    at(2, 2).garrison = militia(1);
    expect(turn().filter((c) => c.type === "sendOnErrand")).toEqual([]);
  });

  it("ransoms its own hero of level 4, and takes a captive that may serve", () => {
    state.players[AI].resources.gold = 50_000;
    const lost = holdHero(state, { defId: spare(FOREST_HEROES), owner: AI, town: at(0, 0), level: 4 }).hero;
    state.day = 14;
    // Held where the gates stay free: the ransomed hero comes to those of (2, 1), the first own region by id.
    at(2, 1).owner = AI;
    const held = holdHero(state, { defId: spare(ORDER_HEROES), owner: ME, town: upper, day: 0 }).hero;
    const commands = turn();
    expect(commands).toContainEqual(expect.objectContaining({ type: "ransomHero", heroId: lost.id }));
    expect(commands).toContainEqual({ type: "recruitCaptive", heroId: held.id });
  });

  it("settles a level and a title before anything else, whichever turn they came from", () => {
    // The hero beat the human's attack off in the human's turn: the choice waits until the computer's own turn.
    state.currentPlayer = ME;
    state.lands!.phase = "campaign";
    const mine = state.heroes.find((h) => h.owner === ME)!;
    at(2, 2).owner = ME;
    at(2, 2).garrison = [];
    for (const o of state.objects) if (o.kind === "town" && o.visitingHeroId === mine.id) o.visitingHeroId = null;
    at(2, 2).visitingHeroId = mine.id;
    Object.assign(mine, { x: at(2, 2).x, y: at(2, 2).y, army: militia(60) });
    hero.army = [{ creature: "paladin", count: 60 }];
    hero.level = 4;
    hero.exp = 4500;
    expect(dispatch(world, { type: "attackRegion", heroId: mine.id, regionId: home.id, quick: true }).ok).toBe(true);
    expect(hero.levelUps.length).toBeGreaterThan(0);
    expect(dispatch(world, { type: "endTurn" }).ok).toBe(true);
    const commands = turn();
    const choices = commands.findIndex((c) => c.type !== "chooseLevelUpSkill" && c.type !== "chooseRank");
    expect(commands.slice(0, choices).map((c) => c.type)).toEqual(expect.arrayContaining(["chooseLevelUpSkill", "chooseRank"]));
    expect(commands.at(-1)).toEqual({ type: "endTurn" });
    expect(hero.levelUps).toEqual([]);
  });

  it("settles the choices of the second hero as well", () => {
    const second = addRegionHero(state, upper, "visiting", { army: militia(5) });
    second.level = 5;
    expect(turn()[0]).toMatchObject({ type: "chooseRank", heroId: second.id });
    expect(second.ranks).toHaveLength(1);
  });

  it("a level won in the campaign is chosen before the turn ends", () => {
    at(2, 2).garrison = militia(20);
    hero.army = [{ creature: "paladin", count: 60 }];
    hero.exp = 999;
    const types = turn().map((c) => c.type);
    expect(types.lastIndexOf("chooseLevelUpSkill")).toBeGreaterThan(types.indexOf("attackRegion"));
    expect(types.at(-1)).toBe("endTurn");
  });
});

describe("the fog", () => {
  /** The computer's commands of a turn after `change`; everything is decided anew from the same game. */
  function played(change: () => void, extra: Partial<LandsSetup> = {}): string {
    open(extra);
    state.players[AI].resources = { gold: 20_000, wood: 20, ore: 20, crystal: 10, gems: 10, sulfur: 10, mercury: 10 };
    state.players[AI].errands = offers();
    home.available[0] = 14;
    at(2, 2).garrison = militia(10);
    // Six heroes in nobody's tavern are out of the pool from the start: who is offered there says nothing of the map.
    absent = Object.keys(HEROES).filter((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id))).slice(0, 6);
    state.heroPool = state.heroPool.filter((e) => !absent.includes(e.defId));
    change();
    const commands: Command[] = [];
    for (let i = 0; i < 100; i++) {
      const s = step();
      commands.push(s.command);
      if (s.stop !== null) break;
    }
    return JSON.stringify(commands);
  }
  let absent: string[] = [];
  /** Regions the computer sees nothing of: (1, 0), (1, 1), (1, 2), (0, 2) and the human's two. */
  const HIDDEN: [string, () => void][] = [
    ["garrisons", () => [at(1, 0), at(1, 1), at(1, 2), at(0, 2)].forEach((t) => (t.garrison = []))],
    ["owners", () => [at(1, 0), at(1, 1), at(1, 2)].forEach((t) => (t.owner = ME))],
    ["heroes and their armies", () => {
      const mine = state.heroes.find((h) => h.owner === ME)!;
      mine.army = [{ creature: "paladin", count: 900 }];
      expect(absent).toHaveLength(6);
      for (let i = 0; i < 6; i++) {
        // Ids of their own: the numbers of heroes to come stay as they are.
        state.heroes.push(createHero({ id: 900 + i, defId: absent[i], owner: ME, at: { x: at(0, 1).x, y: at(0, 1).y }, army: [{ creature: "paladin", count: 900 }] }));
      }
    }],
    ["buildings", () => (at(0, 0).built = ["villageHall", "tavern", "townHall", "dwelling1", "dwelling2", "dwelling3", "fort", "citadel", "castle"])],
    ["land", () => state.lands!.regions.filter((r) => r.cell.column < 2).forEach((r) => (r.terrain = "snow"))],
    ["the other player's treasury and errands", () => (state.players[ME].resources = { ...NOTHING, gold: 90_000 })],
    ["captives elsewhere", () => {
      const { nextId } = state;
      holdHero(state, { defId: absent[0], owner: ME, town: at(0, 0), level: 9 });
      state.nextId = nextId;
    }],
  ];
  for (const difficulty of [0, 1, 4] as const) {
    it(`hidden facts change nothing in a whole turn (difficulty ${difficulty})`, () => {
      const plain = played(() => {}, { difficulty });
      expect(plain).toContain("beginCampaign");
      for (const [what, change] of HIDDEN) {
        expect(played(change, { difficulty }), what).toBe(plain);
        // Hidden indeed: the view of the computer has not changed.
        const view = JSON.stringify(state.lands!.regions.filter((r) => r.cell.column < 2).map((r) => regionView(state, AI, r.townId).known));
        if (!plain.includes("attackRegion")) expect(view, what).toBe(JSON.stringify([null, null, null, null, null, null]));
      }
    });
  }

  it("the easiest computer builds dwellings up to the best one of the human it sees, not up to a hidden one", () => {
    const dwellings = (town: () => TownObject) => {
      open({ difficulty: 0 });
      state.players[AI].resources = { gold: 90_000, wood: 90, ore: 90, crystal: 90, gems: 90, sulfur: 90, mercury: 90 };
      // Only dwellings are left to build.
      for (const o of [home, upper]) o.built = Object.keys(TOWN_BUILDINGS[o.faction]).filter((id) => TOWN_BUILDINGS[o.faction][id].kind !== "dwelling" || id === "dwelling1");
      town().owner = ME;
      town().built = ["villageHall", "tavern", "fort", "dwelling1", "dwelling2"];
      return turn().flatMap((c) => (c.type === "build" ? [c.building] : []));
    };
    expect(dwellings(() => at(0, 0))).toEqual([]);
    expect(dwellings(() => at(2, 2))).toEqual(["dwelling2", "dwelling2"]);
    // The best of all the dwellings in sight, not the last one looked at.
    expect(at(2, 1).id).toBeLessThan(at(2, 2).id);
    const both = () => {
      Object.assign(at(2, 2), { owner: ME, built: ["villageHall", "tavern", "fort", "dwelling1"] });
      return at(2, 1);
    };
    expect(dwellings(both)).toEqual(["dwelling2", "dwelling2"]);
  });

  it("the limit of heroes on the map counts those it sees, not the hidden ones", () => {
    // The easiest computer hires while fewer than nine heroes are on the map: here its own one and eight others.
    const hires = (own: [number, number][]) => {
      open({ difficulty: 0 });
      state.players[AI].resources.gold = 90_000;
      for (const [c, r] of own) at(c, r).owner = AI;
      for (const [c, r] of [[1, 0], [1, 1], [1, 2], [3, 0]]) {
        at(c, r).owner = ME;
        for (const place of ["garrison", "visiting"] as const) addRegionHero(state, at(c, r), place, { army: [{ creature: "paladin", count: 1 }] });
      }
      const seen = state.lands!.regions.map((r) => regionView(state, AI, r.townId).known).reduce((n, known) => n + (known && known.owner !== AI ? known.heroes.length : 0), 0);
      return [seen, turn().filter((c) => c.type === "hireHero").length];
    };
    expect(hires([])).toEqual([2, 2]);
    expect(hires([[2, 0], [2, 1], [2, 2]])).toEqual([8, 0]);
  });

  it("the same facts in a region it sees do change it", () => {
    const plain = played(() => {});
    expect(played(() => (at(2, 2).garrison = [{ creature: "paladin", count: 900 }]))).not.toBe(plain);
  });

  it("a stronger army of a hidden region is found out only from beside it", () => {
    // Three roads away it does not hold the garrison back; next door it does.
    const far = played(() => (at(0, 2).garrison = [{ creature: "paladin", count: 900 }]));
    expect(far).toBe(played(() => {}));
  });
});

describe("whole games of two computer players", () => {
  it("twelve seeds for eight turns: no command refused, every turn ends, every hero in one place", { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const players = landsSetup().players.map((p) => ({ ...p, isHuman: false })) as LandsSetup["players"];
      world = createWorld(newLandsGame(landsSetup({ seed, players })));
      state = world.state;
      while (state.session.phase === "playing" && state.lands!.turn <= 8) {
        const commands = turn(state.currentPlayer);
        expect(commands.filter((c) => c.type === "beginCampaign").length).toBeLessThanOrEqual(1);
        expect(misplacedHeroes(state)).toEqual([]);
      }
      expect(state.objects.filter((o) => o.kind === "town" && o.owner !== null).length, `seed ${seed}`).toBeGreaterThan(4);
    }
  });
});
