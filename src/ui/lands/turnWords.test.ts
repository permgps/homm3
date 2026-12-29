// What the screens of a town say in the regions mode: income and the one building of the turn, and before a press what the
// phase of the turn refuses. The real components over the state; the same windows of an ordinary game keep their words.
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHero, createWorld, dispatch, kingdomIncome, newLandsGame, regionView, townIncome, turnDays, type Command, type GameState, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import { captivityWorld } from "../../app/testWorld";

/** The one call of node:fs used here: Vitest gives every stylesheet out empty, so it is read from disk. */
const { readFileSync } = (globalThis as unknown as { process: { getBuiltinModule(id: "node:fs"): { readFileSync(path: string, encoding: "utf8"): string } } }).process.getBuiltinModule("node:fs");
/**
 * A screen that stays mounted, for the few tests that draw it twice: with `on`, the state of its hooks, its memos and its
 * effects live from one `draw` to the next, by the order in which the hooks are called. Off, React's own hooks run.
 */
const mounted = vi.hoisted(() => ({ on: false, at: 0, cells: [] as unknown[], effects: [] as (() => unknown)[] }));
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  const cell = (make: () => unknown) => {
    const i = mounted.at++;
    if (!(i in mounted.cells)) mounted.cells[i] = make();
    return i;
  };
  return {
    ...real,
    useState: (first: unknown) => {
      if (!mounted.on) return real.useState(first);
      const i = cell(() => (typeof first === "function" ? (first as () => unknown)() : first));
      return [mounted.cells[i], (next: unknown) => (mounted.cells[i] = typeof next === "function" ? (next as (old: unknown) => unknown)(mounted.cells[i]) : next)];
    },
    useMemo: (make: () => unknown, deps: unknown[]) => {
      if (!mounted.on) return real.useMemo(make, deps);
      const i = cell(() => ({ deps, value: make() }));
      let memo = mounted.cells[i] as { deps: unknown[]; value: unknown };
      if (deps.length !== memo.deps.length || deps.some((d, k) => !Object.is(d, memo.deps[k]))) mounted.cells[i] = memo = { deps, value: make() };
      return memo.value;
    },
    useEffect: (effect: () => undefined, deps?: unknown[]) => (mounted.on ? void mounted.effects.push(effect) : real.useEffect(effect, deps)),
  };
});
// A store is read as it is now, as a mounted screen reads it: static markup would show what it held at the start.
vi.mock("zustand", async () => {
  const { createStore } = await import("zustand/vanilla");
  const make = createStore as unknown as (init: unknown) => { getState(): unknown };
  const create = (init: unknown) => {
    const store = make(init);
    return Object.assign((pick: (s: unknown) => unknown = (s) => s) => pick(store.getState()), store);
  };
  // Both ways a store is made: `create(init)` and `create<State>()(init)`.
  return { create: (init?: unknown) => (init ? create(init) : create) };
});
vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../../app/controller");
const { useUI } = await import("../../app/store");
const { useTown } = await import("../../app/town/townController");
const { effectLines } = await import("../../app/describe");
const { goalModel } = await import("../../app/challenge/models");
const { errandBoard, hireReason } = await import("../../app/errands/models");
const { regionCardModel } = await import("../../app/lands/models");
const { phaseReason, shownTownIncome } = await import("../../app/lands/shell");
const { BlacksmithDialog } = await import("../town/BlacksmithDialog");
const { BuildScreen } = await import("../town/BuildScreen");
const { BuildingCard } = await import("../town/BuildingCard");
const { GarrisonRows } = await import("../town/GarrisonRows");
const { MarketDialog } = await import("../town/MarketDialog");
const { RecruitDialog } = await import("../town/RecruitDialog");
const { StackUpgradeCard } = await import("../town/StackUpgradeCard");
const { RegionCard } = await import("./RegionCard");
const { LandsScreen } = await import("./LandsScreen");
const { MageGuildDialog } = await import("../town/MageGuildDialog");
const { TownScreen } = await import("../town/TownScreen");
const { KingdomDialog } = await import("../KingdomDialog");
const { HeroScreen } = await import("../hero/HeroScreen");
const { CaptiveGroups } = await import("../captivity/CaptiveCards");
const { StatusBar } = await import("../Overlays");
const { controller: theController } = await import("../../app/controller");
const { useHeroUI } = await import("../../app/hero/heroController");
const { useBattleUI } = await import("../../app/battle/battleUI");
const { openRegion, closeRegion } = await import("../../app/lands/ui");
const { heldCaptives, lostHeroes } = await import("../../app/captivity/models");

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
  town.built = [...new Set([...town.built, "tavern", "fort", "marketplace", "blacksmith", "dwelling1", "dwelling1Upgrade1"])];
  town.available = [20, 0, 0, 0, 0, 0, 0];
  hero.army = [{ creature: "slinger", count: 9, exp: 30 }];
  second = createHero({ id: state.nextId++, defId: "orderChaplainCrane", owner: 0, at: { x: town.x, y: town.y }, army: [{ creature: "militia", count: 5 }] });
  state.heroes.push(second);
  town.garrisonHeroId = second.id;
  for (const p of state.players) for (const r of Object.keys(p.resources)) p.resources[r as keyof typeof p.resources] = 50_000;
  controller = new GameController();
  controller.setWorld(createWorld(state));
  useUI.setState({ dialog: null, toasts: [] });
  useTown.setState({ townId: town.id, selected: null, error: null, dialog: null, dwellingId: null });
  Object.assign(mounted, { on: false, at: 0, cells: [], effects: [] });
});

/** One draw of a mounted screen; `effects`: they are run after it (most of them load pictures, which there is no page for). */
function draw(element: ReactElement, effects = false): string {
  mounted.on = true;
  mounted.at = 0;
  mounted.effects = [];
  const markup = html(element);
  if (effects) for (const effect of mounted.effects) effect();
  mounted.on = false;
  return markup;
}
/** The mounted screen's hook that holds `from` now holds `to`, as after a press. */
function press(from: unknown, to: unknown): void {
  const i = mounted.cells.indexOf(from);
  expect(i, String(from)).toBeGreaterThanOrEqual(0);
  mounted.cells[i] = to;
}

const campaign = () => {
  state.lands!.phase = "campaign";
};
const upgrade = () => html(createElement(StackUpgradeCard, { game: state, armyRef: { kind: "hero", heroId: hero.id }, slot: 0, onClose: () => {}, withSplit: true }));

describe("the campaign tells before a press what it refuses", () => {
  const windows: [string, string, () => string][] = [
    ["a building", "ts-build", () => html(createElement(BuildingCard, { game: state, town, building: "townHall" }))],
    ["the hire of creatures", "ts-hire", () => html(createElement(RecruitDialog, { game: state, town, tier: 1 }))],
    ["a war machine", "ts-buy", () => html(createElement(BlacksmithDialog, { game: state, town }))],
    ["the advancement of a stack", "ts-upgrade", upgrade],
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

  it("the screen of buildings names the phase only where the building could be ordered", () => {
    const states = () => [...html(createElement(BuildScreen, { game: state, town })).matchAll(/data-state="(\w+)"/g)].map((m) => m[1]);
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
    const grid = html(createElement(BuildScreen, { game: state, town }));
    expect(grid).toContain(t.lands.builtBadge);
    expect(grid).not.toMatch(/егодня/);
  });

  it("an ordinary game keeps its words and refuses nothing by a phase", () => {
    const world = captivityWorld();
    const own = world.towns[0];
    own.builtToday = true;
    // Two heroes in the town: only then could an exchange button stand there.
    const pair = (["orderMarshalHolt", "orderChaplainCrane"] as const).map((defId, i) => createHero({ id: 900 + i, defId, owner: own.owner!, at: { x: own.x, y: own.y }, army: [{ creature: "militia", count: 5 }] }));
    world.state.heroes.push(...pair);
    [own.visitingHeroId, own.garrisonHeroId] = [pair[0].id, pair[1].id];
    const card = html(createElement(BuildingCard, { game: world.state, town: own, building: "townHall" }));
    expect(card).toContain(t.town.buildCheck.builtToday);
    expect(card).toContain(effectLines("order", "townHall")[0]);
    expect(html(createElement(BuildScreen, { game: world.state, town: own }))).toContain(t.town.grid.states.today);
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

describe("what else the campaign refuses before a press", () => {
  it("the spell book of the guild", () => {
    town.built.push("mageGuild1");
    town.guild = [["magicArrow"]];
    delete hero.artifacts.equipped.spellbook;
    useUI.setState({ game: state });
    const guild = () => html(createElement(MageGuildDialog, { town }));
    expect(button(guild(), "gd-buy-btn")).not.toContain("disabled");
    campaign();
    expect(button(guild(), "gd-buy-btn")).toContain("disabled");
    expect(guild()).toContain(REFUSED);
  });

  it("the trade of the market, a pair of resources and a lot picked", () => {
    const market = () => draw(createElement(MarketDialog, { game: state, town }));
    const trade = (markup: string) => markup.match(/<button[^>]*>[^<]*<\/button>/g)!.find((tag) => tag.endsWith(`>${t.town.market.trade}</button>`))!;
    market();
    // The two hooks of the pick, both empty at the start: what is given, what is taken.
    [mounted.cells[0], mounted.cells[1]] = ["wood", "ore"];
    expect(trade(market())).not.toContain("disabled");
    campaign();
    expect(trade(market())).toContain("disabled");
  });

  it("the split and the upgrade of the hero screen, and its note", () => {
    theController.setWorld(createWorld(state));
    useUI.setState({ game: state });
    useHeroUI.setState({ heroScreenId: hero.id, picked: null });
    const screen = () => html(createElement(HeroScreen));
    for (const mark of ["hs-split-btn", "hs-upgrade-btn"]) expect(button(screen(), mark), mark).not.toContain("disabled");
    expect(screen()).not.toContain("data-phase-note");
    campaign();
    for (const mark of ["hs-split-btn", "hs-upgrade-btn"]) expect(button(screen(), mark), mark).toContain("disabled");
    expect(screen()).toMatch(new RegExp(`data-phase-note[^>]*>${REFUSED}<`));
  });

  it("a captive's service and the ransom of an own hero", () => {
    const captive = (id: number, owner: number, holder: number) => ({
      hero: createHero({ id, defId: owner === 0 ? "orderChaplainHale" : "forestSeerMoss", owner, at: { x: town.x, y: town.y }, army: [] }),
      holder,
      townId: holder === 0 ? town.id : state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 1)!.id,
      capturedDay: 0,
      serviceDay: 0,
      escapeDay: 28,
      ransomAllowed: true,
      capturedBy: null,
    });
    state.captives.push(captive(901, 1, 0), captive(902, 0, 1));
    // The gates are free: nothing but the phase may stand in the way.
    town.visitingHeroId = null;
    hero.x = hero.y = 0;
    const cards = () => html(createElement(CaptiveGroups, { held: heldCaptives(state, 0), lost: lostHeroes(state, 0, town.id) }));
    for (const mark of ['data-action="recruit"', 'data-action="ransom"']) expect(button(cards(), mark), mark).not.toContain("disabled");
    campaign();
    for (const mark of ['data-action="recruit"', 'data-action="ransom"']) expect(button(cards(), mark), mark).toContain("disabled");
  });
});

describe("the other places that tell an income tell it by the turn", () => {
  /** What the town gives in a turn (the region's card) and what it would give in a day. */
  const figures = () => {
    const turn = regionView(state, 0, town.id).known!.income.gold;
    const day = townIncome(state, town.id).gold;
    expect(turn).toBeGreaterThan(day);
    return { turn, day };
  };

  it("the town screen", () => {
    const { turn } = figures();
    useUI.setState({ game: state });
    expect(html(createElement(TownScreen))).toContain(`>${t.lands.income(`${t.events.incomePart(turn, "gold")},`).replace(/\.$/, "")}`);
  });

  it("the towns of the kingdom overview", () => {
    const { turn } = figures();
    useUI.setState({ game: state, kingdomOpen: true });
    draw(createElement(KingdomDialog));
    press("heroes", "towns");
    expect(draw(createElement(KingdomDialog))).toContain(t.lands.goldPerTurn(turn));
  });

  it("the income of the kingdom overview", () => {
    for (const h of state.heroes) h.skills = [];
    const daily = kingdomIncome(state, 0).towns.gold;
    expect(daily).toBeGreaterThan(0);
    useUI.setState({ game: state, kingdomOpen: true });
    draw(createElement(KingdomDialog));
    press("heroes", "income");
    const table = draw(createElement(KingdomDialog));
    expect(table).toContain(t.lands.perTurn);
    // A turn pays the daily sources seven times.
    expect(table.replace(/<[^>]*>/g, "|")).toContain(`|+${(daily * 7).toLocaleString(t.ui.locale)}|`);
  });
});

describe("the screen of the regions and the line of a battle", () => {
  const goal = (markup: string) => markup.match(/<span class="lands-goal">.*?<\/span>/)![0];

  it("the goal line follows the state, which is changed in place", () => {
    useUI.setState({ game: state });
    const before = goal(draw(createElement(LandsScreen)));
    for (const o of state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === null).slice(0, 3)) o.owner = 0;
    const after = goal(draw(createElement(LandsScreen)));
    expect(after).not.toBe(before);
    for (const line of goalModel(state)!.lines) expect(after).toContain(line);
  });

  it("the border no road crosses is explained beside its sample", () => {
    useUI.setState({ game: state });
    expect(html(createElement(LandsScreen))).toContain(`<span class="lands-legend"><i aria-hidden="true"></i> ${t.lands.closedBorder}</span>`);
    // No rule of the stylesheet that names it or the line it stands in takes it off the screen, in any layout.
    const rules = [...readFileSync("src/ui/styles.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => /\.lands-(legend|head|screen)(?![\w-])/.test(selector));
    expect(rules.length).toBeGreaterThan(3);
    const hiding = rules.filter(([, selector, body]) => /\.lands-(legend|head|screen)[^\s>+~,]*\s*(,|$)/.test(selector) && /display:\s*none|visibility:\s*(hidden|collapse)|opacity:\s*0(\.0+)?\s*(;|$)/.test(body));
    expect(hiding.map(([, selector]) => selector.trim())).toEqual([]);
  });

  it("no exchange while a computer player moves", () => {
    useUI.setState({ game: state, aiTurn: null });
    openRegion(town.id);
    const screen = () => button(html(createElement(LandsScreen)), 'data-act="exchange"');
    expect(screen()).not.toContain("disabled");
    useUI.setState({ aiTurn: { playerId: 1 } as never });
    expect(screen()).toContain("disabled");
    useUI.setState({ aiTurn: null });
    closeRegion();
  });

  it("on a phone held sideways the grown line of a battle stands at the top only when the aim is low", () => {
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
    useUI.setState({ game: state, layout: "compact-landscape", battle: {} as never, status: "строка" });
    useBattleUI.setState({ line: null, pointer: { x: 3, y: 8 } });
    const depth = vi.spyOn(theController, "battleHexDepth");
    for (const [low, classes] of [[0.9, "status-bar whole top"], [0.2, "status-bar whole"]] as const) {
      depth.mockReturnValue(low);
      mounted.cells = [];
      draw(createElement(StatusBar), true);
      expect(draw(createElement(StatusBar)), String(low)).toContain(`class="${classes}"`);
    }
    depth.mockRestore();
    vi.unstubAllGlobals();
    useUI.setState({ layout: "desktop", battle: null, status: "" });
    // That class is the top of the field.
    expect(readFileSync("src/ui/styles.css", "utf8")).toMatch(/\.status-bar\.whole\.top \{\s*top: 0;\s*bottom: auto;\s*\}/);
  });

  it("on an upright phone the line of a battle stays at the bottom, however low the aim is", () => {
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
    useUI.setState({ game: state, layout: "portrait", battle: {} as never, status: "строка" });
    useBattleUI.setState({ line: null, pointer: { x: 3, y: 8 } });
    const depth = vi.spyOn(theController, "battleHexDepth").mockReturnValue(0.95);
    mounted.cells = [];
    draw(createElement(StatusBar), true);
    expect(draw(createElement(StatusBar))).toContain('class="status-bar whole"');
    depth.mockRestore();
    vi.unstubAllGlobals();
    useUI.setState({ layout: "desktop", battle: null, status: "" });
  });
});
