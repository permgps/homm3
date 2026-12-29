// The words of a dwelling where the player meets them: the building screen, the card with who waits for an upgrade, the
// requirements, the hiring windows, the kingdom overview and the message after building. docs/mechanics/town-buildings.md
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, createWorld, type DwellingObject, type GameState, type TownObject } from "../../game";
import { creatureName } from "../../i18n";
import { ORDER_HEROES, captivityWorld, placeHero } from "../../app/testWorld";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { controller } = await import("../../app/controller");
const { useUI } = await import("../../app/store");
const { useTown } = await import("../../app/town/townController");
const { BuildScreen } = await import("./BuildScreen");
const { BuildingCard } = await import("./BuildingCard");
const { RecruitDialog } = await import("./RecruitDialog");
const { KingdomTown } = await import("../KingdomDialog");

const UPGRADES = ["dwelling2Upgrade1", "dwelling2Upgrade2", "dwelling2Upgrade3"];
let state: GameState;
let town: TownObject;
const html = (e: ReactElement) => renderToStaticMarkup(e);
/** The text of the markup, tags out. */
const words = (markup: string) => markup.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const card = (building: string) => words(html(createElement(BuildingCard, { game: state, town, building })));

beforeEach(() => {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  town.built = ["villageHall", "fort", "tavern", "dwelling1", "dwelling2"];
  town.available = [14, 8, 0, 0, 0, 0, 0];
  controller.setWorld(createWorld(state));
  useUI.setState({ dialog: null, toasts: [] });
  useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
});

describe("the name of a dwelling and the line under it", () => {
  it("stand in the building screen: the row of the level and every stage of it", () => {
    const markup = html(createElement(BuildScreen, { game: state, town }));
    const row = markup.match(/<li[^>]*data-tier="2".*?<\/li>/)![0];
    // In sight: the dwelling and the level of its creatures once a row, the stage on each of the four buildings.
    expect(words(row)).toContain("Казарма Существа 2 уровня");
    expect([...row.matchAll(/<span class="ts-step-title" data-stage="\d">(.*?)<\/span>(?=<span class="ts-step-state")/g)].map((m) => words(m[1]).trim())).toEqual(["Жилище", "→ I", "→ II", "→ III"]);
    // The name of each button: the dwelling with its line, as everywhere.
    const names = [...row.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    for (const [i, start] of [
      "Казарма, Существа 2 уровня · жилище: ",
      "Казарма · улучшение I, Существа 2 уровня · улучшение I: ",
      "Казарма · улучшение II, Существа 2 уровня · улучшение II: ",
      "Казарма · улучшение III, Существа 2 уровня · улучшение III: ",
    ].entries()) {
      expect(names.filter((n) => n.startsWith(start)), start).toHaveLength(1);
      expect(names.findIndex((n) => n.startsWith(start))).toBe(i + 1);
    }
  });

  it("stand on the card, and in its requirements with the building that is missing", () => {
    expect(card("dwelling2")).toContain("Существа 2 уровня · жилище");
    const second = card("dwelling2Upgrade2");
    expect(second).toContain("Казарма · улучшение II ");
    expect(second).toContain("Существа 2 уровня · улучшение II ");
    expect(second).toContain("Казарма · улучшение I (Существа 2 уровня · улучшение I) — нет");
    expect(second).toContain("Цитадель — нет");
  });

  it("stand in the message after building", async () => {
    Object.assign(state.players[0].resources, { gold: 50_000, wood: 50, ore: 50 });
    expect(await controller.town.build("dwelling2Upgrade1")).toBe(true);
    expect(useUI.getState().toasts.map((x) => x.text)).toContain(`${town.name}: построено «Казарма · улучшение I» (Существа 2 уровня · улучшение I)`);
  });
});

describe("the card of an upgrade", () => {
  it("says what the stage allows and how many own stacks wait", () => {
    expect(card("dwelling2Upgrade1")).toContain("Отряды этой линии могут развиться на 10 уровне и расти до 20");
    expect(card("dwelling2Upgrade1")).toContain("Готовых к этому ваших отрядов пока нет");
    const ready = { creature: "shieldbearer", count: 5, exp: 30 };
    town.garrison = [{ ...ready }];
    expect(card("dwelling2Upgrade1")).toContain("Уже ждёт 1 ваш отряд");
    placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 3, y: 3, army: [{ ...ready }, { ...ready, count: 2 }] });
    expect(card("dwelling2Upgrade1")).toContain("Уже ждут 3 ваших отряда");
    expect(card("dwelling2Upgrade3")).toContain("Отряды этой линии могут развиться на 30 уровне и копить опыт для пополнения");
    expect(card("dwelling2")).not.toMatch(/ждёт|ждут|пока нет/);
  });
});

describe("hiring", () => {
  it("the window offers the base creature alone, whatever upgrades stand", () => {
    const later = Object.keys(CREATURES).filter((id) => CREATURES[id].line === "shieldbearer" && CREATURES[id].stage > 0);
    expect(later).toHaveLength(6);
    for (const n of [0, 1, 2, 3]) {
      town.built = ["villageHall", "fort", "tavern", "dwelling1", "dwelling2", ...UPGRADES.slice(0, n)];
      const line = `Существа 2 уровня · ${["жилище", "улучшение I", "улучшение II", "улучшение III"][n]}`;
      for (const tier of [undefined, 2]) {
        const window = words(html(createElement(RecruitDialog, { game: state, town, tier })));
        expect(window).toContain(creatureName("shieldbearer"));
        expect(window).toContain(line);
        for (const id of later) expect(window).not.toContain(creatureName(id));
      }
    }
  });

  it("a dwelling of the map offers its base creature; the first level is free and goes to the hero only", () => {
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 3, y: 3 });
    const dwelling: DwellingObject = { id: state.nextId++, kind: "dwelling", x: hero.x, y: hero.y, creature: "slinger", owner: 0, available: 4 } as DwellingObject;
    state.objects.push(dwelling);
    const window = words(html(createElement(RecruitDialog, { game: state, dwelling })));
    expect(window).toContain(creatureName("slinger"));
    expect(window).toContain("Герой, стоящий у жилища, получит всех нанятых");
    expect(window).toMatch(/бесплатно/i);
    expect(window).not.toContain("В гарнизон");
    for (const id of Object.keys(CREATURES).filter((c) => CREATURES[c].line === "slinger" && CREATURES[c].stage > 0)) expect(window).not.toContain(creatureName(id));
  });

  it("the kingdom overview names what can be hired and one building of a chain", () => {
    town.built = ["villageHall", "fort", "tavern", "dwelling2", ...UPGRADES];
    town.available = [0, 8, 0, 0, 0, 0, 0];
    const markup = html(createElement(KingdomTown, { game: state, town }));
    expect(words(markup)).toContain(`${creatureName("shieldbearer")} 8`);
    // Village hall, fort, tavern and one dwelling, not four.
    expect(/kingdom-buildings(.*?)<span class="muted"/.exec(markup)![1].match(/painted-img/g)).toHaveLength(4);
    for (const id of Object.keys(CREATURES).filter((c) => CREATURES[c].line === "shieldbearer" && CREATURES[c].stage > 0)) expect(words(markup)).not.toContain(creatureName(id));
  });
});
