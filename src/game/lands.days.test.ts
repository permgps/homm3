// What the seven days of a turn of the regions mode mean for everything counted by the day, the way home by roads, the
// progress of the goal of all regions and a save without regions. Every expected number is worked out by hand beside it,
// and chosen so that a formula that forgets the rule gives another one.
// Oracle: docs/mechanics/war-of-lands.md#what-we-adopt, docs/mechanics/victory-loss.md#score.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  CREATURES,
  challengeProgress,
  createWorld,
  deserializeGame,
  dispatch,
  gameScore,
  heroesOnMap,
  newGame,
  returnToTavern,
  serializeGame,
  type Bonus,
  type Command,
  type Difficulty,
  type GameEvent,
  type GameState,
  type Hero,
  type LandsSetup,
  type Resources,
  type TownObject,
  type World,
} from "../game";
import { addRegionHero, landsSetup, openLands, regionTown } from "./testing";

const ME = 0;
const FOE = 1;

let world: World;
let state: GameState;
/** The human's two regions, (0, 0) of grass with its hero at the gates and (0, 1) of dirt. */
let upper: TownObject;
let lower: TownObject;
let hero: Hero;

function open(extra: Partial<LandsSetup> = {}): void {
  // Heroes without an income of their own.
  const [mine, theirs] = landsSetup().players;
  world = createWorld(openLands({ players: [{ ...mine, heroDefId: "orderMarshalVane" }, { ...theirs, heroDefId: "forestHunterCrane" }], ...extra }));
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
/** Both players end their turns: the week passes. */
const nextTurn = (): GameEvent[] => [...play({ type: "endTurn" }), ...play({ type: "endTurn" })];
const own = (...cells: [number, number][]) => cells.forEach(([c, r]) => (regionTown(state, c, r).owner = ME));
/** The human's hero leaves the region it stands in on an errand of two days, whose reward is wood or ore. */
function send(who: Hero, town: TownObject): void {
  state.players[who.owner].errands = [{ errand: "clearRoad", step: null }, null, null];
  play({ type: "sendOnErrand", heroId: who.id, townId: town.id, slot: 0 });
}
const returnedTo = (events: GameEvent[]) => events.flatMap((e) => (e.type === "heroReturned" ? [e.townId] : []));
const incomeOf = (events: GameEvent[]) => events.flatMap((e) => (e.type === "income" ? [e.resources] : []));
const days = (n: number, id: string): Bonus => ({ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: n }, source: { kind: "errand", id } });

describe("the score of a regions game counts seven days for every turn", () => {
  /** «Земли короны» with seven regions, won at the opening of `turn`. */
  function holdUntil(turn: number, difficulty: Difficulty): void {
    open({ goal: "crownLands", difficulty });
    while (state.lands!.turn < turn - 2) nextTurn();
    own([0, 2], [1, 0], [1, 1], [1, 2], [2, 2]);
    nextTurn();
    nextTurn();
    expect([state.lands!.turn, state.session.outcome?.reason]).toEqual([turn, "challenge"]);
  }

  it("turn 4, seven regions, normal: 200 - 38 / 12 = 196.8", () => {
    // By the calendar's 22 days it would be 200 - 32 / 12 = 197.3, by the three turns over 200 - 31 / 12 = 197.4.
    holdUntil(4, 1);
    expect(gameScore(state)).toBe(196);
  });

  it("turn 3, seven regions, impossible: (200 - 31 / 12) * 2 = 394.8", () => {
    // By the calendar's 15 days it would be (200 - 25 / 12) * 2 = 395.8, by four turns (200 - 38 / 12) * 2 = 393.7.
    holdUntil(3, 4);
    expect(gameScore(state)).toBe(394);
  });

  it("turn 3, all twelve regions, impossible: (225 - 31 / 17) * 2 = 446.4", () => {
    // By the calendar's 15 days it would be (225 - 25 / 17) * 2 = 447.1.
    open({ difficulty: 4 });
    nextTurn();
    nextTurn();
    for (const o of state.objects) if (o.kind === "town") o.owner = ME;
    play({ type: "beginCampaign" });
    expect([state.lands!.turn, state.session.outcome?.reason]).toEqual([3, "conquest"]);
    expect(gameScore(state)).toBe(446);
  });
});

describe("a hero whose region is lost comes to the nearest own region by roads, also when a farther one has a smaller id", () => {
  it("(1, 1) is two roads from (0, 0), (3, 0) three and first in the order of ids", () => {
    own([1, 1], [3, 0]);
    lower.owner = FOE;
    send(hero, upper);
    upper.owner = FOE;
    const [near, far] = [regionTown(state, 1, 1), regionTown(state, 3, 0)];
    expect(far.id).toBeLessThan(near.id);
    expect(returnedTo(nextTurn())).toEqual([near.id]);
    expect(near.visitingHeroId).toBe(hero.id);
  });

  it("(1, 0) adjoins (0, 0) across a closed border, three roads round; (0, 2) lies farther off but two roads away", () => {
    own([1, 0], [0, 2]);
    lower.owner = FOE;
    const [beside, below] = [regionTown(state, 1, 0), regionTown(state, 0, 2)];
    for (const r of state.lands!.regions) {
      if (r.townId === upper.id) r.neighbours = r.neighbours.filter((id) => id !== beside.id);
      if (r.townId === beside.id) r.neighbours = r.neighbours.filter((id) => id !== upper.id);
    }
    send(hero, upper);
    upper.owner = FOE;
    expect(beside.id).toBeLessThan(below.id);
    expect(returnedTo(nextTurn())).toEqual([below.id]);
  });
});

it("a wound of a hero saved in the pool heals in the seven days of a turn", () => {
  // Three days end within the turn; of nine days two are left, as for a hero in play.
  hero.effects = [days(3, "wound"), days(9, "longer")];
  const inPlay = addRegionHero(state, lower, "visiting");
  inPlay.effects = structuredClone(hero.effects);
  upper.visitingHeroId = null;
  state.heroes = state.heroes.filter((h) => h !== hero);
  returnToTavern(state, ME, hero, "left");
  nextTurn();
  const saved = state.heroPool.find((e) => e.defId === hero.defId)!.saved!;
  expect(saved.effects).toEqual([days(2, "longer")]);
  expect(inPlay.effects).toEqual([days(2, "longer")]);
});

describe("the income of a computer player in a turn is that of seven different weekdays, on every difficulty", () => {
  // Two village halls of 500 gold and a hero with 125: 1125 gold a day; two silos: 2 gems a day; 4 wood and 4 ore of the
  // land with the first day of the week. The percentage is of the week's running total, rounded down, so the
  // weekdays 2 to 7 and 1 pay the rounded week. Seven times one weekday would pay what stands in the comment.
  const PAID: Record<Difficulty, Pick<Resources, "gold" | "gems" | "wood" | "ore">> = {
    0: { gold: 5906, gems: 14, wood: 4, ore: 4 }, // 7875 * 0.75 = 5906.25; 7 * 843 = 5901
    1: { gold: 7875, gems: 14, wood: 4, ore: 4 },
    2: { gold: 7875, gems: 14, wood: 4, ore: 4 },
    3: { gold: 9843, gems: 15, wood: 5, ore: 5 }, // 7875 * 1.25 = 9843.75, 14 * 1.14 = 15.96, 4 * 1.39 = 5.56; 7 * 1406 = 9842, 7 * 2 = 14
    4: { gold: 11812, gems: 17, wood: 6, ore: 6 }, // 7875 * 1.5 = 11812.5, 14 * 1.28 = 17.92, 4 * 1.53 = 6.12; 7 * 1687 = 11809, 7 * 2 = 14
  };
  for (const difficulty of [0, 1, 2, 3, 4] as const) {
    it(`difficulty ${difficulty}: ${PAID[difficulty].gold} gold, ${PAID[difficulty].gems} gems`, () => {
      open({ difficulty });
      const theirs = state.heroes.find((h) => h.owner === FOE)!;
      theirs.skills = [{ id: "estates", level: 1 }];
      for (const o of state.objects) if (o.kind === "town" && o.owner === FOE) o.built.push("resourceSilo");
      const before = { ...state.players[FOE].resources };
      const human = incomeOf(nextTurn());
      const after = state.players[FOE].resources;
      const paid = Object.fromEntries((Object.keys(after) as (keyof Resources)[]).map((r) => [r, after[r] - before[r]]));
      expect(paid).toEqual({ ...PAID[difficulty], crystal: 0, sulfur: 0, mercury: 0 });
      // The human is paid in full on every difficulty.
      expect(human).toEqual([{ gold: 7000, wood: 4, ore: 4, crystal: 0, gems: 0, sulfur: 0, mercury: 0 }]);
    });
  }
});

describe("a hero back at a turn start is paid for one day, the others for seven", () => {
  const poor = (who: Hero, estates: 1 | 2 | 3) => {
    who.skills = [{ id: "estates", level: estates }];
    who.primary.knowledge = 9;
    who.mana = 0;
  };

  it("the human's: gold, the income of an artifact, spell points; movement is renewed once", () => {
    const stayed = addRegionHero(state, lower, "visiting", { defId: "orderMarshalHolt" });
    poor(stayed, 1);
    poor(hero, 3);
    hero.artifacts.equipped.ring1 = "minerRing";
    send(hero, upper);
    const events = nextTurn();
    expect(returnedTo(events)).toEqual([upper.id]);
    // Gold: 7 * (2 * 500 + 125) + 1 * 500. Ore: 4 of the land and 1 of the ring.
    expect(incomeOf(events)).toEqual([{ gold: 8375, wood: 4, ore: 5, crystal: 0, gems: 0, sulfur: 0, mercury: 0 }]);
    // One point a day.
    expect([hero.mana, stayed.mana]).toEqual([1, 7]);
    for (const h of [hero, stayed]) expect([h.mp > 0, h.mp]).toEqual([true, h.maxMp]);
    // In the next turn it has stayed too: 7 * (1000 + 125 + 500) gold, 4 + 7 ore.
    expect(incomeOf(nextTurn())).toMatchObject([{ gold: 11375, ore: 11 }]);
    expect([hero.mana, stayed.mana]).toEqual([8, 14]);
  });

  it("a hero that waits for a place is paid nothing until it is back", () => {
    poor(hero, 3);
    send(hero, upper);
    const guest = addRegionHero(state, upper, "visiting", { defId: "orderMarshalHolt" });
    addRegionHero(state, upper, "garrison", { defId: "orderMarshalCole" });
    expect(incomeOf(nextTurn())).toMatchObject([{ gold: 7000 }]);
    expect([state.absences.length, hero.mana]).toEqual([1, 0]);
    play({ type: "moveHeroToRegion", heroId: guest.id, regionId: lower.id });
    expect(incomeOf(nextTurn())).toMatchObject([{ gold: 7500 }]);
    expect([state.absences.length, hero.mana]).toEqual([0, 1]);
  });

  it("a computer player's: on the day it is back, the first of the week", () => {
    // Impossible, gold by 1.5: six days of 1000 make 9000. The day it is back has 1125, by 1.5 1687.5: the days 1, 3, 5
    // and 7 of a week pay the rounded 1687, the days 2, 4 and 6 pay 1688.
    open({ difficulty: 4 });
    const theirs = state.heroes.find((h) => h.owner === FOE)!;
    poor(theirs, 1);
    play({ type: "endTurn" });
    send(theirs, state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === theirs.id)!);
    const gold = state.players[FOE].resources.gold;
    play({ type: "endTurn" });
    expect(state.absences).toEqual([]);
    expect([state.players[FOE].resources.gold - gold, theirs.mana]).toEqual([10687, 1]);
  });

  it("the day it is back is the first of the new week, not the last of the old one", () => {
    // Easy, gold by 0.75: a day of the towns' 1000 pays 750, so six days 4500. The last one has 1125, by 0.75 843.75: the first
    // day of a week pays the rounded 843, the seventh 844. The seven days of a turn are the weekdays 2 to 7 and 1; the
    // seven that begin one day earlier are 1 to 7 and would pay 5344.
    open({ difficulty: 0 });
    const theirs = state.heroes.find((h) => h.owner === FOE)!;
    poor(theirs, 1);
    play({ type: "endTurn" });
    send(theirs, state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === theirs.id)!);
    const gold = state.players[FOE].resources.gold;
    play({ type: "endTurn" });
    expect(state.day).toBe(7);
    expect(state.players[FOE].resources.gold - gold).toBe(5343);
  });

  it("in an ordinary game, where one day passes, it is paid like the others", () => {
    const [mine, theirs] = landsSetup().players;
    world = createWorld(newGame({ size: "S", players: [{ ...mine, heroDefId: "orderMarshalVane" }, theirs], difficulty: 1, seed: 1, cheats: false }));
    state = world.state;
    hero = state.heroes.find((h) => h.owner === ME)!;
    const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === ME)!;
    Object.assign(hero, { x: town.x, y: town.y });
    town.visitingHeroId = hero.id;
    poor(hero, 3);
    send(hero, town);
    expect(incomeOf(nextTurn())).toMatchObject([{ gold: 500 }]);
    expect(incomeOf(nextTurn())).toMatchObject([{ gold: 1000 }]);
    expect(hero.mana).toBe(1);
  });
});

it("the weekly resources of creatures are paid once a turn, not for each of its seven days", () => {
  const { militia } = CREATURES;
  CREATURES.militia = { ...militia, abilities: [...militia.abilities, { id: "resourcePerWeek", params: { resource: "crystal", amount: 3 } }] };
  try {
    hero.army = [{ creature: "militia", count: 5 }];
    // Three a week for the stack, whatever its number; the grass and the dirt give no crystal.
    expect(incomeOf(nextTurn())).toMatchObject([{ crystal: 3 }]);
    expect(incomeOf(nextTurn())).toMatchObject([{ crystal: 3 }]);
  } finally {
    CREATURES.militia = militia;
  }
});

it("the progress of the goal of all regions names the regions held and needed", () => {
  expect(challengeProgress(state)).toEqual({ id: "lastRuler", done: 0, goal: 1, daysLeft: null, towns: { held: 2, needed: 12 }, targets: [] });
  own([0, 2], [1, 1], [2, 2]);
  regionTown(state, 1, 0).owner = FOE;
  expect(challengeProgress(state)).toMatchObject({ done: 0, goal: 1, towns: { held: 5, needed: 12 } });
  for (const o of state.objects) if (o.kind === "town") o.owner = ME;
  play({ type: "beginCampaign" });
  expect(challengeProgress(state)).toMatchObject({ done: 0, goal: 1, towns: { held: 12, needed: 12 } });
  // An ordinary game counts opponents only.
  const ordinary = newGame({ size: "S", players: landsSetup().players, difficulty: 1, seed: 1, cheats: false });
  expect(challengeProgress(ordinary)).toEqual({ id: "lastRuler", done: 0, goal: 1, daysLeft: null, towns: null, targets: [] });
});

it("a save of version 11 without the regions field opens as an ordinary game", () => {
  const game = newGame({ size: "S", players: landsSetup().players, difficulty: 1, seed: 1, cheats: false });
  // A garrison hero, whom only the regions mode counts in the limit of heroes.
  const town = game.objects.find((o): o is TownObject => o.kind === "town" && o.owner === ME)!;
  town.garrisonHeroId = game.heroes.find((h) => h.owner === ME)!.id;
  const { lands, ...now } = JSON.parse(serializeGame(game)) as GameState;
  expect(lands).toBeNull();
  const old = { ...now, version: 11 };
  const loaded = deserializeGame(JSON.stringify(old));
  // The guard totals of the mines are filled in by the nearest town (save.test.ts).
  const unguarded = (s: GameState) => s.objects.map((o) => (o.kind === "mine" ? { ...o, guardTotal: 0 } : o));
  expect({ ...loaded, objects: unguarded(loaded) }).toEqual({ ...game, objects: unguarded(game) });
  expect(loaded.lands).toBeNull();
  expect(heroesOnMap(loaded, ME)).toBe(0);
  const after = createWorld(loaded);
  for (let i = 0; i < 2; i++) expect(dispatch(after, { type: "endTurn" })).toMatchObject({ ok: true });
  expect(after.state.day).toBe(1);
});
