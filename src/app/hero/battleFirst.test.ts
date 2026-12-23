// A battle goes before the choices of a level: while one stands the core takes battle actions only, so the shell asks
// for a skill or a title when the battle is over (docs/mechanics/rank-titles.md#edge-cases). Through the real save
// store, commands, battle session and presenters; only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, LEVEL_EXP, createWorld, dispatch, rankTitlesOf, serializeGame, type BattleTarget, type GameState, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { FOREST_HEROES, ORDER_HEROES, answerLevels, captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController } = await import("../session/sessionController");
const { useUI } = await import("../store");
const { useHeroUI } = await import("./heroController");

const texts = import.meta.glob("../../game/testing/saves/v10-*.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const sample = (name: string): string => texts[`../../game/testing/saves/v10-${name}.json`];
const TIMEOUT = 60_000;

let controller: InstanceType<typeof GameController>;
/** The heroes whose window of a level opened, in order, and those of them asked over a battle or over what it brought. */
let opened: number[];
let openedTooSoon: number[];
let stopWatching: () => void;

const asked = (): number | null => useHeroUI.getState().levelUpHeroId;
const askedFor = (id: number) => vi.waitFor(() => expect(asked()).toBe(id));
const heroOf = (id: number): Hero | undefined => controller.state.heroes.find((h) => h.id === id);
/** Of these heroes the ones still on the map. */
const onMap = (ids: number[]): number[] => ids.filter((id) => heroOf(id));

/** A renderer without pictures: every animation ends at once, and a battle gets a scene of the same kind. */
function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  return blank({ enterBattle: () => blank() }) as MapRenderer;
}

beforeEach(() => {
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, dialog: null, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  controller = new GameController();
  opened = [];
  openedTooSoon = [];
  stopWatching = useHeroUI.subscribe((now, before) => {
    if (now.levelUpHeroId === null || now.levelUpHeroId === before.levelUpHeroId) return;
    opened.push(now.levelUpHeroId);
    const { battle, dialog } = useUI.getState();
    if (controller.state.battle !== null || battle !== null || dialog !== null) openedTooSoon.push(now.levelUpHeroId);
  });
});
afterEach(() => stopWatching());

/** The player's own turn in the battle on the screen. */
const myTurn = () => vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 10_000 });

/** Loads a save with a battle from a slot, as the saves window does; the map appears a moment later, as in the browser. */
async function load(text: string): Promise<{ goesOn: Promise<void> }> {
  const backend = new MemoryBackend();
  await backend.set("slot1", { text, meta: { version: (JSON.parse(text) as GameState).version, day: 0, size: "S", faction: "order", savedAt: 0 } });
  sessionController["store"] = indexedDbSaves(backend, null);
  const goesOn = sessionController.loadSlot("slot1");
  await vi.waitFor(() => expect(useUI.getState().screen).toBe("game"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  controller.attach(blankRenderer());
  await myTurn();
  return { goesOn };
}

/** The battle is over and its result window stands over the battlefield. */
const resultShown = () => vi.waitFor(() => expect([t.battle.victoryTitle, t.battle.defeatTitle]).toContain(useUI.getState().dialog?.title), { timeout: 40_000 });

/** «Автобой» up to the result window. */
async function playOut(): Promise<void> {
  controller.battleCommand("auto");
  await resultShown();
}

/** Presses the first button of the dialogs and answers the windows of levels as they come, until `end`; the heroes asked with the steps of each. */
async function answerAll(end: Promise<unknown>): Promise<[number, string[]][]> {
  let ended = false;
  void end.then(() => (ended = true));
  const answers: [number, string[]][] = [];
  for (;;) {
    await vi.waitFor(() => {
      const { dialog } = useUI.getState();
      if (dialog) controller.closeDialog(dialog.buttons[0]);
      expect(ended || asked() !== null).toBe(true);
    }, { timeout: 30_000 });
    const id = asked();
    if (id === null) return answers;
    answers.push([id, await answerLevels(controller, id)]);
    // Without this a window that no answer closes would keep the loop going for ever, past the test's own timeout.
    if (asked() === id) throw new Error(`the window of hero ${id} does not close`);
  }
}

/** The recorded save with heroes changed. */
function edited(text: string, change: (hero: Hero) => void): string {
  const raw = JSON.parse(text) as GameState;
  raw.heroes.forEach(change);
  return JSON.stringify(raw);
}

/** Reached the level before there were titles. */
const waits = (hero: Hero, level = 5): void => void Object.assign(hero, { level, exp: LEVEL_EXP[level] });

describe("a loaded battle and the titles that wait", () => {
  /** The human's hunter of level 5 in the recorded field battle, a hero that does not fight. */
  const HUNTER = 496;

  it("a loaded battle is played first, and no title window stands over it", async () => {
    await load(sample("field-battle"));
    expect(asked()).toBeNull();
    expect(controller.state.battle).not.toBeNull();
    await playOut();
    // Up to the result window, still over the battlefield.
    expect(controller.state.battle).toBeNull();
    expect([asked(), opened]).toEqual([null, []]);
  }, TIMEOUT);

  it("the title of a loaded save is offered when its battle is over, and is taken", async () => {
    const { goesOn } = await load(sample("field-battle"));
    await playOut();
    const answers = await answerAll(goesOn);
    expect(answers.filter(([id]) => id === HUNTER)).toEqual([[HUNTER, ["title 5"]]]);
    expect(openedTooSoon).toEqual([]);
    expect(heroOf(HUNTER)!.ranks).toEqual([rankTitlesOf("hunter", 5)[0]]);
    expect(asked()).toBeNull();
    // The hero takes its other commands again.
    expect((await controller.runResult({ type: "setAsleep", heroId: HUNTER, asleep: true })).ok).toBe(true);
  }, TIMEOUT);

  it("every waiting hero of the human is offered its title after the battle, once", async () => {
    // Four of the human, 493 in the battle, 494 past both levels; the computer player's heroes wait too, and are not asked.
    const { goesOn } = await load(edited(sample("field-battle"), (h) => waits(h, h.id === 494 ? 10 : 5)));
    await playOut();
    const answers = await answerAll(goesOn);
    expect(answers.map(([id]) => id)).toEqual(onMap([1, 493, 494, HUNTER]));
    expect(opened).toEqual(answers.map(([id]) => id));
    expect(openedTooSoon).toEqual([]);
    expect(answers).toContainEqual([1, ["title 5"]]);
    expect(answers).toContainEqual([494, ["title 5", "title 10"]]);
    expect(answers).toContainEqual([HUNTER, ["title 5"]]);
  }, TIMEOUT);

  it("a loaded siege goes on in the same way", async () => {
    // As recorded nobody waits for a title.
    const recorded = await load(sample("siege"));
    await playOut();
    expect(opened).toEqual([]);
    const steps = (await answerAll(recorded.goesOn)).flatMap(([, own]) => own);
    expect(steps.filter((step) => step.startsWith("title"))).toEqual([]);
    opened = [];

    // The besieger 435 waits as well: when it falls, it is asked no more.
    const { goesOn } = await load(edited(sample("siege"), (h) => waits(h)));
    expect([asked(), controller.state.battle!.siege !== null]).toEqual([null, true]);
    await playOut();
    expect(opened).toEqual([]);
    const answers = await answerAll(goesOn);
    expect(answers.map(([id]) => id).sort((a, b) => a - b)).toEqual(onMap([1, 434, 435]));
    expect(answers).toContainEqual([434, ["title 5"]]);
    expect(openedTooSoon).toEqual([]);
  }, TIMEOUT);

  it("the same battle loaded twice in a row asks once each time, after the battle", async () => {
    // A battle on the screen can be left neither for the menu nor for another save: the second load comes after its end.
    for (let time = 0; time < 2; time++) {
      opened = [];
      const { goesOn } = await load(sample("field-battle"));
      await playOut();
      expect(opened).toEqual([]);
      const answers = await answerAll(goesOn);
      expect(answers.filter(([id]) => id === HUNTER)).toEqual([[HUNTER, ["title 5"]]]);
      expect(opened).toEqual(answers.map(([id]) => id));
    }
  }, TIMEOUT);
});

describe("a battle of one hero and the choices of the others", () => {
  const MANY = [{ creature: "militia", count: 2000 }];
  let state: GameState;
  let towns: TownObject[];
  /** The hero that fights, one with a title to pick, and one with a skill and both titles. */
  let fighter: Hero;
  let second: Hero;
  let third: Hero;

  beforeEach(() => {
    ({ state, towns } = captivityWorld());
    const place = (n: number): Hero => placeHero(state, { defId: ORDER_HEROES[n], owner: 0, x: towns[0].x + n, y: towns[0].y + 3, army: structuredClone(MANY) });
    [fighter, second, third] = [place(0), place(1), place(2)];
    waits(second);
    waits(third, 10);
    third.levelUps = [{ level: 10, primary: "attack", skills: [] }];
  });
  const others = (): [number, string[]][] => [
    [second.id, ["title 5"]],
    [third.id, ["title 5", "skill 10", "title 10"]],
  ];
  /** A hero of the computer player 1. */
  const rival = (army: Hero["army"]): Hero => placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: 3, y: 3, army });
  const start = (): void => {
    controller.setWorld(createWorld(state));
    controller.attach(blankRenderer());
  };
  /** The battle as a save holds it: begun by the core alone. */
  const begun = (heroId: number, target: BattleTarget): void => {
    const result = dispatch(createWorld(state), { type: "startBattle", heroId, target });
    if (!result.ok) throw new Error(`startBattle refused: ${result.reason}`);
  };

  it("a battle that begins while a title waits is played first", async () => {
    start();
    await askedFor(second.id);
    // In play the keyboard reaches the panel under the window, so another hero can walk into a battle.
    towns[1].garrison = [{ creature: "militia", count: 20 }];
    const fight = controller.fight(fighter.id, { kind: "town", id: towns[1].id }, false);
    await myTurn();
    expect(asked()).toBeNull();
    // The core's rule stays: battle actions only.
    expect(await controller.runResult({ type: "chooseRank", heroId: second.id, rank: rankTitlesOf(second.classId, 5)[0] })).toEqual({ ok: false, reason: "battleState" });
    await playOut();
    expect(opened).toEqual([second.id]);
    // The town is told, then the winner's own new levels come, then the others in their order.
    const answers = await answerAll(fight);
    expect(answers.filter(([id]) => id !== fighter.id)).toEqual(others());
    expect(answers.slice(-2)).toEqual(others());
    expect(openedTooSoon).toEqual([]);
    expect(asked()).toBeNull();
  }, TIMEOUT);

  it("so is a battle begun by a computer player", async () => {
    // Its run does not start while a choice of the human waits; were it so, the window would step back all the same.
    const foe = rival([{ creature: "militia", count: 1200 }]);
    start();
    await askedFor(second.id);
    state.currentPlayer = 1;
    expect(controller["exec"]({ type: "startBattle", heroId: foe.id, target: { kind: "hero", id: fighter.id } }, "byCaller", true).ok).toBe(true);
    controller["onRunEnd"]({ playerId: 1, stop: "humanBattle" });
    await myTurn();
    expect(asked()).toBeNull();
    await playOut();
    expect(opened).toEqual([second.id]);
    const answers = await answerAll(vi.waitFor(() => expect([state.currentPlayer, controller.driverBusy]).toEqual([0, false]), { timeout: 30_000 }));
    expect(answers.slice(-2)).toEqual(others());
    expect(openedTooSoon).toEqual([]);
  }, TIMEOUT);

  it("so is a siege that its first volley ends", async () => {
    // The fastest creature of the garrison opens round 1, and the keep shoots before it: no battle is left in the state.
    const fastest = Object.keys(CREATURES).reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));
    Object.assign(towns[1], { built: ["villageHall", "tavern", "fort", "citadel"], garrison: [{ creature: fastest, count: 3 }] });
    fighter.army = [{ creature: "militia", count: 1 }];
    start();
    await askedFor(second.id);
    const fight = controller.fight(fighter.id, { kind: "town", id: towns[1].id }, false);
    expect(state.battle).toBeNull();
    await resultShown();
    // The volley and the result stand on the battlefield; the window steps back for them too.
    expect([useUI.getState().battle !== null, asked()]).toEqual([true, null]);
    expect(await answerAll(fight)).toEqual(others());
    expect(openedTooSoon).toEqual([]);
  }, TIMEOUT);

  it("a battle loaded in a computer player's turn: the human's choices, then the computer goes on", async () => {
    state.currentPlayer = 1;
    begun(rival([{ creature: "militia", count: 1200 }]).id, { kind: "hero", id: fighter.id });
    waits(fighter);
    const { goesOn } = await load(serializeGame(state));
    expect(asked()).toBeNull();
    await playOut();
    expect(opened).toEqual([]);
    const answers = await answerAll(goesOn);
    expect(answers.map(([id]) => id)).toEqual([fighter.id, second.id, third.id]);
    await vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy]).toEqual([0, false]), { timeout: 30_000 });
    expect(opened).toEqual([fighter.id, second.id, third.id]);
  }, TIMEOUT);

  for (const way of ["falls", "retreats"] as const) {
    it(`the waiting hero ${way}: it is asked no more, the others are`, async () => {
      const foe = rival(structuredClone(MANY));
      fighter.army = [{ creature: "militia", count: way === "falls" ? 1 : 500 }];
      begun(fighter.id, { kind: "hero", id: foe.id });
      waits(fighter);
      const { goesOn } = await load(serializeGame(state));
      if (way === "retreats") {
        controller.battleAskExit("retreat");
        controller.battleConfirmExit(true);
        await resultShown();
      } else await playOut();
      expect(await answerAll(goesOn)).toEqual(others());
      expect(heroOf(fighter.id)).toBeUndefined();
      // Its title goes on waiting where it is now.
      const away = controller.state.captives.find((c) => c.hero.id === fighter.id)?.hero ?? controller.state.heroPool.find((e) => e.saved?.id === fighter.id)?.saved;
      expect([away?.level, away?.ranks]).toEqual([5, []]);
    }, TIMEOUT);
  }

  it("the battle that ends the game asks for nothing: the summary comes", async () => {
    for (const town of towns.slice(1)) town.owner = null;
    state.players[2].eliminated = true;
    begun(fighter.id, { kind: "hero", id: rival([{ creature: "militia", count: 20 }]).id });
    const { goesOn } = await load(serializeGame(state));
    await playOut();
    expect(await answerAll(goesOn)).toEqual([]);
    expect([controller.state.session.phase, useUI.getState().screen]).toEqual(["over", "summary"]);
    expect(opened).toEqual([]);
  }, TIMEOUT);
});
