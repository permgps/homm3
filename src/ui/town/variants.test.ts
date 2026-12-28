// The choice of a variant as the player makes it: the real controller, the windows that show it and what they say.
// brief: docs/mechanics/upgrade-variants.md#tests
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, runAiTurn, type ArmySlot, type GameState, type Hero, type TownObject } from "../../game";
import { creatureName, creatureNames, t } from "../../i18n";
import { ORDER_HEROES, captivityWorld, placeHero } from "../../app/testWorld";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../../app/controller");
const { creatureCard } = await import("../../app/describe");
const { closeDialog } = await import("../../app/feedback");
const { useUI } = await import("../../app/store");
const { useTown } = await import("../../app/town/townController");
const { armyStackDialog } = await import("../../app/battle/unitInfo");
const { RecruitDialog } = await import("./RecruitDialog");
const { StackUpgradeCard } = await import("./StackUpgradeCard");

const FIRST = "siegeCrossbowman";
const SECOND = "heavyCrossbowman";
let state: GameState;
let town: TownObject;
let hero: Hero;
let controller: InstanceType<typeof GameController>;
const html = (e: ReactElement) => renderToStaticMarkup(e);
const settle = () => new Promise((r) => setTimeout(r, 0));

function start(army: ArmySlot[]): void {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  town.built.push("dwelling4", "dwelling4Upgrade1");
  town.available = [0, 0, 0, 30, 0, 0, 0];
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army });
  town.visitingHeroId = hero.id;
  controller = new GameController();
  controller.setWorld(createWorld(state));
  useUI.setState({ dialog: null });
  useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
}
const mine = () => ({ kind: "hero" as const, heroId: hero.id });
beforeEach(() => start([{ creature: "crossbowman", count: 4 }]));

describe("the choice of a variant through the controller", () => {
  it("hires the creature named and upgrades a stack into the one named", async () => {
    await controller.town.recruit(SECOND, 5, "visiting");
    await controller.town.recruit(FIRST, 5, "garrison");
    expect(await controller.town.upgradeStack(mine(), 0, 4, SECOND)).toBe(true);
    expect([hero.army, town.garrison, town.available[3]]).toEqual([[{ creature: SECOND, count: 4, exp: 30 }, { creature: SECOND, count: 5, exp: 30 }], [{ creature: FIRST, count: 5, exp: 30 }], 20]);
  });

  it("a variant made into another is refused in words, and nothing changes", async () => {
    start([{ creature: FIRST, count: 4 }]);
    expect(await controller.town.upgradeStack(mine(), 0, 4, SECOND)).toBe(false);
    expect(useTown.getState().error).toBe(t.town.rejection.rule);
    expect(hero.army).toEqual([{ creature: FIRST, count: 4 }]);
  });

  it("asks before recruits of a variant cost a stack of that variant its increase, and not for its sibling", async () => {
    start([{ creature: SECOND, count: 10, exp: 60 }]);
    await controller.town.recruit(FIRST, 10, "visiting");
    expect(useUI.getState().dialog).toBeNull();
    void controller.town.recruit(SECOND, 10, "visiting");
    await settle();
    expect(useUI.getState().dialog!.text).toContain(`${creatureName(SECOND)}: уровень 16 → 13`);
    closeDialog(useUI.getState().dialog!.buttons[0]);
    await settle();
    expect(hero.army).toEqual([{ creature: SECOND, count: 20, exp: 45 }, { creature: FIRST, count: 10, exp: 30 }]);
  });
});

describe("the windows", () => {
  const recruitWindow = () => html(createElement(RecruitDialog, { game: state, town, tier: 4 }));
  const listWindow = () => html(createElement(RecruitDialog, { game: state, town }));
  const upgradeWindow = () => html(createElement(StackUpgradeCard, { game: state, armyRef: mine(), slot: 0, onClose: () => {}, withSplit: false }));
  const offered = (markup: string, attr: string) => [...markup.matchAll(new RegExp(`${attr}="([^"]+)"`, "g"))].map((m) => m[1]);

  it("the hire window offers the basic creature and both variants, the first variant chosen; its row names both", () => {
    expect(offered(recruitWindow(), "data-form")).toEqual(["crossbowman", FIRST, SECOND]);
    expect(recruitWindow()).toContain(t.creatureNotes[FIRST]);
    expect(listWindow()).toContain(creatureNames([FIRST, SECOND]));
    town.built = town.built.filter((id) => id !== "dwelling4Upgrade1");
    expect(offered(recruitWindow(), "data-form")).toEqual([]);
    expect(recruitWindow()).toContain(creatureName("crossbowman"));
  });

  it("the upgrade card offers both variants, also to a player short of gold; one variant alone needs no choice", () => {
    expect(offered(upgradeWindow(), "data-variant")).toEqual([FIRST, SECOND]);
    state.players[0].resources.gold = 0;
    expect(offered(upgradeWindow(), "data-variant")).toEqual([FIRST, SECOND]);
    expect(upgradeWindow()).toContain(t.town.rejection.resources);
    start([{ creature: "slinger", count: 4 }]);
    town.built.push("dwelling1", "dwelling1Upgrade1");
    expect(offered(upgradeWindow(), "data-variant")).toEqual([]);
    expect(offered(upgradeWindow(), "data-creature")).toEqual(["slinger", "hurler"]);
    // A variant is the end of its line.
    start([{ creature: SECOND, count: 4 }]);
    expect(upgradeWindow()).toContain(t.town.upgrade.notHere);
  });

  it("the price of the chosen variant stands with what the player has, and the reason of a refusal, outside what scrolls", () => {
    state.players[0].resources.gold = 7;
    // The part of a window under its scrolling body, where the buttons are.
    const below = (markup: string) => markup.slice(markup.indexOf("ts-more"));
    expect(below(upgradeWindow())).toMatch(/data-up-cost.*data-short.*есть 7.*data-reason.*ts-dialog-buttons/s);
    expect(below(recruitWindow())).toMatch(/data-reason.*ts-dialog-buttons/s);
    state.players[0].resources.gold = 7000;
    expect(below(upgradeWindow())).toContain("есть 7000");
    expect(below(upgradeWindow())).not.toMatch(/data-short|data-reason/);
  });

  it("the cards of a stack name the variant, and the card of one for hire tells what sets it apart", () => {
    for (const id of [FIRST, SECOND]) {
      expect(armyStackDialog({ creature: id, count: 3 }).title).toContain(creatureName(id));
      expect(creatureCard(id)).toMatchObject({ title: creatureName(id), text: t.creatureNotes[id] });
      expect(creatureCard(id, { creature: id, count: 3 }).text).toContain("3");
    }
  });
});

describe("a computer player's turn", () => {
  it("hires the variant its army lacks", () => {
    const world = captivityWorld();
    const me = world.towns[1];
    world.state.currentPlayer = 1;
    me.built.push("dwelling4", "dwelling4Upgrade1");
    me.builtToday = true;
    me.available = [0, 0, 0, 6, 0, 0, 0];
    me.garrison = [{ creature: "falconer", count: 90 }];
    runAiTurn(createWorld(world.state), 1, { stopAtHumanBattle: false });
    const army = [...me.garrison, ...world.state.heroes.flatMap((h) => h.army)];
    expect(army).toContainEqual({ creature: "stoneBear", count: 6, exp: 30 });
    expect(me.available[3]).toBe(0);
  });
});
