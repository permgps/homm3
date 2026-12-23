// The human's challenge: victory and defeat under every goal, the time limit, the hunted heroes, the progress and the
// options of a new game. docs/mechanics/challenges.md
import { beforeEach, describe, expect, it } from "vitest";
import type { BeatenHero, GameState, Hero, MapSize, SessionOutcome, TownObject } from "../core";
import { CHALLENGES, DEFAULT_CHALLENGE } from "../content";
import { FOREST_HEROES, ORDER_HEROES, addTown, captivityWorld, gameOptions, placeHero, sendAway } from "../testing";
import { challengeProgress, checkSession, endTurn, newGame, type SessionEvent } from ".";

const HUMAN = 0;
const RED = 1;
const GREEN = 2;
const IDS = ["lastRuler", "crownLands", "collector", "treasury", "huntRuler"];
const PARTS = ["starRobe", "sageHood", "mossCloak"];

let state: GameState;
let towns: TownObject[];
let mine: Hero;
let red: Hero;
let green: Hero;

/** Three players with a town and a hero each, the human first; the red and the green ruler are hunted. */
beforeEach(() => {
  const world = captivityWorld();
  ({ state } = world);
  towns = [...world.towns];
  mine = placeHero(state, { defId: ORDER_HEROES[0], owner: HUMAN, x: 10, y: 10 });
  red = placeHero(state, { defId: FOREST_HEROES[0], owner: RED, x: 20, y: 10 });
  green = placeHero(state, { defId: FOREST_HEROES[1], owner: GREEN, x: 10, y: 20 });
  for (const p of state.players) p.resources.gold = 1000;
});

/** The game gets this goal; a hunt starts with the rulers of the two opponents. */
function play(id: string, dayLimit: number | null = null): void {
  const hunts = CHALLENGES[id].kind === "hunt" ? [red, green].map((h) => ({ playerId: h.owner, heroDefId: h.defId, daysOff: 0 })) : [];
  state.session.challenge = { id, dayLimit, daysHeld: 0, hunts };
}

type AnyEvent = { type: string };
const targets = (events: readonly AnyEvent[]) => events.filter((e): e is Extract<SessionEvent, { type: "huntTargetChanged" }> => e.type === "huntTargetChanged");

/** Ends turns, each checked as after a command, until the next day has started; every event. */
function nextDay(): AnyEvent[] {
  const day = state.day;
  const events: AnyEvent[] = [];
  for (let i = 0; i < 4 && state.day === day; i++) {
    const r = endTurn(state);
    if (!r.ok) throw new Error(r.reason);
    events.push(...r.events, ...checkSession(state));
  }
  expect(state.day).toBe(day + 1);
  return events;
}

/** The player holds nothing any more: no hero on the map and no town. */
function strip(playerId: number): void {
  state.heroes = state.heroes.filter((h) => h.owner !== playerId);
  for (const town of towns) if (town.owner === playerId) town.owner = null;
}

/** The hero has lost a battle against `winner` and is off the map; what the dispatcher tells the session about it. */
function beat(hero: Hero, winner: number | null, left: BeatenHero["left"] = "captured"): BeatenHero[] {
  state.heroes = state.heroes.filter((h) => h !== hero);
  return [{ defId: hero.defId, owner: hero.owner, winner, left }];
}

const ended = (reason: SessionOutcome["reason"], winner: number | null) => ({ phase: "over", winner, outcome: { reason, winner } });
const playing = { phase: "playing", winner: null, outcome: null };

describe("the end of a game under every goal", () => {
  it("the table has the five goals, two of them for the regions mode", () => {
    expect(Object.keys(CHALLENGES)).toEqual(IDS);
    expect(IDS.filter((id) => CHALLENGES[id].lands)).toEqual(["lastRuler", "crownLands"]);
    expect(DEFAULT_CHALLENGE).toBe("lastRuler");
  });

  for (const id of IDS) {
    it(`${id}: the last player left has won by conquest`, () => {
      play(id, 56);
      strip(RED);
      expect(checkSession(state).map((e) => e.type)).toEqual(["playerDefeated"]);
      expect(state.session).toMatchObject(playing);
      strip(GREEN);
      expect(checkSession(state).at(-1)).toEqual({ type: "gameOver", winner: HUMAN });
      expect(state.session).toMatchObject(ended("conquest", HUMAN));
    });

    it(`${id}: the human out of the game is a defeat, won by the one computer player left or by nobody`, () => {
      play(id, 56);
      const several = structuredClone(state);
      strip(HUMAN);
      strip(RED);
      expect(checkSession(state).at(-1)).toEqual({ type: "gameOver", winner: GREEN });
      expect(state.session).toMatchObject(ended("defeat", GREEN));

      state = several;
      towns = state.objects.filter((o): o is TownObject => o.kind === "town");
      const nobody = structuredClone(state);
      strip(HUMAN);
      expect(checkSession(state).at(-1)).toEqual({ type: "gameOver", winner: null });
      expect(state.session).toMatchObject(ended("defeat", null));

      state = nobody;
      towns = state.objects.filter((o): o is TownObject => o.kind === "town");
      for (const p of [HUMAN, RED, GREEN]) strip(p);
      checkSession(state);
      expect(state.session).toMatchObject(ended("defeat", null));
    });

    it(`${id}: the start of the limit's day without the goal is a defeat by time, the day before is not`, () => {
      play(id, 56);
      state.day = 54;
      nextDay();
      expect([state.day, state.session.phase]).toEqual([55, "playing"]);
      expect(nextDay().at(-1)).toEqual({ type: "gameOver", winner: null });
      expect(state.session).toMatchObject(ended("timeLimit", null));
      // It is not eliminated: it has lost with everything it holds.
      expect([state.players[HUMAN].eliminated, mine.owner, towns[HUMAN].owner]).toEqual([false, HUMAN, HUMAN]);
    });

    it(`${id}: without a limit the days go on`, () => {
      play(id);
      state.day = 400;
      nextDay();
      expect(state.session).toMatchObject(playing);
      expect(challengeProgress(state)?.daysLeft).toBeNull();
    });
  }

  it("a game without a human: the last computer player has won by conquest", () => {
    state.players[HUMAN].isHuman = false;
    play("lastRuler");
    strip(HUMAN);
    checkSession(state);
    expect(state.session).toMatchObject(playing);
    strip(GREEN);
    checkSession(state);
    expect(state.session).toMatchObject(ended("conquest", RED));
  });

  it("the goal reached at the start of the limit's day has won", () => {
    play("treasury", 56);
    state.day = 55;
    state.players[HUMAN].resources.gold = 49_999;
    nextDay();
    expect(state.session).toMatchObject(ended("challenge", HUMAN));
  });

  it("the last opponent falls with the goal: conquest comes first; the human falls with the goal: a defeat", () => {
    play("treasury");
    const fallen = structuredClone(state);
    state.players[HUMAN].resources.gold = 50_000;
    strip(RED);
    strip(GREEN);
    checkSession(state);
    expect(state.session).toMatchObject(ended("conquest", HUMAN));

    state = fallen;
    towns = state.objects.filter((o): o is TownObject => o.kind === "town");
    state.players[HUMAN].resources.gold = 50_000;
    strip(HUMAN);
    checkSession(state);
    expect(state.session).toMatchObject(ended("defeat", null));
  });

  it("an ended game stays as it ended", () => {
    play("treasury");
    state.players[HUMAN].resources.gold = 50_000;
    expect(checkSession(state)).toEqual([{ type: "gameOver", winner: HUMAN }]);
    const before = JSON.stringify(state);
    expect(checkSession(state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("crownLands", () => {
  let fourth: TownObject;
  beforeEach(() => {
    fourth = addTown(state, "order", ["villageHall"], { x: 24, y: 24, owner: null });
    play("crownLands");
    towns[RED].owner = HUMAN;
  });

  it("three of four towns held for seven day starts in a row win; six do not", () => {
    fourth.owner = HUMAN;
    checkSession(state);
    for (let d = 1; d <= 6; d++) {
      nextDay();
      expect([state.session.challenge.daysHeld, state.session.phase]).toEqual([d, "playing"]);
    }
    expect(nextDay().at(-1)).toEqual({ type: "gameOver", winner: HUMAN });
    expect(state.session).toMatchObject(ended("challenge", HUMAN));
  });

  it("half of the towns is no majority", () => {
    for (let d = 1; d <= 8; d++) nextDay();
    expect(state.session.challenge.daysHeld).toBe(0);
    expect(challengeProgress(state)).toMatchObject({ done: 0, goal: 7, towns: { held: 2, needed: 3 } });
  });

  it("the majority lost at any moment starts the count again, taken back the same day too", () => {
    fourth.owner = HUMAN;
    for (let d = 1; d <= 5; d++) nextDay();
    expect(state.session.challenge.daysHeld).toBe(5);
    fourth.owner = GREEN;
    checkSession(state);
    expect(state.session.challenge.daysHeld).toBe(0);
    fourth.owner = HUMAN;
    checkSession(state);
    expect(state.session.challenge.daysHeld).toBe(0);
    for (let d = 1; d <= 6; d++) nextDay();
    expect([state.session.challenge.daysHeld, state.session.phase]).toEqual([6, "playing"]);
    nextDay();
    expect(state.session).toMatchObject(ended("challenge", HUMAN));
  });

  it("of an odd number the majority is the next whole town: 2 of 3, 3 of 5", () => {
    state.objects = state.objects.filter((o) => o !== fourth);
    expect(challengeProgress(state)?.towns).toEqual({ held: 2, needed: 2 });
    for (const x of [16, 20]) addTown(state, "order", ["villageHall"], { x, y: 24, owner: null });
    expect(challengeProgress(state)?.towns).toEqual({ held: 2, needed: 3 });
  });
});

describe("collector", () => {
  beforeEach(() => play("collector"));

  it("the combination on a hero of the human wins, worn or in the backpack; on an opponent's it does not", () => {
    red.artifacts.equipped.torso = "stargazerRegalia";
    checkSession(state);
    expect(state.session).toMatchObject(playing);
    const backpack = structuredClone(state);
    mine.artifacts.equipped.torso = "stargazerRegalia";
    checkSession(state);
    expect(state.session).toMatchObject(ended("challenge", HUMAN));

    state = backpack;
    state.heroes[0].artifacts.backpack = ["stargazerRegalia"];
    checkSession(state);
    expect(state.session).toMatchObject(ended("challenge", HUMAN));
  });

  it("the parts apart do not win; the progress is the most parts one hero carries", () => {
    const second = placeHero(state, { defId: ORDER_HEROES[1], owner: HUMAN, x: 12, y: 12 });
    expect(challengeProgress(state)).toEqual({ id: "collector", done: 0, goal: 3, daysLeft: null, towns: null, targets: [] });
    mine.artifacts.backpack = [PARTS[0]];
    second.artifacts.equipped.shoulders = PARTS[2];
    red.artifacts.backpack = [...PARTS];
    checkSession(state);
    expect(state.session).toMatchObject(playing);
    expect(challengeProgress(state)?.done).toBe(1);
    second.artifacts.backpack = [PARTS[1]];
    expect(challengeProgress(state)?.done).toBe(2);
    second.artifacts.backpack = [PARTS[0], PARTS[1]];
    checkSession(state);
    expect(state.session).toMatchObject(playing);
    second.artifacts = { ...second.artifacts, backpack: ["stargazerRegalia"] };
    expect(challengeProgress(state)?.done).toBe(3);
  });
});

describe("treasury", () => {
  for (const [size, amount] of [["S", 50_000], ["M", 100_000], ["L", 150_000]] as [MapSize, number][]) {
    it(`${size}: ${amount} gold win, one coin less does not, an opponent's gold counts nothing`, () => {
      play("treasury");
      state.session.size = size;
      state.players[RED].resources.gold = 999_999;
      state.players[HUMAN].resources.gold = amount - 1;
      checkSession(state);
      expect(state.session).toMatchObject(playing);
      expect(challengeProgress(state)).toMatchObject({ done: amount - 1, goal: amount });
      state.players[HUMAN].resources.gold = amount;
      checkSession(state);
      expect(state.session).toMatchObject(ended("challenge", HUMAN));
    });
  }
});

describe("huntRuler", () => {
  beforeEach(() => play("huntRuler"));
  const hunted = (playerId: number) => state.session.challenge.hunts.find((h) => h.playerId === playerId);

  for (const left of ["captured", "pool"] as const) {
    it(`a ruler beaten by the human wins at once (${left})`, () => {
      expect(checkSession(state, beat(green, HUMAN, left)).at(-1)).toEqual({ type: "gameOver", winner: HUMAN });
      expect(state.session).toMatchObject(ended("challenge", HUMAN));
      expect(challengeProgress(state)?.done).toBe(1);
    });
  }

  it("another hero of the opponent wins nothing, nor does the ruler's definition under another player", () => {
    const other = placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: 22, y: 12 });
    expect(checkSession(state, beat(other, HUMAN))).toEqual([]);
    // The red ruler left a battle, was hired by the green player and is beaten there.
    red.owner = GREEN;
    checkSession(state, beat(red, HUMAN));
    expect(state.session).toMatchObject(playing);
    expect(hunted(RED)?.heroDefId).toBe(red.defId);
  });

  it("a ruler that retreated from the human or surrendered to it is hunted on, under a new number too", () => {
    for (const left of ["retreat", "surrender"] as const) {
      expect(checkSession(state, beat(red, HUMAN, left))).toEqual([]);
      expect(hunted(RED)).toEqual({ playerId: RED, heroDefId: red.defId, daysOff: 0 });
      red = { ...red, id: state.nextId++ };
      state.heroes.push(red);
    }
    checkSession(state, beat(red, HUMAN));
    expect(state.session).toMatchObject(ended("challenge", HUMAN));
  });

  for (const [who, winner] of [["neutrals", null], ["another opponent", GREEN]] as const) {
    for (const left of ["captured", "pool", "retreat", "surrender"] as const) {
      it(`a ruler beaten by ${who} (${left}): the strongest hero of the same opponent is hunted`, () => {
        placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: 22, y: 12, army: [{ creature: "militia", count: 20 }] });
        const strong = placeHero(state, { defId: FOREST_HEROES[3], owner: RED, x: 22, y: 14, army: [{ creature: "militia", count: 200 }] });
        hunted(RED)!.daysOff = 3;
        expect(checkSession(state, beat(red, winner, left))).toEqual([{ type: "huntTargetChanged", playerId: RED, heroDefId: strong.defId }]);
        expect(hunted(RED)).toEqual({ playerId: RED, heroDefId: strong.defId, daysOff: 0 });
        expect(hunted(GREEN)?.heroDefId).toBe(green.defId);
        expect(state.session).toMatchObject(playing);
        checkSession(state, beat(strong, HUMAN));
        expect(state.session).toMatchObject(ended("challenge", HUMAN));
      });
    }
  }

  it("the strongest: a hero in a garrison counts, one on an errand does not, the smaller id wins a tie", () => {
    const army = (count: number) => [{ creature: "militia", count }];
    const errand = placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: towns[RED].x, y: towns[RED].y, army: army(500) });
    towns[RED].visitingHeroId = errand.id;
    errand.skills = [{ id: "scouting", level: 1 }];
    sendAway(state, errand, towns[RED], "borderTalks");
    const garrison = placeHero(state, { defId: FOREST_HEROES[3], owner: RED, x: towns[RED].x, y: towns[RED].y, army: army(50) });
    const twin = placeHero(state, { defId: FOREST_HEROES[4], owner: RED, x: 22, y: 14, army: army(50) });
    for (const h of [garrison, twin]) Object.assign(h, { skills: [], primary: { attack: 1, defense: 1, power: 1, knowledge: 1 }, artifacts: { equipped: {}, backpack: [], locked: [] } });
    towns[RED].garrisonHeroId = garrison.id;
    state.heroes.reverse();
    expect(targets(checkSession(state, beat(red, null)))).toEqual([{ type: "huntTargetChanged", playerId: RED, heroDefId: garrison.defId }]);
  });

  it("no hero left to hunt: the event carries null, and the next hero of the opponent is hunted as soon as it is there", () => {
    expect(targets(checkSession(state, beat(red, null)))).toEqual([{ type: "huntTargetChanged", playerId: RED, heroDefId: null }]);
    expect(hunted(RED)).toEqual({ playerId: RED, heroDefId: null, daysOff: 0 });
    expect(challengeProgress(state)?.targets).toEqual([green.defId]);
    for (let d = 0; d < 9; d++) expect(targets(nextDay())).toEqual([]);
    expect(hunted(RED)).toEqual({ playerId: RED, heroDefId: null, daysOff: 0 });
    const next = placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: 22, y: 12 });
    expect(checkSession(state)).toEqual([{ type: "huntTargetChanged", playerId: RED, heroDefId: next.defId }]);
    expect(checkSession(state)).toEqual([]);
  });

  it("a ruler off the map for seven day starts in a row: the strongest hero is hunted at the seventh", () => {
    const next = placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: 22, y: 12 });
    state.heroes = state.heroes.filter((h) => h !== red);
    const left = state.day;
    for (let d = 1; d <= 6; d++) {
      expect(targets(nextDay())).toEqual([]);
      expect(hunted(RED)?.daysOff).toBe(d);
    }
    expect(targets(nextDay())).toEqual([{ type: "huntTargetChanged", playerId: RED, heroDefId: next.defId }]);
    expect(state.day - left).toBe(7);
    expect(hunted(RED)).toEqual({ playerId: RED, heroDefId: next.defId, daysOff: 0 });
  });

  it("back on the map before that, or in a garrison, the count starts again; under another player it goes on", () => {
    state.heroes = state.heroes.filter((h) => h !== red);
    for (let d = 1; d <= 6; d++) nextDay();
    Object.assign(red, { x: towns[RED].x, y: towns[RED].y });
    towns[RED].garrisonHeroId = red.id;
    state.heroes.push(red);
    nextDay();
    expect(hunted(RED)?.daysOff).toBe(0);
    towns[RED].garrisonHeroId = null;
    red.owner = GREEN;
    nextDay();
    expect(hunted(RED)?.daysOff).toBe(1);
  });

  it("off the map for seven day starts with nobody to follow: the target is gone", () => {
    state.heroes = state.heroes.filter((h) => h !== red);
    const seen = [1, 2, 3, 4, 5, 6, 7].map(() => targets(nextDay()));
    expect(seen).toEqual([[], [], [], [], [], [], [{ type: "huntTargetChanged", playerId: RED, heroDefId: null }]]);
  });

  it("an opponent out of the game is dropped from the hunt without the event", () => {
    const beaten = beat(red, GREEN);
    strip(RED);
    expect(checkSession(state, beaten)).toEqual([{ type: "playerDefeated", playerId: RED }]);
    expect(state.session.challenge.hunts.map((h) => h.playerId)).toEqual([GREEN]);
    expect(challengeProgress(state)?.targets).toEqual([green.defId]);
  });

  it("so is one whose days without a town end on the day its ruler would have been off the map too long", () => {
    placeHero(state, { defId: FOREST_HEROES[2], owner: RED, x: 22, y: 12 });
    state.heroes = state.heroes.filter((h) => h !== red);
    towns[RED].owner = null;
    checkSession(state);
    const events = [1, 2, 3, 4, 5, 6, 7].flatMap(() => nextDay());
    expect(events).toContainEqual({ type: "playerDefeated", playerId: RED });
    expect(targets(events)).toEqual([]);
  });

  it("the progress names the hunted hero of every opponent still in the game", () => {
    expect(challengeProgress(state)).toEqual({ id: "huntRuler", done: 0, goal: 1, daysLeft: null, towns: null, targets: [red.defId, green.defId] });
  });
});

describe("challengeProgress", () => {
  it("is null in a game without a human and changes nothing", () => {
    play("treasury", 56);
    const before = JSON.stringify(state);
    expect(challengeProgress(state)).not.toBeNull();
    expect(JSON.stringify(state)).toBe(before);
    state.players[HUMAN].isHuman = false;
    expect(challengeProgress(state)).toBeNull();
  });

  it("lastRuler counts the opponents out of the game of those at the start; the days left end at 0", () => {
    play("lastRuler", 56);
    state.day = 16;
    expect(challengeProgress(state)).toEqual({ id: "lastRuler", done: 0, goal: 2, daysLeft: 40, towns: null, targets: [] });
    strip(GREEN);
    checkSession(state);
    state.day = 60;
    expect(challengeProgress(state)).toMatchObject({ done: 1, goal: 2, daysLeft: 0 });
  });
});

describe("a new game's challenge", () => {
  const setup = (extra: object = {}) => ({ ...gameOptions(3), cheats: false, ...extra });
  const base = { daysHeld: 0, hunts: [] };

  it("is the last ruler without a limit when none is chosen", () => {
    const { session } = newGame(setup());
    expect(session.challenge).toEqual({ id: "lastRuler", dayLimit: null, ...base });
    expect(session.outcome).toBeNull();
    expect(newGame(setup({ dayLimit: null })).session.challenge.dayLimit).toBeNull();
  });

  it("is the chosen one with its limit; the hunt starts with the starting hero of every opponent", () => {
    for (const id of IDS.slice(0, 4)) expect(newGame(setup({ challenge: id, dayLimit: 56 })).session.challenge).toEqual({ id, dayLimit: 56, ...base });
    const players = [...gameOptions(3).players, { color: "green", faction: "forest", isHuman: false }];
    const game = newGame(setup({ challenge: "huntRuler", players }));
    const ruler = (owner: number) => game.heroes.find((h) => h.owner === owner)!.defId;
    expect(game.session.challenge.hunts).toEqual([1, 2].map((playerId) => ({ playerId, heroDefId: ruler(playerId), daysOff: 0 })));
  });

  it("an unknown id and a limit below one day throw, a limit of one day does not", () => {
    for (const challenge of ["", "nobody", "toString"]) expect(() => newGame(setup({ challenge })), challenge).toThrow(/challenge/);
    for (const dayLimit of [0, -1, 0.5, Number.NaN]) expect(() => newGame(setup({ dayLimit })), String(dayLimit)).toThrow(/day limit/);
    expect(newGame(setup({ dayLimit: 1 })).session.challenge.dayLimit).toBe(1);
  });

  it("a game without a human has the last ruler and no limit, whatever it was given", () => {
    const players = gameOptions(3).players.map((p) => ({ ...p, isHuman: false }));
    const plain = newGame(setup({ players }));
    expect(plain.session.challenge).toEqual({ id: "lastRuler", dayLimit: null, ...base });
    for (const id of IDS) expect(newGame(setup({ players, challenge: id, dayLimit: 56 }))).toEqual(plain);
  });
});

describe("the targets the progress names", () => {
  it("are those of opponents still in the game, also after the game has ended", () => {
    play("huntRuler");
    strip(RED);
    checkSession(state, beat(green, HUMAN));
    expect(state.session.phase).toBe("over");
    expect(state.players[RED].eliminated).toBe(true);
    expect(challengeProgress(state)?.targets).toEqual([green.defId]);
  });

  it("are empty after a conquest", () => {
    play("huntRuler");
    strip(RED);
    strip(GREEN);
    checkSession(state);
    expect(state.session.outcome?.reason).toBe("conquest");
    expect(challengeProgress(state)?.targets).toEqual([]);
  });
});
