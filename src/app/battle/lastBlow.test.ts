// From the moment the core has a winner until the result window stands, the last blow is still being shown: every
// control of the battle screen answers without an error and leaves the finished battle as it is, and the result comes
// once. Through the real controller, commands, session and presenters; only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, MAX_BATTLE_ROUNDS, createWorld, serializeGame, type BattleState, type BattleUnit, type GameState } from "../../game";
import { t } from "../../i18n";
import type { BattleHit, MapRenderer } from "../../render/MapRenderer";
import { captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useBattleUI } = await import("./battleUI");
const { heroCardModel, unitCardModel } = await import("./unitInfo");
const { useHeroUI } = await import("../hero/heroController");
const { sessionController, useSaves } = await import("../session/sessionController");
const { useUI } = await import("../store");

interface FieldInput {
  onHover(hit: BattleHit | null): void;
  onClick(hit: BattleHit, button: number): void;
  onTap(hit: BattleHit): void;
  onLongPress(hit: BattleHit): void;
}

let state: GameState;
let controller: InstanceType<typeof GameController>;
let field: FieldInput;
/** While set, every blow on the field waits for it. */
let gate: Promise<void> | null;
let openGate: () => void;
/** The titles of the windows shown. */
let windows: string[];
let stop: () => void;

function shutGate(): void {
  gate = new Promise((resolve) => {
    openGate = () => {
      gate = null;
      resolve();
    };
  });
}

/** A renderer without pictures: it keeps the field's input, and the blows and deaths wait for the gate. */
function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  const played = () => gate ?? Promise.resolve();
  // A hex left of the field is a hero's.
  const scene = { heroSide: (hex: { x: number }) => (hex.x === -1 ? 0 : hex.x === -2 ? 1 : null), animateMove: played, animateStrike: played, animateDeath: played };
  return blank({
    enterBattle: (_b: BattleState, input: FieldInput) => {
      field = input;
      return blank(scene);
    },
  }) as MapRenderer;
}

beforeEach(() => {
  ({ state } = captivityWorld());
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], aiTurn: null, settingsOpen: false, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  useSaves.setState({ open: false, mode: "load", rows: [] });
  gate = null;
  windows = [];
  stop = useUI.subscribe((now, before) => {
    if (now.dialog && now.dialog !== before.dialog) windows.push(now.dialog.title);
  });
});
afterEach(() => stop());

interface Stack {
  creature: string;
  count: number;
  x: number;
}

/** One stack against one on an empty field, on the player's move; the battle and the way it ends. */
async function duel(mine: Stack, foe: Stack, ballista = false): Promise<{ b: BattleState; done: Promise<void> }> {
  const hero = placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: [{ creature: mine.creature, count: mine.count }] });
  const other = placeHero(state, { defId: "forestSeerWren", owner: 1, x: 11, y: 10, army: [{ creature: foe.creature, count: foe.count }] });
  hero.skills = other.skills = [];
  if (ballista) hero.artifacts.equipped.ballista = "ballista";
  controller = new GameController();
  controller.setWorld(createWorld(state));
  controller.attach(blankRenderer());
  useUI.setState({ screen: "game" });
  const done = controller.fight(hero.id, { kind: "hero", id: other.id }, false);
  await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 20_000 });
  const b = controller.state.battle!;
  const [one, two] = ([0, 1] as const).map((side) => b.units.find((u) => u.side === side && u.machine === null)!);
  const put = (u: BattleUnit, at: Stack) => Object.assign(u, { x: at.x, y: 5, count: at.count, initialCount: at.count, hp: CREATURES[at.creature].hp, effects: [], waited: false, retaliationsLeft: 1 });
  put(one, mine);
  put(two, foe);
  const machines = b.units.filter((u) => u.machine === "ballista" && u.side === 0);
  b.units = [one, two, ...machines];
  Object.assign(b, { obstacles: [], relief: [], spellObstacles: [], phase: "fight", activeId: one.id, queue: [...machines.map((u) => u.id), two.id], waitQueue: [] });
  return { b, done };
}

const over = (b: BattleState) => vi.waitFor(() => expect(b.winner).not.toBeNull(), { timeout: 20_000 });

/** Every control of the battle screen, by the call its button, key or touch makes. */
function controls(b: BattleState): [string, () => void][] {
  const at = (x: number, y = 5): BattleHit => ({ hex: { x, y } }) as BattleHit;
  const spots: [string, BattleHit][] = [...b.units.map((u): [string, BattleHit] => [`${u.side}:${u.creature}`, at(u.x, u.y)]), ["an empty hex", at(7, 1)], ["the own hero", at(-1, 0)], ["the other hero", at(-2, 0)]];
  const onField = spots.flatMap(([name, hit]): [string, () => void][] => [
    [`the pointer over ${name}`, () => field.onHover(hit)],
    [`a click on ${name}`, () => field.onClick(hit, 0)],
    [`a right click on ${name}`, () => field.onClick(hit, 2)],
    [`a touch of ${name}`, () => field.onTap(hit)],
    [`a second touch of ${name}`, () => field.onTap(hit)],
    [`a long press on ${name}`, () => field.onLongPress(hit)],
  ]);
  return [
    // «Тактика автобоя» and what is done in its window.
    ["«Тактика автобоя»", () => (controller.putDownAim(), controller.openSettings("battle"))],
    ["another tactic", () => controller.updateSettings({ battleTactic: "rush" })],
    ["another pace", () => controller.updateSettings({ battlePace: "slow" })],
    ["the options closed", () => controller.closeSettings()],
    ["the system options", () => controller.openSettings()],
    ["the system options closed", () => controller.closeSettings()],
    ["«Сохранить»", () => controller.save()],
    ["loading", () => controller.load()],
    ["«Автобой»", () => controller.battleCommand("auto")],
    ["«Автобой» again", () => controller.battleCommand("auto")],
    ["«Ждать»", () => controller.battleCommand("wait")],
    ["«Защита»", () => controller.battleCommand("defend")],
    ["«Передать знамя»", () => controller.battleCommand("passBanner")],
    ["the start of the fight", () => controller.battleCommand("endTactics")],
    ["«Бежать»", () => controller.battleAskExit("retreat")],
    ["«Бежать» confirmed", () => controller.battleConfirmExit(true)],
    ["«Сдаться»", () => controller.battleAskExit("surrender")],
    ["«Сдаться» refused", () => controller.battleConfirmExit(false)],
    ["«Колдовать»", () => controller.battleOpenBook()],
    ["a type of the strike", () => controller.battlePickType("melee")],
    ["the key 1", () => controller.battleTypeKey(1)],
    ["«Ударить»", () => controller.battleAim("confirm")],
    ["«Отмена»", () => controller.battleAim("cancel")],
    ["Esc", () => controller.battleStepBack()],
    ["«…»", () => controller.setBattleSheet(true)],
    ["«…» closed", () => controller.setBattleSheet(false)],
    ["the log", () => controller.setBattleLogOpen(true)],
    ["the log closed", () => controller.setBattleLogOpen(false)],
    ...b.units.map((u): [string, () => void] => [`the card of ${u.creature}`, () => controller.showBattleUnit(u.id)]),
    ["the card of the own hero", () => controller.showBattleHero(0)],
    ["the card of the other hero", () => controller.showBattleHero(1)],
    ...onField,
    ["the pointer off the field", () => field.onHover(null)],
  ];
}

/** Presses everything while the blow is shown, then lets it end. */
async function pressAll(b: BattleState, done: Promise<void>): Promise<void> {
  const [battle, game] = [JSON.stringify(b), serializeGame(controller.state)];
  const wrong: string[] = [];
  for (const [name, press] of controls(b)) {
    try {
      press();
      // The card that is open is drawn from the finished battle.
      const { card } = useBattleUI.getState();
      if (card?.kind === "unit") unitCardModel(useUI.getState().game!, b, b.units.find((u) => u.id === card.unitId)!);
      if (card?.kind === "hero") heroCardModel(useUI.getState().game!, b, card.side);
    } catch (e) {
      wrong.push(`${name}: ${(e as Error).message}`);
    }
    if (JSON.stringify(b) !== battle || serializeGame(controller.state) !== game) wrong.push(`${name}: the finished battle has changed`);
    if (useSaves.getState().open) wrong.push(`${name}: the saves window is open`);
    useSaves.setState({ open: false });
  }
  expect(wrong).toEqual([]);
  expect(windows).toEqual([]);
  openGate();
  await vi.waitFor(() => expect(useUI.getState().dialog).not.toBeNull(), { timeout: 20_000 });
  const title = b.winner === 0 ? t.battle.victoryTitle : t.battle.defeatTitle;
  expect(windows).toEqual([title]);
  controller.closeDialog(useUI.getState().dialog!.buttons[0]);
  await vi.waitFor(() => expect(useUI.getState().battle).toBeNull(), { timeout: 20_000 });
  expect(windows.filter((w) => w === title)).toHaveLength(1);
  expect(useBattleUI.getState().card).toBeNull();
  void done;
}

const STRONG = { creature: "swordsman", count: 60, x: 6 };
const WEAK = { creature: "militia", count: 1, x: 7 };

describe("while the last blow is shown", () => {
  it("every control answers without an error after a blow of «Автобой»", async () => {
    const { b, done } = await duel(STRONG, WEAK);
    shutGate();
    controller.battleCommand("auto");
    await over(b);
    expect(b.winner).toBe(0);
    await pressAll(b, done);
  });

  it("every control answers without an error after the player's own blow", async () => {
    const { b, done } = await duel(STRONG, WEAK);
    shutGate();
    controller["battle"]!["pending"]!({ type: "attack", targetId: b.units[1].id, from: { x: 6, y: 5 } });
    await over(b);
    await pressAll(b, done);
  });

  it("every control answers without an error when the last stack fell to the answer to its own blow", async () => {
    const { b, done } = await duel({ ...WEAK, x: 6 }, { ...STRONG, x: 7 });
    shutGate();
    controller["battle"]!["pending"]!({ type: "attack", targetId: b.units[1].id, from: { x: 6, y: 5 } });
    await over(b);
    expect([b.winner, b.units.find((u) => u.id === 1 || u.side === 0)!.count]).toEqual([1, 0]);
    await pressAll(b, done);
  });

  it("every control answers without an error when a war machine shot last", async () => {
    const { b, done } = await duel({ ...STRONG, x: 0 }, { ...WEAK, x: 14 }, true);
    expect(b.units.some((u) => u.machine === "ballista")).toBe(true);
    b.units[1].hp = 1;
    shutGate();
    controller.battleCommand("defend");
    await over(b);
    await pressAll(b, done);
  });

  it("every control answers without an error when the last round has run out", async () => {
    const { b, done } = await duel({ ...STRONG, x: 0 }, { ...STRONG, x: 14 });
    Object.assign(b, { round: MAX_BATTLE_ROUNDS, queue: [] });
    shutGate();
    // The enemy's step, or nothing at all, is what is shown last: the moment is held by hand.
    const held = gate!;
    const session = controller["battle"]!;
    const play = session["play"].bind(session);
    session["play"] = async (events) => (await held, play(events));
    controller.battleCommand("defend");
    await over(b);
    expect(b.units.every((u) => u.count > 0)).toBe(true);
    await pressAll(b, done);
  });

  it("a save is refused in words that fit the moment, by the window and by the slot", async () => {
    const { b, done } = await duel(STRONG, WEAK);
    shutGate();
    controller.battleCommand("auto");
    await over(b);
    controller.save();
    expect(useSaves.getState().open).toBe(false);
    expect(useUI.getState().toasts.at(-1)?.text).toBe(t.saves.held.battleOver);
    expect(sessionController.saveHold()).toBe("battleOver");
    openGate();
    await vi.waitFor(() => expect(windows).toHaveLength(1));
    void done;
  });

  it("the result waits for the options that are open, and comes once when they are closed", async () => {
    const { b, done } = await duel(STRONG, WEAK);
    shutGate();
    controller.battleCommand("auto");
    await over(b);
    controller.openSettings("battle");
    openGate();
    await new Promise((r) => setTimeout(r, 300));
    expect([windows, useUI.getState().settingsOpen, useUI.getState().battle !== null]).toEqual([[], true, true]);
    controller.closeSettings();
    await vi.waitFor(() => expect(windows).toEqual([t.battle.victoryTitle]));
    void done;
  });
});
