// Saving by hand in the middle of a battle: when it is taken and when it is held off, what becomes of what the player
// is aiming, and that a loaded battle goes on like the one that was never left — to the same end, the same windows
// after it and the same turn of the computer. Through the real save store, commands, battle session and presenters;
// only the pictures and the sounds are left out.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CREATURES,
  ERRANDS,
  LEVEL_EXP,
  bannerBearer,
  challengeProgress,
  chooseAction,
  createWorld,
  dispatch,
  isLegal,
  serializeGame,
  type BattleState,
  type BattleTarget,
  type BattleUnit,
  type GameState,
  type Hero,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import type { MapRenderer } from "../../render/MapRenderer";
import { answerLevels, captivityWorld, holdHero, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useBattleUI } = await import("../battle/battleUI");
const { shownScene } = await import("../bonds/news");
const { closeNews, useCaptivityNews } = await import("../captivity/news");
const { useReturnNews } = await import("../errands/news");
const { useHeroUI } = await import("../hero/heroController");
const { useMagicUI } = await import("../magic/magicController");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController, useSaves } = await import("./sessionController");
const { useUI } = await import("../store");

const TIMEOUT = 120_000;
const HOLT = "orderMarshalHolt";
const THORN = "forestHunterThorn";
const FASTEST = Object.keys(CREATURES).reduce((a, b) => (CREATURES[b].speed > CREATURES[a].speed ? b : a));

let state: GameState;
let towns: TownObject[];
let backend: InstanceType<typeof MemoryBackend>;
let controller: InstanceType<typeof GameController>;
/** While set, every blow and every step on the field waits for it: the picture is behind the state. */
let gate: Promise<void> | null;
let openGate: () => void;
/** What the player was shown since the last clearing: windows, short messages, windows of levels, the summary. */
let told: string[];
let stops: (() => void)[];

/** A renderer without pictures; the blows and the steps of a battle wait for the gate. */
function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  const played = () => gate ?? Promise.resolve();
  const scene = { heroSide: () => null, animateMove: played, animateStrike: played, playSpellEffect: played };
  return blank({ enterBattle: () => blank(scene) }) as MapRenderer;
}

function shutGate(): void {
  gate = new Promise((resolve) => {
    openGate = () => {
      gate = null;
      resolve();
    };
  });
}

beforeEach(() => {
  ({ state, towns } = captivityWorld());
  backend = new MemoryBackend();
  sessionController["store"] = indexedDbSaves(backend, null);
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], aiTurn: null, settingsOpen: false, settings: { ...s.settings, battlePace: "fast" } }));
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null, picked: null });
  useSaves.setState({ open: false, mode: "load", rows: [] });
  gate = null;
  told = [];
  stops = [
    useUI.subscribe((now, before) => {
      if (now.dialog && now.dialog !== before.dialog) told.push(`window: ${now.dialog.title} | ${now.dialog.text}`);
      for (const line of now.toasts) if (!before.toasts.includes(line)) told.push(`message: ${line.text}`);
      if (now.screen !== before.screen) told.push(`screen: ${now.screen}`);
    }),
    useCaptivityNews.subscribe((now, before) => {
      if (now.open && !before.open) told.push(`captives: ${now.lines.join(" | ")}`);
    }),
    useReturnNews.subscribe((now, before) => {
      if (now.open && !before.open) told.push(`returns: ${now.rows.map((x) => `${x.name}, ${x.outcomeLabel}`).join(" | ")}`);
    }),
    useHeroUI.subscribe((now, before) => {
      if (now.levelUpHeroId !== null && now.levelUpHeroId !== before.levelUpHeroId) told.push(`level of ${now.levelUpHeroId}`);
    }),
  ];
});
afterEach(() => {
  stops.forEach((stop) => stop());
  vi.unstubAllGlobals();
});

const battle = (): BattleState => controller.state.battle!;
const lastMessage = (): string | undefined => useUI.getState().toasts.at(-1)?.text;
const myTurn = () => vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 20_000 });
/** The player's action; resolves when the battle has taken it (it may be played on after that). */
async function send(action: Parameters<typeof isLegal>[2]): Promise<void> {
  expect(isLegal(controller.state, battle(), action)).toBe(true);
  const session = controller["battle"]!;
  const asked = session["pending"]!;
  asked(action);
  await vi.waitFor(() => expect(session["pending"]).not.toBe(asked));
}

/** The state as the map shows it now, on a controller of its own. */
function open(from: GameState = state): void {
  controller = new GameController();
  controller.setWorld(createWorld(from));
  controller.attach(blankRenderer());
  useUI.setState({ screen: "game" });
}

/** The human's side is played as the computer would play it until `there`, which is asked on the human's moves. */
async function playUntil(there: (b: BattleState) => boolean): Promise<void> {
  for (let n = 0; n < 200; n++) {
    await myTurn();
    if (there(battle())) return;
    await send(chooseAction(controller.state, battle()));
  }
  throw new Error("the battle never came to the moment asked for");
}

/** Saves into slot 1 as the player does, by the window; the text that was written. */
async function saveNow(): Promise<string> {
  controller.save();
  expect([useSaves.getState().open, useSaves.getState().mode]).toEqual([true, "save"]);
  await sessionController.saveSlot("slot1");
  expect(useSaves.getState().open).toBe(false);
  return ((await backend.get("slot1")) as { text: string }).text;
}

/** «Автобой» to the end of the battle and past everything after it: windows closed by their first button, levels answered, the computers' turn played. */
async function toTheEnd(): Promise<void> {
  if (battle().phase === "tactics") {
    controller.battleCommand("endTactics");
    await vi.waitFor(() => expect(battle()?.phase).not.toBe("tactics"));
  }
  controller.battleCommand("auto");
  let quiet = 0;
  await vi.waitFor(async () => {
    const { dialog, battle: shown, screen } = useUI.getState();
    const asked = useHeroUI.getState().levelUpHeroId;
    if (dialog) controller.closeDialog(dialog.buttons[0]);
    else if (useCaptivityNews.getState().open) closeNews();
    else if (useReturnNews.getState().open) controller.closeReturns();
    else if (shownScene()) controller.readBondScene();
    else if (asked !== null) await answerLevels(controller, asked);
    const s = controller.state;
    const over = !dialog && asked === null && shown === null && s.battle === null && !controller.driverBusy && !controller.aiBusy && (s.currentPlayer === 0 || screen === "summary");
    quiet = over ? quiet + 1 : 0;
    expect(quiet).toBeGreaterThan(3);
  }, { timeout: 60_000, interval: 15 });
}

/** A new visit to the game: a controller that knows nothing, the save opened from the list; at the human's move. */
async function loadAnew(): Promise<void> {
  useUI.setState({ screen: "menu", game: null, battle: null, toasts: [] });
  controller = new GameController();
  void sessionController.loadSlot("slot1");
  await vi.waitFor(() => expect(useUI.getState().screen).toBe("game"));
  controller.attach(blankRenderer());
  await myTurn();
}

/**
 * Saves at this moment, plays the battle on to its end without a load, then loads the save and plays that one to its
 * end too: the two must be one game and tell the player the same.
 */
async function sameAfterLoad(): Promise<{ saved: GameState; end: GameState; told: string[] }> {
  const text = await saveNow();
  expect(JSON.parse(text).battle).toEqual(JSON.parse(JSON.stringify(battle())));
  told = [];
  await toTheEnd();
  const [straight, straightTold] = [serializeGame(controller.state), [...told]];
  await loadAnew();
  expect(serializeGame(controller.state)).toBe(text);
  told = [];
  await toTheEnd();
  expect(told).toEqual(straightTold);
  expect(serializeGame(controller.state)).toBe(straight);
  return { saved: JSON.parse(text) as GameState, end: controller.state, told };
}

const army = (...stacks: [string, number][]): Hero["army"] => stacks.map(([creature, count]) => ({ creature, count }));
const mineAt = (at: { x: number; y: number }, stacks: Hero["army"], defId = HOLT): Hero => {
  const hero = placeHero(state, { defId, owner: 0, x: at.x, y: at.y, army: stacks });
  hero.skills = [];
  return hero;
};
const theirsAt = (at: { x: number; y: number }, stacks: Hero["army"], defId = "forestSeerWren", owner = 1): Hero => {
  const hero = placeHero(state, { defId, owner, x: at.x, y: at.y, army: stacks });
  hero.skills = [];
  return hero;
};

/** The first day on which the battle has relief on its field (the field is drawn from the day). */
function reliefDay(heroId: number, target: BattleTarget): void {
  for (let day = 0; day < 60; day++) {
    const copy = structuredClone(state);
    copy.day = day;
    if (dispatch(createWorld(copy), { type: "startBattle", heroId, target }).ok && (copy.battle?.relief.length ?? 0) > 1) {
      state.day = day;
      return;
    }
  }
  throw new Error("no day with relief");
}

/** The human's hero against a computer's, both with several stacks, on a field with relief. */
function field(mine = army(["swordsman", 30], ["crossbowman", 30], ["militia", 60]), theirs = army([FASTEST, 1], ["archdruid", 6], ["militia", 40])): Promise<void> {
  const hero = mineAt({ x: 10, y: 10 }, mine);
  const foe = theirsAt({ x: 11, y: 10 }, theirs);
  reliefDay(hero.id, { kind: "hero", id: foe.id });
  open();
  return controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
}

/** The computer's hero attacks inside a run of its player, which stops at a battle of the human. */
function attacked(foe: Hero, target: BattleTarget): void {
  open();
  state.currentPlayer = foe.owner;
  void controller["dispatchAi"]({ type: "startBattle", heroId: foe.id, target }).then(() => controller["onRunEnd"]({ playerId: foe.owner, stop: "humanBattle" }));
}

describe("when a battle can be saved", () => {
  it("on the human's move the window opens in save mode, over the battle", async () => {
    void field();
    await myTurn();
    controller.save();
    expect([useSaves.getState().open, useSaves.getState().mode]).toEqual([true, "save"]);
    expect(useUI.getState().battle).not.toBeNull();
  }, TIMEOUT);

  it("in the tactics phase too", async () => {
    const hero = mineAt({ x: 10, y: 10 }, army(["militia", 40]));
    hero.skills = [{ id: "tactics", level: 3 }];
    const foe = theirsAt({ x: 11, y: 10 }, army(["militia", 20]));
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await myTurn();
    expect(battle().phase).toBe("tactics");
    controller.save();
    expect(useSaves.getState().open).toBe(true);
  }, TIMEOUT);

  it("while a blow is played nothing is saved and the player is told so", async () => {
    void field();
    const shot = (b: BattleState) => b.units.map((u) => ({ type: "shoot" as const, targetId: u.id })).find((a) => isLegal(state, b, a));
    await playUntil((b) => shot(b) !== undefined);
    shutGate();
    await send(shot(battle())!);
    await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(false));
    controller.save();
    expect(useSaves.getState().open).toBe(false);
    expect(lastMessage()).toBe(t.saves.held.battlePlays);
    // A window that would stand open already writes nothing either: the same place decides.
    await sessionController.saveSlot("slot1");
    expect(await backend.get("slot1")).toBeUndefined();
    openGate();
    await myTurn();
    controller.save();
    expect(useSaves.getState().open).toBe(true);
  }, TIMEOUT);

  it("while «Автобой» acts nothing is saved and the player is told to stop it", async () => {
    void field();
    await myTurn();
    shutGate();
    controller.battleCommand("auto");
    await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(false));
    controller.save();
    expect(useSaves.getState().open).toBe(false);
    expect(lastMessage()).toBe(t.saves.held.autoBattle);
    // Stopped, so that this battle waits for the player and does not play on into the tests after it, whose stores it shares.
    controller.battleCommand("auto");
    openGate();
  }, TIMEOUT);

  it("while a computer player moves on the map the player is told so as before", () => {
    open();
    useUI.setState({ aiTurn: { playerId: 1 } });
    controller.save();
    expect([useSaves.getState().open, lastMessage()]).toEqual([false, t.saves.busy]);
  });

  it("pressed again and again, the reason stands on the screen once, and again after it has gone", () => {
    open();
    useUI.setState({ aiTurn: { playerId: 1 } });
    for (let n = 0; n < 4; n++) controller.save();
    expect(useUI.getState().toasts.map((line) => line.text)).toEqual([t.saves.busy]);
    useUI.setState({ toasts: [] });
    controller.save();
    expect(useUI.getState().toasts.map((line) => line.text)).toEqual([t.saves.busy]);
  });

  it("a load stays out of reach in a battle, and so does the autosave", async () => {
    void field();
    await myTurn();
    controller.load();
    expect(useSaves.getState().open).toBe(false);
    expect(await backend.get("auto")).toBeUndefined();
  }, TIMEOUT);
});

describe("what is being chosen when the window opens is put down", () => {
  const hexOf = (u: BattleUnit) => ({ x: u.x, y: u.y });
  const nothingChosen = () => {
    const ui = useBattleUI.getState();
    expect([ui.passing, ui.forecast, ui.sheet, useMagicUI.getState().targeting, useMagicUI.getState().book, useUI.getState().status]).toEqual([false, null, false, null, null, ""]);
  };

  it("a spell being aimed", async () => {
    const fight = field();
    void fight;
    const hero = state.heroes.find((h) => h.defId === HOLT)!;
    Object.assign(hero, { spells: ["bless"], mana: 100 });
    hero.artifacts.equipped.spellbook = "spellbook";
    await myTurn();
    controller.battleOpenBook();
    controller.magic.selectSpell("bless");
    controller.magic.selectSpell("bless");
    expect(useMagicUI.getState().targeting).not.toBeNull();
    const before = JSON.stringify(battle());
    controller.save();
    nothingChosen();
    // The turn is still the player's, and nothing was sent.
    expect([controller.battlePlayerTurn, JSON.stringify(battle())]).toEqual([true, before]);
  }, TIMEOUT);

  it("the banner being handed over", async () => {
    void field();
    await myTurn();
    controller.battleCommand("passBanner");
    expect(useBattleUI.getState().passing).toBe(true);
    controller.save();
    nothingChosen();
  }, TIMEOUT);

  it("the forecast of a first tap: the next tap previews again and does not strike", async () => {
    void field();
    await playUntil((b) => b.units.find((u) => u.id === b.activeId)!.shots > 0);
    const foe = battle().units.find((u) => u.side === 1 && u.count > 0)!;
    const hit = { hex: hexOf(foe) };
    controller["battle"]!.onTap(hit);
    expect(useBattleUI.getState().forecast).not.toBeNull();
    controller.save();
    nothingChosen();
    controller.closeSaves();
    const before = JSON.stringify(battle());
    controller["battle"]!.onTap(hit);
    expect(useBattleUI.getState().forecast).not.toBeNull();
    expect([controller.battlePlayerTurn, JSON.stringify(battle())]).toEqual([true, before]);
  }, TIMEOUT);
});

describe("a loaded battle goes on like the one never left", () => {
  it("a field battle with relief, a banner handed over and a spell cast this round", async () => {
    void field();
    const hero = state.heroes.find((h) => h.defId === HOLT)!;
    Object.assign(hero, { spells: ["bless"], mana: 100 });
    hero.artifacts.equipped.spellbook = "spellbook";
    await myTurn();
    const other = battle().units.find((u) => u.side === 0 && u.id !== battle().sides[0].banner!.unitId && isLegal(state, battle(), { type: "passBanner", unitId: u.id }))!;
    await send({ type: "passBanner", unitId: other.id });
    await vi.waitFor(() => expect(battle().sides[0].banner!.unitId).toBe(other.id));
    await myTurn();
    await send({ type: "cast", spell: "bless", target: { x: other.x, y: other.y } });
    await vi.waitFor(() => expect(battle().sides[0].castThisRound).toBe(true));
    await myTurn();
    const { saved } = await sameAfterLoad();
    expect([saved.battle!.relief.length > 0, bannerBearer(saved.battle!, 0)?.id, saved.battle!.sides[0].castThisRound]).toEqual([true, other.id, true]);
  }, TIMEOUT);

  it("a battle whose banner has fallen", async () => {
    void field(army(["swordsman", 50], ["militia", 1]), army(["militia", 200]));
    await myTurn();
    const weak = battle().units.find((u) => u.side === 0 && u.count === 1)!;
    await send({ type: "passBanner", unitId: weak.id });
    await playUntil((b) => b.sides[0].banner!.fallen);
    const { saved } = await sameAfterLoad();
    expect(saved.battle!.sides[0].banner!.fallen).toBe(true);
  }, TIMEOUT);

  it("the tactics phase", async () => {
    const hero = mineAt({ x: 10, y: 10 }, army(["swordsman", 20], ["militia", 40]));
    hero.skills = [{ id: "tactics", level: 3 }];
    const foe = theirsAt({ x: 11, y: 10 }, army(["militia", 40]));
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await myTurn();
    const unit = battle().units.find((u) => u.side === 0)!;
    await send({ type: "tacticsMove", unitId: unit.id, to: { x: unit.x + 1, y: unit.y } });
    await vi.waitFor(() => expect(battle().units.find((u) => u.id === unit.id)!.x).toBe(unit.x));
    await myTurn();
    const { saved } = await sameAfterLoad();
    expect(saved.battle!.phase).toBe("tactics");
  }, TIMEOUT);

  it("a siege after its opening volley, with war machines, damaged walls and towers: the volley is not fired again", async () => {
    Object.assign(towns[1], { built: ["villageHall", "tavern", "fort", "citadel"], garrison: army([FASTEST, 1], ["militia", 40]) });
    const hero = mineAt({ x: towns[1].x, y: towns[1].y + 1 }, army(["swordsman", 90], ["crossbowman", 60]));
    Object.assign(hero.artifacts.equipped, { ballista: "ballista", firstAidTent: "firstAidTent" });
    hero.skills = [{ id: "ballistics", level: 3 }];
    open();
    void controller.fight(hero.id, { kind: "town", id: towns[1].id }, false);
    await playUntil((b) => b.siege!.walls.some((w) => w.hp < w.maxHp) || b.siege!.gate.hp < b.siege!.gate.maxHp);
    const { saved, end } = await sameAfterLoad();
    expect(saved.battle!.units.filter((u) => u.side === 0 && u.machine !== null).length).toBeGreaterThan(1);
    expect(saved.battle!.siege!.towers.length).toBeGreaterThan(0);
    expect(end.objects.find((o) => o.id === towns[1].id)).toMatchObject({ owner: 0 });
  }, TIMEOUT);

  it("a battle in which creatures cast their spells", async () => {
    void field(army(["archdruid", 8], ["swordsman", 40]));
    await myTurn();
    const casts = (b: BattleState) => b.units.filter((u) => u.creature === "archdruid" && u.side === 0).reduce((n, u) => n + u.castsLeft, 0);
    const before = casts(battle());
    for (let n = 0; n < 40 && casts(battle()) === before; n++) {
      await myTurn();
      const active = battle().units.find((u) => u.id === battle().activeId)!;
      const spells = CREATURES[active.creature]?.abilities.find((a) => a.id === "spellcaster")?.params?.spells as string[] | undefined;
      const cast = (spells ?? []).flatMap((spell) => battle().units.map((u) => ({ type: "creatureCast" as const, spell, target: { x: u.x, y: u.y } }))).find((a) => isLegal(state, battle(), a));
      await send(cast ?? { type: "defend" });
    }
    await myTurn();
    expect(casts(battle())).toBe(before - 1);
    await sameAfterLoad();
  }, TIMEOUT);

  it("a duel of bonded heroes: its scene is not told again", async () => {
    const hero = mineAt({ x: 10, y: 10 }, army(["swordsman", 40], ["militia", 40]));
    const foe = theirsAt({ x: 11, y: 10 }, army(["militia", 60]), THORN);
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await vi.waitFor(() => expect(shownScene()).not.toBeNull());
    // Before the scene is read the battle has begun in the core and is not on the screen yet.
    controller.save();
    expect([useSaves.getState().open, lastMessage()]).toEqual([false, t.saves.held.battlePlays]);
    controller.readBondScene();
    await myTurn();
    const { saved } = await sameAfterLoad();
    expect(saved.scenesShown).toContain("holtThorn:battle");
    expect(saved.battle!.sides[0].bonuses.some((x) => x.source.kind === "bond")).toBe(true);
  }, TIMEOUT);
});

describe("what follows a loaded battle", () => {
  it("a win: the result, experience with a level and a title, levels of stacks, the spoils and the counter of the challenge", async () => {
    const mine = army(["swordsman", 40], ["crossbowman", 40]);
    mine[0].exp = 28;
    const hero = mineAt({ x: 10, y: 10 }, mine);
    Object.assign(hero, { level: 4, exp: LEVEL_EXP[5] - 1 });
    const foe = theirsAt({ x: 11, y: 10 }, army(["militia", 90], ["archdruid", 4]));
    foe.artifacts.backpack.push("starRobe");
    // Without a tavern the computer's hero has nowhere to retreat to and fights to the end.
    towns[1].built = ["villageHall"];
    state.session.challenge = { id: "collector", dayLimit: 56, daysHeld: 0, hunts: [] };
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await playUntil((b) => b.round >= 2);
    const { saved, end, told: after } = await sameAfterLoad();
    expect([challengeProgress(saved)!.done, challengeProgress(end)!.done]).toEqual([0, 1]);
    const me = end.heroes.find((h) => h.id === hero.id)!;
    expect([me.level >= 5, me.ranks.length > 0, JSON.stringify(me.artifacts).includes("starRobe")]).toEqual([true, true, true]);
    expect(me.army.some((s) => (s.exp ?? 0) >= 30)).toBe(true);
    expect(end.captives.map((c) => c.hero.defId)).toEqual([foe.defId]);
    expect(after.find((l) => l.startsWith(`window: ${t.battle.victoryTitle}`))).toMatch(/Выросли: [^\n]+\s— отряд, ур\.\s\d/);
    expect(after).toContain(`level of ${hero.id}`);
  }, TIMEOUT);

  it("a win that reaches the goal of the challenge: the summary", async () => {
    const hero = mineAt({ x: 10, y: 10 }, army(["swordsman", 60]));
    const foe = theirsAt({ x: 11, y: 10 }, army(["militia", 60]));
    towns[1].built = ["villageHall"];
    state.session.challenge = { id: "huntRuler", dayLimit: 56, daysHeld: 0, hunts: [{ playerId: 1, heroDefId: foe.defId, daysOff: 0 }] };
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await playUntil((b) => b.round >= 2);
    const { end, told: after } = await sameAfterLoad();
    expect(end.session).toMatchObject({ phase: "over", winner: 0, outcome: { reason: "challenge" } });
    expect(after.at(-1)).toBe("screen: summary");
  }, TIMEOUT);

  it("a loss: the hero is taken captive and the window says so", async () => {
    const hero = mineAt({ x: 10, y: 10 }, army(["militia", 60]));
    mineAt({ x: towns[0].x + 2, y: towns[0].y + 3 }, army(["militia", 10]), "orderMarshalCole");
    const foe = theirsAt({ x: 11, y: 10 }, army(["archdruid", 25], ["militia", 60]));
    open();
    void controller.fight(hero.id, { kind: "hero", id: foe.id }, false);
    await playUntil((b) => b.units.some((u) => u.side === 0 && u.count < u.initialCount));
    const { end, told: after } = await sameAfterLoad();
    expect(end.captives.map((c) => [c.hero.id, c.holder])).toEqual([[hero.id, 1]]);
    expect(after.some((l) => l.startsWith(`window: ${t.battle.defeatTitle}`))).toBe(true);
  }, TIMEOUT);

  for (const kind of ["hero", "town"] as const) {
    it(`a computer's attack on the human's ${kind}: the battle goes on, then the rest of the computer's turn`, async () => {
      let foe: Hero;
      if (kind === "hero") {
        const hero = mineAt({ x: 10, y: 10 }, army(["swordsman", 40], ["militia", 60]));
        foe = theirsAt({ x: 11, y: 10 }, army(["militia", 90]));
        attacked(foe, { kind, id: hero.id });
      } else {
        Object.assign(towns[0], { built: ["villageHall", "tavern", "fort", "citadel"], garrison: army(["swordsman", 40], ["crossbowman", 40]) });
        mineAt({ x: towns[0].x + 2, y: towns[0].y + 3 }, army(["militia", 10]));
        foe = theirsAt({ x: towns[0].x, y: towns[0].y + 1 }, army(["militia", 150]));
        // The day after brings a hero back from an errand and lets a captive go: the news of the human's next turn.
        const away = mineAt({ x: 0, y: 0 }, army(["militia", 5]), "orderChaplainHale");
        state.heroes.pop();
        state.absences.push({ hero: away, owner: 0, errand: Object.keys(ERRANDS)[0], step: null, townId: towns[0].id, returnDay: state.day + 1 });
        holdHero(state, { defId: THORN, owner: 1, town: towns[0] }).escapeDay = state.day + 1;
        attacked(foe, { kind, id: towns[0].id });
      }
      await playUntil((b) => b.round >= 2);
      expect(state.currentPlayer).toBe(1);
      const { saved, end, told: after } = await sameAfterLoad();
      if (kind === "town") expect([after.some((l) => l.startsWith("captives: ")), after.some((l) => l.startsWith("returns: "))]).toEqual([true, true]);
      expect([saved.currentPlayer, saved.battle !== null]).toEqual([1, true]);
      // Players 1 and 2 have ended their turns, a new day has begun and it is the human's.
      expect([end.currentPlayer, end.day, end.battle]).toEqual([0, saved.day + 1, null]);
      expect(controller.runFailures).toBe(0);
    }, TIMEOUT);
  }
});
