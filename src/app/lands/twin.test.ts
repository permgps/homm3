// One game of regions played twice through the real controller, save store, session and presenters: straight on, and
// with a save, fresh stores and a load at every moment the game may be saved or saves itself. Both must end in the same
// state and have shown the same windows and messages in the same order; a copy that loses one saved item must not.
import { afterEach, describe, expect, it, vi } from "vitest";
import { serializeGame, type GameState } from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { answerLevels } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { shownScene, resetBonds } = await import("../bonds/news");
const { closeNews, useCaptivityNews, resetNews } = await import("../captivity/news");
const { useReturnNews, resetReturns } = await import("../errands/news");
const { useHeroUI } = await import("../hero/heroController");
const { forgetWarnings } = await import("../session/warnings");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController } = await import("../session/sessionController");
const { useUI } = await import("../store");
const { closeLandsNews, resetLandsNews, useLandsNews } = await import("./news");
const { regionCardModel, regionMapModel } = await import("./models");

const TIMEOUT = 240_000;
const TURNS = 9;

type Controller = InstanceType<typeof GameController>;
let controller: Controller;
let backend: InstanceType<typeof MemoryBackend>;
let told: string[] = [];
let stops: (() => void)[] = [];
afterEach(() => stops.forEach((stop) => stop()));

function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  return blank({ enterBattle: () => blank({ heroSide: () => null }) }) as MapRenderer;
}

/** A page just opened: no store knows anything. */
function forget(): void {
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], aiTurn: null, settingsOpen: false, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  resetNews();
  resetReturns();
  resetBonds();
  resetLandsNews();
  forgetWarnings();
}

/** Whether nothing more happens by itself: the human's move on the map or in a battle, or the end. */
function idle(): boolean {
  const s = controller.state;
  const ui = useUI.getState();
  if (controller.driverBusy || controller.aiBusy) return false;
  if (ui.screen === "summary") return true;
  if (s.battle) return controller.battlePlayerTurn;
  return ui.battle === null && s.currentPlayer === 0;
}

/** Waits until the game is idle twice in a row, answering nothing. */
async function settle(): Promise<void> {
  let calm = 0;
  await vi.waitFor(
    () => {
      // The result of a battle stands over the battlefield and holds the computer's turn: it is read at once.
      const { dialog, battle } = useUI.getState();
      if (dialog && !controller.state.battle && (battle || controller.state.currentPlayer !== 0)) {
        told.push(`result: ${dialog.title} | ${dialog.text}`);
        controller.closeDialog(dialog.buttons.find((b) => b.escape) ?? dialog.buttons.find((b) => b.primary) ?? dialog.buttons[0]);
      }
      calm = idle() ? calm + 1 : 0;
      expect(calm).toBeGreaterThan(3);
    },
    { timeout: 60_000, interval: 10 },
  );
}

/** Reads every window that stands, one by one, keeping its words. */
async function readAll(): Promise<void> {
  let calm = 0;
  await vi.waitFor(
    async () => {
      const { dialog } = useUI.getState();
      const level = useHeroUI.getState().levelUpHeroId;
      let read = true;
      if (dialog) {
        told.push(`window: ${dialog.title} | ${dialog.text}`);
        controller.closeDialog(dialog.buttons.find((b) => b.escape) ?? dialog.buttons.find((b) => b.primary) ?? dialog.buttons[0]);
      } else if (useLandsNews.getState().open) {
        told.push(`regions: ${useLandsNews.getState().lines.join(" | ")}`);
        closeLandsNews();
      } else if (useCaptivityNews.getState().open) {
        told.push(`captives: ${useCaptivityNews.getState().lines.join(" | ")}`);
        closeNews();
      } else if (useReturnNews.getState().open) {
        told.push(`returns: ${useReturnNews.getState().rows.length}`);
        controller.closeReturns();
      } else if (shownScene()) {
        told.push("scene");
        controller.readBondScene();
      } else if (level !== null) {
        told.push(`level of ${level}`);
        await answerLevels(controller, level);
      } else read = false;
      calm = !read && idle() ? calm + 1 : 0;
      expect(calm).toBeGreaterThan(3);
    },
    { timeout: 60_000, interval: 10 },
  );
}

function visit(): void {
  controller = new GameController();
}

interface Twin {
  /** Whether the game is saved and loaded at every moment. */
  reload: boolean;
  /** Takes an item out of the record before it is loaded. */
  damage?: (record: { unread?: Record<string, unknown> }) => void;
}

const moments: string[] = [];

/** At a moment the game may be saved: with `reload`, it is saved there (or its autosave is taken), everything is forgotten and it is loaded. */
async function moment(twin: Twin, slot: "slot1" | "auto", name: string): Promise<void> {
  if (!twin.reload || useUI.getState().screen !== "game") return;
  if (slot === "slot1") {
    await sessionController.saveSlot("slot1");
    expect(sessionController.saveHold(), name).toBeNull();
  }
  const record = (await backend.get(slot)) as { text: string; unread?: Record<string, unknown> };
  expect(record.text, `${name}: the save is of this moment`).toBe(serializeGame(controller.state));
  if (twin.damage) {
    twin.damage(record);
    await backend.set(slot, record);
  }
  forget();
  visit();
  // A load into a battle resolves only when that battle ends.
  void sessionController.loadSlot(slot);
  await vi.waitFor(() => expect(useUI.getState().screen).toBe("game"));
  controller.attach(blankRenderer());
  await settle();
  expect(serializeGame(controller.state), name).toBe(record.text);
  moments.push(name);
}

/** A battle at the human's move is played out by «Автобой». */
async function fightOut(twin: Twin, where: string): Promise<void> {
  while (controller.state.battle) {
    await moment(twin, "slot1", `battle ${where}`);
    if (controller.state.battle.phase === "tactics") {
      controller.battleCommand("endTactics");
      await vi.waitFor(() => expect(controller.state.battle?.phase).not.toBe("tactics"), { timeout: 60_000, interval: 10 });
      await settle();
      continue;
    }
    controller.battleCommand("auto");
    await vi.waitFor(() => expect(controller.state.battle).toBeNull(), { timeout: 60_000, interval: 10 });
    await settle();
  }
}

/** The human's turn: a hero moved home or forward, the campaign, the weakest neighbour attacked by hand on odd turns and quickly on even ones. */
async function turn(twin: Twin): Promise<void> {
  await fightOut(twin, "of the computer's turn");
  await moment(twin, "auto", "turn start");
  await readAll();
  if (useUI.getState().screen !== "game") return;
  const turnNumber = controller.state.lands!.turn;
  const hero = () => controller.state.heroes.find((h) => h.owner === 0);
  const own = () => regionMapModel(controller.state, 0).regions.filter((r) => r.owner === "own");
  if (hero() && turnNumber % 3 === 0) {
    const target = own().find((r) => regionCardModel(controller.state, 0, r.id).movers.some((m) => m.refusal === null));
    if (target) await controller.run({ type: "moveHeroToRegion", heroId: hero()!.id, regionId: target.id });
    await readAll();
  }
  await moment(twin, "slot1", "gathering");
  await controller.run({ type: "beginCampaign" });
  await readAll();
  await moment(twin, "auto", "campaign start");
  // The player stops attacking after its first turns, so that the computer player comes to its regions.
  const cards = turnNumber > 3 ? [] : regionMapModel(controller.state, 0).regions.map((r) => regionCardModel(controller.state, 0, r.id));
  const can = (strength: string) => cards.find((c) => c.attackers.some((a) => a.refusal === null && a.strength === strength));
  const card = can("weaker") ?? can("equal") ?? can("stronger");
  if (card) {
    controller.attackRegion(card.attackers.find((a) => a.refusal === null)!.heroId, card.regionId, turnNumber % 2 === 0);
    await settle();
    await fightOut(twin, "of the human's attack");
    await readAll();
    await moment(twin, "slot1", "after the attack");
  }
  if (useUI.getState().screen !== "game") return;
  controller.requestEndTurn();
  await settle();
}

async function play(twin: Twin): Promise<{ end: string; told: string[] }> {
  stops.forEach((stop) => stop());
  backend = new MemoryBackend();
  sessionController["store"] = indexedDbSaves(backend, null);
  forget();
  told = [];
  stops = [
    useUI.subscribe((now, before) => {
      for (const line of now.toasts) if (!before.toasts.includes(line) && line.text !== t.saves.saved && line.text !== t.saves.loaded) told.push(`message: ${line.text}`);
    }),
  ];
  visit();
  sessionController.startLandsGame({ players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 3, goal: "lastRuler", seed: 7, cheats: false });
  controller.attach(blankRenderer());
  await settle();
  for (let n = 0; n < TURNS && useUI.getState().screen === "game"; n++) await turn(twin);
  if (useUI.getState().screen === "game") {
    await fightOut(twin, "at the end");
    await readAll();
  }
  return { end: serializeGame(controller.state as GameState), told: [...told] };
}

describe("a game of regions with saves and loads", () => {
  it(
    "is the game played straight on, and tells the same; a lost item of the save shows",
    async () => {
      const straight = await play({ reload: false });
      // The game has what the twin is for: a battle on the screen, news of the computer's attacks, the windows of its turns.
      expect(straight.told.filter((line) => line.startsWith("regions: ")).length).toBeGreaterThan(0);
      const twin = await play({ reload: true });
      for (const name of ["turn start", "gathering", "campaign start", "after the attack"]) expect(moments).toContain(name);
      expect(moments.some((m) => m.startsWith("battle"))).toBe(true);
      expect(twin.told).toEqual(straight.told);
      expect(twin.end).toBe(straight.end);
      const lost = await play({ reload: true, damage: (record) => void delete record.unread?.lands });
      expect(lost.told).not.toEqual(straight.told);
    },
    TIMEOUT,
  );
});
