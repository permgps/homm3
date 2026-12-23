// The day start inside a computer player's turn, through the real commands, the real AI run and the real presenters:
// the window of the returns, the level-up that waits, then the end of the turn; and the order of windows when a new
// week, a captivity message, a return and a level-up come on one day.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEVEL_EXP, TOWNLESS_DAYS, createWorld, rankTitlesOf, type GameState, type Hero, type TownObject } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, answerLevels, captivityWorld, holdHero, placeHero } from "../testWorld";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useHeroUI } = await import("../hero/heroController");
const { closeNews, useCaptivityNews } = await import("../captivity/news");
const { sessionController } = await import("../session/sessionController");
const { useReturnNews } = await import("./news");
const { shownScene } = await import("../bonds/news");

type Controller = InstanceType<typeof GameController>;

let state: GameState;
let towns: TownObject[];
let controller: Controller;

beforeEach(() => {
  const made = captivityWorld();
  state = made.state;
  towns = made.towns;
  useUI.setState({ dialog: null });
});

/** A hero of the human due tomorrow with a success all but sure, 100 experience short of its next level. */
function due(defId: string): Hero {
  const hero = placeHero(state, { defId, owner: 0, x: 0, y: 0, level: 6 });
  hero.ranks = [rankTitlesOf(hero.classId, 5)[0]];
  state.heroes.pop();
  hero.exp = LEVEL_EXP[7] - 100;
  hero.skills = [{ id: "logistics", level: 1 }];
  state.absences.push({ hero, owner: 0, errand: "escortCaravan", step: null, townId: towns[0].id, returnDay: state.day + 1 });
  return hero;
}

function start(): void {
  controller = new GameController();
  controller.setWorld(createWorld(state));
}

const humanAgain = () => vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([0, false, false]), { timeout: 20_000 });
const windows = () => ({
  dialog: useUI.getState().dialog?.title ?? null,
  captivity: useCaptivityNews.getState().open,
  returns: useReturnNews.getState().open,
  levelUp: useHeroUI.getState().levelUpHeroId,
});

describe("a return on a day that starts inside a computer player's turn", () => {
  it("opens one window, then offers the level-up, then lets the turn end", async () => {
    const hero = due(ORDER_HEROES[0]);
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(state.day).toBe(1);
    expect(windows()).toEqual({ dialog: null, captivity: false, returns: true, levelUp: null });
    expect(useReturnNews.getState().rows).toMatchObject([{ heroId: hero.id, title: "Проводить обоз", outcome: "success" }]);

    controller.closeReturns();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    expect(await controller.runResult({ type: "endTurn" })).toEqual({ ok: false, reason: "pendingChoice" });
    expect(await answerLevels(controller, hero.id)).toEqual(["skill 7"]);
    expect(useHeroUI.getState().levelUpHeroId).toBeNull();
    expect((await controller.runResult({ type: "endTurn" })).ok).toBe(true);
    await humanAgain();
    expect(state.day).toBe(2);
  }, 30_000);

  it("keeps the order: new week, captivity messages, returns, level-up", async () => {
    state.day = 6;
    const hero = due(ORDER_HEROES[0]);
    const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1] });
    captive.escapeDay = 7;
    captive.capturedDay = 6;
    captive.serviceDay = 20;
    holdHero(state, { defId: FOREST_HEROES[0], owner: 1, town: towns[0] }).serviceDay = 20;
    start();
    void controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(useUI.getState().dialog).not.toBeNull(), { timeout: 20_000 });
    expect(windows()).toEqual({ dialog: "Неделя 2", captivity: false, returns: false, levelUp: null });

    controller.closeDialog(useUI.getState().dialog!.buttons[0]);
    await humanAgain();
    expect(windows()).toEqual({ dialog: null, captivity: true, returns: true, levelUp: null });
    closeNews();
    controller.closeReturns();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    expect(windows()).toMatchObject({ captivity: false, returns: false });
    await answerLevels(controller, hero.id);
  }, 30_000);

  it("puts the scene of a bonded pair behind the returns", async () => {
    const hero = due(ORDER_HEROES[0]);
    const visitor = placeHero(state, { defId: "forestSeerVane", owner: 0, x: towns[0].x, y: towns[0].y });
    towns[0].visitingHeroId = visitor.id;
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect([useReturnNews.getState().open, shownScene()]).toEqual([true, null]);
    controller.closeReturns();
    expect(shownScene()?.title).toBe("Родня · в городе");
    expect(useHeroUI.getState().levelUpHeroId).toBeNull();
    controller.readBondScene();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    await answerLevels(controller, hero.id);
  }, 30_000);

  it("lists two heroes of one day in one window", async () => {
    const first = due(ORDER_HEROES[0]);
    towns[2].owner = 0;
    const second = due(ORDER_HEROES[1]);
    state.absences[1].townId = towns[2].id;
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(useReturnNews.getState().rows.map((r) => r.heroId)).toEqual([first.id, second.id]);
  }, 30_000);

  it("skipDays reads the window and stops at the level-up it offers", async () => {
    const hero = due(ORDER_HEROES[0]);
    start();
    await expect(controller.skipDays(4)).resolves.toBe(1);
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    expect(useReturnNews.getState().rows).toEqual([]);
    await answerLevels(controller, hero.id);
  }, 30_000);

  it("the title of the level stands with the level-up: after the window, after the skill, and the computer waits for both", async () => {
    // The day starts in the command that ends the last computer player's turn.
    const hero = due(ORDER_HEROES[0]);
    Object.assign(hero, { level: 4, exp: LEVEL_EXP[5] - 100, ranks: [] });
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(windows()).toEqual({ dialog: null, captivity: false, returns: true, levelUp: null });
    controller.closeReturns();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    expect(await answerLevels(controller, hero.id)).toEqual(["skill 5", "title 5"]);
    expect(useHeroUI.getState().levelUpHeroId).toBeNull();
    expect((await controller.runResult({ type: "endTurn" })).ok).toBe(true);
    await humanAgain();
    expect(state.day).toBe(2);
  }, 30_000);

  it("a hero that comes back with nothing but a title waiting is asked for it after the window", async () => {
    const hero = due(ORDER_HEROES[0]);
    Object.assign(hero, { exp: LEVEL_EXP[6], ranks: [] });
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(windows()).toMatchObject({ returns: true, levelUp: null });
    expect(await controller.runResult({ type: "endTurn" })).toEqual({ ok: false, reason: "pendingChoice" });
    controller.closeReturns();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(hero.id));
    expect(await answerLevels(controller, hero.id)).toEqual(["title 5"]);
    expect((await controller.runResult({ type: "endTurn" })).ok).toBe(true);
    await humanAgain();
  }, 30_000);
});

describe("a day start that ends the game", () => {
  /** The next day start puts the last rival out: it has a hero in a corner, no town and one day left; the human's towns are held. */
  function lastRival(): void {
    state.players[2].eliminated = true;
    towns[2].owner = null;
    towns[1].owner = null;
    placeHero(state, { defId: FOREST_HEROES[1], owner: 1, x: 0, y: 0, army: [{ creature: "militia", count: 1 }] });
    state.players[1].daysWithoutTown = TOWNLESS_DAYS - 1;
    for (const o of state.objects) if (o.kind === "town") o.garrison = [{ creature: "militia", count: 5000 }];
  }

  it("shows the summary alone: neither the returns, nor the messages, nor the level-up and the title still waiting", async () => {
    lastRival();
    const hero = due(ORDER_HEROES[0]);
    Object.assign(hero, { level: 4, exp: LEVEL_EXP[5] - 100, ranks: [] });
    const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[0] });
    Object.assign(captive, { holder: 1, escapeDay: state.day + 1 });
    start();
    useUI.setState({ screen: "game" });
    await controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(useUI.getState().screen).toBe("summary"), { timeout: 20_000 });
    expect([state.session.phase, state.session.winner]).toEqual(["over", 0]);
    // The level-up and the title do wait in the state.
    expect(state.heroes.find((h) => h.id === hero.id)!.levelUps.map((l) => l.level)).toEqual([5]);
    const nothing = { dialog: null, captivity: false, returns: false, levelUp: null };
    expect(windows()).toEqual(nothing);
    // What the keys would do had a window been left open: reading it offers nothing any more.
    controller.closeReturns();
    closeNews();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(windows()).toEqual(nothing);
    useUI.setState({ screen: "game" });
  }, 30_000);

  it("closes the level-up on screen and forgets the heroes behind it in the queue", async () => {
    const first = due(ORDER_HEROES[0]);
    const second = due(ORDER_HEROES[1]);
    state.absences = [];
    state.heroes.push(first, second);
    for (const h of [first, second]) Object.assign(h, { exp: LEVEL_EXP[6], ranks: [] });
    start();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(first.id));
    sessionController.showSummary();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect([useUI.getState().screen, useHeroUI.getState().levelUpHeroId]).toEqual(["summary", null]);
    useUI.setState({ screen: "game" });
  });
});

it("the read-only screen of a hero away closes when the hero is back: the window tells where it is", async () => {
  const hero = due(ORDER_HEROES[0]);
  start();
  expect(controller.hero.openDirect(hero.id)).toBe(true);
  await controller.run({ type: "endTurn" });
  await humanAgain();
  expect([useHeroUI.getState().heroScreenId, useReturnNews.getState().open]).toEqual([null, true]);
}, 30_000);
