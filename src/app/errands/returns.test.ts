// The day start inside a computer player's turn, through the real commands, the real AI run and the real presenters:
// the window of the returns, the level-up that waits, then the end of the turn; and the order of windows when a new
// week, a captivity message, a return and a level-up come on one day.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEVEL_EXP, createWorld, type GameState, type Hero, type TownObject } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, holdHero, placeHero } from "../testWorld";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useHeroUI } = await import("../hero/heroController");
const { closeNews, useCaptivityNews } = await import("../captivity/news");
const { useReturnNews } = await import("./news");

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
    while (useHeroUI.getState().levelUpHeroId !== null) await controller.hero.choose(state.heroes.find((h) => h.id === hero.id)!.levelUps[0].skills.length > 0 ? 0 : null);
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
    while (useHeroUI.getState().levelUpHeroId !== null) await controller.hero.choose(state.heroes.find((h) => h.id === hero.id)!.levelUps[0].skills.length > 0 ? 0 : null);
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
    while (useHeroUI.getState().levelUpHeroId !== null) await controller.hero.choose(state.heroes.find((h) => h.id === hero.id)!.levelUps[0].skills.length > 0 ? 0 : null);
  }, 30_000);
});
