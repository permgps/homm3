// A command the controller sends straight to the core (a map tap that plans a route, the sleep toggle) hands
// the events of the accepted command to the presenters, like every other player command: the session's
// townless warning raised on the first command after the player lost its last town is shown at once.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MapRenderer } from "../render/MapRenderer";
import type { Settings } from "./settings";
import { createWorld, dispatch, generateGame, isExplored, tileIndex, type GameEvent, type GameState } from "../game";

const presented: GameEvent[][] = [];
/** What presenting a command's events waits for (a dialog on screen); resolved by default. */
let presenting: Promise<void> = Promise.resolve();
vi.mock("./presenters", () => ({
  presentEvents: (_host: unknown, events: GameEvent[]) => {
    presented.push(events);
    return presenting;
  },
}));
/** What was said in toasts. */
const said: string[] = [];
vi.mock("./feedback", () => ({ ask: () => Promise.resolve(), toast: (text: string) => said.push(text), showDialog: () => {}, closeDialog: () => {}, setStatus: () => {} }));
vi.mock("./audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("./controller");
const { tacticChosen } = await import("./battle/tacticChosen");
const { DEFAULT_SETTINGS } = await import("./settings");
const { STOP_BURST_MS } = await import("./walkStop");
const { useUI } = await import("./store");
const { useHeroUI } = await import("./hero/heroController");
const { useTown } = await import("./town/townController");

/** A two-player game whose human player (0) has just handed its towns to the computer player. */
function townlessGame(): GameState {
  const state = generateGame({
    seed: 7,
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
  for (const o of state.objects) if (o.kind === "town" && o.owner === 0) o.owner = 1;
  return state;
}

/** An explored tile next to the hero that a planned route reaches (checked on a copy of the state). */
function reachableTile(state: GameState, heroId: number): { x: number; y: number } {
  const hero = state.heroes.find((h) => h.id === heroId)!;
  for (let r = 1; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = hero.x + dx;
        const y = hero.y + dy;
        if (x < 0 || y < 0 || x >= state.map.width || y >= state.map.height || !isExplored(state.map, state.players[0], x, y)) continue;
        const copy = createWorld(JSON.parse(JSON.stringify(state)) as GameState);
        if (copy.occ.heroAt[tileIndex(copy.state.map, x, y)] !== -1 || copy.occ.cell[tileIndex(copy.state.map, x, y)] !== 0) continue;
        if (dispatch(copy, { type: "planRoute", heroId, target: { x, y } }).ok) return { x, y };
      }
  throw new Error("no reachable tile next to the hero");
}

const warnings = () => presented.flat().filter((e) => e.type === "townlessWarning");

describe("controller command events", () => {
  beforeEach(() => {
    presented.length = 0;
  });

  it("a route planned by a map tap presents the townless warning of that command", () => {
    const controller = new GameController();
    const state = townlessGame();
    controller.setWorld(createWorld(state));
    const hero = controller.selectedHero()!;
    expect(hero.owner).toBe(0);
    const tile = reachableTile(state, hero.id);
    controller.onTileClick(tile.x, tile.y);
    expect(controller.state.players[0].daysWithoutTown).toBe(0);
    expect(warnings()).toEqual([{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
  });

  it("the sleep toggle presents the townless warning of that command, once", () => {
    const controller = new GameController();
    controller.setWorld(createWorld(townlessGame()));
    controller.toggleSleep();
    controller.toggleSleep();
    expect(warnings()).toEqual([{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
  });
});

// The exchange screen has no line for a reason, a town's rows have one.
describe("a refused move of a stack is said in words", () => {
  const LAST = "Последний отряд героя: хотя бы одно существо должно остаться с ним";

  /** Two heroes of the player side by side, the first with one stack. */
  function meeting() {
    const controller = new GameController();
    const state = townlessGame();
    controller.setWorld(createWorld(state));
    const giver = controller.selectedHero()!;
    const taker = state.heroes.find((h) => h !== giver)!;
    Object.assign(taker, { owner: giver.owner, x: giver.x + 1, y: giver.y });
    giver.army = [{ creature: "archer", count: 5 }] as typeof giver.army;
    taker.army = [{ creature: "archer", count: 2 }] as typeof taker.army;
    useHeroUI.setState({ heroScreenId: null });
    useTown.setState({ townId: null, error: null });
    said.length = 0;
    const from = { kind: "hero" as const, heroId: giver.id }, to = { kind: "hero" as const, heroId: taker.id };
    return { controller, state, from, to };
  }

  it("the last stack of a hero on the exchange screen, over the map and over a town", async () => {
    for (const townId of [null, 1]) {
      const { controller, from, to } = meeting();
      useTown.setState({ townId });
      controller.showExchange(from.heroId, to.heroId);
      expect(await controller.runResult({ type: "moveStack", from, fromSlot: 0, to, toSlot: 1 })).toMatchObject({ ok: false, reason: "rule" });
      expect(said).toEqual([LAST]);
      controller.closeExchange();
    }
    useTown.setState({ townId: null });
  });

  it("the last stack of a hero in the rows of a town: in their line, not by a toast", async () => {
    const { controller, state, from } = meeting();
    const town = state.objects.find((o) => o.kind === "town")!;
    if (town.kind !== "town") throw new Error("no town");
    const hero = state.heroes.find((h) => h.id === from.heroId)!;
    Object.assign(town, { owner: hero.owner, visitingHeroId: hero.id });
    Object.assign(hero, { x: town.x, y: town.y });
    useTown.setState({ townId: town.id });
    expect(await controller.town.moveStack(from, 0, { kind: "garrison", townId: town.id }, 0)).toBe(false);
    expect(useTown.getState().error).toBe(LAST);
    expect(said).toEqual([]);
    useTown.setState({ townId: null, error: null });
  });
});

// A choice of the options that is already in force says nothing, but the lit tactic pressed again is a choice of it.
describe("pressing in the options what is chosen already", () => {
  /** Whether a battle would take the change of the settings for a chosen tactic. */
  function taken(patch: Partial<Settings>): boolean {
    let chosen = false;
    const stop = useUI.subscribe((now, was) => void (chosen ||= tacticChosen(now.settings, was.settings)));
    new GameController().updateSettings(patch);
    stop();
    return chosen;
  }

  it("the speed of animation, a sign or the defaults pressed again choose no tactic", () => {
    useUI.setState({ settings: { ...DEFAULT_SETTINGS } });
    expect([taken({ battlePace: DEFAULT_SETTINGS.battlePace }), taken({ showGrid: DEFAULT_SETTINGS.showGrid }), taken({ ...DEFAULT_SETTINGS })]).toEqual([false, false, false]);
    expect(taken({ battlePace: "fast" })).toBe(false);
    expect(useUI.getState().settings.battlePace).toBe("fast");
  });

  it("the lit tactic pressed again chooses it anew", () => {
    useUI.setState({ settings: { ...DEFAULT_SETTINGS } });
    expect(taken({ battleTactic: DEFAULT_SETTINGS.battleTactic })).toBe(true);
    expect(taken({ battleTactic: "rush" })).toBe(true);
  });
});

// The hero and town lists share one rule: a first tap centres, a second tap on the same entry opens, and
// anything chosen in between makes the next tap a first one again.
describe("hero and town list taps", () => {
  /** A controller with a game, its human hero and a town given to the human. */
  function setup() {
    const controller = new GameController();
    const state = townlessGame();
    const town = state.objects.find((o) => o.kind === "town")!;
    if (town.kind === "town") town.owner = 0;
    controller.setWorld(createWorld(state));
    useHeroUI.setState({ heroScreenId: null });
    useTown.setState({ townId: null });
    return { controller, state, hero: controller.selectedHero()!, town };
  }

  it("hero, town, hero: the last tap centres on the hero, one more opens its screen", () => {
    const { controller, hero, town } = setup();
    controller.hero.tapListHero(hero.id);
    controller.town.tapListTown(town.id);
    expect(controller.hero.tapListHero(hero.id)).toBe(false);
    expect(useHeroUI.getState().heroScreenId).toBeNull();
    expect(controller.hero.tapListHero(hero.id)).toBe(true);
    expect(useHeroUI.getState().heroScreenId).toBe(hero.id);
  });

  it("town, hero, town: the last tap centres on the town, one more opens it", () => {
    const { controller, hero, town } = setup();
    controller.town.tapListTown(town.id);
    controller.hero.tapListHero(hero.id);
    expect(controller.town.tapListTown(town.id)).toBe(false);
    expect(useTown.getState().townId).toBeNull();
    expect(controller.town.tapListTown(town.id)).toBe(true);
    expect(useTown.getState().townId).toBe(town.id);
  });

  it("selecting a hero elsewhere, centring on it and a new world forget the first tap", () => {
    const { controller, state, hero, town } = setup();
    controller.hero.tapListHero(hero.id);
    controller.selectHero(hero.id);
    expect(useUI.getState().listTap).toBeNull();
    controller.town.tapListTown(town.id);
    controller.centerOnSelected();
    expect(useUI.getState().listTap).toBeNull();
    controller.town.tapListTown(town.id);
    controller.setWorld(createWorld(state));
    expect(useUI.getState().listTap).toBeNull();
  });
});

// Any press stops the walking hero after the step under way and does nothing else; the route is kept.
describe("stopping the walking hero", () => {
  beforeEach(() => {
    presenting = Promise.resolve();
  });

  /** Lets the walk go on until it waits for something again. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  /** A hero with a route of several steps for today, over a renderer whose steps end when the test says so. */
  function walk() {
    const controller = new GameController();
    const state = townlessGame();
    controller.setWorld(createWorld(state));
    const hero = controller.selectedHero()!;
    let steps = 0;
    let endStep = () => {};
    const renderer = new Proxy({}, {
      get: (_target, name) =>
        name === "animateHeroStep"
          ? () => {
              steps++;
              return new Promise<void>((resolve) => (endStep = resolve));
            }
          : () => {},
    });
    controller.attach(renderer as unknown as MapRenderer);
    const copy = createWorld(JSON.parse(JSON.stringify(state)) as GameState);
    const target = state.map.tiles
      .map((_, i) => ({ x: i % state.map.width, y: Math.floor(i / state.map.width) }))
      .find((tile) => dispatch(copy, { type: "planRoute", heroId: hero.id, target: tile }).ok && [3, 4].includes(copy.state.heroes.find((h) => h.id === hero.id)!.path.length))!;
    expect(dispatch(controller.world, { type: "planRoute", heroId: hero.id, target }).ok).toBe(true);
    const route = hero.path.map(({ x, y }) => ({ x, y }));
    const done = controller.moveSelected();
    return { controller, hero, route, done, steps: () => steps, endStep: () => endStep() };
  }

  it("a press during a step ends the walk on the next tile and keeps the rest of the route", async () => {
    const { controller, hero, route, done, steps, endStep } = walk();
    expect(controller.pressDuringWalk(1000)).toBe(true);
    endStep();
    await done;
    expect(steps()).toBe(1);
    expect({ x: hero.x, y: hero.y }).toEqual(route[0]);
    expect(hero.path).toHaveLength(route.length - 1);
    expect(useUI.getState().moving).toBe(false);
    // The impatient next click belongs to the same stop; a later one is an ordinary click again.
    expect(controller.pressDuringWalk(1000 + STOP_BURST_MS - 1)).toBe(true);
    expect(controller.pressDuringWalk(1000 + 3 * STOP_BURST_MS)).toBe(false);
  });

  it("without a press the hero walks the whole route", async () => {
    const { hero, route, done, endStep } = walk();
    for (let i = 0; i < route.length; i++) {
      endStep();
      await settle();
    }
    await done;
    expect({ x: hero.x, y: hero.y }).toEqual(route[route.length - 1]);
  });

  it("a press while a step's dialog is on screen goes to the dialog", async () => {
    const { controller, endStep } = walk();
    presenting = new Promise(() => {});
    endStep();
    await settle();
    expect(useUI.getState().moving).toBe(true);
    expect(controller.pressDuringWalk(1000)).toBe(false);
  });

  it("the map takes no orders while a hero walks", () => {
    const { controller, hero } = walk();
    const route = structuredClone(hero.path);
    const other = reachableTile(controller.state, hero.id);
    expect(other).not.toMatchObject({ x: route[route.length - 1].x, y: route[route.length - 1].y });
    controller.onTileClick(other.x, other.y);
    expect(hero.path).toEqual(route);
  });
});
