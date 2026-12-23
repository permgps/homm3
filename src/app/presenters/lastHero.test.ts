// The window after the human's last hero fell. Whether the game goes on is the core's answer, given in the same
// command: a player with no hero and no town is out of the game, and heroes held by others do not keep it in
// (docs/mechanics/victory-loss.md). So every case fights a real battle through dispatch and shows the events of its
// last command by the real presenters, as the controller does after a battle.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chooseAction, createWorld, sideController, type BattleTarget, type Command, type GameEvent, type GameState, type Hero } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, holdHero, placeHero } from "../testWorld";

const asked: { title: string; text: string; buttons: { label: string; primary?: boolean; escape?: boolean; action?: () => void }[] }[] = [];
vi.mock("../feedback", () => ({ ask: (d: (typeof asked)[number]) => Promise.resolve(void asked.push(d)), toast: () => {}, showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { dialogKeyButton } = await import("../store");
const { presentEvents } = await import("./index");

const HUMAN = 0;
const COMPUTER = 1;

const GAME_OVER = {
  title: "Все герои пали",
  text: "У вас не осталось героев. Начните новую карту или загрузите сохранение.",
  buttons: ["Новая карта", "Закрыть"],
  primary: "Новая карта",
};
const GOES_ON = "На карте у вас нет героев, но партия не окончена.";
const CAPTIVES = "Ваши герои в плену: их можно выкупить в таверне или в обзоре королевства.";
const TOWNS = "Города ещё ваши: в таверне можно нанять нового героя.";

/** The human's last hero, too weak to win, and a computer player's hero that beats anybody. */
function lastHero(state: GameState, at = { x: 1, y: 1 }): Hero {
  return placeHero(state, { defId: ORDER_HEROES[0], owner: HUMAN, ...at, army: [{ creature: "militia", count: 1 }] });
}
function strongHero(state: GameState): Hero {
  return placeHero(state, { defId: FOREST_HEROES[0], owner: COMPUTER, x: 3, y: 1, army: [{ creature: "militia", count: 2000 }] });
}

/** Neutral creatures on the map nobody here can beat. */
function strongNeutrals(state: GameState): BattleTarget {
  const monster = state.objects.find((o) => o.kind === "monster");
  if (monster?.kind !== "monster") throw new Error("no wandering stack on the map");
  monster.count = 2000;
  return { kind: "monster", id: monster.id };
}

/** Fights the battle through dispatch (the human's side only defends) and answers the window shown after the result. */
async function windowAfter(state: GameState, attacker: Hero, target: BattleTarget) {
  const controller = new GameController();
  controller.setWorld(createWorld(state));
  const send = (cmd: Command): GameEvent[] => {
    const result = controller["exec"](cmd, "byCaller");
    if (!result.ok) throw new Error(`${cmd.type} refused: ${result.reason}`);
    return result.events;
  };
  let events = send({ type: "startBattle", heroId: attacker.id, target });
  for (let b = state.battle; b; b = state.battle) {
    const side = b.units.find((u) => u.id === b!.activeId)!.side;
    events = send({ type: "battleAction", action: sideController(state, b, side) === "human" ? { type: "defend" } : chooseAction(state, b) });
  }
  expect(events.some((e) => e.type === "heroDefeated" && e.owner === HUMAN)).toBe(true);
  await presentEvents(controller["presenterHost"](), events);
  // The result of the battle, then the window about the last hero.
  expect(asked.map((d) => d.title)).toEqual(["Поражение", expect.any(String)]);
  const { title, text, buttons } = asked[1];
  return { title, text, buttons: buttons.map((b) => b.label), primary: buttons.find((b) => b.primary)?.label };
}

const heldOfHuman = (state: GameState) => state.captives.filter((c) => c.hero.owner === HUMAN).length;

describe("the window of the human's last hero", () => {
  beforeEach(() => {
    asked.length = 0;
  });

  it("with no town left the window says the game is over, also when own heroes are held by others", async () => {
    const { state, towns } = captivityWorld();
    towns[HUMAN].owner = COMPUTER;
    holdHero(state, { defId: ORDER_HEROES[1], owner: HUMAN, town: towns[COMPUTER] });
    const foe = strongHero(state);
    const held = await windowAfter(state, lastHero(state), { kind: "hero", id: foe.id });
    expect(heldOfHuman(state)).toBe(2);
    expect(held.text).not.toContain("партия не окончена");
    expect(held).toEqual(GAME_OVER);
    expect([state.session.phase, state.players[HUMAN].eliminated]).toEqual(["over", true]);

    // Beaten by neutrals, with nobody held: the same end.
    asked.length = 0;
    const alone = captivityWorld();
    alone.towns[HUMAN].owner = COMPUTER;
    expect(await windowAfter(alone.state, lastHero(alone.state), strongNeutrals(alone.state))).toEqual(GAME_OVER);
    expect(heldOfHuman(alone.state)).toBe(0);
    expect(alone.state.session.phase).toBe("over");
  });

  it("when the last town falls with the last hero in it the window says the game is over", async () => {
    const { state, towns } = captivityWorld();
    const home = towns[HUMAN];
    home.visitingHeroId = lastHero(state, { x: home.x, y: home.y }).id;
    // The computer player's own turn: the window still speaks to the human.
    state.currentPlayer = COMPUTER;
    const shown = await windowAfter(state, strongHero(state), { kind: "town", id: home.id });
    expect(home.owner).toBe(COMPUTER);
    expect(heldOfHuman(state)).toBe(1);
    expect(shown.text).not.toContain("партия не окончена");
    expect(shown).toEqual(GAME_OVER);
    expect([state.session.phase, state.players[HUMAN].eliminated]).toEqual(["over", true]);
  });

  it("with a town left the window goes on and names the captives and the towns", async () => {
    const { state, towns } = captivityWorld();
    holdHero(state, { defId: ORDER_HEROES[1], owner: HUMAN, town: towns[COMPUTER] });
    const foe = strongHero(state);
    const shown = await windowAfter(state, lastHero(state), { kind: "hero", id: foe.id });
    expect(heldOfHuman(state)).toBe(2);
    expect(shown).toEqual({ title: "Героев не осталось", text: `${GOES_ON}\n\n${CAPTIVES}\n\n${TOWNS}`, buttons: ["Продолжить", "Новая карта"], primary: "Продолжить" });
    expect([state.session.phase, state.players[HUMAN].eliminated]).toEqual(["playing", false]);
  });

  /** A hero of the human away on an errand from its town. */
  function sendAway(state: GameState, townId: number): Hero {
    const hero = placeHero(state, { defId: ORDER_HEROES[2], owner: HUMAN, x: 0, y: 0 });
    state.heroes.pop();
    state.absences.push({ hero, owner: HUMAN, errand: "trackBeast", step: null, townId, returnDay: 3 });
    return hero;
  }

  it("while the game goes on Escape and Enter play on, and a new map starts only from its own button", async () => {
    const { state } = captivityWorld();
    await windowAfter(state, lastHero(state), strongNeutrals(state));
    const window = asked[1];
    for (const key of ["Escape", "Enter"] as const) expect(dialogKeyButton(window, key)).toMatchObject({ label: "Продолжить" });
    expect(window.buttons.filter((b) => b.action).map((b) => b.label)).toEqual(["Новая карта"]);

    // Once the game is over Escape closes the window, as it does in every other one: the last button.
    asked.length = 0;
    const lost = captivityWorld();
    lost.towns[HUMAN].owner = COMPUTER;
    await windowAfter(lost.state, lastHero(lost.state), strongNeutrals(lost.state));
    expect(dialogKeyButton(asked[1], "Escape")).toMatchObject({ label: "Закрыть" });
  });

  it("a hero away on an errand is named: with a town it comes back in time", async () => {
    const { state, towns } = captivityWorld();
    const away = sendAway(state, towns[HUMAN].id);
    const shown = await windowAfter(state, lastHero(state), strongNeutrals(state));
    expect(shown.text).toBe(`${GOES_ON}\n\nНа поручении: ${away.name}. К сроку герой вернётся.\n\n${TOWNS}`);
    expect(shown.primary).toBe("Продолжить");
    expect(state.players[HUMAN].eliminated).toBe(false);
  });

  it("without a town the window promises neither a ransom in a tavern nor a return", async () => {
    const { state, towns } = captivityWorld();
    towns[HUMAN].owner = COMPUTER;
    const away = sendAway(state, towns[HUMAN].id);
    const foe = strongHero(state);
    const shown = await windowAfter(state, lastHero(state), { kind: "hero", id: foe.id });
    expect(heldOfHuman(state)).toBe(1);
    expect(shown.text).toBe(
      `${GOES_ON}\n\nНа поручении: ${away.name}. Вернуться можно только в свой город, а его нет.\n\nВаши герои в плену: выкупить их можно, когда у вас есть город с таверной.`,
    );
    expect([state.session.phase, state.players[HUMAN].eliminated]).toEqual(["playing", false]);
  });

  it("with a town left and no hero held the window names the towns only", async () => {
    const { state } = captivityWorld();
    const shown = await windowAfter(state, lastHero(state), strongNeutrals(state));
    expect(heldOfHuman(state)).toBe(0);
    expect(shown).toEqual({ title: "Героев не осталось", text: `${GOES_ON}\n\n${TOWNS}`, buttons: ["Продолжить", "Новая карта"], primary: "Продолжить" });
    expect([state.session.phase, state.players[HUMAN].eliminated]).toEqual(["playing", false]);
  });
});
