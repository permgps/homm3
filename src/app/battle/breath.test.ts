// The breath along a line on the battle screen: aimed by the mouse and by a finger, with the own stacks on the line named,
// written into the log, shown in the cards. Oracle: docs/mechanics/line-breath.md. Expected numbers are literals: ten of
// the test breather deal 200–400, three quarters of it on the line, a quarter of the mean burns on the ground.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CREATURES, createWorld, dispatch, newGame, type BattleAction, type BattleState, type CreatureDef, type GameEvent, type Hex, type World } from "../../game";
import type { AimView } from "../../render/battle/battleAim";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { useUI } from "../store";
import { battleUI, useBattleUI } from "./battleUI";
import { fireInfo, withFire } from "./fire";
import { forecastRows, ownNames } from "./forecast";
import { BattleSession } from "./session";
import { unitCardModel } from "./unitInfo";

const creatureTable = CREATURES as Record<string, CreatureDef>;
const breather = (element: string): Partial<CreatureDef> => ({ abilities: [{ id: "lineBreath", params: { element, length: 3, percent: 75, uses: 2 } }] });
const TESTS: Record<string, Partial<CreatureDef>> = {
  tFire: breather("fire"),
  tIce: breather("ice"),
  tAcid: breather("acid"),
  tPlain: {},
  tFireproof: { abilities: [{ id: "spellImmunity", params: { schools: ["fire"] } }] },
};
beforeEach(() => {
  for (const [id, stats] of Object.entries(TESTS)) creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 40, hp: 100_000, speed: 6, shots: 0, size: 1, abilities: [], ...stats };
});
afterEach(() => {
  for (const id of Object.keys(TESTS)) delete creatureTable[id];
  useUI.setState({ inputMode: "mouse" });
  battleUI.reset();
});

interface Call {
  name: string;
  args: unknown[];
}

/** A scene that records every call; animations end at once and no hex is a hero's strip. */
function recordingScene(calls: Call[]): BattleScene {
  return new Proxy({} as BattleScene, {
    get: (_target, name) => {
      if (typeof name !== "string" || name === "then") return undefined;
      return (...args: unknown[]) => {
        calls.push({ name, args });
        return name === "heroSide" ? null : Promise.resolve();
      };
    },
    set: () => true,
  });
}

type Stand = [side: 0 | 1, creature: string, x: number, y: number];

/** A field battle of ten of each, on plain ground without a banner; the first stack acts, as the human's. */
function battle(...stands: Stand[]): { world: World; b: BattleState } {
  const world = createWorld(newGame({ size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, seed: 5, cheats: true }));
  const { state } = world;
  const hero = state.heroes.find((h) => h.owner === state.players.find((p) => p.isHuman)!.id)!;
  hero.army = [{ creature: "tPlain", count: 10 }];
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  const monster = state.objects.find((o) => o.kind === "monster")!;
  const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
  if (!start.ok) throw new Error(String(start.reason));
  const b = state.battle!;
  const sample = b.units.find((u) => u.side === 0)!;
  b.obstacles = [];
  b.terrain = "grass";
  b.units = stands.map(([side, creature, x, y], i) => ({ ...structuredClone(sample), id: i + 1, side, facing: side === 0 ? 1 : -1, creature, x, y, count: 10, initialCount: 10, hp: 100_000, effects: [] })) as typeof b.units;
  b.sides[0].bonuses = b.sides[1].bonuses = [];
  b.sides[0].banner = b.sides[1].banner = null;
  b.activeId = 1;
  b.queue = b.units.slice(1).map((u) => u.id);
  b.waitQueue = [];
  return { world, b };
}

/** The battle on the player's turn, with the recorded scene calls, the actions sent and their events. */
async function play(world: World, b: BattleState) {
  useUI.setState({ game: world.state });
  audio.muted = true;
  const calls: Call[] = [];
  const sent: BattleAction[] = [];
  const events: GameEvent[] = [];
  const s = new BattleSession(b, recordingScene(calls), {
    act: (action) => {
      sent.push(action);
      const r = dispatch(world, { type: "battleAction", action });
      if (!r.ok) throw new Error(`refused ${JSON.stringify(action)}: ${String(r.reason)}`);
      events.push(...r.events);
      return r.events;
    },
    setCursor: () => {},
    changed: () => {},
    pace: () => 1000, tactic: () => "guard" as const,
  });
  void s.run([]);
  await until(() => s.playerTurn);
  return { s, calls, sent, events };
}

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 1000 && !done(); i++) await new Promise((r) => setTimeout(r, 1));
  expect(done()).toBe(true);
}

/** The arguments of the last call of a scene method. */
const last = (calls: Call[], name: string) => calls.filter((c) => c.name === name).at(-1)?.args;

const point = (hex: Hex) => ({ hex, byPointer: [], reach: 0.4 });
const PLACES: Stand[] = [[0, "tFire", 5, 5], [1, "tPlain", 6, 5], [0, "tPlain", 7, 5], [1, "tFireproof", 8, 5], [1, "tPlain", 4, 3]];

describe("aiming a breath", () => {
  it("the mouse: the line follows the pointer over any hex, the damage stands over every stack, a click breathes", async () => {
    const { world, b } = battle(...PLACES);
    const { s, calls, sent } = await play(world, b);
    const view = () => last(calls, "showAim")?.[0] as AimView | null;
    s.chooseType("lineBreath");
    s.onHover(point({ x: 11, y: 5 }));
    expect(view()?.line).toMatchObject({ open: true, marks: [], hexes: [{ x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }] });
    expect(view()?.line?.labels).toEqual([{ unitId: 2, own: false, text: "150–300" }, { unitId: 3, own: true, text: "150–300" }, { unitId: 4, own: false, text: "Не берёт" }]);
    expect(view()?.hits).toEqual([{ unitId: 3, own: true }, { unitId: 4, own: false }]);
    expect(useUI.getState().status).toBe("Выдохнуть вдоль линии · осталось: 2 · заденет своих: tPlain");
    // To the left there is nobody: the line is shown closed, a click does nothing, not even a move.
    s.onHover(point({ x: 2, y: 5 }));
    expect([view()?.line?.open, view()?.line?.hexes.length, useUI.getState().status]).toEqual([false, 3, "На этой линии нет врага"]);
    s.onClick(point({ x: 2, y: 5 }), 0);
    expect(sent).toEqual([]);
    s.onHover(point({ x: 9, y: 5 }));
    s.onClick(point({ x: 9, y: 5 }), 0);
    await until(() => sent.length > 0);
    expect(sent[0]).toEqual({ type: "breathe", direction: 0 });
  });

  it("a finger: markers after the type, a marker chooses, an enemy chooses and then confirms, «Отмена» gives the markers back", async () => {
    useUI.setState({ inputMode: "touch" });
    const { world, b } = battle(...PLACES);
    const { s, calls, sent } = await play(world, b);
    const line = () => (last(calls, "showAim")?.[0] as AimView | null)?.line;
    expect(line()).toBeUndefined();
    s.chooseType("lineBreath");
    expect(line()!.marks.map((m) => [m.direction, m.open, m.chosen, m.edge])).toEqual([[0, true, false, true], [1, false, false, false], [2, true, false, false], [3, false, false, false], [4, false, false, false], [5, false, false, false]]);
    expect(useBattleUI.getState().aim).toMatchObject({ aimed: false, touch: false });
    // The marker up and to the left stands on (5, 4).
    s.onTap(point({ x: 5, y: 4 }));
    s.onTap(point({ x: 5, y: 4 }));
    expect([line()!.marks.find((m) => m.chosen)?.direction, sent]).toEqual([2, []]);
    expect(useBattleUI.getState().aim).toMatchObject({ aimed: true, touch: true });
    // A closed one says why; the choice stays.
    s.onTap(point({ x: 4, y: 5 }));
    expect([useUI.getState().status, line()!.marks.find((m) => m.chosen)?.direction]).toEqual(["На этой линии нет врага", 2]);
    s.aimCommand("cancel");
    expect([line()!.marks.length, line()!.hexes.length, useBattleUI.getState().aim?.aimed]).toEqual([6, 0, false]);
    s.onTap(point({ x: 6, y: 5 }));
    expect([line()!.marks.find((m) => m.chosen)?.direction, sent]).toEqual([0, []]);
    s.onTap(point({ x: 6, y: 5 }));
    await until(() => sent.length > 0);
    expect(sent[0]).toEqual({ type: "breathe", direction: 0 });
  });

  it("the forecast names every stack, the own ones as such, in full and in short", async () => {
    const { world, b } = battle([0, "tAcid", 5, 5], [0, "tPlain", 6, 5], [1, "tPlain", 7, 5], [0, "tIce", 8, 5]);
    const { s } = await play(world, b);
    s.chooseType("lineBreath");
    s.onHover(point({ x: 6, y: 5 }));
    const forecast = useBattleUI.getState().forecast!;
    expect(ownNames(forecast)).toBe("tPlain, tIce");
    expect(forecastRows(forecast).map((r) => `${r.kind}: ${r.text}`)).toEqual([
      "blow: Дыхание: tPlain — урон 150–300, погибнет 0",
      "own: Заденет своих: tPlain — урон 150–300, погибнет 0",
      "own: Заденет своих: tIce — урон 150–300, погибнет 0",
    ]);
    expect(forecastRows(forecast, true).at(-1)?.text).toBe("Заденет своих: tPlain, tIce — урон 300–600, погибнет 0");
  });
});

describe("what a breath leaves for the player to read", () => {
  it("the log names the breather, the element, the targets, the damage and what stays; the fire has a hint, a window and a line in the card", async () => {
    const { world, b } = battle(...PLACES);
    const { s, calls, sent, events } = await play(world, b);
    s.chooseType("lineBreath");
    s.onHover(point({ x: 6, y: 5 }));
    s.onClick(point({ x: 6, y: 5 }), 0);
    await until(() => sent.length > 0 && s.playerTurn);
    expect(last(calls, "animateBreath")).toEqual([1, "fire", [{ x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }], { release: expect.any(Function) }]);
    const damages = events.flatMap((e) => (e.type === "breathHit" ? [e.damage] : []));
    const log = s.log.map((l) => l.text).join("\n");
    expect(log).toContain("tFire");
    expect(log).toContain("огонь");
    for (const damage of damages.slice(0, 2)) expect(log).toContain(`урон ${damage}`);
    expect(fireInfo(b, { x: 7, y: 5 })).toMatchObject({ damage: 75, until: "Гаснет, когда начнётся следующий ход отряда «tFire»." });
    expect(withFire(b, { x: 7, y: 5 }, "Переместиться сюда")).toBe("Переместиться сюда · Горящая клетка: урон 75");
    expect([fireInfo(b, { x: 5, y: 5 }), withFire(b, { x: 5, y: 5 }, "")]).toEqual([null, ""]);
    expect(unitCardModel(world.state, b, b.units[2]).fire).toBe("Стоит в огне: в конце хода урон 75");
    expect(unitCardModel(world.state, b, b.units[0]).stats.at(-1)).toEqual({ label: "Дыхание", value: "огонь, 3 клетки · 1 / 2", wide: true });
    b.units[3].x = 8;
    b.units[3].y = 5;
    expect(unitCardModel(world.state, b, b.units[3]).fire).toBe("Стоит в огне: он этому отряду не страшен");
  });

  it("acid and cold are rows of the card with their end", () => {
    const { world, b } = battle([0, "tAcid", 5, 5], [1, "tPlain", 6, 5]);
    b.units[1].effects = [
      { type: "defense", value: -3, mode: "add", source: { kind: "breath", id: "acid" }, duration: { kind: "rounds", rounds: 2 } },
      { type: "speed", value: -25, mode: "percent", source: { kind: "breath", id: "ice" }, duration: { kind: "untilOwnTurnEnd" } },
    ];
    expect(unitCardModel(world.state, b, b.units[1]).effects).toEqual([
      { spell: null, name: "Кислота: защита −3", rounds: 2 },
      { spell: null, name: "Холод: скорость −25%", rounds: null, until: "до конца его хода" },
    ]);
  });
});
