// The title choice in the shell, through the real commands, the real AI run and the real presenters: every place that
// waits for a level-up waits for a title too, and goes on after it (docs/mechanics/rank-titles.md#edge-cases).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEVEL_EXP, chooseAction, createWorld, deserializeGame, dispatch, pendingRank, rankTitlesOf, serializeGame, type Command, type GameEvent, type GameState, type Hero, type TownObject } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, answerLevels, captivityWorld, holdHero, placeHero } from "../testWorld";
import type { AiMessage, AiRequest, AiWorkerPort } from "../ai/aiDriver";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { AiDriver } = await import("../ai/aiDriver");
const { heroCardModel } = await import("../battle/unitInfo");
const { presentEvents } = await import("../presenters");
const { useReturnNews } = await import("../errands/news");
const { useUI } = await import("../store");
const { useHeroUI } = await import("./heroController");

type Controller = InstanceType<typeof GameController>;

let state: GameState;
let towns: TownObject[];
let controller: Controller;

beforeEach(() => {
  const made = captivityWorld();
  state = made.state;
  towns = made.towns;
  state.cheats = true;
  useUI.setState({ dialog: null });
});

/** The human's hero at the level, with the titles it holds. */
function hero(level: number, ranks: string[] = []): Hero {
  const made = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: towns[0].x, y: towns[0].y, level });
  Object.assign(made, { exp: LEVEL_EXP[level], ranks });
  return made;
}

function start(from: GameState = state): void {
  controller = new GameController();
  controller.setWorld(createWorld(from));
}

const asked = (): number | null => useHeroUI.getState().levelUpHeroId;
const askedFor = (id: number) => vi.waitFor(() => expect(asked()).toBe(id), { timeout: 20_000 });
const humanAgain = () => vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([0, false, false]), { timeout: 20_000 });

describe("the level-up window with titles", () => {
  it("asks for the skill, then for the title, then for the next skill, over both levels", async () => {
    const h = hero(4);
    start();
    const done = controller.run({ type: "cheatGrantExperience", heroId: h.id, amount: LEVEL_EXP[11] - h.exp });
    await askedFor(h.id);
    expect(await answerLevels(controller, h.id)).toEqual(["skill 5", "title 5", "skill 6", "skill 7", "skill 8", "skill 9", "skill 10", "title 10", "skill 11"]);
    await done;
    expect(asked()).toBeNull();
    expect(h.ranks).toEqual([rankTitlesOf(h.classId, 5)[0], rankTitlesOf(h.classId, 10)[0]]);
  });

  it("keeps the title on screen when a skill or a title of another level is asked for instead", async () => {
    const h = hero(5);
    start();
    await askedFor(h.id);
    await controller.hero.choose(null);
    await controller.hero.chooseRank(rankTitlesOf(h.classId, 10)[0]);
    expect([asked(), h.ranks]).toEqual([h.id, []]);
    await controller.hero.chooseRank(rankTitlesOf(h.classId, 5)[1]);
    expect([asked(), h.ranks]).toEqual([null, [rankTitlesOf(h.classId, 5)[1]]]);
  });

  it("a loaded game offers the title a hero missed, and the turn ends only after it", async () => {
    const h = hero(12);
    start(deserializeGame(serializeGame(state)));
    await askedFor(h.id);
    expect(await controller.runResult({ type: "endTurn" })).toEqual({ ok: false, reason: "pendingChoice" });
    expect(await answerLevels(controller, h.id)).toEqual(["title 5", "title 10"]);
    expect(asked()).toBeNull();
    expect((await controller.runResult({ type: "endTurn" })).ok).toBe(true);
    await humanAgain();
    expect(controller.state.day).toBe(1);
  }, 30_000);

  it("a game loaded in a computer player's turn asks first and runs the computer after the title", async () => {
    const h = hero(5);
    state.currentPlayer = 1;
    start(deserializeGame(serializeGame(state)));
    const { sessionController } = await import("../session/sessionController");
    const resumed = sessionController.resumeFromState();
    await askedFor(h.id);
    expect([controller.state.currentPlayer, controller.aiBusy]).toEqual([1, false]);
    await answerLevels(controller, h.id);
    await resumed;
    await humanAgain();
    expect(controller.state.day).toBe(1);
  }, 30_000);

  it("after a battle the title follows the skill, and only then the rest of the events is shown", async () => {
    const h = hero(4);
    Object.assign(h, { exp: LEVEL_EXP[5] - 1, army: [{ creature: "militia", count: 2000 }] });
    const monster = state.objects.find((o) => o.kind === "monster")!;
    start();
    const send = (cmd: Command): GameEvent[] => {
      const result = controller["exec"](cmd, "byCaller");
      if (!result.ok) throw new Error(`${cmd.type} refused: ${result.reason}`);
      return result.events;
    };
    let events = send({ type: "startBattle", heroId: h.id, target: { kind: "monster", id: monster.id } });
    for (let b = state.battle; b; b = state.battle) events = send({ type: "battleAction", action: chooseAction(state, b) });
    expect(h.level).toBeGreaterThanOrEqual(5);
    let shown = false;
    void presentEvents(controller["presenterHost"](), events).then(() => (shown = true));
    await vi.waitFor(() => expect(useUI.getState().dialog).not.toBeNull());
    controller.closeDialog(useUI.getState().dialog!.buttons[0]);
    await askedFor(h.id);
    const steps = await answerLevels(controller, h.id);
    expect(steps.slice(0, 2)).toEqual(["skill 5", "title 5"]);
    await vi.waitFor(() => expect(shown).toBe(true));
    expect(asked()).toBeNull();
  });

  it("the battle that wins the game asks for nothing more: the summary comes, and the level-up stays unanswered", async () => {
    for (const rival of [1, 2]) towns[rival].owner = null;
    state.players[2].eliminated = true;
    const h = hero(4);
    Object.assign(h, { exp: LEVEL_EXP[5] - 1, army: [{ creature: "militia", count: 2000 }] });
    const last = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 3, y: 3, army: [{ creature: "militia", count: 20 }] });
    start();
    useUI.setState({ screen: "game" });
    let events: GameEvent[] = [];
    for (let cmd: Command | null = { type: "startBattle", heroId: h.id, target: { kind: "hero", id: last.id } }; cmd; ) {
      const result = controller["exec"](cmd, "byCaller");
      if (!result.ok) throw new Error(`${cmd.type} refused: ${result.reason}`);
      events = result.events;
      cmd = state.battle ? { type: "battleAction", action: chooseAction(state, state.battle) } : null;
    }
    expect([state.session.phase, state.session.winner]).toEqual(["over", 0]);
    expect(h.levelUps[0].level).toBe(5);
    void presentEvents(controller["presenterHost"](), events);
    await vi.waitFor(() => expect(useUI.getState().dialog).not.toBeNull());
    controller.closeDialog(useUI.getState().dialog!.buttons[0]);
    await vi.waitFor(() => expect(useUI.getState().screen).toBe("summary"));
    expect([asked(), useUI.getState().dialog]).toEqual([null, null]);
    useUI.setState({ screen: "game" });
  });

  it("a hero ransomed is asked for the title that waited", async () => {
    const captive = holdHero(state, { defId: ORDER_HEROES[0], owner: 0, town: towns[1], level: 5 });
    start();
    const done = controller.run({ type: "ransomHero", heroId: captive.hero.id, townId: towns[0].id });
    await askedFor(captive.hero.id);
    expect(await answerLevels(controller, captive.hero.id)).toEqual(["title 5"]);
    await done;
    expect(asked()).toBeNull();
  });

  it("skipDays stops at a waiting title without answering it", async () => {
    const h = hero(5);
    start();
    useHeroUI.setState({ levelUpHeroId: null });
    const run = vi.spyOn(controller, "run");
    await expect(controller.skipDays(3)).resolves.toBe(0);
    // It does not even try to end the turn.
    expect(run).not.toHaveBeenCalled();
    expect(pendingRank(h)).not.toBeNull();
  });
});

describe("the titles of another player's hero", () => {
  it("stand on its card on the map and on its card in a battle, in the order they were taken", () => {
    const h = hero(1);
    const foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 3, y: 3, level: 10 });
    foe.ranks = [rankTitlesOf(foe.classId, 5)[1], rankTitlesOf(foe.classId, 10)[0]];
    start();
    controller["showHeroInfo"](foe.id);
    expect(useUI.getState().dialog).toMatchObject({ title: foe.name, ranks: foe.ranks });
    controller["showHeroInfo"](h.id);
    expect(useUI.getState().dialog).toMatchObject({ title: h.name, ranks: [] });
    expect(controller["exec"]({ type: "startBattle", heroId: h.id, target: { kind: "hero", id: foe.id } }, "byCaller").ok).toBe(true);
    expect(heroCardModel(state, state.battle!, 1)!.ranks).toEqual(foe.ranks);
    expect(heroCardModel(state, state.battle!, 0)!.ranks).toEqual([]);
  });
});

describe("a computer player's run beside a title of the human", () => {
  it("a day that starts with a computer player next: the window opens at once, the run waits for the title and then plays", async () => {
    // The human moves second: the day starts before the first player, a computer.
    Object.assign(state.players[0], { isHuman: false });
    Object.assign(state.players[1], { isHuman: true });
    state.currentPlayer = 1;
    const back = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 0, y: 0, level: 6 });
    Object.assign(back, { exp: LEVEL_EXP[6], ranks: [] });
    state.heroes.pop();
    state.absences.push({ hero: back, owner: 1, errand: "escortCaravan", step: null, townId: towns[1].id, returnDay: state.day + 1 });
    start();
    await controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(useReturnNews.getState().open).toBe(true), { timeout: 20_000 });
    await vi.waitFor(() => expect([state.day, state.currentPlayer, controller.driverBusy]).toEqual([1, 0, false]));
    controller.closeReturns();
    await askedFor(back.id);
    expect([state.currentPlayer, controller.driverBusy]).toEqual([0, false]);
    await answerLevels(controller, back.id);
    await vi.waitFor(() => expect([state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([1, false, false]), { timeout: 20_000 });
    expect(state.day).toBe(1);
  }, 30_000);

  /** The worker of the browser build, run in this thread: the real aiWorker.ts with a port instead of the worker's global. */
  async function workerPort(): Promise<AiWorkerPort> {
    const scope: { onmessage: ((e: { data: AiRequest }) => void) | null; postMessage(m: AiMessage): void } = { onmessage: null, postMessage: () => {} };
    vi.stubGlobal("self", scope);
    await import("../ai/aiWorker");
    vi.unstubAllGlobals();
    const port = { onmessage: null, onerror: null, terminate: () => {}, postMessage: (request: AiRequest) => scope.onmessage!({ data: request }) } as unknown as AiWorkerPort;
    scope.postMessage = (message) => port.onmessage!({ data: message } as never);
    return port;
  }

  it("through the worker: the run starts after the title, and the computer's own hero takes its titles in the run", async () => {
    const h = hero(5);
    const own = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: towns[1].x, y: towns[1].y, level: 10 });
    Object.assign(own, { exp: LEVEL_EXP[10] });
    state.currentPlayer = 1;
    const world = createWorld(state);
    const port = await workerPort();
    const sent: Command[] = [];
    const driver = new AiDriver({
      getState: () => state,
      dispatch: async (command, origin) => {
        if (origin === "ai") sent.push(command);
        return dispatch(world, command);
      },
      useWorker: true,
      createWorker: () => port,
    });
    await driver.startRun(1);
    expect([sent, state.currentPlayer]).toEqual([[], 1]);

    expect(dispatch(world, { type: "chooseRank", heroId: h.id, rank: rankTitlesOf(h.classId, 5)[0] }).ok).toBe(true);
    driver.poke();
    await driver.whenIdle();
    expect(state.currentPlayer).toBe(2);
    expect(sent.filter((c) => c.type === "chooseRank").map((c) => c.heroId)).toEqual([own.id, own.id]);
    expect(own.ranks.map((id) => [5, 10].findIndex((level) => rankTitlesOf(own.classId, level).includes(id)))).toEqual([0, 1]);
  });
});
