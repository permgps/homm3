// The order in which the shell shows a battle of two bonded heroes: the scene over the map, the battle screen, the
// result (docs/mechanics/hero-bonds.md#our-design). Every way a battle the player sees can begin, through the real
// commands, presenters and battle session; only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, createWorld, type GameState, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { shownScene, useBondNews } = await import("./news");

const HOLT = "orderMarshalHolt";
const THORN = "forestHunterThorn";
const TIMEOUT = 60_000;
const militia = (count: number): Hero["army"] => [{ creature: "militia", count }];
const FASTEST = Object.keys(CREATURES).reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));

let state: GameState;
let towns: TownObject[];
let controller: InstanceType<typeof GameController>;
/** What came on the screen and left it, in order. */
let seen: string[];
let stops: (() => void)[];

/** A renderer without pictures that notes when the battle screen opens; every animation ends at once. */
function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  const enterBattle = () => {
    seen.push("battle screen");
    return blank();
  };
  return blank({ enterBattle }) as MapRenderer;
}

beforeEach(() => {
  ({ state, towns } = captivityWorld());
  useUI.setState((s) => ({ screen: "game", game: null, battle: null, dialog: null, settings: { ...s.settings, battlePace: "fast" } }));
  seen = [];
  stops = [
    useBondNews.subscribe((now, before) => {
      if (now.battle !== before.battle) seen.push(now.battle ? "scene" : "scene closed");
    }),
    useUI.subscribe((now, before) => {
      if (now.dialog !== before.dialog && now.dialog && [t.battle.victoryTitle, t.battle.defeatTitle].includes(now.dialog.title)) seen.push("result");
    }),
  ];
});
afterEach(() => stops.forEach((stop) => stop()));

function start(): void {
  controller = new GameController();
  controller.setWorld(createWorld(state));
  controller.attach(blankRenderer());
}

/** A town of the player whose garrison hero has the fastest stack: in round 1 the keep shoots before any stack acts. */
function fortress(town: TownObject, defId: string): Hero {
  const hero = placeHero(state, { defId, owner: town.owner!, x: town.x, y: town.y, army: [{ creature: FASTEST, count: 30 }] });
  hero.skills = [];
  Object.assign(town, { built: ["villageHall", "tavern", "fort", "citadel"], garrisonHeroId: hero.id });
  return hero;
}

const holtAt = (at: { x: number; y: number }, army: Hero["army"]): Hero => {
  const hero = placeHero(state, { defId: HOLT, owner: 0, x: at.x, y: at.y, army });
  hero.skills = [];
  return hero;
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 50));
const sceneShown = () => vi.waitFor(() => expect(shownScene()).not.toBeNull(), { timeout: 20_000 });
const myTurn = () => vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 10_000 });
const resultShown = () => vi.waitFor(() => expect(seen).toContain("result"), { timeout: 40_000 });

/** Waits for the scene and gives whatever would come without waiting for it the time to come; then presses its button once. */
async function readScene(): Promise<void> {
  await sceneShown();
  await pause();
  controller.readBondScene();
}

/** Closes every dialog with its first button until `end`. */
async function closeAll(end: Promise<unknown>): Promise<void> {
  let ended = false;
  void end.then(() => (ended = true));
  await vi.waitFor(() => {
    const { dialog } = useUI.getState();
    if (dialog) controller.closeDialog(dialog.buttons[0]);
    expect(ended).toBe(true);
  }, { timeout: 30_000 });
}

/** The human's Holt attacks the town of the computer's Thorn with `count` militia. */
function siege(count: number): Promise<void> {
  fortress(towns[1], THORN);
  const hero = holtAt({ x: towns[1].x, y: towns[1].y + 1 }, militia(count));
  start();
  return controller.fight(hero.id, { kind: "town", id: towns[1].id }, false);
}

describe("the scene of bonded heroes and the battle screen", () => {
  it("a siege ended by its opening volley shows the scene before the battle screen", async () => {
    void siege(1);
    // The command has ended the battle already.
    expect([state.battle, state.captives.length]).toEqual([null, 1]);
    await readScene();
    await resultShown();
    expect(seen).toEqual(["scene", "scene closed", "battle screen", "result"]);
  }, TIMEOUT);

  it("the scene of that siege is shown once and one press closes it", async () => {
    const fight = siege(1);
    await sceneShown();
    expect(shownScene()).toMatchObject({ title: "Соперники · перед боем", rows: [{ defId: HOLT }, { defId: THORN }] });
    controller.readBondScene();
    expect(shownScene()).toBeNull();
    await closeAll(fight);
    expect(seen.filter((s) => s === "scene")).toEqual(["scene"]);
    expect(useUI.getState().battle).toBeNull();
  }, TIMEOUT);

  it("while the scene of that siege stands, the panels do not tell yet how it ended", async () => {
    const fight = siege(1);
    await sceneShown();
    const panels = useUI.getState().game!;
    expect([panels.heroes.some((h) => h.defId === HOLT), panels.captives.length]).toEqual([true, 0]);
    controller.readBondScene();
    await resultShown();
    expect(useUI.getState().game).toBe(state);
    await closeAll(fight);
  }, TIMEOUT);

  it("a game loaded while the scene stands is not covered by the old battle", async () => {
    const fight = siege(1);
    await sceneShown();
    controller.setWorld(createWorld(captivityWorld().state));
    await fight;
    expect(seen).toEqual(["scene", "scene closed"]);
  }, TIMEOUT);

  it("a siege that goes on shows the scene before the battle screen", async () => {
    void siege(2000);
    await readScene();
    await myTurn();
    expect(state.battle?.siege).not.toBeNull();
    expect(seen).toEqual(["scene", "scene closed", "battle screen"]);
  }, TIMEOUT);

  for (const [name, tactics] of [
    ["a field battle shows the scene before the battle screen", 0],
    ["a battle with the tactics phase shows the scene before the battle screen", 3],
  ] as const) {
    it(name, async () => {
      const mine = holtAt({ x: 10, y: 10 }, militia(40));
      if (tactics) mine.skills = [{ id: "tactics", level: tactics }];
      const theirs = placeHero(state, { defId: THORN, owner: 1, x: 11, y: 10, army: militia(20) });
      theirs.skills = [];
      start();
      const fight = controller.fight(mine.id, { kind: "hero", id: theirs.id }, false);
      await readScene();
      await myTurn();
      expect(state.battle?.phase).toBe(tactics ? "tactics" : "fight");
      expect(seen).toEqual(["scene", "scene closed", "battle screen"]);
      if (tactics) controller.battleCommand("endTactics");
      controller.battleCommand("auto");
      await closeAll(fight);
      expect(seen).toEqual(["scene", "scene closed", "battle screen", "result"]);
    }, TIMEOUT);
  }
});

describe("a computer player's attack on the human", () => {
  /** The computer's Thorn attacks inside a run of its player, which stops at a battle of the human. */
  function attacked(army: Hero["army"], at: { x: number; y: number }, target: { kind: "hero" | "town"; id: number }): void {
    const foe = placeHero(state, { defId: THORN, owner: 1, x: at.x, y: at.y, army });
    foe.skills = [];
    start();
    state.currentPlayer = 1;
    void controller["dispatchAi"]({ type: "startBattle", heroId: foe.id, target }).then(() => {
      if (state.battle) controller["onRunEnd"]({ playerId: 1, stop: "humanBattle" });
    });
  }

  it("in the field shows the scene before the battle screen", async () => {
    const mine = holtAt({ x: 10, y: 10 }, militia(500));
    attacked(militia(500), { x: 11, y: 10 }, { kind: "hero", id: mine.id });
    await readScene();
    await myTurn();
    expect(seen).toEqual(["scene", "scene closed", "battle screen"]);
  }, TIMEOUT);

  it("on a town shows the scene before the battle screen", async () => {
    fortress(towns[0], HOLT);
    attacked(militia(2000), { x: towns[0].x, y: towns[0].y + 1 }, { kind: "town", id: towns[0].id });
    await readScene();
    await myTurn();
    expect(state.battle?.siege).not.toBeNull();
    expect(seen).toEqual(["scene", "scene closed", "battle screen"]);
  }, TIMEOUT);

  it("ended by the opening volley shows the scene once and opens no battle screen", async () => {
    fortress(towns[0], HOLT);
    attacked(militia(1), { x: towns[0].x, y: towns[0].y + 1 }, { kind: "town", id: towns[0].id });
    expect([state.battle, state.captives.length]).toEqual([null, 1]);
    await readScene();
    await pause();
    expect(seen).toEqual(["scene", "scene closed"]);
  }, TIMEOUT);
});

describe("a quick battle", () => {
  it("of a siege opens no scene and no battle screen: the result window tells the lines", async () => {
    fortress(towns[1], THORN);
    const hero = holtAt({ x: towns[1].x, y: towns[1].y + 1 }, militia(1));
    start();
    const fight = controller.fight(hero.id, { kind: "town", id: towns[1].id }, true);
    await resultShown();
    expect(useUI.getState().dialog!.text).toContain("Ивета Холт: «");
    expect(useUI.getState().dialog!.text).toContain("Ярослава Торн: «");
    await closeAll(fight);
    expect(seen).toEqual(["result"]);
  }, TIMEOUT);
});
