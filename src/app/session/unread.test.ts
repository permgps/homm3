// What the player has not been told yet goes with the save: the same game is played twice, once straight on and once
// saved, forgotten and loaded, and both times the player reads the same windows and messages in the same order and
// comes to the same state. Through the real save store, commands, computer players, battle session and presenters;
// only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEVEL_EXP,
  TOWNLESS_DAYS,
  createWorld,
  rankTitlesOf,
  serializeGame,
  type GameState,
  type Hero,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { ORDER_HEROES, answerLevels, captivityWorld, holdHero, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { shownScene, useBondNews } = await import("../bonds/news");
const { closeNews, useCaptivityNews } = await import("../captivity/news");
const { useReturnNews } = await import("../errands/news");
const { useHeroUI } = await import("../hero/heroController");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController, useSaves } = await import("./sessionController");
const { useUI } = await import("../store");

const TIMEOUT = 120_000;

let state: GameState;
let towns: TownObject[];
let backend: InstanceType<typeof MemoryBackend>;
let controller: InstanceType<typeof GameController>;
/** What the player has read or seen since the last clearing: windows as they are closed, levels and messages as they come. */
let told: string[];
let stops: (() => void)[];

/** A renderer without pictures. */
function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  return blank({ enterBattle: () => blank({ heroSide: () => null }) }) as MapRenderer;
}

/** The shell as a new visit to the page finds it: no game, no window, nothing collected. */
function forgetAll(): void {
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], aiTurn: null, settingsOpen: false, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  useCaptivityNews.setState({ lines: [], open: false, card: null });
  useReturnNews.setState({ rows: [], open: false });
  useBondNews.setState({ battle: null, town: [], open: false });
  useSaves.setState({ open: false, mode: "load", rows: [] });
}

beforeEach(() => {
  ({ state, towns } = captivityWorld());
  backend = new MemoryBackend();
  sessionController["store"] = indexedDbSaves(backend, null);
  forgetAll();
  told = [];
  stops = [
    useUI.subscribe((now, before) => {
      for (const line of now.toasts) if (!before.toasts.includes(line) && line.text !== t.saves.loaded && line.text !== t.saves.saved) told.push(`message: ${line.text}`);
    }),
    useHeroUI.subscribe((now, before) => {
      if (now.levelUpHeroId !== null && now.levelUpHeroId !== before.levelUpHeroId) told.push(`level of ${now.levelUpHeroId}`);
    }),
  ];
});
afterEach(() => stops.forEach((stop) => stop()));

const army = (...stacks: [string, number][]): Hero["army"] => stacks.map(([creature, count]) => ({ creature, count }));

function visit(from: GameState): void {
  controller = new GameController();
  controller.setWorld(createWorld(from));
  controller.attach(blankRenderer());
  useUI.setState({ screen: "game" });
}

/** Reads the window on the top, as the player does, and notes its words; false when none stands. */
async function readTop(): Promise<boolean> {
  const { dialog, battle } = useUI.getState();
  if (dialog) {
    told.push(`window: ${dialog.title} | ${dialog.text}`);
    controller.closeDialog(dialog.buttons.find((b) => b.primary));
    return true;
  }
  if (battle !== null || controller.aiBusy) return false;
  const scene = shownScene();
  if (useCaptivityNews.getState().open) {
    told.push(`captives: ${useCaptivityNews.getState().lines.join(" | ")}`);
    closeNews();
  } else if (useReturnNews.getState().open) {
    told.push(`returns: ${JSON.stringify(useReturnNews.getState().rows)}`);
    controller.closeReturns();
  } else if (scene) {
    told.push(`scene: ${JSON.stringify(scene)}`);
    controller.readBondScene();
  } else {
    const asked = useHeroUI.getState().levelUpHeroId;
    if (asked === null) return false;
    await answerLevels(controller, asked);
  }
  return true;
}

/** Reads and fights («Автобой») until the human stands on the map on its own turn with nothing left to read. */
async function untilQuiet(): Promise<void> {
  let quiet = 0;
  await vi.waitFor(async () => {
    const read = await readTop();
    if (useUI.getState().battle && !useUI.getState().battleAuto && controller.battlePlayerTurn) controller.battleCommand("auto");
    const s = controller.state;
    const rest = !read && s.battle === null && useUI.getState().battle === null && !controller.driverBusy && !controller.aiBusy && s.currentPlayer === 0;
    quiet = rest ? quiet + 1 : 0;
    expect(quiet).toBeGreaterThan(3);
  }, { timeout: 60_000, interval: 10 });
}
const myTurn = () => vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([0, false, false]), { timeout: 30_000 });
const myMove = () => vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 30_000 });

/** Everything from here to the end of the player's next whole day. */
async function playOn(): Promise<{ told: string[]; end: string }> {
  await untilQuiet();
  const { day } = controller.state;
  void controller.run({ type: "endTurn" });
  await vi.waitFor(async () => {
    await readTop();
    if (useUI.getState().battle && !useUI.getState().battleAuto && controller.battlePlayerTurn) controller.battleCommand("auto");
    expect(controller.state.day).toBeGreaterThan(day);
  }, { timeout: 60_000, interval: 10 });
  await untilQuiet();
  expect(controller.runFailures).toBe(0);
  return { told: [...told], end: serializeGame(controller.state) };
}

/** Another visit: the stores are empty, the slot is opened, everything is read and played to the same day. */
async function load(slot: "slot1" | "slot2" | "auto"): Promise<void> {
  forgetAll();
  controller = new GameController();
  told = [];
  void sessionController.loadSlot(slot);
  await vi.waitFor(() => expect(useUI.getState().screen).not.toBe("menu"));
  controller.attach(blankRenderer());
}

/** Saves now, goes on, then loads and goes on again: one game, told once and told alike. */
async function twin(wanted: RegExp[]): Promise<void> {
  await sessionController.saveSlot("slot1");
  expect(await backend.get("slot1")).toBeDefined();
  told = [];
  const straight = await playOn();
  for (const line of wanted) expect(straight.told.filter((x) => line.test(x)), String(line)).toHaveLength(1);
  await load("slot1");
  expect(await playOn()).toEqual(straight);
}

/** The same from the autosave: what is told counts from the moment it is written. */
async function autosaveTwin(prepare: () => void, wanted: RegExp[]): Promise<void> {
  prepare();
  visit(state);
  let kept: unknown;
  const { set } = backend;
  backend.set = async (key, value) => {
    if (key === "auto" && kept === undefined) {
      kept = structuredClone(value);
      told = [];
    }
    await set.call(backend, key, value);
  };
  void controller.run({ type: "endTurn" });
  await vi.waitFor(() => expect(kept).toBeDefined(), { timeout: 30_000 });
  const straight = await playOn();
  for (const line of wanted) expect(straight.told.filter((x) => line.test(x)), String(line)).toHaveLength(1);
  await set.call(backend, "auto", kept);
  backend.set = set;
  await load("auto");
  expect(await playOn()).toEqual(straight);
}

/** Tomorrow a hero of the human escapes from captivity. */
function captiveEscapes(): void {
  holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1] }).escapeDay = state.day + 1;
}
/** Tomorrow a hero comes back from an errand, a little short of its next level when `level`. */
function heroReturns(level = false): Hero {
  const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 0, y: 0, level: 6, army: army(["militia", 5]) });
  state.heroes.pop();
  hero.ranks = [rankTitlesOf(hero.classId, 5)[0]];
  hero.skills = [{ id: "logistics", level: 1 }];
  if (level) hero.exp = LEVEL_EXP[7] - 100;
  state.absences.push({ hero, owner: 0, errand: "escortCaravan", step: null, townId: towns[0].id, returnDay: state.day + 1 });
  return hero;
}
/** Tomorrow two bonded heroes meet in the human's town. */
function heroesMeet(): void {
  towns[2].owner = 0;
  placeHero(state, { defId: "forestSeerWren", owner: 2, x: 20, y: 20, army: army(["militia", 5]) });
  const [host, guest] = ["orderMarshalCole", "orderMarshalBrand"].map((defId) => placeHero(state, { defId, owner: 0, x: towns[2].x, y: towns[2].y, level: 6, army: army(["militia", 60]) }));
  for (const hero of [host, guest]) hero.ranks = [rankTitlesOf(hero.classId, 5)[0]];
  towns[2].visitingHeroId = host.id;
  towns[2].garrisonHeroId = guest.id;
}
const KINDS = { captives: captiveEscapes, returns: () => void heroReturns(), scene: heroesMeet } as const;

/**
 * The computer's player 1 moves right after the day start and has a hero beside a weaker one of the human, which it
 * attacks. With `level` the human wins by spells, which the computer does not count, and the hero gets a level.
 */
function attackTomorrow(level = false): void {
  const mine = placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: army(["swordsman", 10], ["militia", 40]) });
  const foe = placeHero(state, { defId: "forestSeerVane", owner: 1, x: 11, y: 10, army: army(["militia", 200]) });
  for (const hero of [mine, foe]) hero.skills = [];
  if (level) {
    Object.assign(mine, { level: 6, exp: LEVEL_EXP[7] - 1, ranks: [rankTitlesOf(mine.classId, 5)[0]], spells: ["implosion", "meteorShower", "chainLightning"], mana: 900 });
    Object.assign(mine.primary, { power: 60, knowledge: 90 });
    mine.artifacts.equipped.spellbook = "spellbook";
  }
  towns[1].built = ["villageHall"];
  state.session.turnOrder = [1, 2, 0];
}

describe("after a load the player is told everything the same game played straight on tells", () => {
  for (const [kind, prepare] of Object.entries(KINDS)) {
    it(`a computer's attack when news of this kind waits: ${kind}`, async () => {
      prepare();
      attackTomorrow();
      visit(state);
      void controller.run({ type: "endTurn" });
      await myMove();
      expect(controller.state.currentPlayer).toBe(1);
      await twin([new RegExp(`^${kind}: `), /^window: (Поражение|Победа)/]);
    }, TIMEOUT);

    it(`the map with the window unread: ${kind}`, async () => {
      prepare();
      visit(state);
      void controller.run({ type: "endTurn" });
      await vi.waitFor(() => expect(controller.state.day).toBe(1), { timeout: 30_000 });
      await myTurn();
      await twin([new RegExp(`^${kind}: `)]);
    }, TIMEOUT);
  }

  it("a hero of the human taken into service just before the attack", async () => {
    const mine = placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: army(["swordsman", 40], ["militia", 60]) });
    const foe = placeHero(state, { defId: "forestSeerWren", owner: 1, x: 11, y: 10, army: army(["militia", 90]) });
    for (const hero of [mine, foe]) hero.skills = [];
    const captive = holdHero(state, { defId: "orderChaplainHale", owner: 0, town: towns[1] });
    captive.serviceDay = state.day;
    visit(state);
    state.currentPlayer = 1;
    expect(await controller["dispatchAi"]({ type: "recruitCaptive", heroId: captive.hero.id })).toMatchObject({ ok: true });
    void controller["dispatchAi"]({ type: "startBattle", heroId: foe.id, target: { kind: "hero", id: mine.id } }).then(() => controller["onRunEnd"]({ playerId: 1, stop: "humanBattle" }));
    await myMove();
    await twin([/^captives: /, /^window: (Поражение|Победа)/]);
  }, TIMEOUT);

  it("a level won in that battle while a scene waits: the scene is read, then the level, and the computer goes on", async () => {
    heroesMeet();
    attackTomorrow(true);
    visit(state);
    void controller.run({ type: "endTurn" });
    await myMove();
    await twin([/^scene: /, /^level of /, /^window: Победа/]);
  }, TIMEOUT);

  it("a return with a level on a day a computer moves next: the window that could not wait for the turn", async () => {
    const hero = heroReturns(true);
    state.session.turnOrder = [1, 2, 0];
    visit(state);
    void controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(useReturnNews.getState().open).toBe(true));
    expect(controller.state.currentPlayer).toBe(1);
    await twin([/^returns: /, new RegExp(`^level of ${hero.id}$`)]);
  }, TIMEOUT);

  it("all three at once, with a level that waits behind them", async () => {
    captiveEscapes();
    const hero = heroReturns(true);
    heroesMeet();
    visit(state);
    void controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(controller.state.day).toBe(1), { timeout: 30_000 });
    await myTurn();
    await twin([/^captives: /, /^returns: /, /^scene: /, new RegExp(`^level of ${hero.id}$`)]);
  }, TIMEOUT);
});

describe("the autosave brings back every window left unread", () => {
  for (const [kind, prepare] of Object.entries(KINDS)) {
    it(kind, () => autosaveTwin(prepare, [new RegExp(`^${kind}: `)]), TIMEOUT);
  }

  it("a return with a level: the window first, then the level", async () => {
    let hero!: Hero;
    await autosaveTwin(() => (hero = heroReturns(true)), [/^returns: /, /^level of /]);
    expect(told.findIndex((x) => x.startsWith("returns: "))).toBeLessThan(told.indexOf(`level of ${hero.id}`));
  }, TIMEOUT);

  it("the warnings of the day: no town left, and the limit near", () => autosaveTwin(() => {
    towns[0].owner = 1;
    placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: army(["militia", 60]) });
    state.players[0].daysWithoutTown = 1;
    state.session.challenge = { id: "collector", dayLimit: state.day + 8, daysHeld: 0, hunts: [] };
  }, [new RegExp(`^window: ${t.summary.townlessTitle} \\| .*${TOWNLESS_DAYS - 2}`), new RegExp(`^window: ${t.challenges.warningTitle}`)]), TIMEOUT);
});

/** The human's turn with every window of the day unread. */
async function dayWithNews(): Promise<void> {
  captiveEscapes();
  heroReturns();
  heroesMeet();
  visit(state);
  void controller.run({ type: "endTurn" });
  await vi.waitFor(() => expect(controller.state.day).toBe(1), { timeout: 30_000 });
  await myTurn();
}
const waiting = () => [useCaptivityNews.getState().lines.length, useReturnNews.getState().rows.length, useBondNews.getState().town.length];
const NOTHING = [0, 0, 0];
/** The windows read since the last clearing. */
const windows = () => told.filter((x) => !x.startsWith("message: "));

describe("what was read is not told again", () => {
  it("in a save made after reading", async () => {
    await dayWithNews();
    await untilQuiet();
    await sessionController.saveSlot("slot1");
    await load("slot1");
    await untilQuiet();
    expect(windows()).toEqual([]);
  }, TIMEOUT);

  it("the ones read before the save are gone, the ones behind them stay", async () => {
    await dayWithNews();
    expect(await readTop()).toBe(true);
    await sessionController.saveSlot("slot1");
    await load("slot1");
    await untilQuiet();
    expect(windows().map((x) => x.split(":")[0])).toEqual(["returns", "scene"]);
  }, TIMEOUT);
});

describe("a new game, the summary and another slot keep nothing of the earlier game", () => {
  it("another slot", async () => {
    visit(structuredClone(state));
    await sessionController.saveSlot("slot2");
    await dayWithNews();
    expect(waiting()).not.toEqual(NOTHING);
    await sessionController.loadSlot("slot2");
    expect(waiting()).toEqual(NOTHING);
  }, TIMEOUT);

  it("a new game, and its first autosave", async () => {
    await dayWithNews();
    controller.newGame(5, "S");
    expect(waiting()).toEqual(NOTHING);
    await load("auto");
    await untilQuiet();
    expect(windows()).toEqual([]);
  }, TIMEOUT);

  it("the menu", async () => {
    await dayWithNews();
    controller.returnToMenu();
    expect(waiting()).toEqual(NOTHING);
  }, TIMEOUT);

  it("the summary, also of a finished game that is loaded with messages in its record", async () => {
    await dayWithNews();
    await sessionController.saveSlot("slot1");
    sessionController.showSummary();
    expect(waiting()).toEqual(NOTHING);
    const record = (await backend.get("slot1")) as { text: string };
    const over = JSON.parse(record.text) as GameState;
    Object.assign(over.session, { phase: "over", winner: 0, outcome: { reason: "conquest", winner: 0 } });
    await backend.set("slot1", { ...record, text: JSON.stringify(over) });
    await load("slot1");
    expect([useUI.getState().screen, ...waiting()]).toEqual(["summary", ...NOTHING]);
  }, TIMEOUT);
});

describe("a save without the field, of version 10 or with a damaged field loads with nothing unread", () => {
  /** The saved day with news, its field changed. */
  async function loadWith(change: (unread: Record<string, any>) => unknown): Promise<number[]> {
    await dayWithNews();
    await sessionController.saveSlot("slot1");
    const { unread, ...record } = structuredClone((await backend.get("slot1")) as { text: string; unread: Record<string, any> });
    const changed = change(unread);
    await backend.set("slot1", changed === undefined ? record : { ...record, unread: changed });
    expect((await indexedDbSaves(backend, null).list())[0].status).toBe("ok");
    await load("slot1");
    expect(serializeGame(controller.state)).toBe(record.text);
    return waiting();
  }

  it("the field as it was written brings all three back", async () => {
    expect((await loadWith((unread) => unread)).every((n) => n > 0)).toBe(true);
  }, TIMEOUT);

  it.each<[string, (unread: Record<string, any>) => unknown]>([
    ["no field", () => undefined],
    ["null", () => null],
    ["a text", () => "captives"],
    ["a list", () => [1, 2]],
    ["of a later shape", (u) => ({ ...u, shape: 99 })],
    ["a part missing", ({ returns: _, ...rest }) => rest],
    ["lines that are no texts", (u) => ({ ...u, captivity: { ...u.captivity, lines: [1, {}] } })],
    ["a return without its hero", (u) => ({ ...u, returns: { ...u.returns, rows: [{ ...u.returns.rows[0], heroId: "x" }] } })],
    ["an outcome nobody knows", (u) => ({ ...u, returns: { ...u.returns, rows: [{ ...u.returns.rows[0], outcome: "eaten" }] } })],
    ["a scene of nobody", (u) => ({ ...u, bonds: { ...u.bonds, town: [{ ...u.bonds.town[0], rows: [{ defId: "nobody", name: "x", line: "y" }] }] } })],
    ["a scene without rows", (u) => ({ ...u, bonds: { ...u.bonds, town: [{ ...u.bonds.town[0], rows: null }] } })],
    ["warnings that are no list", (u) => ({ ...u, warnings: 5 })],
  ])("%s", async (_, change) => {
    expect(await loadWith(change)).toEqual(NOTHING);
    await untilQuiet();
    expect(windows()).toEqual([]);
  }, TIMEOUT);

  it("a line about new stars of version 11 is dropped, every other message stays", async () => {
    const texts = import.meta.glob("../../game/testing/saves/v11-unread-news.json", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const { text, unread } = JSON.parse(Object.values(texts)[0]) as { text: string; unread: { captivity: { lines: string[]; open: boolean } } };
    const { lines } = unread.captivity;
    const kept = lines.filter((line) => !line.includes("\u2605"));
    expect(kept.length).toBe(lines.length - 1);
    const load = async (told: string[]) => {
      await backend.set("slot1", { text, meta: { version: 11, day: 1, size: "S", faction: "order", savedAt: 0 }, unread: { ...unread, captivity: { ...unread.captivity, lines: told, open: true } } });
      const { bringBackUnread } = await import("../unread");
      bringBackUnread(((await backend.get("slot1")) as { unread: unknown }).unread);
      return useCaptivityNews.getState();
    };
    expect(await load(lines)).toMatchObject({ lines: kept, open: true });
    // A window that told of nothing else does not open empty.
    expect(await load(lines.filter((line) => !kept.includes(line)))).toMatchObject({ lines: [], open: false });
  }, TIMEOUT);

  it("a version 10 record", async () => {
    const old = { ...structuredClone(state), version: 10, day: 3 };
    await backend.set("slot1", { text: JSON.stringify(old), meta: { version: 10, day: 3, size: "S", faction: "order", savedAt: 0 } });
    await dayWithNews();
    await sessionController.loadSlot("slot1");
    expect([controller.state.day, ...waiting()]).toEqual([3, ...NOTHING]);
  }, TIMEOUT);
});
