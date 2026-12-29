// The card of a stack in a town and the row of those who stay in a garrison, as the player uses them: the real controller,
// the windows and what they say. Rules: docs/mechanics/creature-growth-paths.md
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOWN_BUILDINGS, createWorld, type ArmySlot, type GameState, type Hero, type TownObject } from "../../game";
import { creatureName, t } from "../../i18n";
import { ORDER_HEROES, captivityWorld, placeHero } from "../../app/testWorld";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { controller } = await import("../../app/controller");
const { creatureCard } = await import("../../app/describe");
const { closePartMove, usePartMove } = await import("../../app/partMove");
const { useUI } = await import("../../app/store");
const { useTown } = await import("../../app/town/townController");
const { recruitSources } = await import("../../app/town/stackModel");
const { GarrisonRows } = await import("./GarrisonRows");
const { PartMoveChoice } = await import("../hero/PartMoveDialog");
const { RecruitDialog } = await import("./RecruitDialog");
const { StackUpgradeCard } = await import("./StackUpgradeCard");

const FIRST = "siegeCrossbowman";
const SECOND = "heavyCrossbowman";
/** Of the last stage: nothing follows, so its card opens on the replenishment. */
const LAST = "shooterCaptain";
let state: GameState;
let town: TownObject;
let hero: Hero;
const html = (e: ReactElement) => renderToStaticMarkup(e);

function start(army: ArmySlot[]): void {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  town.built.push("dwelling4", "dwelling4Upgrade1");
  town.available = [0, 0, 0, 30, 0, 0, 0];
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army });
  town.visitingHeroId = hero.id;
  controller.setWorld(createWorld(state));
  closePartMove();
  useUI.setState({ dialog: null, toasts: [] });
  useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
}
const mine = () => ({ kind: "hero" as const, heroId: hero.id });
const inTown = () => ({ kind: "garrison" as const, townId: town.id });
const card = (slot = 0, armyRef: ReturnType<typeof mine> | ReturnType<typeof inTown> = mine()) => html(createElement(StackUpgradeCard, { game: state, armyRef, slot, onClose: () => {}, withSplit: true }));
const offered = (markup: string) => [...markup.matchAll(/data-stage-to="([^"]+)"/g)].map((m) => m[1]);
/** The opening tag of the button of the class. */
const button = (markup: string, mark: string) => markup.match(/<button[^>]*>/g)!.find((tag) => tag.includes(mark));
const reason = (markup: string) => /data-reason[^>]*>([^<]*)</.exec(markup)?.[1];
beforeEach(() => start([{ creature: "crossbowman", count: 4, exp: 30 }]));

describe("the advancement", () => {
  it("shows both creatures of the next stage, the price against the gold, the weight against Authority; the button is open", () => {
    const markup = card();
    expect(offered(markup)).toEqual([FIRST, SECOND]);
    for (const id of [FIRST, SECOND]) expect(markup).toContain(creatureName(id));
    // Four of the fourth level: 24 of the 107 of a hero of level 1.
    expect(markup).toContain(`${t.town.advance.weight(0, 24)}. ${t.authority.taken(0, 107)}`);
    expect(markup).toContain("есть 50000");
    expect(button(markup, "ts-upgrade")).not.toContain("disabled");
    expect(reason(markup)).toBeUndefined();
  });

  it("gives every refusal in words, and shows the creatures all the same", () => {
    const refusals: [() => void, string][] = [
      [() => (hero.army[0].exp = 29), t.town.rejection.level],
      [() => (town.built = town.built.filter((id) => id !== "dwelling4Upgrade1")), t.town.rejection.building],
      [() => (state.players[0].resources.gold = 0), t.town.rejection.gold],
      [() => (town.faction = "forest"), t.town.rejection.wrongTown],
    ];
    for (const [spoil, words] of refusals) {
      start([{ creature: "crossbowman", count: 4, exp: 30 }]);
      spoil();
      expect(reason(card())).toBe(words);
      expect(offered(card())).toEqual([FIRST, SECOND]);
      expect(button(card(), "ts-upgrade")).toContain("disabled");
    }
  });

  it("advances the part that Authority allows as a stack of its own", async () => {
    start([{ creature: "crossbowman", count: 40, exp: 30 }]);
    expect(card()).toContain(t.town.advance.goPart(17));
    expect(reason(card())).toBe(t.town.advance.partOnly(17, 40));
    expect(await controller.town.advanceStack(mine(), 0, 17, SECOND)).toBe(true);
    expect(hero.army).toEqual([{ creature: "crossbowman", count: 23, exp: 30 }, { creature: SECOND, count: 17, exp: 30 }]);
    // Seven places taken: no part can be split off.
    start([{ creature: "crossbowman", count: 40, exp: 30 }, ...Array.from({ length: 6 }, () => ({ creature: "militia", count: 1 }))]);
    expect(reason(card())).toBe(t.town.advance.partNoRoom(17));
    expect(button(card(), "ts-upgrade")).toContain("disabled");
  });

  it("the last stage is named; a creature of no faction has nothing of the kind", () => {
    start([{ creature: LAST, count: 4, exp: 300, path: [FIRST, "masterCrossbowman"] }, { creature: "militia", count: 4 }]);
    // An advanced stack opens on its replenishment when nothing follows.
    expect(card()).toContain('data-part="replenish"');
    expect(card()).toContain('data-part-button="advance"');
    expect(card(1)).not.toMatch(/data-part|data-stage-to|data-last-stage|ts-upgrade"/);
    expect(button(card(1), "ts-split")).not.toContain("disabled");
  });
});

describe("the replenishment", () => {
  /** A stack of the last stage is replenished where every stage of its line can be reached: one building stands for all three. */
  const upgrade = TOWN_BUILDINGS.order.dwelling4Upgrade1 as { effects: unknown[] };
  const { effects } = upgrade;
  beforeEach(() => void (upgrade.effects = [1, 2, 3].map((stage) => ({ kind: "advancement", tier: 4, stage }))));
  afterEach(() => void (upgrade.effects = effects));

  it("offers the stock and every own base stack in the town, the most that may join and the level after", async () => {
    start([{ creature: LAST, count: 8, exp: 225, path: [FIRST, "masterCrossbowman"] }, { creature: "crossbowman", count: 3, exp: 20 }]);
    hero.level = 4;
    town.garrison = [{ creature: "crossbowman", count: 5 }, { creature: "militia", count: 5 }];
    expect(recruitSources(state, town, mine(), 0).map((s) => [s.key, s.label])).toEqual([
      ["stock", t.town.replenish.stock(30)],
      ["garrison:0", t.town.replenish.stack(t.town.rows.garrison, 5)],
      [`${hero.id}:1`, t.town.replenish.stack(hero.name, 3)],
    ]);
    // 8 × (225 − 150) ÷ 150
    expect(card()).toContain('data-replenish-most="4"');
    expect(card()).toContain(t.town.replenish.level(creatureName(LAST), 12, 30, 30));
    expect(button(card(), "ts-replenish")).not.toContain("disabled");
    expect(await controller.town.replenishStack(mine(), 0, 4, "stock")).toBe(true);
    expect([hero.army[0], town.available[3]]).toEqual([{ creature: LAST, count: 12, exp: 150, path: [FIRST, "masterCrossbowman"] }, 26]);
  });

  it("without a reserve of experience says when it can be replenished; short of gold it says so and keeps the number", () => {
    start([{ creature: LAST, count: 8, exp: 150 }]);
    expect(reason(card())).toBe(t.town.replenish.noReserve);
    expect(button(card(), "ts-replenish")).toContain("disabled");
    start([{ creature: LAST, count: 8, exp: 225 }]);
    hero.level = 4;
    state.players[0].resources.gold = 0;
    expect(reason(card())).toBe(t.town.rejection.gold);
    expect(card()).toContain('data-replenish-most="4"');
  });
});

describe("a stack too heavy for the hero it goes to", () => {
  it("opens the choice of the number set to the most that fits, and sends so many", async () => {
    town.garrison = [{ creature: "paladin", count: 10, exp: 30 }];
    expect(await controller.town.moveStack(inTown(), 0, mine(), 1)).toBe(false);
    expect(usePartMove.getState().ask).toMatchObject({ most: 6 });
    const markup = html(createElement(PartMoveChoice, { ask: usePartMove.getState().ask! }));
    expect(markup).toContain(t.authority.partText(6, 10));
    expect(markup).toContain('data-split="move">6<');
    expect(markup).toContain('data-split="stay">4<');
    closePartMove();
    await controller.run({ type: "moveStack", from: inTown(), fromSlot: 0, to: mine(), toSlot: 1, count: 6 });
    expect([hero.army[1].count, town.garrison[0].count]).toEqual([6, 4]);
    // Nothing more fits: the reason alone.
    expect(await controller.town.moveStack(inTown(), 0, mine(), 1)).toBe(false);
    expect([usePartMove.getState().ask, useTown.getState().error]).toEqual([null, t.town.rejection.authority]);
  });
});

describe("those who stay in the garrison", () => {
  const rows = () => html(createElement(GarrisonRows, { game: state, town }));

  it("are a row of their own while a hero leads the garrison, and leave it by a tap on them and on a hero's place", async () => {
    town.garrison = [{ creature: "paladin", count: 10, exp: 30 }];
    expect(rows()).not.toContain('data-line="rest"');
    expect(await controller.town.swapTownHeroes()).toBe(true);
    expect(rows()).toMatch(/data-line="garrison".*data-line="rest".*data-line="visiting"/s);
    expect(rows()).toContain(t.town.rows.rest);
    expect(rows()).toMatch(/data-row="rest" data-slot="0" data-creature="paladin" data-count="4"/);
    expect(useUI.getState().toasts.map((x) => x.text)).toContain(t.authority.stayed(town.name, 4));

    hero.level = 4;
    await controller.town.selectSlot(inTown(), 0);
    await controller.town.selectSlot(mine(), 1);
    expect([hero.army[1].count, town.garrison]).toEqual([10, []]);
    expect(rows()).not.toContain('data-line="rest"');
    // Put nothing in: a stack of the hero sent to the row that is gone or there is refused in words.
    town.garrison = [{ creature: "militia", count: 1 }];
    expect(await controller.town.moveStack(mine(), 0, inTown(), 1)).toBe(false);
    expect(useTown.getState().error).toBe(t.town.rejection.garrisonRest);
  });
});

describe("the hire", () => {
  it("offers the base creature alone, with the upgrade of the dwelling standing", async () => {
    for (const markup of [html(createElement(RecruitDialog, { game: state, town, tier: 4 })), html(createElement(RecruitDialog, { game: state, town }))]) {
      expect(markup).toContain(creatureName("crossbowman"));
      for (const id of [FIRST, SECOND]) expect(markup).not.toContain(creatureName(id));
    }
    expect(await controller.town.recruit(FIRST, 1, "garrison")).toBe(false);
    expect(useTown.getState().error).toBe(t.town.rejection.rule);
  });

  it("the card of a creature tells what sets it apart", () => {
    for (const id of [FIRST, SECOND]) expect(creatureCard(id)).toMatchObject({ title: creatureName(id), text: t.creatureNotes[id] });
  });
});
