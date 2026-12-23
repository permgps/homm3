// Small faults of the captivity screens, each through the controller or the real presenters.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chooseAction, createWorld, sideController, type Command, type GameEvent, type GameState, type Hero, type TownObject } from "../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, holdHero, placeHero } from "./testWorld";

interface Shown {
  title: string;
  text: string;
  buttons: { label: string; action?: () => void }[];
}
const shown: Shown[] = [];
/** The button of a window the test presses. */
let press = "";
const answer = (d: Shown) => {
  shown.push(d);
  d.buttons.find((b) => b.label === press)?.action?.();
  return Promise.resolve();
};
vi.mock("./feedback", () => ({ ask: (d: Shown) => answer(d), showDialog: (d: Shown) => void shown.push(d), toast: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("./audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");
const { presentEvents } = await import("./presenters");
const { openCaptiveCard, useCaptivityNews } = await import("./captivity/news");
const { useUI } = await import("./store");
const { skipDays } = await import("./skipDays");

let state: GameState;
let towns: TownObject[];
beforeEach(() => {
  const made = captivityWorld();
  state = made.state;
  towns = made.towns;
  shown.length = 0;
  press = "";
});

function started() {
  const controller = new GameController();
  controller.setWorld(createWorld(state));
  const send = (cmd: Command): GameEvent[] => {
    const result = controller["exec"](cmd, "byCaller");
    if (!result.ok) throw new Error(`${cmd.type} refused: ${result.reason}`);
    return result.events;
  };
  return { controller, send };
}

describe("the card of a captive row", () => {
  it("counts as closed once its hero has left the list", () => {
    const captive = holdHero(state, { defId: FOREST_HEROES[0], owner: 1, town: towns[0] });
    const { send } = started();
    openCaptiveCard(captive.hero.id);
    send({ type: "setRansomAllowed", heroId: captive.hero.id, allowed: false });
    expect(useCaptivityNews.getState().card).toBe(captive.hero.id);
    send({ type: "releaseCaptive", heroId: captive.hero.id });
    expect(useCaptivityNews.getState().card).toBeNull();
  });
});

describe("the confirmation of a release", () => {
  it("promises the former master only while that player is in the game", () => {
    const captive = holdHero(state, { defId: FOREST_HEROES[0], owner: 1, town: towns[0] });
    const { controller } = started();
    controller.town.askRelease(captive.hero.id);
    expect(shown[0].text).toContain("вернётся к прежнему хозяину");
    state.players[1].eliminated = true;
    controller.town.askRelease(captive.hero.id);
    expect(shown[1].text).not.toContain("вернётся");
    expect(shown[1].text).toBe(`${captive.hero.name} уйдёт на волю: прежнего хозяина в партии уже нет. Вернуть пленника будет нельзя.`);
  });
});

describe("skipDays after a computer player's run has failed", () => {
  it("resolves with the day reached and closes no window any more", async () => {
    let closed = 0;
    const host = {
      hasGame: true,
      state,
      aiBusy: false,
      driverBusy: false,
      runFailures: 0,
      closeReturns: () => void closed++,
      readBondScene: () => {},
      run: async () => {
        state.currentPlayer = 1;
        host.runFailures += 1;
      },
    };
    useUI.setState({ dialog: null });
    const done = skipDays(host, 5);
    await expect(Promise.race([done, new Promise((r) => setTimeout(() => r("never"), 1000))])).resolves.toBe(0);
    useCaptivityNews.setState({ open: true, lines: ["x"] });
    await new Promise((r) => setTimeout(r, 80));
    expect(useCaptivityNews.getState().open).toBe(true);
    useCaptivityNews.setState({ open: false, lines: [] });
    state.currentPlayer = 0;
  });
});

/** A battle of the human's hero against a far stronger hero of a computer player, at the human's first turn. */
function battle() {
  const mine = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 1, y: 1, army: [{ creature: "militia", count: 20 }] });
  const foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 3, y: 1, army: [{ creature: "militia", count: 2000 }] });
  const { controller, send } = started();
  let events = send({ type: "startBattle", heroId: mine.id, target: { kind: "hero", id: foe.id } });
  const mineToMove = () => {
    const b = state.battle!;
    return sideController(state, b, b.units.find((u) => u.id === b.activeId)!.side) === "human";
  };
  while (state.battle && !mineToMove()) events = send({ type: "battleAction", action: chooseAction(state, state.battle) });
  expect(state.battle).not.toBeNull();
  return { controller, send, mine, events };
}

describe("the result window after the hero left the battle", () => {
  async function result(kind: "retreat" | "surrender"): Promise<{ text: string; mine: Hero; events: GameEvent[] }> {
    const { controller, send, mine } = battle();
    const events = send({ type: "battleAction", action: { type: kind } });
    await presentEvents(controller["presenterHost"](), events);
    return { text: shown[0].text, mine, events };
  }

  it("says after a retreat that the army is lost and the hero lives", async () => {
    const { text, mine } = await result("retreat");
    expect(text).not.toContain("пал в бою");
    expect(text).toContain(`${mine.name} отступает с поля боя: армия потеряна, но сам герой уходит живым.`);
  });

  it("says after a surrender what was paid, and neither a death nor a destroyed army", async () => {
    const { text, mine, events } = await result("surrender");
    const cost = events.find((e) => e.type === "heroSurrendered")!.cost;
    expect(text).not.toMatch(/пал в бою|уничтожена|разбита|потеряна/);
    expect(text).toContain(`${mine.name} сдаётся и откупается за ${cost} золота. Уцелевшее войско уходит вместе с героем.`);
  });
});

describe("«Новая карта» in the window of the last hero", () => {
  it("leads into the new game without the summary of the old one over it", async () => {
    towns[0].owner = 1;
    const { controller, send } = started();
    const mine = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 1, y: 1, army: [{ creature: "militia", count: 1 }] });
    const foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 3, y: 1, army: [{ creature: "militia", count: 2000 }] });
    let events = send({ type: "startBattle", heroId: mine.id, target: { kind: "hero", id: foe.id } });
    for (let b = state.battle; b; b = state.battle) {
      const side = b.units.find((u) => u.id === b!.activeId)!.side;
      events = send({ type: "battleAction", action: sideController(state, b, side) === "human" ? { type: "defend" } : chooseAction(state, b) });
    }
    expect(events.some((e) => e.type === "gameOver")).toBe(true);
    useUI.setState({ screen: "game", dialog: null });
    press = "Новая карта";
    await presentEvents(controller["presenterHost"](), events);
    expect(controller.state).not.toBe(state);
    expect(useUI.getState().screen).toBe("game");
  });
});
