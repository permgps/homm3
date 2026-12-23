// The view models of the errand screens: the board of a tavern, the heroes away, the hire of a free hero and the
// rows of the window of returns. Every expected number is the rule's (docs/mechanics/errands.md#content-tables).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_DEF_NAMES, createWorld, type GameState, type Hero, type TownObject } from "../../game";
import { creatureName, t } from "../../i18n";
import { ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useHeroUI } = await import("../hero/heroController");
const { useTown } = await import("../town/townController");
const { absentHeroes, errandBoard, gainsText, heroScreenView, hireReason, sendConfirm } = await import("./models");
const { collectReturns, resetReturns, useReturnNews } = await import("./news");

let state: GameState;
let town: TownObject;
beforeEach(() => {
  const made = captivityWorld();
  state = made.state;
  town = made.towns[0];
  resetReturns();
  useUI.setState({ dialog: null });
});

/** A hero of the human standing in its town, with no skill unless given. */
function inTown(defId: string, place: "visiting" | "garrison", level = 1): Hero {
  const hero = placeHero(state, { defId, owner: 0, x: town.x, y: town.y, level });
  hero.skills = [];
  if (place === "visiting") town.visitingHeroId = hero.id;
  else town.garrisonHeroId = hero.id;
  return hero;
}

const board = () => errandBoard(state, 0, town.id);

describe("the board of a tavern", () => {
  beforeEach(() => {
    state.players[0].errands = [
      { errand: "escortCaravan", step: null },
      { errand: "darkLighthouse", step: 1 },
      { errand: "crownDebtor", step: 2 },
    ];
  });

  it("gives each card its name, days, difficulty, kind of reward and who fits", () => {
    expect(board().cards[0]).toMatchObject({ slot: 0, title: "Проводить обоз", days: 2, difficulty: "easy", reward: "золото, опыт", chain: null, fits: "навыки «Снабжение», «Следопытство»" });
    state.players[0].errands = [{ errand: "drillRecruits", step: null }, { errand: "clearRoad", step: null }, { errand: "sunkenShrine", step: null }];
    expect(board().cards.map((c) => c.reward)).toEqual(["отряд существ, опыт", "древесина или руда, опыт", "+1 к силе магии или знаниям, опыт"]);
    expect(board().cards[0].fits).toBe("Маршал, навык «Командование»");
  });

  it("names a chain's step, its own reward and what the chain gives at its end", () => {
    const [, lighthouse, debtor] = board().cards;
    expect(lighthouse).toMatchObject({ title: "Погасший маяк", days: 3, difficulty: "medium", reward: "золото, опыт" });
    expect(lighthouse.chain).toEqual({ line: "Шаг 2 из 3: смотритель", result: "артефакт, +1 к знаниям" });
    // The last step pays its own gold; the chain's result is told apart from it.
    expect(debtor).toMatchObject({ days: 5, reward: "золото, опыт" });
    expect(debtor.chain).toEqual({ line: "Шаг 3 из 3: суд", result: "золото, редкие ресурсы" });
  });

  it("shows the chance of each hero standing in the town, the garrison's first", () => {
    expect(board().noHeroes).toBe("В городе нет героя: отправить некого.");
    const guest = inTown(ORDER_HEROES[0], "visiting");
    const keeper = inTown(ORDER_HEROES[1], "garrison", 3);
    keeper.skills = [{ id: "logistics", level: 1 }];
    expect(board().noHeroes).toBeNull();
    // Easy: 70, +5 for each level above the first, +15 for a hero that fits.
    expect(board().cards[0].heroes).toMatchObject([
      { heroId: keeper.id, inGarrison: true, chance: 95, fits: true, refusal: null },
      { heroId: guest.id, inGarrison: false, chance: 70, fits: false, refusal: null },
    ]);
  });

  it("says why a hero cannot be sent, in the core's refusal", () => {
    const hero = inTown(ORDER_HEROES[0], "visiting");
    hero.effects.push({ type: "movementLandPercent", value: -20, mode: "add", source: { kind: "errand", id: "wound" }, duration: { kind: "days", days: 3 } } as never);
    expect(board().cards[0].heroes[0]).toMatchObject({ refusal: "wounded", reason: "Раненый герой на поручения не ходит" });
    town.visitingHeroId = null;
    town.garrisonHeroId = hero.id;
    hero.effects = [];
    for (let i = 0; state.heroes.length < 9; i++) placeHero(state, { defId: state.heroPool[0].defId, owner: 0, x: 0, y: i });
    expect(board().cards[0].heroes[0]).toMatchObject({ refusal: "heroLimit", reason: "Уже восемь героев: из гарнизона не уйти" });
  });

  it("says when new errands come while a place is empty", () => {
    expect(board().emptyNote).toBeNull();
    state.day = 2;
    state.players[0].errands = [{ errand: "escortCaravan", step: null }, null, null];
    expect(board().emptyNote).toBe("Свободные места заполнятся с новой неделей: через 5 дней.");
    state.players[0].errands = [null, null, null];
    expect(board()).toMatchObject({ cards: [], emptyNote: "Доска пуста. Новые поручения придут с новой неделей: через 5 дней." });
  });

  it("confirms with the army leaving, and for a garrison hero with the town left without one", () => {
    const guest = inTown(ORDER_HEROES[0], "visiting");
    const keeper = inTown(ORDER_HEROES[1], "garrison");
    const ask = sendConfirm(state, 0, town.id, guest.id, 1)!;
    expect(ask.title).toBe("Отправить на поручение?");
    expect(ask.text).toContain(`${guest.name} берётся за поручение «Погасший маяк: смотритель» на 3 дня. Шанс успеха 50%.`);
    expect(ask.text).toContain("Отряд уйдёт вместе с героем.");
    expect(ask.text).not.toContain("без гарнизона");
    expect(sendConfirm(state, 0, town.id, keeper.id, 0)!.text).toContain(`Город ${town.name} останется без гарнизона.`);
  });

  it("sends the hero only after the confirmation is answered", async () => {
    const hero = inTown(ORDER_HEROES[0], "visiting");
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    useTown.setState({ townId: town.id, dialog: "tavern" });
    controller.town.askSend(hero.id, 0);
    expect(state.absences).toEqual([]);
    const { dialog } = useUI.getState();
    expect(dialog!.buttons.map((b) => b.label)).toEqual(["Отправить", "Отмена"]);
    controller.closeDialog(dialog!.buttons[0]);
    await vi.waitFor(() => expect(state.absences.map((a) => [a.hero.id, a.errand, a.returnDay])).toEqual([[hero.id, "escortCaravan", 2]]));
    useTown.setState({ townId: null, dialog: null });
  });
});

describe("the tavern's hire", () => {
  it("asks the core, so a free hero is hired with no gold at all", () => {
    state.players[0].tavern = [ORDER_HEROES[0], ORDER_HEROES[1]];
    state.players[0].tavernMarks = [{ day: 0, free: true, turnOver: false }, null];
    state.players[0].resources.gold = 0;
    expect(hireReason(state, town, 0)).toBeNull();
    expect(hireReason(state, town, 1)).toBe("Не хватает золота");
    inTown(ORDER_HEROES[2], "visiting");
    expect(hireReason(state, town, 0)).toBe("У ворот уже стоит другой герой");
    town.visitingHeroId = null;
    state.players[0].tavern = [null, null];
    expect(hireReason(state, town, 0)).toBe("Место в таверне пусто");
  });
});

/** A hero of the human away from its town, due on day `returnDay`. */
function away(defId: string, returnDay: number): Hero {
  const hero = placeHero(state, { defId, owner: 0, x: 0, y: 0 });
  state.heroes.pop();
  state.absences.push({ hero, owner: 0, errand: "darkLighthouse", step: 0, townId: town.id, returnDay });
  return hero;
}

describe("a hero away", () => {
  it("is listed with the days left, or waits at the gates once the day has come", () => {
    const hero = away(ORDER_HEROES[0], 3);
    expect(absentHeroes(state, 1)).toEqual([]);
    expect(absentHeroes(state, 0)).toMatchObject([{ heroId: hero.id, status: "ещё 3 дня", short: "3 дн.", errand: "Погасший маяк: следы на берегу" }]);
    state.day = 3;
    expect(absentHeroes(state, 0)).toMatchObject([{ waiting: true, status: "ждёт у ворот", short: "ждёт у ворот" }]);
  });

  it("opens its screen read-only without choosing a hero of the map", () => {
    const shown = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: 2, y: 2 });
    const hero = away(ORDER_HEROES[0], 3);
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    const centred = vi.spyOn(controller, "centerOnTile");
    const selected = vi.spyOn(controller, "selectHero");
    useUI.setState({ listTap: { kind: "hero", id: shown.id } });
    expect(controller.hero.openDirect(hero.id)).toBe(true);
    expect(useHeroUI.getState().heroScreenId).toBe(hero.id);
    expect(useUI.getState()).toMatchObject({ selectedHeroId: shown.id, listTap: null });
    expect([centred.mock.calls.length, selected.mock.calls.length]).toEqual([0, 0]);
    expect(heroScreenView(state, hero.id)).toMatchObject({ away: { status: "ещё 3 дня" }, hero: { id: hero.id } });
    expect(heroScreenView(state, shown.id)!.away).toBeNull();
    // The view for the screen leaves the state as it was.
    expect(state.heroes.map((h) => h.id)).toEqual([shown.id]);
    useHeroUI.setState({ heroScreenId: null });
  });
});

describe("a hero's screen while computer players move", () => {
  it("opens for a hero away, read-only; for a hero of a town it does not, and the overview stays", () => {
    const keeper = inTown(ORDER_HEROES[1], "garrison");
    const hero = away(ORDER_HEROES[0], 3);
    const rival = placeHero(state, { defId: ORDER_HEROES[2], owner: 1, x: 5, y: 5 });
    state.currentPlayer = 1;
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    useUI.setState({ kingdomOpen: true, drawerOpen: true });
    for (const id of [keeper.id, rival.id, 9999]) expect(controller.hero.openFromKingdom(id)).toBe(false);
    expect([useHeroUI.getState().heroScreenId, useUI.getState().kingdomOpen, useUI.getState().drawerOpen]).toEqual([null, true, true]);

    expect(controller.hero.openFromKingdom(hero.id)).toBe(true);
    expect([useHeroUI.getState().heroScreenId, useUI.getState().kingdomOpen, useUI.getState().drawerOpen]).toEqual([hero.id, false, false]);
    expect(heroScreenView(useUI.getState().game!, hero.id)).toMatchObject({ away: { status: "ещё 3 дня" }, hero: { id: hero.id } });

    // From the hero list the same screen opens at once.
    useHeroUI.setState({ heroScreenId: null });
    expect(controller.hero.openDirect(hero.id)).toBe(true);
    expect(useHeroUI.getState().heroScreenId).toBe(hero.id);
    useHeroUI.setState({ heroScreenId: null });

    // On the human's own turn the hero of the town opens too, and the overview gives way.
    state.currentPlayer = 0;
    useUI.setState({ kingdomOpen: true });
    expect(controller.hero.openFromKingdom(keeper.id)).toBe(true);
    expect([useHeroUI.getState().heroScreenId, useUI.getState().kingdomOpen]).toEqual([keeper.id, false]);
    useHeroUI.setState({ heroScreenId: null });
  });
});

describe("the rows of the returns", () => {
  const event = (hero: Hero, over: object) => ({ type: "heroReturned", heroId: hero.id, defId: hero.defId, owner: 0, townId: town.id, errand: "darkLighthouse", step: 0, outcome: "success", reward: [], ...over }) as never;

  it("add up what was received", () => {
    expect(gainsText([])).toBeNull();
    expect(gainsText([{ kind: "gold", amount: 3500 }, { kind: "gold", amount: 5000 }, { kind: "resource", resource: "gems", amount: 6 }])).toBe("Получено: золото +8500, самоцветы +6");
  });

  it("have words for every kind of reward", () => {
    const words = (gain: Parameters<typeof gainsText>[0][number]) => gainsText([gain]);
    expect(words({ kind: "experience", amount: 300 })).toBe("Получено: опыт +300");
    expect(words({ kind: "gold", amount: 1000 })).toBe("Получено: золото +1000");
    expect(words({ kind: "resource", resource: "gems", amount: 4 })).toBe("Получено: самоцветы +4");
    expect(words({ kind: "creatures", creature: "militia", count: 7, to: "army" })).toBe(`Получено: ${creatureName("militia")} ×7 в отряд`);
    expect(words({ kind: "creatures", creature: "militia", count: 7, to: "garrison" })).toBe(`Получено: ${creatureName("militia")} ×7 в гарнизон`);
    expect(words({ kind: "artifact", artifact: "scholarCap" })).toBe(`Получено: «${t.artifacts.scholarCap.name}»`);
    expect(words({ kind: "primary", skill: "knowledge", amount: 1 })).toBe("Получено: знания +1");
    expect(words({ kind: "hero", heroDefId: ORDER_HEROES[1] })).toBe(`Получено: ${HERO_DEF_NAMES[ORDER_HEROES[1] as keyof typeof HERO_DEF_NAMES]} ждёт в таверне, найм бесплатный`);
  });

  it("say that an errand brought nothing, in the words of its own", () => {
    const hero = inTown(ORDER_HEROES[0], "visiting");
    collectReturns(state, [event(hero, { outcome: "nothing" })], 0);
    expect(useReturnNews.getState().rows).toMatchObject([{ outcomeLabel: "— Без добычи", text: "Прилив пришёл раньше и не оставил на песке ни одного следа.", reward: null, wound: null }]);
  });

  it("name the errand, the outcome, the reward, the wound and where the hero stands", () => {
    const first = inTown(ORDER_HEROES[0], "visiting");
    const second = inTown(ORDER_HEROES[1], "garrison");
    collectReturns(state, [event(first, { reward: [{ kind: "experience", amount: 300 }] }), event(second, { outcome: "wound", errand: "trackBeast", step: null })], 0);
    expect(useReturnNews.getState().rows).toMatchObject([
      { title: "Погасший маяк: следы на берегу", outcomeLabel: "✓ Успех", text: "Следы привели к лодке в камышах. На дне лежал ключ от башни.", reward: "Получено: опыт +300", wound: null, where: `Сейчас: у ворот города ${town.name}` },
      { title: "Выследить зверя", outcomeLabel: "✚ Ранение", reward: null, wound: "Рана: −20% к запасу хода на 3 дня", where: `Сейчас: в гарнизоне города ${town.name}` },
    ]);
  });

  it("say that a hero without a town waits to be hired again, and nothing of a computer's hero", () => {
    const hero = away(ORDER_HEROES[0], 1);
    collectReturns(state, [event(hero, { outcome: "noTown", townId: null }), event(hero, { owner: 1 })], 0);
    expect(useReturnNews.getState().rows).toMatchObject([{ text: "Своего города нет, вернуться было некуда. Герой ждёт, когда его снова наймут.", where: null }]);
    expect(useReturnNews.getState().rows).toHaveLength(1);
  });
});
