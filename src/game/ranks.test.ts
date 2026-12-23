// Titles through the commands: a waiting title blocks what a waiting skill blocks, whoever's turn it is; it is derived,
// so a loaded save and a replay see the same choice; and a hero keeps its titles wherever it goes.
// Oracle: docs/mechanics/rank-titles.md#edge-cases.
import { describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  RANK_TITLES,
  aiStep,
  bestRank,
  createWorld,
  deserializeGame,
  dispatch,
  hasPendingChoice,
  heroBonuses,
  heroMovementPoints,
  pendingRank,
  rankTitlesOf,
  runAiTurn,
  serializeGame,
  total,
  type Command,
  type GameState,
  type Hero,
  type TownObject,
  type World,
} from "../game";
import { FOREST_HEROES, ORDER_HEROES, addMonster, captivityWorld, comeBack, holdHero, placeHero, sendAway } from "./testing";

const lateGame = Object.values(import.meta.glob("./testing/saves/v10-late-game.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>)[0];

const ME = 0;
const AI = 1;
const [MARSHAL] = ORDER_HEROES;

/** The captivity world with a marshal of the human at (10, 10): of level 5, its skills learnt, its title waiting. */
function waiting(change: Partial<Hero> = {}): { world: World; hero: Hero; towns: [TownObject, TownObject, TownObject] } {
  const { state, towns } = captivityWorld();
  const hero = placeHero(state, { defId: MARSHAL, owner: ME, x: 10, y: 10, level: 5 });
  Object.assign(hero, change);
  return { world: createWorld(state), hero, towns };
}

function expectRefused(world: World, cmd: Command, reason: string): void {
  const before = JSON.stringify(world.state);
  expect(dispatch(world, cmd), JSON.stringify(cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(world.state)).toBe(before);
}

const play = (world: World, cmd: Command) => {
  const r = dispatch(world, cmd);
  expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
  return r.ok ? r.events : [];
};

/** Answers everything the human's heroes wait for with the first offer; what was answered, in order. */
function answerAll(world: World): string[] {
  const done: string[] = [];
  for (const id of world.state.heroes.filter((h) => h.owner === ME).map((h) => h.id)) {
    for (let i = 0; i < 100 && hasPendingChoice(world.state, id); i++) {
      const hero = world.state.heroes.find((h) => h.id === id)!;
      const rank = pendingRank(hero);
      done.push(rank ? `title ${rank.level}` : `skill ${hero.levelUps[0].level}`);
      play(world, rank ? { type: "chooseRank", heroId: id, rank: rank.titles[0] } : { type: "chooseLevelUpSkill", heroId: id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
    }
  }
  return done;
}

describe("a waiting title blocks the hero and the end of the turn", () => {
  it("every other command of the hero and the end of the turn wait for it, another hero goes on; then all go on", () => {
    const { world, hero, towns } = waiting();
    // It stands at the gates of its town, where it could go on an errand.
    Object.assign(hero, { x: towns[ME].x, y: towns[ME].y });
    towns[ME].visitingHeroId = hero.id;
    world.state.players[ME].errands = [{ errand: "clearRoad", step: null }];
    const other = placeHero(world.state, { defId: ORDER_HEROES[1], owner: ME, x: 14, y: 14 });
    const ready = createWorld(world.state);
    const move = { type: "planRoute", heroId: hero.id, target: { x: 6, y: 5 } } as const;
    expectRefused(ready, move, "pendingChoice");
    expectRefused(ready, { type: "moveStep", heroId: hero.id }, "pendingChoice");
    expectRefused(ready, { type: "setAsleep", heroId: hero.id, asleep: true }, "pendingChoice");
    expectRefused(ready, { type: "dismissHero", heroId: hero.id }, "pendingChoice");
    expectRefused(ready, { type: "sendOnErrand", heroId: hero.id, townId: towns[0].id, slot: 0 }, "pendingChoice");
    expectRefused(ready, { type: "splitArmyStack", ref: { kind: "hero", heroId: hero.id }, fromSlot: 0, toSlot: 1, count: 5 }, "pendingChoice");
    expectRefused(ready, { type: "endTurn" }, "pendingChoice");
    play(ready, { type: "planRoute", heroId: other.id, target: { x: 15, y: 14 } });

    expect(play(ready, { type: "chooseRank", heroId: hero.id, rank: "breachCommander" })).toEqual([{ type: "rankChosen", heroId: hero.id, rank: "breachCommander" }]);
    play(ready, move);
    play(ready, { type: "moveStep", heroId: hero.id });
    play(ready, { type: "endTurn" });
    expect(ready.state.currentPlayer).toBe(AI);
  });

  it("a computer player's turn: its own hero's title stops it and is answered first; the human's waits and may be answered then", () => {
    const { world, hero } = waiting();
    const { state } = world;
    const rival = placeHero(state, { defId: FOREST_HEROES[0], owner: AI, x: 20, y: 14, level: 10 });
    state.currentPlayer = AI;
    const turn = createWorld(state);
    // The AI stands before its hero's two titles; the end of its turn is refused until they are chosen.
    expectRefused(turn, { type: "endTurn" }, "pendingChoice");
    expect([aiStep(turn, AI)?.command, aiStep(turn, AI)?.command].map((c) => c?.type)).toEqual(["chooseRank", "chooseRank"]);
    expect(rival.ranks.map((id) => RANK_TITLES[id as keyof typeof RANK_TITLES].level)).toEqual([5, 10]);
    // The human answers in the middle of that turn.
    expect(hasPendingChoice(turn.state, hero.id)).toBe(true);
    play(turn, { type: "chooseRank", heroId: hero.id, rank: "wallCommander" });
    expect(hero.ranks).toEqual(["wallCommander"]);
    expect(runAiTurn(turn, AI, { stopAtHumanBattle: false }).stoppedAt).toBe("endTurn");
    expect(turn.state.currentPlayer).toBe(2);
  });

  it("the end of a battle: the skills it brought come first, then the title, then the turn goes on", () => {
    const { world, hero } = waiting({ level: 4, exp: 4590, army: [{ creature: "militia", count: 300 }] });
    const foe = addMonster(world.state, { x: 11, y: 10, creature: "militia", count: 20 });
    const turn = createWorld(world.state);
    const events = play(turn, { type: "quickBattle", heroId: hero.id, target: { kind: "monster", id: foe.id } });
    expect(events.map((e) => e.type)).toContain("levelUp");
    expect([hero.level, hero.levelUps.length, pendingRank(hero)]).toEqual([5, 1, null]);
    expectRefused(turn, { type: "chooseRank", heroId: hero.id, rank: "wallCommander" }, "invalid");
    expectRefused(turn, { type: "endTurn" }, "pendingChoice");
    play(turn, { type: "chooseLevelUpSkill", heroId: hero.id, choice: 0 });
    expectRefused(turn, { type: "endTurn" }, "pendingChoice");
    expect(answerAll(turn)).toEqual(["title 5"]);
    play(turn, { type: "endTurn" });
  });

  it("a computer player that attacks the human: its turn goes on after the human's waiting titles are answered", () => {
    const { world, hero } = waiting({ level: 10 });
    const { state } = world;
    // Another hero of the human stands in the open before a much stronger one of the computer.
    const prey = placeHero(state, { defId: ORDER_HEROES[1], owner: ME, x: 21, y: 14, army: [{ creature: "militia", count: 1 }] });
    placeHero(state, { defId: FOREST_HEROES[0], owner: AI, x: 20, y: 14, army: [{ creature: "militia", count: 400 }] });
    state.players[AI].explored.fill(1);
    state.currentPlayer = AI;
    const turn = createWorld(state);
    const { commands, stoppedAt } = runAiTurn(turn, AI, { stopAtHumanBattle: false });
    expect(commands).toContainEqual(expect.objectContaining({ type: "startBattle", target: { kind: "hero", id: prey.id } }));
    expect(commands.filter((c) => c.type === "chooseRank")).toEqual([
      { type: "chooseRank", heroId: hero.id, rank: "wallCommander" },
      { type: "chooseRank", heroId: hero.id, rank: "warlord" },
    ]);
    expect(stoppedAt).toBe("endTurn");
    expect([hero.ranks, hasPendingChoice(turn.state, hero.id)]).toEqual([["wallCommander", "warlord"], false]);
  });
});

describe("a hero that jumps over both levels", () => {
  const ORDER = [2, 3, 4, 5].map((l) => `skill ${l}`).concat("title 5", [6, 7, 8, 9, 10].map((l) => `skill ${l}`), "title 10");

  it("through commands: the skill of 10 is refused while the title of 5 waits", () => {
    const { world, hero } = waiting({ level: 1, exp: 0 });
    world.state.cheats = true;
    play(world, { type: "cheatGrantExperience", heroId: hero.id, amount: 14_700 });
    for (let i = 0; i < 4; i++) play(world, { type: "chooseLevelUpSkill", heroId: hero.id, choice: 0 });
    expect(hero.levelUps[0].level).toBe(6);
    expectRefused(world, { type: "chooseLevelUpSkill", heroId: hero.id, choice: 0 }, "pendingChoice");
    expect(answerAll(world)).toEqual(ORDER.slice(4));
    expect(hero.ranks).toEqual(["wallCommander", "warlord"]);
  });

  it("back from an errand at a day start inside a computer player's turn, after waiting away, in captivity and in the pool", () => {
    // Its levels and its title of 5 wait while the hero is away; nothing of it blocks anybody.
    const { state, towns } = captivityWorld();
    state.cheats = true;
    const hero = placeHero(state, { defId: MARSHAL, owner: ME, x: towns[0].x, y: towns[0].y });
    placeHero(state, { defId: ORDER_HEROES[1], owner: ME, x: 14, y: 14 });
    towns[0].visitingHeroId = hero.id;
    sendAway(state, hero, towns[0], "tendVillage");
    // As if a second reward had come on the way: everything up to level 10 is on it.
    hero.level = 5;
    hero.exp = 4600;
    expect(pendingRank(hero)).toEqual({ level: 5, titles: ["wallCommander", "breachCommander"] });
    expect(hasPendingChoice(state, hero.id)).toBe(false);
    expect(dispatch(createWorld(state), { type: "chooseRank", heroId: hero.id, rank: "wallCommander" })).toEqual({ ok: false, reason: "invalid" });
    // The human is last in the turn order: the day starts within the turn of the player before it.
    comeBack(state, hero.id, "nothing");
    state.currentPlayer = AI;
    const turn = createWorld(state);
    expect(hasPendingChoice(state, hero.id)).toBe(true);
    // The computer player moves on; the human's choice waits, and may be given now.
    expect(runAiTurn(turn, AI, { stopAtHumanBattle: false }).stoppedAt).toBe("endTurn");
    play(turn, { type: "chooseRank", heroId: hero.id, rank: "breachCommander" });
    expect(hero.ranks).toEqual(["breachCommander"]);

    // The same order for a hero whose levels waited in the pool and in captivity.
    for (const place of ["pool", "captivity"] as const) {
      const w = captivityWorld();
      const held = holdHero(w.state, { defId: MARSHAL, owner: ME, town: w.towns[1], level: 1 });
      w.state.cheats = true;
      const h = held.hero;
      w.state.captives = [];
      w.state.heroes.push(h);
      play(createWorld(w.state), { type: "cheatGrantExperience", heroId: h.id, amount: 14_700 });
      w.state.heroes.pop();
      if (place === "captivity") {
        w.state.captives = [held];
        play(createWorld(w.state), { type: "ransomHero", heroId: h.id, townId: w.towns[0].id });
      } else {
        w.state.heroPool.push({ defId: h.defId, saved: h });
        w.state.players[ME].tavern = [h.defId, null];
        play(createWorld(w.state), { type: "hireHero", townId: w.towns[0].id, slot: 0 });
      }
      const back = createWorld(w.state);
      expect(answerAll(back), place).toEqual(ORDER);
      expect(back.state.heroes[0].ranks, place).toEqual(["wallCommander", "warlord"]);
    }
  });
});

describe("titles stay with the hero", () => {
  const TITLES = ["breachCommander", "quartermaster"];
  const works = (state: GameState, heroId: number) => total(heroBonuses(state, heroId), "goldPerDay");

  it("in captivity, back in the tavern and hired again", () => {
    const { state, towns } = captivityWorld();
    const { hero } = holdHero(state, { defId: MARSHAL, owner: ME, town: towns[1], level: 10 });
    hero.ranks = [...TITLES];
    state.currentPlayer = AI;
    play(createWorld(state), { type: "releaseCaptive", heroId: hero.id });
    expect(state.heroPool.find((e) => e.defId === MARSHAL)?.saved?.ranks).toEqual(TITLES);
    state.currentPlayer = ME;
    const slot = state.players[ME].tavern.indexOf(MARSHAL) as 0 | 1;
    play(createWorld(state), { type: "hireHero", townId: towns[0].id, slot });
    const hired = state.heroes.find((h) => h.defId === MARSHAL)!;
    expect(hired.ranks).toEqual(TITLES);
    expect(pendingRank(hired)).toBeNull();
    expect(works(state, hired.id)).toBe(250);
  });

  it("in another player's service", () => {
    const { state, towns } = captivityWorld();
    const { hero } = holdHero(state, { defId: MARSHAL, owner: ME, town: towns[1], level: 10, day: 0 });
    hero.ranks = [...TITLES];
    state.day = 14;
    state.currentPlayer = AI;
    play(createWorld(state), { type: "recruitCaptive", heroId: hero.id });
    const serving = state.heroes.find((h) => h.id === hero.id)!;
    expect([serving.owner, serving.ranks]).toEqual([AI, TITLES]);
    expect(works(state, serving.id)).toBe(250);
    expect(serving.maxMp).toBe(heroMovementPoints(state, serving));
  });

  it("away on an errand and back", () => {
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: MARSHAL, owner: ME, x: towns[0].x, y: towns[0].y, level: 10 });
    hero.ranks = [...TITLES];
    towns[0].visitingHeroId = hero.id;
    sendAway(state, hero, towns[0], "tendVillage");
    expect(state.absences[0].hero.ranks).toEqual(TITLES);
    comeBack(state, hero.id, "nothing");
    expect(state.heroes.find((h) => h.id === hero.id)?.ranks).toEqual(TITLES);
    expect(hasPendingChoice(state, hero.id)).toBe(false);
  });
});

describe("a save", () => {
  /** The hero of level 11 of the recorded late game, a seer of the human. */
  const veteran = (state: GameState) => state.heroes.find((h) => h.level === 11)!;

  it("a hero of the version 10 sample is offered its missed titles, and the turn waits for them", () => {
    const world = createWorld(deserializeGame(lateGame));
    const hero = veteran(world.state);
    expect([hero.owner, hero.classId, hero.ranks]).toEqual([ME, "seer", []]);
    expect(pendingRank(hero)).toEqual({ level: 5, titles: ["herbalist", "stormcaller"] });
    expectRefused(world, { type: "endTurn" }, "pendingChoice");
    // No other hero of the sample has reached level 5.
    expect(answerAll(world)).toEqual(["title 5", "title 10"]);
    expect(hero.ranks).toEqual(["herbalist", "diviner"]);
    play(world, { type: "endTurn" });
  });

  it("the computer player takes the missed titles of its heroes the same way", () => {
    const { state } = createWorld(deserializeGame(lateGame));
    const hero = veteran(state);
    hero.owner = AI;
    // The human's other heroes stay as they are.
    state.currentPlayer = AI;
    const world = createWorld(state);
    const wanted = [bestRank(state, hero, rankTitlesOf("seer", 5)), bestRank(state, hero, rankTitlesOf("seer", 10))];
    const { commands } = runAiTurn(world, AI, { stopAtHumanBattle: false });
    expect(commands.slice(0, 2)).toEqual(wanted.map((rank) => ({ type: "chooseRank", heroId: hero.id, rank })));
  });

  it("a game saved and loaded in the middle of the choices waits for the same title", () => {
    const { world, hero } = waiting({ level: 1, exp: 0 });
    world.state.cheats = true;
    play(world, { type: "cheatGrantExperience", heroId: hero.id, amount: 14_700 });
    const answers: string[][] = [[], []];
    let reloaded = createWorld(deserializeGame(serializeGame(world.state)));
    for (let i = 0; i < 11; i++) {
      const [a, b] = [world, reloaded].map((w) => w.state.heroes[0]);
      expect(pendingRank(b)).toEqual(pendingRank(a));
      for (const [k, w] of [world, reloaded].entries()) {
        const h = w.state.heroes[0];
        const rank = pendingRank(h);
        const cmd: Command = rank ? { type: "chooseRank", heroId: h.id, rank: rank.titles[1] } : { type: "chooseLevelUpSkill", heroId: h.id, choice: 0 };
        answers[k].push(JSON.stringify(cmd));
        play(w, cmd);
      }
      reloaded = createWorld(deserializeGame(serializeGame(reloaded.state)));
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[0].filter((c) => c.includes("chooseRank"))).toHaveLength(2);
    expect(JSON.stringify(reloaded.state)).toBe(JSON.stringify(world.state));
    expect(hasPendingChoice(world.state, hero.id)).toBe(false);
  });
});
