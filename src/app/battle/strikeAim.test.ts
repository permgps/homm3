// How long the chosen type of a strike lives: until the stack's own action or the end of its turn, whoever plays that
// action. Oracle: docs/mechanics/battle-interface.md#aiming-a-strike, «Type». A shooter that may both shoot and strike
// chooses «Ближний бой»; on any later turn of its the pressed type must be the shot again.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CREATURES, activeUnit, createWorld, dispatch, newGame, type BattleAction, type BattleState, type BattleUnit, type CreatureDef, type GameEvent, type World } from "../../game";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { useUI } from "../store";
import { battleUI, useBattleUI } from "./battleUI";
import { BattleSession } from "./session";
import { StrikeAim } from "./strikeAim";

const table = CREATURES as Record<string, CreatureDef>;
/** tShooter shoots and strikes; tRooted never leaves its hex, so it is in reach and never beside the shooter. */
const TESTS: Record<string, Partial<CreatureDef>> = { tShooter: { shots: 50, speed: 6, abilities: [{ id: "shooter" }] }, tRooted: { speed: 0, aiValue: 5000 }, tWalker: { speed: 5 } };
beforeEach(() => {
  for (const [id, stats] of Object.entries(TESTS)) table[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 1, maxDamage: 1, hp: 1000, shots: 0, size: 1, abilities: [], ...stats };
});
afterEach(() => {
  for (const id of Object.keys(TESTS)) delete table[id];
  battleUI.reset();
});

type Stand = [side: 0 | 1, creature: string, x: number, y: number];
const ALONE: Stand[] = [[0, "tShooter", 3, 5], [1, "tRooted", 6, 5]];

/** A field battle where the first stack, the human's, acts; its hero knows the spells. */
function battle(stands: Stand[], spells: string[] = []): { world: World; b: BattleState } {
  const world = createWorld(newGame({ size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, seed: 5, cheats: true }));
  const { state } = world;
  const hero = state.heroes.find((h) => h.owner === state.players.find((p) => p.isHuman)!.id)!;
  Object.assign(hero, { army: [{ creature: "tWalker", count: 10 }], skills: [], effects: [], spells, mana: 200, primary: { attack: 0, defense: 0, power: 50, knowledge: 20 }, artifacts: { equipped: { spellbook: "spellBook" }, locked: [], backpack: [] } });
  const monster = state.objects.find((o) => o.kind === "monster")!;
  const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
  if (!start.ok) throw new Error(String(start.reason));
  const b = state.battle!;
  const sample = b.units.find((u) => u.side === 0)!;
  Object.assign(b, { obstacles: [], relief: [], terrain: "grass", phase: "fight", activeId: 1, waitQueue: [] });
  b.units = stands.map(([side, creature, x, y], i) => ({ ...structuredClone(sample), id: i + 1, side, facing: side === 0 ? 1 : -1, creature, x, y, count: 10, initialCount: 10, hp: 1000, shots: table[creature].shots, goodMoraleUsed: true, effects: [] })) as BattleUnit[];
  b.queue = b.units.slice(1).map((u) => u.id);
  b.sides.forEach((s) => Object.assign(s, { bonuses: [], banner: null }));
  return { world, b };
}

const scene = () => new Proxy({} as BattleScene, { get: (_t, name) => (name === "then" ? undefined : name === "heroSide" ? () => null : () => Promise.resolve()), set: () => true });

/** The battle played through real commands, waiting for the player. `onAct` sees every action after its events. */
async function play({ world, b }: { world: World; b: BattleState }, onAct: (s: BattleSession, action: BattleAction, by: number) => void = () => {}) {
  useUI.setState({ game: world.state });
  audio.muted = true;
  const events: GameEvent[] = [];
  const s: BattleSession = new BattleSession(b, scene(), {
    act: (action) => {
      const by = b.activeId;
      const r = dispatch(world, { type: "battleAction", action });
      if (!r.ok) throw new Error(`refused ${JSON.stringify(action)}: ${String(r.reason)}`);
      events.push(...r.events);
      onAct(s, action, by);
      return r.events;
    },
    setCursor: () => {},
    changed: () => {},
    pace: () => 1000,
    tactic: () => "rush" as const,
  });
  void s.run([]);
  await turnOf(s, b, 1);
  return { s, events };
}

/** The player's turn with the stack to act; other stacks of theirs defend. */
async function turnOf(s: BattleSession, b: BattleState, id: number): Promise<void> {
  for (let i = 0; i < 3000; i++) {
    await new Promise((r) => setTimeout(r, 1));
    if (!s.playerTurn) continue;
    if (activeUnit(b).id === id) return;
    s.command("defend");
  }
  throw new Error(`no turn of ${id}`);
}

const pressed = () => useBattleUI.getState().aim?.type;
/** Both types are allowed: a kept «Ближний бой» would be seen. */
const bothOpen = () => useBattleUI.getState().aim?.options.map((o) => [o.type, o.refusal]);
const OPEN = [["melee", null], ["shoot", null]];
const melee = (s: BattleSession) => {
  s.chooseType("melee");
  expect([pressed(), bothOpen()]).toEqual(["melee", OPEN]);
};
const shotAgain = () => expect([pressed(), bothOpen()]).toEqual(["shoot", OPEN]);

describe("the chosen type and the turn of its stack", () => {
  it("the aim alone: a spell keeps the type for the same turn, the action after it and the next turn do not", () => {
    const { world, b } = battle(ALONE);
    const aim = new StrikeAim(b, () => world.state, () => {});
    const unit = b.units[0];
    aim.begin(unit);
    aim.chooseType("melee");
    aim.end({ type: "cast", spell: "magicArrow", target: { x: 6, y: 5 } });
    expect(useBattleUI.getState().aim).toBeNull();
    aim.begin(unit);
    expect(pressed()).toBe("melee");
    // The spell again; then the stack's own action is played by auto-battle, without a begin of its own.
    aim.end({ type: "cast", spell: "magicArrow", target: { x: 6, y: 5 } });
    aim.end({ type: "shoot", targetId: 2 });
    aim.newTurn();
    aim.begin(unit);
    expect(pressed()).toBe("shoot");
    aim.close();
  });

  it("auto-battle that begins with a spell of the hero, switched off after the stack's own action", async () => {
    const f = battle(ALONE, ["magicArrow"]);
    const acts: string[] = [];
    const { s } = await play(f, (session, action, by) => {
      if (by !== 1) return;
      acts.push(action.type);
      if (action.type !== "cast" && session.auto) session.command("auto");
    });
    melee(s);
    s.command("auto");
    await turnOf(s, f.b, 1);
    expect(acts).toEqual(["cast", "shoot"]);
    shotAgain();
  });

  it("auto-battle switched off before the stack's own action: the turn goes on, and so does the type", async () => {
    const f = battle(ALONE, ["magicArrow"]);
    const acts: string[] = [];
    const { s } = await play(f, (session, action, by) => {
      if (by === 1) acts.push(action.type);
      if (action.type === "cast") session.command("auto");
    });
    melee(s);
    s.command("auto");
    await turnOf(s, f.b, 1);
    expect(acts).toEqual(["cast"]);
    expect(pressed()).toBe("melee");
  });

  it("auto-battle that begins with the stack's own action", async () => {
    const f = battle(ALONE);
    const { s } = await play(f, (session, _action, by) => by === 1 && session.auto && session.command("auto"));
    melee(s);
    s.command("auto");
    await turnOf(s, f.b, 1);
    shotAgain();
  });

  it("a spell cast by hand keeps it for the action; after the action it is gone", async () => {
    const f = battle(ALONE, ["magicArrow"]);
    const { s } = await play(f);
    melee(s);
    expect(s.submit({ type: "cast", spell: "magicArrow", target: { x: 6, y: 5 } })).toBe(true);
    await turnOf(s, f.b, 1);
    expect(pressed()).toBe("melee");
    s.command("defend");
    await turnOf(s, f.b, 1);
    shotAgain();
  });

  it("a spell of the hero that takes the turn away from the stack", async () => {
    // Berserk on the own shooter: it loses this turn and attacks the nearest by itself on the next one; then it is free.
    const f = battle(ALONE, ["berserk"]);
    const { s, events } = await play(f);
    melee(s);
    expect(s.submit({ type: "cast", spell: "berserk", target: { x: 3, y: 5 } })).toBe(true);
    await turnOf(s, f.b, 1);
    expect(events.filter((e) => e.type === "turnStarted").length).toBeGreaterThan(1);
    shotAgain();
  });

  it("waiting and defending", async () => {
    for (const kind of ["wait", "defend"] as const) {
      const f = battle(ALONE);
      const { s } = await play(f);
      const round = f.b.round;
      melee(s);
      s.command(kind);
      await turnOf(s, f.b, 1);
      expect(f.b.round, kind).toBe(kind === "wait" ? round : round + 1);
      shotAgain();
    }
  });

  it("turns lost to blindness", async () => {
    const f = battle(ALONE);
    const { s } = await play(f, (_s, action, by) => {
      if (by !== 1 || action.type !== "defend") return;
      f.b.units[0].effects = [{ type: "control", subtype: "blind", value: 0, mode: "add", source: { kind: "spell", id: "blind" }, duration: { kind: "rounds", rounds: 2 } }];
    });
    const round = f.b.round;
    melee(s);
    s.command("defend");
    await turnOf(s, f.b, 1);
    expect(f.b.round).toBeGreaterThan(round + 1);
    shotAgain();
  });

  it("the second turn of good morale", async () => {
    const step: BattleAction = { type: "move", to: { x: 3, y: 6 } };
    const cheered = (seed: number) => {
      const f = battle(ALONE);
      Object.assign(f.b.units[0], { goodMoraleUsed: false, effects: [{ type: "morale", value: 3, mode: "add", source: { kind: "spell", id: "mirth" }, duration: { kind: "rounds", rounds: 9 } }] });
      f.b.rngState = seed * 7919;
      return f;
    };
    // The first seed whose roll after the step gives the turn.
    const seed = Array.from({ length: 400 }, (_, i) => i + 1).find((n) => {
      const tried = dispatch(cheered(n).world, { type: "battleAction", action: step });
      return tried.ok && tried.events.some((e) => e.type === "moraleTriggered" && e.good);
    });
    expect(seed).toBeDefined();
    const f = cheered(seed!);
    const { s, events } = await play(f);
    const round = f.b.round;
    melee(s);
    s.onClick({ hex: { x: 3, y: 6 }, reach: 0.4 }, 0);
    await new Promise((r) => setTimeout(r, 5));
    await turnOf(s, f.b, 1);
    expect([events.some((e) => e.type === "moraleTriggered" && e.good), f.b.round]).toEqual([true, round]);
    shotAgain();
  });

  it("a battle loaded in the middle of the turn, and a new battle with the same unit ids", async () => {
    const f = battle(ALONE);
    const { s } = await play(f);
    melee(s);
    const loaded = createWorld(JSON.parse(JSON.stringify(f.world.state)));
    await play({ world: loaded, b: loaded.state.battle! });
    shotAgain();
    melee((await play(battle(ALONE))).s);
    await play(battle(ALONE));
    shotAgain();
  });
});
