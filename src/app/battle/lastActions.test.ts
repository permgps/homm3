// The end of a battle is always shown: whatever happens in the last action, each of its events is told with the right
// names and numbers, the figures do what the events say, and the window of the result opens. The rules take summoned
// stacks and copies off the field before that action is shown, so every ending is played with such a stack in it, through
// the real controller, commands, session, handlers and scene.
// Oracle: docs/mechanics/visual-study.md#the-end-of-a-battle.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, type BattleAction, type BattleEvent, type BattleState, type BattleUnit, type GameEvent, type Side } from "../../game";
import { creatureName, t } from "../../i18n";
import type { BattleScene } from "../../render/BattleScene";
import type { AtlasArt } from "../../render/figureLoader";
import type { MapRenderer } from "../../render/MapRenderer";
import { TICK, atlas, field, sceneOf, settle } from "../../render/battle/testField";
import { EVENT_STACKS, type StackRow } from "./eventStacks";
import { LAST_ACTIONS, lastAction, linesOf, nameOfLast, unseen, type Shown } from "./lastActions";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));
/** Where the effects of the spells were shown. They run by the shared ticker, which does not start without a browser. */
const effects = vi.hoisted((): { x: number; y: number }[] => []);
vi.mock("../../render/effects/spellEffects", async (original) => ({ ...(await original<object>()), playSpellEffect: async (_layer: unknown, _effect: unknown, points: { x: number; y: number }[]) => void effects.push(...points), playRunning: async () => {} }));

const { GameController } = await import("../controller");
const { BATTLE_HANDLERS } = await import("../presenters/battle");
const { useUI } = await import("../store");
const { BattleSession } = await import("./session");

const art = new Map<string, AtlasArt>();
const load = async (name: string) => art.get(name) ?? art.set(name, atlas(name.split("/")[1] ?? name, {})).get(name)!;

interface Inner {
  views: Map<number, { root: { x: number; y: number }; figure: { action: string | null } }>;
  fxLayer: { children: { text?: string }[] };
  fallen: { spotOf(id: number): object | undefined };
}
const watch = (scene: BattleScene, shown: Shown) => {
  const { views, fxLayer } = scene as unknown as Inner;
  for (const [id, v] of views) if (v.figure.action) (shown.moves.get(id) ?? shown.moves.set(id, new Set()).get(id)!).add(v.figure.action);
  for (const c of fxLayer.children) if (c.text !== undefined) shown.texts.add(c.text);
};
const blank = (own: Record<string, unknown> = {}): object =>
  new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });

let errors: unknown[] = [];
let ticking: ReturnType<typeof setInterval> | undefined;
const node = (globalThis as unknown as { process: Record<"on" | "off", (name: string, listener: (e: unknown) => void) => void> }).process;
/** Nothing may be told as an error, by the page or by a promise nobody waits for. */
const failed = (e: unknown) => void errors.push(String((e as Error)?.message ?? e));
beforeEach(() => {
  errors = [];
  effects.length = 0;
  vi.spyOn(console, "error").mockImplementation((...args) => args.forEach(failed));
  node.on("unhandledRejection", failed);
  useUI.setState((s) => ({ screen: "menu", game: null, battle: null, battleAuto: false, dialog: null, toasts: [], settings: { ...s.settings, battlePace: "fast" } }));
});
afterEach(() => {
  clearInterval(ticking);
  node.off("unhandledRejection", failed);
  vi.restoreAllMocks();
});

/** Plays the battle in progress in the state to its result. `order`: what is ordered instead of the computer's choice. */
async function toResult(state: ReturnType<typeof lastAction>["state"], order: BattleAction, byPlayer: boolean, auto = false) {
  const controller = new GameController();
  const b = state.battle!;
  const creatures = new Map(b.units.map((u) => [u.id, u.creature]));
  // A beaten hero leaves the state with the last action.
  const heroes = b.sides.map((s) => state.heroes.find((h) => h.id === s.heroId)!.name);
  const shown: Shown = { moves: new Map(), texts: new Set() };
  let scene: BattleScene | null = null;
  controller.setWorld(createWorld(state));
  controller.attach(blank({
    enterBattle: (battle: BattleState) => {
      const s = (scene = sceneOf(battle, load).scene);
      ticking = setInterval(() => {
        s.tick(TICK);
        watch(s, shown);
      }, 0);
      return s;
    },
  }) as MapRenderer);
  useUI.setState({ screen: "game" });
  const done = controller.playBattle();
  await vi.waitFor(() => expect(controller["battle"]).not.toBeNull());
  const session = controller["battle"]!;
  let events: BattleEvent[] = [];
  let before = 0;
  const { act } = session["hooks"];
  session["hooks"].act = (action) => {
    before = session.log.length;
    const all = act(byPlayer ? action : order);
    events = (all ?? []).filter((e): e is BattleEvent => e.type in BATTLE_HANDLERS);
    return all;
  };
  if (byPlayer) {
    await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 5000 });
    if (auto) session.command("auto");
    else session["pending"]!(order);
  }
  // A battle that has stopped on an error gets a moment more, then it is taken as it is.
  for (let i = 0, late = 0; i < 1500 && late < 60 && !useUI.getState().dialog; i++, late += errors.length ? 1 : 0) await new Promise((r) => setTimeout(r, 4));
  const opened = useUI.getState().dialog !== null;
  // The movement of the last event has begun with the window.
  if (opened) await new Promise((r) => setTimeout(r, 30));
  const heroOf = (side: Side) => heroes[side];
  return { controller, session, scene: scene! as BattleScene, b, done, opened, title: useUI.getState().dialog?.title ?? null, events, lines: session.log.slice(before).map((l) => l.text), said: linesOf(events, (id) => creatures.get(id)!, heroOf), shown };
}

/** The result as it has to be: in one object, so that a failure shows all of it. */
async function check(play: Awaited<ReturnType<typeof toResult>>, winner: "player" | "computer") {
  const { controller, session, events, lines, said, shown, opened, title, done } = play;
  expect({ errors, opened, title, lines }).toEqual({ errors: [], opened: true, title: winner === "player" ? t.battle.victoryTitle : t.battle.defeatTitle, lines: said });
  expect(session.log.filter((l) => l.text.includes("#"))).toEqual([]);
  expect(unseen(events, shown)).toEqual([]);
  controller.closeDialog(useUI.getState().dialog!.buttons[0]);
  await vi.waitFor(() => expect(useUI.getState().battle).toBeNull(), { timeout: 5000 });
  expect(errors).toEqual([]);
  void done;
}

describe("the last action is shown to its end and the result opens", () => {
  for (const cell of LAST_ACTIONS)
    it(nameOfLast(cell), async () => {
      const { state, action, dropped } = lastAction(cell);
      const play = await toResult(state, action, cell.by === "player");
      expect(play.b.units.some((u) => u.id === dropped)).toBe(false);
      expect(play.events.at(-1)?.type).toBe("battleEnded");
      expect(JSON.stringify(play.events)).toMatch(new RegExp(`:${dropped}[,}]|\\[${dropped}\\]`));
      await check(play, cell.winner);
    });

  for (const ending of ["a summoned stack strikes", "a summoned stack falls", "a copy falls"] as const)
    it(`auto-battle: ${ending}`, async () => {
      const { state, action, dropped } = lastAction({ ending, winner: "player", by: "player" });
      // Without a spell to cast it strikes.
      for (const hero of state.heroes) hero.mana = 0;
      const play = await toResult(state, action, true, true);
      expect(play.events).toContainEqual(expect.objectContaining({ type: "strike", [ending === "a summoned stack strikes" ? "attackerId" : "targetId"]: dropped }));
      await check(play, "player");
    });
});

describe("a fault in the showing of one event", () => {
  it("is told in the console, the other events are shown and the result opens", async () => {
    const { state, action } = lastAction({ ending: "a summoned stack falls", winner: "player", by: "player" });
    vi.spyOn(BATTLE_HANDLERS, "strike").mockImplementation(() => {
      throw new Error("made up");
    });
    const { opened, title, said, lines } = await toResult(state, action, true);
    expect({ errors, opened, title, lines }).toEqual({ errors: ["made up"], opened: true, title: t.battle.victoryTitle, lines: said.slice(1) });
  });
});

describe("every event that names a stack the end takes off the field", () => {
  const GONE = 2;
  /** Plays the events as the last action of a battle; `drop`: the rules take stack 2 off the field first. */
  async function last(events: BattleEvent[], drop: boolean, set: (u: BattleUnit, b: BattleState) => void) {
    const f = await field(4, load, (b) => {
      const [bow, serpent, foe] = b.units;
      Object.assign(serpent, { creature: "airSpirit", size: 1, summoned: true, count: 5, x: 5, y: 8 });
      Object.assign(foe, { creature: "sentinel" });
      Object.assign(b, { phase: "fight", activeId: bow.id, queue: [GONE, foe.id], waitQueue: [] });
    });
    f.state.battle = f.b;
    useUI.setState({ game: f.state });
    const shown: Shown = { moves: new Map(), texts: new Set() };
    const session = new BattleSession(f.b, f.scene, {
      act: () => {
        set(f.b.units.find((u) => u.id === GONE)!, f.b);
        if (drop) f.b.units = f.b.units.filter((u) => !u.summoned);
        f.b.winner = 0;
        return events as GameEvent[];
      },
      setCursor: () => {}, changed: () => {}, pace: () => 4, tactic: () => "guard",
    });
    session.auto = true;
    let over = false;
    void session.run([]).then(() => (over = true), failed);
    for (let i = 0; i < 700 && !over && errors.length === 0; i++) {
      await new Promise((r) => setTimeout(r, i < 40 ? 1 : 0));
      f.scene.tick(TICK);
      watch(f.scene, shown);
    }
    await settle();
    const { views, fallen } = f.scene as unknown as Inner;
    const v = views.get(GONE);
    const seen = {
      over,
      errors: [...errors],
      log: session.log.map((l) => l.text),
      moves: Object.fromEntries([...shown.moves].map(([id, m]) => [id, [...m].sort()])),
      texts: [...shown.texts].sort(),
      stands: v !== undefined,
      place: v ? [v.root.x, v.root.y] : null,
      lies: fallen.spotOf(GONE) !== undefined,
    };
    f.scene.destroy();
    return { ...seen, effects: effects.splice(0) };
  }

  const rows = Object.entries(EVENT_STACKS).flatMap(([type, fields]) => Object.entries(fields as Record<string, StackRow<never>>).map(([name, row]) => ({ type, name, row })));
  for (const { type, name, row } of rows)
    for (const fell of [false, true])
      it(`${type}, ${name}: ${fell ? "fallen in that action and named again" : "alive"}, it is shown and told as if it were still there`, async () => {
        const event = row.event(GONE, 3) as BattleEvent;
        const dies = fell || type === "unitDied";
        const events: BattleEvent[] = [...(fell ? [{ type: "unitDied" as const, unitId: GONE }] : []), event];
        const set = (u: BattleUnit) => void (dies && (u.count = 0));
        const there = await last(events, false, set);
        expect([there.over, there.errors]).toEqual([true, []]);
        const seen = await last(events, true, set);
        expect(seen.log.filter((l) => l.includes("#"))).toEqual([]);
        expect(seen).toEqual(there);
        if (dies) expect(seen.stands).toBe(row.fallen === "rises" && fell);
      });

  it("a stack that came in that very action is shown and named too", async () => {
    const events: BattleEvent[] = [
      { type: "unitSummoned", unitId: 77 },
      { type: "strike", attackerId: 77, targetId: 3, damage: 5, killed: 1, ranged: false, retaliation: false, surround: 0 },
    ];
    const seen = await last(events, true, (u, b) => void b.units.push({ ...structuredClone(u), id: 77, creature: "earthSpirit", x: 8, y: 8 }));
    expect([seen.over, seen.errors, seen.moves[77]?.includes("attack")]).toEqual([true, [], true]);
    expect(seen.log.slice(-2)).toEqual([t.battle.log.unitSummoned(creatureName("earthSpirit"), 5), t.battle.strike(creatureName("earthSpirit"), "attack", creatureName("sentinel"), 5, 1, 0)]);
  });
});
