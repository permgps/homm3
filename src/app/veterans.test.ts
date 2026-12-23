// What the player sees of the veterans: the words of a stack card, the question before a merge that costs a rank and
// the line of the result window. The numbers are those of the brief (docs/mechanics/stack-experience.md).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBattle, createWorld, type ArmySlot, type BattleState, type Command, type GameEvent, type GameState, type Hero, type TownObject } from "../game";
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
const { rankedLine, stackLabel, veteranLines } = await import("./veterans");
const { HANDLERS } = await import("./presenters/adventure");

const slingers = (count: number, exp?: number): ArmySlot => ({ creature: "slinger", count, ...(exp === undefined ? {} : { exp }) });
const bearers = (count: number, exp?: number): ArmySlot => ({ ...slingers(count, exp), creature: "shieldbearer" });

describe("the words of a stack", () => {
  it("rank, what it gives and the points to the next one", () => {
    expect(veteranLines(undefined)).toEqual(["Звёзд пока нет", "Опыт 0, до ★ ещё 30"]);
    expect(veteranLines(29)).toEqual(["Звёзд пока нет", "Опыт 29, до ★ ещё 1"]);
    expect(veteranLines(30)).toEqual(["Ветераны ★: атака +1, защита +1", "Опыт 30, до ★★ ещё 50"]);
    expect(veteranLines(119)).toEqual(["Ветераны ★★: атака +2, защита +2, боевой дух +1", "Опыт 119, до ★★★ ещё 31"]);
    expect(veteranLines(200)).toEqual(["Ветераны ★★★: атака +3, защита +3, боевой дух +1, скорость +1", "Опыт 200, это высший ранг"]);
  });

  it("a stack that knows no morale is not told of the morale of its rank", () => {
    for (const creature of ["boneWarrior", "sentinel"]) {
      expect(veteranLines(200, true, creature)[0]).toBe("Ветераны ★★★: атака +3, защита +3, скорость +1");
      expect(creatureCard(creature, 12, 80).lines![0]).toBe("Ветераны ★★: атака +2, защита +2");
      expect(armyStackDialog({ creature, count: 12, exp: 80 }).text).toContain("Ветераны ★★: атака +2, защита +2\n");
    }
    expect(creatureCard("slinger", 12, 80).lines![0]).toBe("Ветераны ★★: атака +2, защита +2, боевой дух +1");
  });

  it("the stars are read aloud with the name and the number", () => {
    expect([slingers(12), slingers(12, 30), slingers(12, 80), slingers(12, 150)].map(stackLabel)).toEqual([
      "Пращник: 12",
      "Пращник: 12, одна звезда",
      "Пращник: 12, две звезды",
      "Пращник: 12, три звезды",
    ]);
  });

  it("the cards of a stack carry the lines; the card of a creature for hire has none", () => {
    expect(creatureCard("slinger", 12, 80).lines).toEqual(veteranLines(80));
    expect(creatureCard("slinger", 12).lines).toEqual(veteranLines(0));
    expect(creatureCard("slinger").lines).toBeUndefined();
    expect(armyStackDialog(slingers(12, 80)).text).toContain(veteranLines(80).join("\n"));
  });

  it("the card of a hero on the map marks the veterans in its army", () => {
    const { state } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 5, army: [slingers(12, 80), bearers(3)] });
    expect(heroInfoText(createWorld(state), 0, hero.id)).toMatch(/Пращник: 12 ★★\nЩитоносец: 3$/);
  });

  it("the battle card: the rank and the way to the next for an army's stack, nothing for a neutral one", () => {
    const { state } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 5, army: [slingers(12, 80)] });
    state.objects.push({ id: 901, kind: "monster", x: 6, y: 5, creature: "slinger", count: 12 } as never);
    const battle: BattleState = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: 901 } });
    const [mine, wild] = [0, 1].map((side) => battle.units.find((u) => u.side === side && u.machine === null)!);
    state.battle = battle;
    expect(unitCardModel(state, battle, mine).veteran).toEqual(veteranLines(80));
    expect(unitCardModel(state, battle, wild).veteran).toEqual([]);
    // A copy fights with the rank of its original and gains nothing.
    expect(unitCardModel(state, battle, { ...mine, cloneOf: mine.id }).veteran).toEqual([veteranLines(80)[0]]);
  });
});

describe("the question before a merge that costs a rank", () => {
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
    town.built.push("dwelling1", "upgradedDwelling1");
    town.available[0] = 100;
    hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army: [slingers(10, 80), bearers(5)] });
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
    expect(dialog()).toMatchObject({ title: "Ветераны потеряют звёзды", buttons: [{ label: "Объединить", primary: true }, { label: "Отмена" }] });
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
    await declineThenAccept(() => controller.town.recruit(1, false, 10, "visiting"), "Пращник: ★★ → ★", () => slings(hero.army), [slingers(20, 40)]);
  });

  it("a hire at a map dwelling", async () => {
    state.objects.push({ id: 900, kind: "dwelling", x: hero.x, y: hero.y, creature: "slinger", owner: 0, available: 40 });
    useTown.setState({ dwellingId: 900 });
    await declineThenAccept(() => controller.town.recruitAtDwelling(40), "Пращник: ★★ → без звёзд", () => slings(hero.army), [slingers(50, 16)]);
  });

  it("a transfer between the rows of the town, and a hero's entry into the garrison", async () => {
    town.garrison = [slingers(10)];
    const move = () => controller.town.moveStack({ kind: "hero", heroId: hero.id }, 0, { kind: "garrison", townId: town.id }, 0);
    await declineThenAccept(move, "Пращник: ★★ → ★", () => slings(town.garrison), [slingers(20, 40)]);
    hero.army.push(slingers(30));
    await declineThenAccept(() => controller.town.swapTownHeroes(), "Пращник: ★ → без звёзд", () => slings(hero.army), [slingers(50, 16)]);
  });

  it("a move inside the hero's army on its screen", async () => {
    hero.army = [slingers(10, 80), slingers(10)];
    const ref = { kind: "hero" as const, heroId: hero.id };
    const act = async () => {
      await controller.hero.tapStack(ref, 0);
      await controller.hero.tapStack(ref, 1);
    };
    await declineThenAccept(act, "Пращник: ★★ → ★", () => hero.army, [slingers(20, 40)]);
  });

  it("an exchange between two heroes and a stack that joins go the same way (the controller's run)", async () => {
    const other = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: hero.x + 1, y: hero.y, army: [slingers(10)] });
    controller.setWorld(createWorld(state));
    const exchange: Command = { type: "moveStack", from: { kind: "hero", heroId: hero.id }, fromSlot: 0, to: { kind: "hero", heroId: other.id }, toSlot: 0 };
    await declineThenAccept(() => controller.run(exchange), "Пращник: ★★ → ★", () => other.army, [slingers(20, 40)]);
    const monster = { id: 901, kind: "monster" as const, x: hero.x + 1, y: hero.y + 1, creature: "slinger", count: 20, pendingReaction: { heroId: other.id, day: state.day, reaction: { kind: "join" as const } } };
    state.objects.push(monster as never);
    await declineThenAccept(() => controller.run({ type: "acceptJoin", heroId: other.id, monsterId: 901, pay: false }), "Пращник: ★ → без звёзд", () => other.army, [slingers(40, 20)]);
  });

  it("a merge that keeps the rank is done at once", async () => {
    hero.army = [slingers(10, 100), bearers(5)];
    await controller.town.recruit(1, false, 2, "visiting");
    expect(dialog()).toBeNull();
    expect(slings(hero.army)).toEqual([slingers(12, 83)]);
    await controller.run({ type: "recruit", townId: town.id, tier: 1, upgraded: true, count: 3, to: "visiting" });
    expect(dialog()).toBeNull();
    expect(hero.army).toHaveLength(3);
  });
});

describe("the window with the result of a battle", () => {
  const event = (owner: number, stacks: { creature: string; before: 0 | 1 | 2; gained: 1 | 2 | 3; now: 0 | 1 | 2 | 3 }[]): GameEvent => ({ type: "stacksRanked", owner, stacks }) as GameEvent;
  const stacks = [
    { creature: "slinger", before: 0, gained: 1, now: 1 } as const,
    { creature: "shieldbearer", before: 1, gained: 2, now: 2 } as const,
  ];

  it("names the stacks that have a higher rank than before the battle", () => {
    expect(rankedLine([event(0, stacks)], 0)).toBe("Новые звёзды: Пращник ★, Щитоносец ★★.");
    // The raised creatures took the new star away again, or the stacks are the enemy's.
    expect(rankedLine([event(0, [{ creature: "boneWarrior", before: 1, gained: 2, now: 1 }])], 0)).toBe("");
    expect(rankedLine([event(1, stacks)], 0)).toBe("");
    expect(rankedLine([], 0)).toBe("");
  });

  it("the line stands in the window, with a beaten hero or without one", async () => {
    const { state } = captivityWorld();
    const finished = { type: "battleFinished", heroId: 1, heroName: "Клинок", defenderName: null, target: { kind: "monster", id: 5 }, result: { winner: 0, owners: [0, null], exp: 40, losses: [{}, {}], rounds: 3 } } as unknown as GameEvent;
    const events = [finished, event(0, stacks)];
    collectNews(state, events, beforeCommand(state, 0, { type: "battleAction" }, false));
    expect(noteOf(finished)).toMatchObject({ ranked: "Новые звёзды: Пращник ★, Щитоносец ★★." });
    useUI.setState({ dialog: null });
    void HANDLERS.battleFinished(finished as never, { world: createWorld(state) } as never);
    expect(useUI.getState().dialog!.text).toMatch(/одерживает победу[\s\S]+\n\nНовые звёзды: Пращник ★, Щитоносец ★★\.$/);
  });
});
