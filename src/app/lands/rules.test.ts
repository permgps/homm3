// The rules of the regions mode in the shell that a player would miss at once if they were lost: every one through the
// real controller, presenters, stores and save store; only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, createWorld, dispatch, newLandsGame, regionView, type BattleState, type Command, type GameEvent, type GameState, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { captivityWorld } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useBondNews } = await import("../bonds/news");
const { useCaptivityNews } = await import("../captivity/news");
const { useLandsNews, watchBefore, watchLands } = await import("./news");
const { useLandsUI, openRegion } = await import("./ui");
const { regionCardModel, regionMapModel } = await import("./models");
const { phaseReason } = await import("./shell");
const { cardRefusal } = await import("../magic/magicController");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController } = await import("../session/sessionController");
const { useTown } = await import("../town/townController");
const { useHeroUI } = await import("../hero/heroController");
const { toastLostTowns, townsOf } = await import("../lostTowns");
const { presentEvents } = await import("../presenters");
const { takeUnread } = await import("../unread");

const HOLT = "orderMarshalHolt";
const THORN = "forestHunterThorn";
const TIMEOUT = 60_000;
const FASTEST = Object.keys(CREATURES).reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));
const many = (count: number, creature = "militia"): Hero["army"] => [{ creature, count }];

let state: GameState;
let controller: InstanceType<typeof GameController>;
/** The windows of a battle in the order they came: a bond's scene, the battle screen, the result. */
let seen: string[];
/** The words of every window and message shown. */
let windows: { title: string; text: string }[];
let toasts: string[];
/** The battles the battle screen was opened with. */
let screens: { battle: BattleState; inState: boolean }[];
let stops: (() => void)[];

function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  const enterBattle = (battle: BattleState) => {
    seen.push("battle screen");
    screens.push({ battle, inState: controller.state.battle !== null });
    return blank({ heroSide: () => null });
  };
  return blank({ enterBattle }) as MapRenderer;
}

const RESULTS: string[] = [t.battle.victoryTitle, t.battle.defeatTitle];

beforeEach(() => {
  useUI.setState((s) => ({ screen: "game", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], aiTurn: null, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  useTown.setState({ townId: null, dialog: null });
  state = newLandsGame({
    players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: HOLT }, { color: "red", faction: "forest", isHuman: false, heroDefId: THORN }],
    difficulty: 1,
    goal: "crownLands",
    seed: 4,
    cheats: true,
  });
  for (const hero of state.heroes) hero.skills = [];
  seen = [];
  windows = [];
  toasts = [];
  screens = [];
  controller = new GameController();
  controller.setWorld(createWorld(state));
  controller.attach(blankRenderer());
  stops = [
    useBondNews.subscribe((now, before) => {
      if (now.battle && !before.battle) seen.push("scene");
    }),
    useUI.subscribe((now, before) => {
      if (now.dialog && now.dialog !== before.dialog) {
        windows.push({ title: now.dialog.title, text: now.dialog.text });
        if (RESULTS.includes(now.dialog.title)) seen.push("result");
      }
      for (const line of now.toasts) if (!before.toasts.includes(line)) toasts.push(line.text);
    }),
  ];
});
afterEach(() => stops.forEach((stop) => stop()));

const town = (id: number) => state.objects.find((o) => o.id === id) as TownObject;
const heroOf = (owner: number) => state.heroes.find((h) => h.owner === owner)!;
const neighbours = (id: number) => state.lands!.regions.find((r) => r.townId === id)!.neighbours;
const placeOf = (hero: Hero) => state.objects.find((o): o is TownObject => o.kind === "town" && (o.visitingHeroId === hero.id || o.garrisonHeroId === hero.id))!;

function put(hero: Hero, at: TownObject, inside = false): void {
  for (const o of state.objects) {
    if (o.kind !== "town") continue;
    if (o.visitingHeroId === hero.id) o.visitingHeroId = null;
    if (o.garrisonHeroId === hero.id) o.garrisonHeroId = null;
  }
  at[inside ? "garrisonHeroId" : "visitingHeroId"] = hero.id;
  Object.assign(hero, { x: at.x, y: at.y });
}

/** The campaign of `attacker`, whose hero stands beside `target`, a region of `holder`. */
function campaign(attacker: number, target: TownObject, holder: number | null): Hero {
  const hero = heroOf(attacker);
  const beside = neighbours(target.id).map(town).filter((x) => holder === null || x.owner !== holder);
  const from = beside.find((x) => x.owner === attacker) ?? beside.find((x) => x.owner === null) ?? beside[0];
  from.owner = attacker;
  put(hero, from);
  target.owner = holder;
  state.currentPlayer = attacker;
  state.lands!.phase = "campaign";
  return hero;
}
const foeTown = () => state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 1 && o.visitingHeroId === null)!;
/** The human's region without a hero. */
const emptyOwn = () => state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0 && o.visitingHeroId === null)!;
/** A neutral region beside the human's land. */
const neutralBeside = () => town(neighbours(placeOf(heroOf(0)).id).find((id) => town(id).owner === null)!);

const calm = () => new Promise((resolve) => setTimeout(resolve, 80));
/** Reads the windows with the button that goes on, until none comes. */
async function readAll(): Promise<void> {
  for (let quiet = 0; quiet < 3; ) {
    const { dialog } = useUI.getState();
    if (dialog) controller.closeDialog(dialog.buttons.find((b) => b.escape) ?? dialog.buttons.at(-1)!);
    else quiet++;
    if (useBondNews.getState().battle) controller.readBondScene();
    await calm();
  }
}
const ai = (cmd: Command) => controller["dispatchAi"](cmd);

describe("an attack of the regions mode and what is told of it", () => {
  it("a quick attack between bonded heroes shows their words in the result window and nothing before it", async () => {
    const target = foeTown();
    target.garrison = [];
    const mine = campaign(0, target, 1);
    mine.army = many(500);
    put(heroOf(1), target);
    heroOf(1).army = many(1);
    controller.attackRegion(mine.id, target.id, true);
    await vi.waitFor(() => expect(seen.length).toBeGreaterThan(0), { timeout: 20_000 });
    expect(seen).toEqual(["result"]);
    const { text } = windows.find((w) => RESULTS.includes(w.title))!;
    expect(text).toContain("Ивета Холт: «");
    expect(text).toContain("Ярослава Торн: «");
    await readAll();
    expect(seen).toEqual(["result"]);
  }, TIMEOUT);

  it("the strength of a region counts the armies of its heroes", () => {
    const target = foeTown();
    target.garrison = [];
    const mine = campaign(0, target, 1);
    mine.army = many(20);
    put(heroOf(1), target);
    heroOf(1).army = many(400);
    expect(regionCardModel(state, 0, target.id).attackers[0].strength).toBe("stronger");
    heroOf(1).army = many(1);
    expect(regionCardModel(state, 0, target.id).attackers[0].strength).toBe("weaker");
  });

  it("a region taken in the human's sight is told", async () => {
    const target = neutralBeside();
    target.garrison = [];
    const foe = campaign(1, target, null);
    await ai({ type: "attackRegion", heroId: foe.id, regionId: target.id, quick: true });
    expect(target.owner).toBe(1);
    expect(useLandsNews.getState().lines).toEqual([t.lands.taken(foe.name, target.name)]);
    expect(toasts.filter((text) => text.includes(target.name))).toEqual([]);
  });

  it("an attack that opened a battle is told once", async () => {
    const target = placeOf(heroOf(0));
    heroOf(0).army = many(500);
    const foe = campaign(1, target, 0);
    foe.army = many(500);
    await Promise.race([ai({ type: "attackRegion", heroId: foe.id, regionId: target.id, quick: false }), calm()]);
    expect(state.battle).not.toBeNull();
    // How it ends is told by the result of the battle, not before it.
    expect(useLandsNews.getState().lines).toEqual([]);
  });

  it("a lost region is told once", async () => {
    const target = emptyOwn();
    target.garrison = [];
    const foe = campaign(1, target, 0);
    await ai({ type: "attackRegion", heroId: foe.id, regionId: target.id, quick: true });
    expect(target.owner).toBe(1);
    const told = () => [...useLandsNews.getState().lines, ...toasts, ...windows.map((w) => `${w.title} ${w.text}`)].filter((text) => text.includes(target.name));
    expect(told()).toEqual([t.lands.events.lost(foe.name, target.name)]);
    // After a battle the human fought the message about lost towns tells it, and nothing after it.
    useLandsNews.setState({ lines: [], open: false });
    toasts.length = 0;
    target.owner = 0;
    state.lands!.attacked = [];
    const own = townsOf(state, 0);
    put(foe, town(neighbours(target.id).find((id) => town(id).owner === 1)!));
    const lost = dispatch(controller.world, { type: "attackRegion", heroId: foe.id, regionId: target.id, quick: true });
    expect(lost).toMatchObject({ ok: true });
    const events = lost.ok ? lost.events : [];
    toastLostTowns(state, events, own);
    await presentEvents(controller["presenterHost"](), events.filter((e) => e.type === "regionTaken" || e.type === "townCaptured"));
    expect(told()).toEqual([t.lands.events.lost(foe.name, target.name)]);
  });

  it("a captured hero is told once", async () => {
    const target = foeTown();
    target.garrison = [];
    const foe = heroOf(1);
    const mine = campaign(0, target, 1);
    put(foe, target);
    foe.army = [];
    mine.army = many(50);
    controller.attackRegion(mine.id, target.id, true);
    await readAll();
    expect(state.captives.map((c) => c.hero.id)).toEqual([foe.id]);
    const told = [...useLandsNews.getState().lines, ...useCaptivityNews.getState().lines, ...toasts, ...windows.map((w) => `${w.title} ${w.text}`)];
    expect(told.filter((text) => text.includes(foe.name))).toEqual([t.lands.events.capturedUnarmed(foe.name)]);
  }, TIMEOUT);

  it("the replay of an ended siege starts from the attack on the region", async () => {
    const target = foeTown();
    target.garrison = [];
    target.built = [...target.built.filter((id) => !["fort", "citadel", "castle"].includes(id)), "fort", "citadel"];
    const mine = campaign(0, target, 1);
    mine.army = many(1);
    put(heroOf(1), target, true);
    heroOf(1).army = many(30, FASTEST);
    controller.attackRegion(mine.id, target.id, false);
    // The volley of the towers has ended it inside the command.
    expect([state.battle, state.captives.length]).toEqual([null, 1]);
    await vi.waitFor(() => {
      if (useBondNews.getState().battle) controller.readBondScene();
      expect(seen).toContain("result");
    }, { timeout: 40_000 });
    expect(seen).toEqual(["scene", "battle screen", "result"]);
    expect(screens).toHaveLength(1);
    expect(screens[0]).toMatchObject({ inState: false, battle: { siege: expect.anything(), winner: 1 } });
    await readAll();
  }, TIMEOUT);

  it("the window about the last hero speaks of regions", async () => {
    const target = foeTown();
    const mine = campaign(0, target, 1);
    target.garrison = many(2000);
    mine.army = many(1);
    controller.attackRegion(mine.id, target.id, true);
    await readAll();
    const said = windows.find((w) => w.title === t.captivity.noHeroesTitle)!;
    expect(said.text).toContain(t.lands.noHeroes.regions);
    expect(said.text).not.toMatch(/[Гг]ород/);
    // Out of the game: a new game, not a new map.
    state.players[0].eliminated = true;
    void presentEvents(controller["presenterHost"](), [{ type: "heroDefeated", heroId: mine.id, name: mine.name, owner: 0, winnerPlayerId: 1 } as GameEvent]);
    await vi.waitFor(() => expect(useUI.getState().dialog?.text).toBe(t.lands.noHeroes.over));
  }, TIMEOUT);
});

describe("the saves", () => {
  it("an ordinary save names no mode, a regions save names it", async () => {
    const backend = new MemoryBackend();
    const store = indexedDbSaves(backend, null);
    await store.save("slot1", captivityWorld().state);
    await store.save("slot2", state);
    const [ordinary, lands] = await store.list();
    expect(ordinary).toMatchObject({ slot: "slot1", status: "ok" });
    expect(["mode" in ordinary, "turn" in ordinary]).toEqual([false, false]);
    expect(Object.keys((await backend.get("slot1") as { meta: object }).meta)).not.toContain("mode");
    expect(lands).toMatchObject({ slot: "slot2", status: "ok", mode: "lands", turn: 1 });
  });
});

describe("each smaller rule of the mode in the shell has its test", () => {
  it("only a border no road crosses is drawn as closed", () => {
    const { regions } = state.lands!;
    const beside = (a: (typeof regions)[number], b: (typeof regions)[number]) => Math.abs(a.cell.column - b.cell.column) + Math.abs(a.cell.row - b.cell.row) === 1;
    const pairs = regions.flatMap((a) => regions.filter((b) => a.townId < b.townId && beside(a, b)).map((b) => a.neighbours.includes(b.townId)));
    const closed = regionMapModel(state, 0).regions.reduce((n, r) => n + r.closed.length, 0);
    expect(closed).toBe(pairs.filter((road) => !road).length);
    expect(closed).toBeLessThan(pairs.length);
  });

  it("a region shows the heroes seen there, the own ones marked", () => {
    const target = foeTown();
    campaign(0, target, 1);
    put(heroOf(1), target);
    const { regions } = regionMapModel(state, 0);
    expect(regions.find((r) => r.id === target.id)!.heroes).toEqual([{ defId: THORN, own: false }]);
    expect(regions.find((r) => r.id === placeOf(heroOf(0)).id)!.heroes).toEqual([{ defId: HOLT, own: true }]);
  });

  it("the own side is as strong as its hero makes it", () => {
    const target = foeTown();
    const mine = campaign(0, target, 1);
    mine.army = many(20);
    target.garrison = many(20);
    mine.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    mine.artifacts.equipped = {};
    const strength = () => regionCardModel(state, 0, target.id).attackers[0].strength;
    expect(strength()).toBe("equal");
    mine.primary = { ...mine.primary, attack: 40, defense: 40 };
    expect(strength()).toBe("weaker");
  });

  it("a spell of the map is not offered, with the mode as the reason", () => {
    const hero = heroOf(0);
    hero.artifacts.equipped.spellbook = "spellbook";
    hero.mana = 200;
    const book = { heroId: hero.id, unitId: null, mode: "map", castDone: false } as Parameters<typeof cardRefusal>[1];
    for (const spell of ["townPortal", "dimensionDoor"]) expect(cardRefusal(state, book, spell, true), spell).toBe(t.lands.noMapSpells);
  });

  it("without a region the warning names the turn, when it is given and after a load", async () => {
    for (const o of state.objects) if (o.kind === "town" && o.owner === 0) o.owner = null;
    state.players[0].daysWithoutTown = 0;
    await presentEvents(controller["presenterHost"](), [{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
    const lands = { title: t.lands.townlessTitle, text: t.lands.townlessText };
    expect(windows).toEqual([lands]);
    const unread = structuredClone(takeUnread(state));
    const copy = structuredClone(state);
    useUI.setState({ dialog: null });
    windows.length = 0;
    controller.setWorld(createWorld(copy), unread);
    void sessionController.resumeFromState();
    await vi.waitFor(() => expect(windows).toEqual([lands]));
  });

  it("a region taken opens a window with the income of its turn and no town screen", async () => {
    const target = neutralBeside();
    target.garrison = [];
    const mine = campaign(0, target, null);
    mine.army = many(50);
    controller.attackRegion(mine.id, target.id, true);
    await readAll();
    expect(target.owner).toBe(0);
    const { gold } = regionView(state, 0, target.id).known!.income;
    expect(gold).toBeGreaterThan(0);
    expect(windows).toContainEqual({ title: target.name, text: t.lands.captured(gold) });
    expect(useTown.getState().townId).toBeNull();
  }, TIMEOUT);

  it("the new game of the last hero's window is one of regions, with its goal, seats, factions and chosen heroes", async () => {
    const setup = {
      players: [{ color: "green", faction: "forest", isHuman: true, heroDefId: THORN }, { color: "blue", faction: "order", isHuman: false, heroDefId: HOLT }],
      difficulty: 3,
      goal: "crownLands",
      seed: 9,
      cheats: true,
    } as Parameters<typeof sessionController.startLandsGame>[0];
    sessionController.startLandsGame(setup);
    const first = controller.state;
    const mine = first.heroes.find((h) => h.owner === 0)!;
    first.heroes = first.heroes.filter((h) => h !== mine);
    void presentEvents(controller["presenterHost"](), [{ type: "heroDefeated", heroId: mine.id, name: mine.name, owner: 0, winnerPlayerId: 1 } as GameEvent]);
    await vi.waitFor(() => expect(useUI.getState().dialog?.title).toBe(t.captivity.noHeroesTitle));
    controller.closeDialog(useUI.getState().dialog!.buttons.find((b) => b.label === t.lands.noHeroes.newGame)!);
    await vi.waitFor(() => expect(controller.state).not.toBe(first));
    const again = controller.state;
    expect(again.lands).toMatchObject({ phase: "gathering", turn: 1 });
    expect(again.session).toMatchObject({ challenge: { id: "crownLands" }, difficulty: 3 });
    expect(again.players.map((p) => [p.color, p.faction, p.isHuman])).toEqual([["green", "forest", true], ["blue", "order", false]]);
    expect(again.heroes.map((h) => h.defId)).toEqual([THORN, HOLT]);
  });

  it("a game that was saved and loaded keeps the chosen heroes for the next one", async () => {
    const backend = new MemoryBackend();
    (sessionController as unknown as { store: unknown }).store = indexedDbSaves(backend, null);
    const setup = (human: string, computer: string, seed: number): Parameters<typeof sessionController.startLandsGame>[0] => ({
      players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: human }, { color: "red", faction: "forest", isHuman: false, heroDefId: computer }],
      difficulty: 1,
      goal: "lastRuler",
      seed,
      cheats: true,
    });
    sessionController.startLandsGame(setup(HOLT, THORN, 3));
    useUI.setState({ screen: "game", aiTurn: null, battle: null });
    await sessionController.saveSlot("slot1");
    sessionController.startLandsGame(setup("orderChaplainCrane", "forestSeerMoss", 5));
    await sessionController.loadSlot("slot1");
    sessionController.rematch(6);
    expect(controller.state.heroes.map((h) => h.defId)).toEqual([HOLT, THORN]);
  });

  const chosen = (human: string, computer: string, seed: number): Parameters<typeof sessionController.startLandsGame>[0] => ({
    players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: human }, { color: "red", faction: "forest", isHuman: false, heroDefId: computer }],
    difficulty: 1,
    goal: "lastRuler",
    seed,
    cheats: true,
  });

  it("the autosave keeps the chosen heroes for the next game", async () => {
    (sessionController as unknown as { store: unknown }).store = indexedDbSaves(new MemoryBackend(), null);
    sessionController.startLandsGame(chosen(HOLT, THORN, 3));
    await sessionController.autosave();
    // Another game on the screen, one that writes no save of its own.
    controller.setWorld(createWorld(captivityWorld().state));
    await sessionController.loadSlot("auto");
    sessionController.rematch(6);
    expect(controller.state.heroes.map((h) => h.defId)).toEqual([HOLT, THORN]);
  });

  it("the next game takes no recorded hero of another faction than its seat's", () => {
    // A record as a changed save may hold it: each seat names the other's hero.
    sessionController.startLandsGame(chosen(HOLT, THORN, 3), [THORN, HOLT]);
    sessionController.rematch(6);
    expect(controller.state.heroes.map((h) => h.defId.slice(0, 5))).toEqual(["order", "fores"]);
  });

  it("another game forgets the news of the regions and closes the card", () => {
    useLandsNews.setState({ lines: ["весть"], open: true });
    openRegion(emptyOwn().id);
    controller.setWorld(createWorld(captivityWorld().state));
    expect(useLandsNews.getState()).toEqual({ lines: [], open: false });
    expect(useLandsUI.getState().regionId).toBeNull();
  });

  it("the hero screen names the reason of each action it refuses in the campaign", async () => {
    const hero = heroOf(0);
    hero.army = [...many(5), ...many(5, "swordsman")];
    state.lands!.phase = "campaign";
    controller.showHero(hero.id);
    const ref = { kind: "hero", heroId: hero.id } as const;
    await controller.hero.tapStack(ref, 0);
    await controller.hero.tapStack(ref, 1);
    expect(toasts).toEqual([t.lands.reasons.gatheringOnly]);
    expect(hero.army.map((s) => s.creature)).toEqual(["militia", "swordsman"]);
    // What the screen can ask for: each answers with the words the disabled buttons have, never with those of the town.
    const asked: Command[] = [
      { type: "splitArmyStack", ref, fromSlot: 0, toSlot: 2, count: 1 },
      { type: "equipArtifact", heroId: hero.id, from: { backpack: 0 }, to: "head" },
      { type: "unequipArtifact", heroId: hero.id, slot: "head" },
      { type: "disassembleArtifact", heroId: hero.id, slot: "head" },
      { type: "upgradeStack", townId: placeOf(hero).id, ref, slot: 0, count: 5, to: "militiaVeteran" },
    ];
    for (const cmd of asked) {
      toasts.length = 0;
      useUI.setState({ toasts: [] });
      await controller.run(cmd);
      expect(toasts, cmd.type).toEqual([phaseReason(state, cmd.type)]);
      expect(toasts, cmd.type).toEqual([t.lands.reasons.gatheringOnly]);
    }
  });

  it("the result of a battle a garrison fought alone speaks of the region", async () => {
    for (const [garrison, words] of [[1, t.lands.garrisonDefeat], [3000, t.lands.garrisonVictory]] as const) {
      const target = emptyOwn();
      target.garrison = many(garrison);
      const foe = campaign(1, target, 0);
      foe.army = many(garrison === 1 ? 500 : 1);
      state.lands!.attacked = [];
      windows.length = 0;
      await ai({ type: "attackRegion", heroId: foe.id, regionId: target.id, quick: false });
      void controller.playBattle();
      await vi.waitFor(() => expect(controller.battlePlayerTurn || state.battle === null).toBe(true), { timeout: 20_000 });
      controller.battleCommand("auto");
      await vi.waitFor(() => expect(windows.some((w) => RESULTS.includes(w.title))).toBe(true), { timeout: 30_000 });
      const said = windows.find((w) => RESULTS.includes(w.title))!;
      await readAll();
      const start = (words as (...parts: string[]) => string)(target.name, "", "").split("\n")[0];
      expect(said.text.startsWith(start), said.text).toBe(true);
      if (garrison === 1) {
        // The region goes back to the human for the second attack.
        target.owner = 0;
        target.visitingHeroId = null;
      }
    }
  }, TIMEOUT);

  it("a visit of a town opens no town screen by itself", async () => {
    const at = placeOf(heroOf(0));
    await presentEvents(controller["presenterHost"](), [{ type: "townVisited", heroId: heroOf(0).id, objectId: at.id, name: at.name }]);
    expect(useTown.getState().townId).toBeNull();
  });

  it("a hero that fell in a battle is not said to have had no army", () => {
    const target = placeOf(heroOf(0));
    const mine = heroOf(0);
    const foe = campaign(1, target, 0);
    const before = watchBefore(state, 0, { type: "attackRegion", heroId: foe.id, regionId: target.id }, true);
    state.heroes = state.heroes.filter((h) => h !== mine);
    const fell = { type: "heroDefeated", heroId: mine.id, name: mine.name, owner: 0, winnerPlayerId: 1 } as GameEvent;
    watchLands(state, [{ type: "battleStarted" } as GameEvent, { type: "battleFinished" } as GameEvent, fell], before);
    expect(useLandsNews.getState().lines).toEqual([t.lands.events.held(foe.name, target.name), t.lands.events.fell(mine.name)]);
    useLandsNews.setState({ lines: [], open: false });
    watchLands(state, [{ ...fell }], before);
    expect(useLandsNews.getState().lines).toEqual([t.lands.events.held(foe.name, target.name), t.lands.events.fellUnarmed(mine.name)]);
  });
});
