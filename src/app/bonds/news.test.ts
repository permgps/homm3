// The scenes of bonded heroes in the shell, through the real commands, the real AI run and the real presenters: the
// scene before a battle, the one of a day start with the level-up that waits behind it, and the lines a quick battle
// tells in its result window.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEVEL_EXP, createWorld, type GameState, type Hero, type TownObject } from "../../game";
import { answerLevels, captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useHeroUI } = await import("../hero/heroController");
const { shownScene, useBondNews } = await import("./news");
const { bondChips, sceneModel } = await import("./models");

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

function start(): void {
  controller = new GameController();
  controller.setWorld(createWorld(state));
}

/** Both heroes in the town, one at its gates and one in its garrison. */
function gather(visitor: string, inside: string, town: TownObject): [Hero, Hero] {
  const a = placeHero(state, { defId: visitor, owner: town.owner!, x: town.x, y: town.y });
  const b = placeHero(state, { defId: inside, owner: town.owner!, x: town.x, y: town.y });
  town.visitingHeroId = a.id;
  town.garrisonHeroId = b.id;
  return [a, b];
}

function duel(mine: string, theirs: string): [Hero, Hero] {
  const army = [{ creature: "militia", count: 40 }];
  return [placeHero(state, { defId: mine, owner: 0, x: 10, y: 10, army }), placeHero(state, { defId: theirs, owner: 1, x: 11, y: 10 })];
}

const humanAgain = () => vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([0, false, false]), { timeout: 20_000 });

describe("the scene of a day start", () => {
  it("opens at the human's turn and holds the pupil's level-up until it is read", async () => {
    const [pupil] = gather("orderMarshalBrand", "orderMarshalCole", towns[0]);
    pupil.exp = LEVEL_EXP[2] - 100;
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(shownScene()).toMatchObject({
      title: "Наставник и ученик · в городе",
      rows: [{ defId: "orderMarshalCole", name: "Бертольд Коул" }, { defId: "orderMarshalBrand", name: "Ратмир Бранд" }],
      effect: "Ратмир Бранд: опыт +500",
    });
    expect(useHeroUI.getState().levelUpHeroId).toBeNull();
    controller.readBondScene();
    expect(shownScene()).toBeNull();
    await vi.waitFor(() => expect(useHeroUI.getState().levelUpHeroId).toBe(pupil.id));
    expect(await answerLevels(controller, pupil.id)).toEqual(["skill 2"]);
  }, 30_000);

  it("the title names the two of a mentor bond, a woman as a woman", () => {
    expect(["coleBrand", "craneLark", "renRowan"].map((id) => sceneModel(id, "town", null).title)).toEqual([
      "Наставник и ученик · в городе",
      "Наставник и ученица · в городе",
      "Наставник и ученица · в городе",
    ]);
    expect(sceneModel("craneLark", "battle", null).title).toBe("Наставник и ученица · перед боем");
  });

  it("shows the scenes of one day one at a time, and skipDays reads them", async () => {
    gather("orderChaplainHale", "forestHunterBriar", towns[0]);
    towns[2].owner = 0;
    gather("orderMarshalHolt", "forestHunterThorn", towns[2]);
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(shownScene()).toMatchObject({ title: "Друзья · в городе", effect: "Обоим +1 к боевому духу до следующего боя" });
    controller.readBondScene();
    expect(shownScene()).toMatchObject({ title: "Соперники · в городе", effect: null });
    await controller.skipDays(1);
    expect(useBondNews.getState().town).toEqual([]);
  }, 30_000);

  it("shows nothing for a pair of a computer player", async () => {
    gather("orderMarshalVane", "forestSeerVane", towns[1]);
    // Without an errand to take, the computer keeps its two heroes in the town.
    state.players[1].errands = [];
    start();
    await controller.run({ type: "endTurn" });
    await humanAgain();
    expect(state.bondsMet).toEqual(["vaneKin"]);
    expect([useBondNews.getState(), useUI.getState().dialog]).toMatchObject([{ battle: null, town: [] }, null]);
  }, 30_000);
});

describe("the scene before a battle", () => {
  it("is waited for before what follows the command", async () => {
    const [mine, theirs] = duel("orderMarshalHolt", "forestHunterThorn");
    start();
    let done = false;
    void controller.run({ type: "startBattle", heroId: mine.id, target: { kind: "hero", id: theirs.id } }).then(() => (done = true));
    await vi.waitFor(() => expect(shownScene()).not.toBeNull());
    expect(shownScene()).toMatchObject({ title: "Соперники · перед боем", effect: "Обоим +1 к удаче на этот бой" });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(done).toBe(false);
    controller.readBondScene();
    await vi.waitFor(() => expect(done).toBe(true));
    expect(shownScene()).toBeNull();
  });

  it("opens when a computer's hero attacks the human's, inside its turn", async () => {
    const [mine] = [placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: [{ creature: "militia", count: 1 }] })];
    placeHero(state, { defId: "forestHunterThorn", owner: 1, x: 11, y: 10, army: [{ creature: "militia", count: 500 }] });
    state.players[1].explored.fill(1);
    start();
    await controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect(shownScene()).not.toBeNull(), { timeout: 20_000 });
    expect(shownScene()).toMatchObject({ title: "Соперники · перед боем" });
    expect(state.battle?.sides.map((side) => side.heroId)).toContain(mine.id);
    controller.readBondScene();
    expect(shownScene()).toBeNull();
  }, 30_000);

  it("of a quick battle does not interrupt: the result window tells the lines", async () => {
    const [mine, theirs] = duel("orderMarshalVane", "forestSeerVane");
    start();
    void controller.run({ type: "quickBattle", heroId: mine.id, target: { kind: "hero", id: theirs.id } });
    await vi.waitFor(() => expect(useUI.getState().dialog).not.toBeNull());
    expect(shownScene()).toBeNull();
    const text = useUI.getState().dialog!.text;
    expect(text).toContain("Эльдра Вейн: «Мы одной крови, Велимир.");
    expect(text).toContain("Велимир Вейн: «Я читал по воде");
  });
});

describe("the bonds of the hero screen", () => {
  it("name the other hero and what it is to this one", () => {
    expect(bondChips("orderChaplainCrane").map((c) => [c.name, c.role])).toEqual([
      ["Ольгерд Крейн", "родня"],
      ["Агния Ларк", "ученица"],
    ]);
    expect(bondChips("orderChaplainLark").map((c) => [c.name, c.role])).toEqual([
      ["Торвальд Крейн", "наставник"],
      ["Лада Роуэн", "соперница"],
    ]);
    expect(bondChips("orderChaplainHale")[0].card).toEqual({
      title: "Злата Брайр",
      lines: [
        "Подруга",
        "Вместе в городе в начале дня: обоим +1 к боевому духу до следующего боя, раз за партию.",
        "Если один взял другого в плен, выкуп вдвое дешевле.",
      ],
    });
  });

  it("tell what a mentor bond gives with the word for the pupil shown", () => {
    const crane = bondChips("orderChaplainLark").find((c) => c.defId === "orderChaplainCrane")!;
    expect(crane.card.lines.slice(0, 2)).toEqual(["Наставник", "Вместе в городе в начале дня: ученица получает 500 опыта, раз за партию."]);
  });
});
