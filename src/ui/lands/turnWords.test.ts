// What the screens of a town say in the regions mode: income and the one building of the turn, and before a press what the
// phase of the turn refuses. The real components over the state; the same windows of an ordinary game keep their words.
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHero, createWorld, dispatch, newLandsGame, regionView, turnDays, type Command, type GameState, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import { captivityWorld } from "../../app/testWorld";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../../app/controller");
const { useUI } = await import("../../app/store");
const { useTown } = await import("../../app/town/townController");
const { effectLines } = await import("../../app/describe");
const { errandBoard, hireReason } = await import("../../app/errands/models");
const { regionCardModel } = await import("../../app/lands/models");
const { phaseReason, shownTownIncome } = await import("../../app/lands/shell");
const { BlacksmithDialog } = await import("../town/BlacksmithDialog");
const { BuildGrid } = await import("../town/BuildGrid");
const { BuildingCard } = await import("../town/BuildingCard");
const { GarrisonRows } = await import("../town/GarrisonRows");
const { MarketDialog } = await import("../town/MarketDialog");
const { RecruitDialog } = await import("../town/RecruitDialog");
const { StackUpgradeCard } = await import("../town/StackUpgradeCard");
const { RegionCard } = await import("./RegionCard");

const REFUSED = t.lands.reasons.gatheringOnly;
let state: GameState;
let town: TownObject;
let hero: Hero;
let second: Hero;
let controller: InstanceType<typeof GameController>;
const html = (e: ReactElement) => renderToStaticMarkup(e);
/** The opening tag of the button with this class or attribute. */
const button = (markup: string, mark: string) => markup.match(/<button[^>]*>/g)!.find((tag) => tag.includes(mark))!;

beforeEach(() => {
  state = newLandsGame({
    players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalHolt" }, { color: "red", faction: "forest", isHuman: false, heroDefId: "forestHunterThorn" }],
    difficulty: 1,
    goal: "crownLands",
    seed: 4,
    cheats: true,
  });
  hero = state.heroes.find((h) => h.owner === 0)!;
  town = state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === hero.id)!;
  town.built = [...new Set([...town.built, "tavern", "fort", "marketplace", "blacksmith", "dwelling1", "upgradedDwelling1"])];
  town.available = [20, 0, 0, 0, 0, 0, 0];
  hero.army = [{ creature: "slinger", count: 9 }];
  second = createHero({ id: state.nextId++, defId: "orderChaplainCrane", owner: 0, at: { x: town.x, y: town.y }, army: [{ creature: "militia", count: 5 }] });
  state.heroes.push(second);
  town.garrisonHeroId = second.id;
  for (const p of state.players) for (const r of Object.keys(p.resources)) p.resources[r as keyof typeof p.resources] = 50_000;
  controller = new GameController();
  controller.setWorld(createWorld(state));
  useUI.setState({ dialog: null, toasts: [] });
  useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
});

const campaign = () => {
  state.lands!.phase = "campaign";
};
const upgrade = () => html(createElement(StackUpgradeCard, { game: state, armyRef: { kind: "hero", heroId: hero.id }, slot: 0, onClose: () => {}, withSplit: true }));

describe("the campaign tells before a press what it refuses", () => {
  const windows: [string, string, () => string][] = [
    ["a building", "ts-build", () => html(createElement(BuildingCard, { game: state, town, building: "townHall" }))],
    ["the hire of creatures", "ts-hire", () => html(createElement(RecruitDialog, { game: state, town, tier: 1 }))],
    ["a war machine", "ts-buy", () => html(createElement(BlacksmithDialog, { game: state, town }))],
    ["the upgrade of a stack", "ts-upgrade", upgrade],
    ["the split of a stack", "ts-split", upgrade],
    ["the change of the heroes' places", "ts-swap", () => html(createElement(GarrisonRows, { game: state, town }))],
    ["the exchange from the town", 'data-act="exchange"', () => html(createElement(GarrisonRows, { game: state, town }))],
    ["the exchange from the region's card", 'data-act="exchange"', () => html(createElement(RegionCard, { game: state, regionId: town.id, busy: false }))],
  ];
  it.each(windows)("%s", (_, mark, draw) => {
    expect(button(draw(), mark)).not.toContain("disabled");
    expect(draw()).not.toContain(REFUSED);
    campaign();
    expect(button(draw(), mark)).toContain("disabled");
    expect(draw()).toContain(REFUSED);
  });

  it("the market, a hero for hire and an errand", () => {
    const market = () => html(createElement(MarketDialog, { game: state, town }));
    const errands = () => errandBoard(state, 0, town.id)!.cards.flatMap((c) => c.heroes.map((h) => h.reason));
    expect(market()).not.toContain(REFUSED);
    expect(hireReason(state, town, 0)).not.toBe(REFUSED);
    expect(errands()).not.toContain(REFUSED);
    campaign();
    expect(market()).toContain(REFUSED);
    expect(hireReason(state, town, 0)).toBe(REFUSED);
    expect(new Set(errands())).toEqual(new Set([REFUSED]));
  });

  it("the grid of buildings names the phase only where the building could be ordered", () => {
    const states = () => [...html(createElement(BuildGrid, { game: state, town })).matchAll(/data-state="(\w+)"/g)].map((m) => m[1]);
    const before = states();
    expect(before).toContain("available");
    campaign();
    expect(states()).toEqual(before.map((s) => (s === "available" ? "phase" : s)));
  });

  it("a tap on a stack of the town opens its card instead of taking the stack up", async () => {
    await controller.town.selectSlot({ kind: "hero", heroId: hero.id }, 0);
    expect(useTown.getState()).toMatchObject({ dialog: null, selected: { slot: 0 } });
    useTown.setState({ selected: null });
    campaign();
    await controller.town.selectSlot({ kind: "hero", heroId: hero.id }, 0);
    expect(useTown.getState().selected).toBeNull();
    expect(useTown.getState().dialog).not.toBeNull();
  });
});

describe("the income and the building of a town are told by the turn", () => {
  it("the town has the very figure of its region's card, mine included", () => {
    const known = regionView(state, 0, town.id).known!;
    expect(shownTownIncome(state, town)).toEqual(known.income);
    expect(regionCardModel(state, 0, town.id).known).not.toBeNull();
  });

  it("a building's own income is that of the days of a turn", () => {
    const [day] = effectLines("order", "townHall");
    const [turn] = effectLines("order", "townHall", turnDays(state));
    const gold = Number(day.match(/\d+/)![0]);
    expect(turn).toBe(t.lands.taxPerTurn(gold * 7));
    expect(html(createElement(BuildingCard, { game: state, town, building: "townHall" }))).toContain(turn);
  });

  it("one building a turn, in the words of a turn", () => {
    town.builtToday = true;
    const card = html(createElement(BuildingCard, { game: state, town, building: "townHall" }));
    expect(card).toContain(t.lands.builtHere);
    expect(card).not.toMatch(/егодня/);
    const grid = html(createElement(BuildGrid, { game: state, town }));
    expect(grid).toContain(t.lands.builtBadge);
    expect(grid).not.toMatch(/егодня/);
  });

  it("an ordinary game keeps its words and refuses nothing by a phase", () => {
    const world = captivityWorld();
    const own = world.towns[0];
    own.builtToday = true;
    const card = html(createElement(BuildingCard, { game: world.state, town: own, building: "townHall" }));
    expect(card).toContain(t.town.buildCheck.builtToday);
    expect(card).toContain(effectLines("order", "townHall")[0]);
    expect(html(createElement(BuildGrid, { game: world.state, town: own }))).toContain(t.town.grid.states.today);
    expect(html(createElement(GarrisonRows, { game: world.state, town: own }))).not.toContain('data-act="exchange"');
    for (const type of ["build", "recruit", "trade", "hireHero", "transferArtifact"] as const) expect(phaseReason(world.state, type)).toBeNull();
  });
});

describe("two heroes of a region", () => {
  it("hand over an artifact and a stack in the gathering; the campaign refuses both", () => {
    hero.artifacts.backpack = ["minerRing"];
    hero.army.push({ creature: "militia", count: 3 });
    expect(regionCardModel(state, 0, town.id).exchange).toEqual({ pair: [hero.id, second.id], refusal: null });
    const give: Command = { type: "transferArtifact", fromHeroId: hero.id, toHeroId: second.id, from: { backpack: 0 }, to: { backpack: 0 } };
    const move: Command = { type: "moveStack", from: { kind: "hero", heroId: hero.id }, fromSlot: 1, to: { kind: "hero", heroId: second.id }, toSlot: 0 };
    const open = createWorld(structuredClone(state));
    for (const cmd of [give, move]) expect(dispatch(open, cmd)).toMatchObject({ ok: true });
    const now = (id: number) => open.state.heroes.find((h) => h.id === id)!;
    expect([now(hero.id).artifacts.backpack, now(second.id).artifacts.backpack]).toEqual([[], ["minerRing"]]);
    expect([now(hero.id).army.length, now(second.id).army]).toEqual([1, [{ creature: "militia", count: 8 }]]);
    const copy = createWorld(structuredClone(state));
    copy.state.lands!.phase = "campaign";
    for (const cmd of [give, move]) expect(dispatch(copy, cmd)).toEqual({ ok: false, reason: "wrongPhase" });
    expect(regionCardModel(copy.state, 0, town.id).exchange!.refusal).toBe(REFUSED);
  });

  it("one hero alone has nobody to exchange with", () => {
    town.garrisonHeroId = null;
    state.heroes = state.heroes.filter((h) => h !== second);
    expect(regionCardModel(state, 0, town.id).exchange).toBeNull();
  });
});
