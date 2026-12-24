// The turn of the regions mode through the commands: two phases, the way between own regions, the week that passes, terms
// in days, the two goals and the score. Oracle: docs/mechanics/war-of-lands.md#what-we-adopt.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  aiStep,
  challengeProgress,
  createWorld,
  deserializeGame,
  dispatch,
  gameScore,
  heroesOnMap,
  rankLosses,
  returnToTavern,
  serializeGame,
  type Command,
  type GameEvent,
  type GameState,
  type Hero,
  type LandsSetup,
  type Rejection,
  type TownObject,
  type World,
} from "../game";
import { FOREST_HEROES, addRegionHero, holdHero, misplacedHeroes, openLands, regionTown } from "./testing";

const ME = 0;
const FOE = 1;

let world: World;
let state: GameState;
/** The human's two regions: the grass one with its hero at the gates, and the dirt one below it. */
let upper: TownObject;
let lower: TownObject;
let hero: Hero;

function open(extra: Partial<LandsSetup> = {}): void {
  use(openLands(extra));
}
function use(next: GameState): void {
  world = createWorld(next);
  state = world.state;
  upper = regionTown(state, 0, 0);
  lower = regionTown(state, 0, 1);
  hero = state.heroes.find((h) => h.owner === ME)!;
}
beforeEach(() => open());

function play(cmd: Command): GameEvent[] {
  const r = dispatch(world, cmd);
  expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
  return r.ok ? r.events : [];
}
function refused(cmd: Command, reason: Rejection): void {
  const before = JSON.stringify(state);
  expect(dispatch(world, cmd), JSON.stringify(cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}
const move = (h: Hero, town: TownObject): Command => ({ type: "moveHeroToRegion", heroId: h.id, regionId: town.id });
/** Both players end their turns: the week passes. The events of both ends. */
const nextTurn = (): GameEvent[] => [...play({ type: "endTurn" }), ...play({ type: "endTurn" })];
const spareOf = (ids: string[]) => ids.find((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id)))!;
const own = (...cells: [number, number][]) => cells.forEach(([c, r]) => (regionTown(state, c, r).owner = ME));

describe("the phases of a turn", () => {
  it("every turn of a player opens with the gathering; beginCampaign ends it, endTurn opens the next player's", () => {
    expect(state.lands).toMatchObject({ phase: "gathering", turn: 1 });
    expect(play({ type: "beginCampaign" })).toEqual([{ type: "campaignBegun", turn: 1 }]);
    expect(state.lands!.phase).toBe("campaign");
    refused({ type: "beginCampaign" }, "wrongPhase");
    state.lands!.attacked = [hero.id];
    play({ type: "endTurn" });
    expect(state.currentPlayer).toBe(FOE);
    expect(state.lands).toMatchObject({ phase: "gathering", turn: 1, attacked: [] });
    expect(state.day).toBe(0);
    play({ type: "beginCampaign" });
    const events = play({ type: "endTurn" });
    expect(state.currentPlayer).toBe(ME);
    expect(state.lands).toMatchObject({ phase: "gathering", turn: 2 });
    expect(state.day).toBe(7);
    expect(events.at(-1)).toEqual({ type: "playerTurnStarted", playerId: ME, day: 7 });
  });

  it("the turn may end in the gathering too", () => {
    nextTurn();
    expect(state.lands).toMatchObject({ phase: "gathering", turn: 2 });
  });

  it("the computer player only ends its turn", () => {
    expect(aiStep(world, FOE)).toBeNull();
    play({ type: "endTurn" });
    expect(aiStep(world, FOE)).toMatchObject({ command: { type: "endTurn" }, stop: "endTurn" });
    expect([state.currentPlayer, state.lands!.turn, state.day]).toEqual([ME, 2, 7]);
  });
});

describe("a hero's way between own regions", () => {
  it("goes through own regions at any distance and as often as wished, to the gates of the region", () => {
    own([0, 2], [1, 2], [2, 2]);
    const far = regionTown(state, 2, 2);
    expect(play(move(hero, far))).toEqual([{ type: "heroMovedToRegion", heroId: hero.id, regionId: far.id }]);
    expect([hero.x, hero.y, far.visitingHeroId, upper.visitingHeroId]).toEqual([far.x, far.y, hero.id, null]);
    for (const town of [upper, lower, upper, far]) play(move(hero, town));
    expect(state.objects.filter((o) => o.kind === "town" && (o.visitingHeroId === hero.id || o.garrisonHeroId === hero.id))).toHaveLength(1);
  });

  it("takes the garrison place when the gates are taken, and the garrison's stacks into its army", () => {
    addRegionHero(state, lower, "visiting");
    lower.garrison = [{ creature: "slinger", count: 4 }, { creature: "boar", count: 2, exp: 30 }];
    hero.army = [{ creature: "slinger", count: 9 }];
    play(move(hero, lower));
    expect([lower.garrisonHeroId, upper.visitingHeroId]).toEqual([hero.id, null]);
    expect(hero.army).toEqual([{ creature: "slinger", count: 13 }, { creature: "boar", count: 2, exp: 30 }]);
    expect(lower.garrison).toEqual([]);
  });

  it("a garrison hero leaves its region with its army, also while another stands at the gates", () => {
    const inside = addRegionHero(state, upper, "garrison");
    play(move(inside, lower));
    expect([upper.garrisonHeroId, upper.visitingHeroId, lower.visitingHeroId]).toEqual([null, hero.id, inside.id]);
  });

  it("asks before a merge that costs a stack its rank", () => {
    addRegionHero(state, lower, "visiting");
    lower.garrison = [{ creature: "slinger", count: 40 }];
    hero.army = [{ creature: "slinger", count: 4, exp: 30 }];
    expect(rankLosses(state, move(hero, lower))).toHaveLength(1);
    lower.visitingHeroId = null;
    expect(rankLosses(state, move(hero, lower))).toEqual([]);
  });

  it("a guild on the way's end restores spell points and teaches, as a visit does", () => {
    lower.built.push("mageGuild1");
    lower.guild = [["bless"]];
    hero.artifacts.equipped.spellbook = "spellbook";
    hero.spells = [];
    hero.mana = 0;
    play(move(hero, lower));
    expect(hero.mana).toBeGreaterThan(0);
    expect(hero.spells).toEqual(["bless"]);
  });

  it("noWay: own regions that no own region joins", () => {
    own([2, 0]);
    refused(move(hero, regionTown(state, 2, 0)), "noWay");
    // A road through a neutral region does not count, a closed border neither.
    own([1, 0]);
    const cut = regionTown(state, 1, 0);
    for (const r of state.lands!.regions) r.neighbours = r.neighbours.filter((n) => n !== cut.id && r.townId !== cut.id);
    refused(move(hero, cut), "noWay");
  });

  it("regionFull: two heroes stand there, or the garrison's stacks do not fit", () => {
    addRegionHero(state, lower, "visiting");
    lower.garrison = ["slinger", "shieldbearer", "wolfhound", "crossbowman"].map((creature) => ({ creature, count: 1 }));
    hero.army = ["hornetSwarm", "falconer", "boar", "brownBear"].map((creature) => ({ creature, count: 1 }));
    refused(move(hero, lower), "regionFull");
    addRegionHero(state, lower, "garrison");
    refused(move(hero, lower), "regionFull");
  });

  it("rule: somebody else's region, a neutral one, the one the hero stands in; invalid: an unknown region or hero, a foreign hero", () => {
    refused(move(hero, regionTown(state, 1, 0)), "rule");
    refused(move(hero, regionTown(state, 3, 2)), "rule");
    refused(move(hero, upper), "rule");
    refused({ type: "moveHeroToRegion", heroId: hero.id, regionId: 999 }, "invalid");
    refused({ type: "moveHeroToRegion", heroId: 999, regionId: lower.id }, "invalid");
    refused(move(state.heroes.find((h) => h.owner === FOE)!, lower), "invalid");
  });

  it("a waiting choice holds the hero and the end of the turn, not the other commands", () => {
    hero.level = 5;
    refused(move(hero, lower), "pendingChoice");
    refused({ type: "endTurn" }, "pendingChoice");
    play({ type: "beginCampaign" });
    refused({ type: "endTurn" }, "pendingChoice");
  });
});

describe("the hero limit counts every hero", () => {
  const fill = (n: number) => {
    own([0, 2], [1, 2], [2, 2], [1, 1], [1, 0]);
    const places: [TownObject, "visiting" | "garrison"][] = ([[0, 2], [1, 2], [2, 2], [1, 1], [1, 0]] as [number, number][]).flatMap(([c, r]) => [[regionTown(state, c, r), "garrison"], [regionTown(state, c, r), "visiting"]] as [TownObject, "visiting" | "garrison"][]);
    for (let i = 1; i < n; i++) addRegionHero(state, ...places[i - 1]);
  };

  it("garrison heroes included, no ninth hero is hired; with seven one is", () => {
    fill(8);
    expect(heroesOnMap(state, ME)).toBe(8);
    refused({ type: "hireHero", townId: lower.id, slot: 0 }, "rule");
    open();
    fill(7);
    play({ type: "hireHero", townId: lower.id, slot: 0 });
    expect(heroesOnMap(state, ME)).toBe(8);
  });

  it("with eight heroes a garrison hero still moves, steps out and leaves on an errand", () => {
    fill(8);
    const inside = state.heroes.find((h) => h.id === regionTown(state, 1, 1).garrisonHeroId)!;
    play(move(inside, lower));
    play({ type: "swapTownHeroes", townId: lower.id });
    play({ type: "swapTownHeroes", townId: lower.id });
    play({ type: "swapTownHeroes", townId: lower.id });
    state.players[ME].errands = [{ errand: "clearRoad", step: null }, null, null];
    play({ type: "sendOnErrand", heroId: inside.id, townId: lower.id, slot: 0 });
    expect(heroesOnMap(state, ME)).toBe(8);
  });
});

describe("a turn is a week", () => {
  it("a full turn: build, hire, recruit, move, campaign; the week pays, grows and opens the building again", () => {
    for (const h of state.heroes) h.mana = 0;
    const gold = state.players[ME].resources.gold;
    play({ type: "build", townId: upper.id, building: "marketplace" });
    refused({ type: "build", townId: upper.id, building: "blacksmith" }, "rule");
    play({ type: "recruit", townId: upper.id, creature: upper.faction === "order" ? "slinger" : "hornetSwarm", count: 2, to: "visiting" });
    expect(upper.available[0]).toBe(12);
    play(move(hero, lower));
    play({ type: "beginCampaign" });
    refused({ type: "recruit", townId: upper.id, creature: "slinger", count: 1, to: "garrison" }, "wrongPhase");
    play({ type: "endTurn" });
    expect(state.players[ME].resources.gold).toBe(gold - 500 - 90);
    const before = { ...state.players[ME].resources };
    const offered = [...state.players[ME].errands];
    const events = play({ type: "endTurn" });
    // Two village halls, 500 gold a day each for seven days; 4 wood of the grass region, 4 ore of the dirt one.
    const income = { gold: 7000, wood: 4, ore: 4, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
    const heroGold = events.find((e) => e.type === "income")!.resources.gold - 7000;
    expect(heroGold % 7).toBe(0);
    expect(events.filter((e) => e.type === "income")).toHaveLength(1);
    const paid = state.players[ME].resources;
    expect([paid.wood - before.wood, paid.ore - before.ore].map((n, i) => n >= [income.wood, income.ore][i])).toEqual([true, true]);
    expect(events.filter((e) => e.type === "newDay")).toEqual([{ type: "newDay", day: 7 }]);
    expect(events.filter((e) => e.type === "newWeek")).toEqual([{ type: "newWeek", week: 2 }]);
    // 14 creatures of the first tier come, once.
    expect(upper.available[0]).toBe(12 + 14);
    expect(upper.builtToday).toBe(false);
    expect(state.players[ME].errands).toHaveLength(3);
    expect(offered).toHaveLength(3);
    play({ type: "build", townId: upper.id, building: "blacksmith" });
  });

  it("the income of a turn is seven days of the towns and heroes and the share of the land once", () => {
    state.heroes = [];
    upper.visitingHeroId = regionTown(state, 3, 2).visitingHeroId = null;
    const before = state.players.map((p) => ({ ...p.resources }));
    const [first, second] = [play({ type: "endTurn" }), play({ type: "endTurn" })];
    expect(first.some((e) => e.type === "income")).toBe(false);
    const income = { gold: 7000, wood: 4, ore: 4, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
    expect(second.find((e) => e.type === "income")).toEqual({ type: "income", resources: income });
    // On normal difficulty the computer is paid the same.
    for (const p of state.players) for (const r of Object.keys(income) as (keyof typeof income)[]) expect(p.resources[r] - before[p.id][r], `${p.id} ${r}`).toBe(income[r]);
  });

  it("spell points come back for each of the seven days", () => {
    Object.assign(hero.primary, { knowledge: 9 });
    hero.skills = [];
    hero.mana = 0;
    nextTurn();
    // One point a day (docs/mechanics/mana-and-experience.md#daily-spell-points).
    expect(hero.mana).toBe(7);
  });

  it("terms in days: service after 2 turns, escape after 4, a wound gone after 1", () => {
    const mine = holdHero(state, { defId: spareOf(FOREST_HEROES), owner: FOE, town: lower }).hero;
    hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 3 }, source: { kind: "errand", id: "wound" } }];
    refused({ type: "sendOnErrand", heroId: hero.id, townId: upper.id, slot: 0 }, "wounded");
    refused({ type: "recruitCaptive", heroId: mine.id }, "tooEarly");
    const told: [number, string][] = [];
    for (let turn = 2; turn <= 5; turn++) {
      for (const e of nextTurn()) if (e.type === "captiveReady" || e.type === "captiveEscaped") told.push([turn, e.type]);
      if (turn === 2) {
        expect(hero.effects).toEqual([]);
        refused({ type: "recruitCaptive", heroId: mine.id }, "tooEarly");
      }
    }
    // Taken in turn 1: ready at the start of turn 3, away at the start of turn 5.
    expect(told).toEqual([[3, "captiveReady"], [5, "captiveEscaped"]]);
    expect(state.captives).toEqual([]);
  });

  it("a hero that came back to the tavern keeps its place through the next turn start, not a second one", () => {
    for (const phase of ["own turn", "after it"]) {
      open();
      if (phase === "after it") play({ type: "endTurn" });
      const back = state.heroes.find((h) => h.owner === ME)!;
      upper.visitingHeroId = null;
      state.heroes = state.heroes.filter((h) => h !== back);
      returnToTavern(state, ME, back, "left");
      use(deserializeGame(serializeGame(state)));
      if (phase === "own turn") play({ type: "endTurn" });
      play({ type: "endTurn" });
      expect(state.lands!.turn).toBe(2);
      expect(state.players[ME].tavern[0], phase).toBe(back.defId);
      nextTurn();
      expect(state.players[ME].tavernMarks[0], phase).toBeNull();
    }
  });
});

describe("a hero back from an errand", () => {
  /** The hero leaves the upper region on an errand of two days. */
  const send = () => {
    state.players[ME].errands = [{ errand: "clearRoad", step: null }, null, null];
    play({ type: "sendOnErrand", heroId: hero.id, townId: upper.id, slot: 0 });
    expect(state.absences).toHaveLength(1);
  };
  const returned = (events: GameEvent[]) => events.filter((e) => e.type === "heroReturned");

  it("comes to the gates of the region it left at the next turn start", () => {
    send();
    expect(returned(nextTurn())).toMatchObject([{ heroId: hero.id, townId: upper.id }]);
    expect(upper.visitingHeroId).toBe(hero.id);
  });

  it("takes the garrison place with its stacks when the gates are taken", () => {
    send();
    addRegionHero(state, upper, "visiting");
    upper.garrison = [{ creature: "boar", count: 3 }];
    expect(returned(nextTurn())).toHaveLength(1);
    expect([upper.garrisonHeroId, upper.garrison]).toEqual([hero.id, []]);
    expect(state.heroes.find((h) => h.id === hero.id)!.army).toContainEqual({ creature: "boar", count: 3 });
  });

  it("waits while both places are taken, and tries again at the next turn start; the outcome is rolled only then", () => {
    send();
    const guest = addRegionHero(state, upper, "visiting");
    addRegionHero(state, upper, "garrison");
    expect(returned(nextTurn())).toEqual([]);
    expect(state.absences).toHaveLength(1);
    play(move(guest, lower));
    expect(returned(nextTurn())).toHaveLength(1);
    expect(state.absences).toEqual([]);
  });

  it("that region lost, it comes to the nearest own one by roads, the smaller id on a tie", () => {
    // From (0, 0): (2, 0) is two roads away, (0, 1) is one but leads nowhere here; the straight line would choose otherwise.
    own([1, 1], [3, 0]);
    lower.owner = FOE;
    send();
    upper.owner = FOE;
    const near = regionTown(state, 1, 1);
    const link = (a: TownObject, b: TownObject) => state.lands!.regions.forEach((r) => { if (r.townId === a.id) r.neighbours = [...r.neighbours, b.id]; if (r.townId === b.id) r.neighbours = [...r.neighbours, a.id]; });
    link(upper, regionTown(state, 3, 0));
    expect(returned(nextTurn())).toMatchObject([{ townId: regionTown(state, 3, 0).id }]);

    open();
    own([1, 1], [2, 0]);
    lower.owner = FOE;
    send();
    upper.owner = FOE;
    // Both are two roads away.
    expect(returned(nextTurn())).toMatchObject([{ townId: Math.min(regionTown(state, 1, 1).id, regionTown(state, 2, 0).id) }]);
    expect(near.owner).toBe(ME);
  });

  it("with no own region left it goes to the pool, and its player is out of the game", () => {
    send();
    upper.owner = lower.owner = FOE;
    const events = nextTurn();
    expect(returned(events)).toMatchObject([{ townId: null, outcome: "noTown" }]);
    expect(state.session).toMatchObject({ phase: "over", outcome: { reason: "defeat", winner: FOE } });
    expect(misplacedHeroes(state)).toEqual([]);
  });
});

describe("both goals to their end", () => {
  const all = (owner: number) => state.objects.forEach((o) => { if (o.kind === "town") o.owner = owner; });

  for (const goal of ["lastRuler", "crownLands"] as const) {
    it(`${goal}: all regions win at once, a conquest, also while the other still has a hero`, () => {
      open({ goal });
      all(ME);
      const events = play({ type: "beginCampaign" });
      expect(state.players[FOE].eliminated).toBe(false);
      expect(events.at(-1)).toEqual({ type: "gameOver", winner: ME });
      expect(state.session).toMatchObject({ phase: "over", winner: ME, outcome: { reason: "conquest", winner: ME } });
    });
  }

  it("the computer's hold of all regions is its conquest", () => {
    all(FOE);
    play({ type: "beginCampaign" });
    expect(state.session.outcome).toEqual({ reason: "conquest", winner: FOE });
    expect(gameScore(state)).toBeNull();
  });

  it("crownLands: seven of twelve regions at two turn starts in a row win the challenge; six do not count", () => {
    open({ goal: "crownLands" });
    own([0, 2], [1, 0], [1, 1], [1, 2]);
    nextTurn();
    expect(state.session.challenge.daysHeld).toBe(0);
    expect(challengeProgress(state)).toMatchObject({ id: "crownLands", done: 0, goal: 2, daysLeft: null, towns: { held: 6, needed: 7 } });
    own([2, 2]);
    nextTurn();
    expect(state.session.challenge.daysHeld).toBe(1);
    expect(challengeProgress(state)).toMatchObject({ done: 1, goal: 2 });
    // The majority lost for a moment starts the count again.
    regionTown(state, 2, 2).owner = null;
    play({ type: "beginCampaign" });
    expect(state.session.challenge.daysHeld).toBe(0);
    own([2, 2]);
    nextTurn();
    expect(state.session.phase).toBe("playing");
    const events = nextTurn();
    expect(events.at(-1)).toEqual({ type: "gameOver", winner: ME });
    expect(state.session.outcome).toEqual({ reason: "challenge", winner: ME });
  });

  it("lastRuler: most of the regions win nothing, and there is no time limit", () => {
    own([0, 2], [1, 0], [1, 1], [1, 2], [2, 2]);
    for (let i = 0; i < 20; i++) nextTurn();
    expect([state.session.phase, state.lands!.turn, state.day]).toEqual(["playing", 21, 140]);
  });

  it("without regions and heroes a player is out, the last one left has won", () => {
    upper.owner = lower.owner = null;
    state.heroes = state.heroes.filter((h) => h !== hero);
    upper.visitingHeroId = null;
    expect(play({ type: "beginCampaign" })).toContainEqual({ type: "playerDefeated", playerId: ME });
    expect(state.session.outcome).toEqual({ reason: "defeat", winner: FOE });
    open({ cheats: true });
    play({ type: "cheatEliminatePlayer", playerId: FOE });
    expect(state.session.outcome).toEqual({ reason: "conquest", winner: ME });
  });

  it("without regions but with a hero left a player has one turn", () => {
    upper.owner = lower.owner = null;
    const events = play({ type: "beginCampaign" });
    expect(events).toContainEqual({ type: "townlessWarning", playerId: ME, daysLeft: 7 });
    play({ type: "endTurn" });
    expect(state.session.phase).toBe("playing");
    play({ type: "endTurn" });
    expect(state.session.outcome).toEqual({ reason: "defeat", winner: FOE });
  });

  it("a finished game refuses every command", () => {
    all(ME);
    play({ type: "beginCampaign" });
    refused(move(hero, lower), "gameOver");
    refused({ type: "beginCampaign" }, "gameOver");
    refused({ type: "endTurn" }, "gameOver");
  });
});

describe("the score of a won game", () => {
  it("counts seven days for every turn and the human's regions", () => {
    // Turn 3, seven regions: 200 - (21 + 10) / (7 + 5) = 197.4; normal difficulty.
    open({ goal: "crownLands" });
    own([0, 2], [1, 0], [1, 1], [1, 2], [2, 2]);
    nextTurn();
    nextTurn();
    expect([state.lands!.turn, state.session.outcome?.reason]).toEqual([3, "challenge"]);
    expect(gameScore(state)).toBe(197);
  });

  it("adds the 25 points of a full victory for all regions, on turn 1 too", () => {
    // 200 + 25 - (7 + 10) / (12 + 5) = 224.
    for (const o of state.objects) if (o.kind === "town") o.owner = ME;
    play({ type: "beginCampaign" });
    expect(gameScore(state)).toBe(224);
  });
});

describe("an ordinary game", () => {
  it("knows neither the phases nor the regions", () => {
    state.lands = null;
    for (const cmd of [move(hero, lower), { type: "beginCampaign" }, { type: "attackRegion", heroId: hero.id, regionId: upper.id, quick: true }] as Command[]) refused(cmd, "rule");
    nextTurn();
    expect(state.day).toBe(1);
  });
});
