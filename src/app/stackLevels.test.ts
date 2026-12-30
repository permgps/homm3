// What the player sees of the levels of stacks: the words of a stack card, the question before a merge that costs an
// increase or the readiness and the lines of the result window. The numbers are those of the brief
// (docs/mechanics/creature-growth-paths.md).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, createBattle, createWorld, type ArmySlot, type BattleState, type Command, type GameEvent, type GameState, type Hero, type TownObject } from "../game";
import { t } from "../i18n";
import { captivityWorld, ORDER_HEROES, placeHero } from "./testWorld";

vi.mock("./audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");
const { closeDialog } = await import("./feedback");
const { useUI } = await import("./store");
const { useTown } = await import("./town/townController");
const { useHeroUI } = await import("./hero/heroController");
const { beforeCommand, collectNews, noteOf } = await import("./captivity/news");
const { armyStackDialog, unitCardModel } = await import("./battle/unitInfo");
const { creatureCard, heroInfoText } = await import("./describe");
const { leveledLine, levelLines, stackLabel, stackMark, unitMark } = await import("./stackLevels");
const { HANDLERS } = await import("./presenters/adventure");

const slingers = (count: number, exp?: number): ArmySlot => ({ creature: "slinger", count, ...(exp === undefined ? {} : { exp }) });
const bearers = (count: number, exp?: number): ArmySlot => ({ ...slingers(count, exp), creature: "shieldbearer" });

/** A stack of the hurlers, stage I of the slingers. */
const hurlers = (count: number, exp: number): ArmySlot => ({ creature: "hurler", count, exp });

describe("the words of a stack", () => {
  it("the level, what it gives and the points to the next one", () => {
    expect(levelLines(slingers(1))).toEqual(["Отряд, ур.\u00a01: прибавок нет, первая с ур.\u00a05", "Опыт 0, до ур.\u00a02 ещё 4"]);
    expect(levelLines(slingers(1, 13))).toEqual(["Отряд, ур.\u00a04: прибавок нет, первая с ур.\u00a05", "Опыт 13, до ур.\u00a05 ещё 1"]);
    expect(levelLines(slingers(1, 14))).toEqual(["Отряд, ур.\u00a05: атака +1, защита +1", "Опыт 14, до ур.\u00a06 ещё 3"]);
    expect(levelLines(hurlers(1, 55))).toEqual(["Отряд, ур.\u00a015, ступень I «Натиск»: атака +2, защита +2", "Опыт 55, до ур.\u00a016 ещё 5"]);
  });

  it("at the limit of its stage a stack is ready, one of no faction can gain no more", () => {
    expect(levelLines(slingers(1, 30))[1]).toBe("Опыт 30, больше ступень не вмещает: отряд готов к развитию");
    expect(levelLines(hurlers(1, 80))).toEqual(["Отряд, ур.\u00a020, ступень I «Натиск»: атака +2, защита +2", "Опыт 80, больше ступень не вмещает: отряд готов к развитию"]);
    expect(levelLines({ creature: "militia", exp: 30 })).toEqual(["Отряд, ур.\u00a010: атака +1, защита +1", "Опыт 30, больше отряд не наберёт"]);
  });

  it("a stack that knows no morale is not told of the morale of level 30", () => {
    for (const creature of ["boneWarrior", "sentinel"]) expect(levelLines({ creature, exp: 150 })[0]).toBe("Отряд, ур.\u00a030: атака +3, защита +3");
    expect(levelLines({ creature: "militia", exp: 150 })[0]).toBe("Отряд, ур.\u00a030: атака +3, защита +3, боевой дух +1");
  });

  it("the mark on the picture is the number and the sign, read aloud with the name and the number", () => {
    const stacks = [slingers(12), slingers(12, 30), hurlers(12, 30), hurlers(12, 80)];
    expect(stacks.map(stackMark)).toEqual([{ level: 1, sign: "" }, { level: 10, sign: "" }, { level: 10, sign: "I" }, { level: 20, sign: "I" }]);
    expect(stacks.map(stackLabel)).toEqual(["Пращник: 12\u00a0— отряд, ур.\u00a01", "Пращник: 12\u00a0— отряд, ур.\u00a010", "Метатель: 12\u00a0— отряд, ур.\u00a010, ступень I", "Метатель: 12\u00a0— отряд, ур.\u00a020, ступень I"]);
  });

  it("another stage and another direction are a sign and a name: no word is built for a number of them", () => {
    CREATURES.testFifth = { ...CREATURES.hurler, stage: 4, direction: "swiftness" as never };
    t.stages.signs.push("IV");
    t.directions.swiftness = "Быстрота";
    try {
      expect(stackMark({ creature: "testFifth", exp: 150 })).toEqual({ level: 30, sign: "IV" });
      expect(levelLines({ creature: "testFifth", exp: 150 }, false)).toEqual(["Отряд, ур.\u00a030, ступень IV «Быстрота»: атака +3, защита +3, боевой дух +1"]);
    } finally {
      delete CREATURES.testFifth;
      delete t.directions.swiftness;
      t.stages.signs.pop();
    }
  });

  it("the cards of a stack carry the lines; the card of a creature for hire has none", () => {
    const stack = hurlers(12, 80);
    expect(creatureCard("hurler", stack).lines).toEqual(levelLines(stack));
    expect(creatureCard("slinger", slingers(12)).lines).toEqual(levelLines(slingers(12)));
    expect(creatureCard("slinger").lines).toBeUndefined();
    expect(armyStackDialog(stack).text).toContain(levelLines(stack).join("\n"));
  });

  it("the card of a hero on the map tells the level of every stack in its army", () => {
    const { state } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 5, army: [hurlers(12, 80), bearers(3)] });
    const text = heroInfoText(createWorld(state), 0, hero.id);
    expect(text).toContain("Метатель: 12\u00a0— отряд, ур.\u00a020, ступень I\nЩитоносец: 3\u00a0— отряд, ур.\u00a01");
  });

  it("the battle card and the badge: an army's stack, a neutral one and a copy; no mark for a machine and a summoned stack", () => {
    const { state } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 5, army: [hurlers(12, 60)] });
    state.objects.push({ id: 901, kind: "monster", x: 6, y: 5, creature: "hurler", count: 12 } as never);
    const battle: BattleState = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: 901 } });
    const [mine, wild] = [0, 1].map((side) => battle.units.find((u) => u.side === side && u.machine === null)!);
    state.battle = battle;
    const lines = levelLines(hurlers(12, 60));
    expect(unitCardModel(state, battle, mine).level).toEqual(lines);
    // Neither a wandering stack nor a copy gains anything.
    expect(unitCardModel(state, battle, wild).level).toEqual([levelLines(hurlers(12, 30))[0]]);
    const copy = { ...mine, summoned: true, cloneOf: mine.id };
    expect(unitCardModel(state, battle, copy).level).toEqual([lines[0]]);
    expect([mine, wild, copy].map(unitMark)).toEqual([{ level: 16, sign: "I" }, { level: 10, sign: "I" }, { level: 16, sign: "I" }]);
    expect([unitMark({ ...mine, summoned: true }), unitMark({ ...mine, machine: "ballista" as never })]).toEqual([null, null]);
  });
});

describe("the question before a merge that costs an increase or the readiness", () => {
  let state: GameState;
  let town: TownObject;
  let hero: Hero;
  let controller: InstanceType<typeof GameController>;
  const dialog = () => useUI.getState().dialog;
  const settle = () => new Promise((r) => setTimeout(r, 0));
  /** Presses a button of the open question by its place, and lets the command run. */
  const press = async (i: number) => {
    closeDialog(dialog()!.buttons[i]);
    await settle();
  };
  const slings = (army: ArmySlot[]) => army.filter((s) => s.creature === "slinger");

  beforeEach(() => {
    const world = captivityWorld();
    state = world.state;
    [town] = world.towns;
    town.built.push("dwelling1", "dwelling1Upgrade1");
    town.available[0] = 100;
    hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army: [slingers(10, 30), bearers(5)] });
    town.visitingHeroId = hero.id;
    controller = new GameController();
    controller.setWorld(createWorld(state));
    useUI.setState({ dialog: null });
    useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
    useHeroUI.setState({ picked: null });
  });

  /** Declined, nothing changes; asked again and accepted, the command is done. */
  async function declineThenAccept(act: () => Promise<unknown>, shown: string, done: () => unknown, expected: unknown) {
    const before = JSON.stringify(state);
    void act();
    await settle();
    expect(dialog()).toMatchObject({ title: "Отряд потеряет опыт", buttons: [{ label: "Объединить", primary: true }, { label: "Отмена" }] });
    expect(dialog()!.text).toContain(shown);
    expect(JSON.stringify(state)).toBe(before);
    await press(1);
    expect(dialog()).toBeNull();
    expect(JSON.stringify(state)).toBe(before);
    expect(useTown.getState().error).toBeNull();
    void act();
    await settle();
    await press(0);
    expect(done()).toEqual(expected);
  }

  it("a hire in the town", async () => {
    await declineThenAccept(() => controller.town.recruit("slinger", 10, "visiting"), "Пращник: отряд, ур.\u00a010 → 5, к развитию больше не готов", () => slings(hero.army), [slingers(20, 15)]);
  });

  it("a hire at a map dwelling", async () => {
    state.objects.push({ id: 900, kind: "dwelling", x: hero.x, y: hero.y, creature: "slinger", owner: 0, available: 40 });
    useTown.setState({ dwellingId: 900 });
    await declineThenAccept(() => controller.town.recruitAtDwelling(40), "Пращник: отряд, ур.\u00a010 → 2, к развитию больше не готов", () => slings(hero.army), [slingers(50, 6)]);
  });

  it("a transfer between the rows of the town, and a hero's entry into the garrison", async () => {
    town.garrison = [slingers(10)];
    const move = () => controller.town.moveStack({ kind: "hero", heroId: hero.id }, 0, { kind: "garrison", townId: town.id }, 0);
    await declineThenAccept(move, "Пращник: отряд, ур.\u00a010 → 5, к развитию больше не готов", () => slings(town.garrison), [slingers(20, 15)]);
    hero.army.push(slingers(30));
    await declineThenAccept(() => controller.town.swapTownHeroes(), "Пращник: отряд, ур.\u00a05 → 2", () => slings(hero.army), [slingers(50, 6)]);
  });

  it("a move inside the hero's army on its screen", async () => {
    hero.army = [slingers(10, 26), slingers(10)];
    const ref = { kind: "hero" as const, heroId: hero.id };
    const act = async () => {
      await controller.hero.tapStack(ref, 0);
      await controller.hero.tapStack(ref, 1);
    };
    await declineThenAccept(act, "Пращник: отряд, ур.\u00a08 → 4", () => hero.army, [slingers(20, 13)]);
  });

  it("an exchange between two heroes and a stack that joins go the same way (the controller's run)", async () => {
    const other = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: hero.x + 1, y: hero.y, army: [slingers(10)] });
    controller.setWorld(createWorld(state));
    const exchange: Command = { type: "moveStack", from: { kind: "hero", heroId: hero.id }, fromSlot: 0, to: { kind: "hero", heroId: other.id }, toSlot: 0 };
    await declineThenAccept(() => controller.run(exchange), "Пращник: отряд, ур.\u00a010 → 5, к развитию больше не готов", () => other.army, [slingers(20, 15)]);
    const monster = { id: 901, kind: "monster" as const, x: hero.x + 1, y: hero.y + 1, creature: "slinger", count: 20, pendingReaction: { heroId: other.id, day: state.day, reaction: { kind: "join" as const } } };
    state.objects.push(monster as never);
    await declineThenAccept(() => controller.run({ type: "acceptJoin", heroId: other.id, monsterId: 901, pay: false }), "Пращник: отряд, ур.\u00a05 → 3", () => other.army, [slingers(40, 7)]);
  });

  it("a merge that keeps every increase is done at once", async () => {
    hero.army = [slingers(10, 27), bearers(5)];
    await controller.town.recruit("slinger", 2, "visiting");
    expect(dialog()).toBeNull();
    expect(slings(hero.army)).toEqual([slingers(12, 22)]);
    await controller.run({ type: "recruit", townId: town.id, creature: "shieldbearer", count: 3, to: "visiting" });
    expect(dialog()).toBeNull();
    expect(hero.army).toHaveLength(2);
    expect(dialog()).toBeNull();
  });
});

describe("the window with the result of a battle", () => {
  type Leveled = { creature: string; before: number; gained: number; now: number; ready: boolean };
  const event = (owner: number, stacks: Leveled[]): GameEvent => ({ type: "stacksLeveled", owner, stacks });
  const stacks: Leveled[] = [
    { creature: "slinger", before: 8, gained: 10, now: 10, ready: true },
    { creature: "shieldbearer", before: 1, gained: 4, now: 4, ready: false },
  ];
  const told = "Выросли: Пращник\u00a0— отряд, ур.\u00a010; Щитоносец\u00a0— отряд, ур.\u00a04.\nОтряд готов к развитию: Пращник.";

  it("names the stacks with a higher level than before the battle and those that are ready", () => {
    expect(leveledLine([event(0, stacks)], 0)).toBe(told);
    // A stack at its limit is ready after every won battle; the raised creatures took the new level away again.
    expect(leveledLine([event(0, [{ creature: "hurler", before: 20, gained: 20, now: 20, ready: true }])], 0)).toBe("Отряд готов к развитию: Метатель.");
    expect(leveledLine([event(0, [{ creature: "boneWarrior", before: 4, gained: 7, now: 4, ready: false }])], 0)).toBe("");
    // The stacks of the enemy, or none.
    expect([leveledLine([event(1, stacks)], 0), leveledLine([], 0)]).toEqual(["", ""]);
  });

  it("the lines stand in the window, with a beaten hero or without one", async () => {
    const { state } = captivityWorld();
    const finished = { type: "battleFinished", heroId: 1, heroName: "Клинок", defenderName: null, target: { kind: "monster", id: 5 }, result: { winner: 0, owners: [0, null], exp: 40, losses: [{}, {}], rounds: 3 } } as unknown as GameEvent;
    const events = [finished, event(0, stacks)];
    collectNews(state, events, beforeCommand(state, 0, { type: "battleAction" }, false));
    expect(noteOf(finished)).toMatchObject({ leveled: told });
    useUI.setState({ dialog: null });
    void HANDLERS.battleFinished(finished as never, { world: createWorld(state) } as never);
    const { text } = useUI.getState().dialog!;
    expect(text).toMatch(/одерживает победу/);
    expect(text.endsWith(`\n\n${told}`)).toBe(true);
  });
});
