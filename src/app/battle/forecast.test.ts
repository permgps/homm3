// The forecast of an aimed strike: its numbers are the core's for the hex the strike is made from, each named cause
// has a line of its own, the helping stacks are outlined while the strike is aimed, a second touch strikes and the
// log names the percent. Oracle: docs/mechanics/surround.md. Expected numbers are literals: the test creature's
// stack of 10 deals 200–400 without a bonus.
import { afterEach, describe, expect, it } from "vitest";
import {
  CREATURES,
  FACTIONS,
  activeUnit,
  createWorld,
  damageRange,
  dispatch,
  newGame,
  strikeTerms,
  type BattleAction,
  type BattleEvent,
  type BattleState,
  type CreatureDef,
  type GameEvent,
  type Hex,
  type World,
} from "../../game";
import { t } from "../../i18n";
import type { AimView } from "../../render/battle/battleAim";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { useUI } from "../store";
import { battleUI, useBattleUI } from "./battleUI";
import { forecastLines, forecastRows, strikeForecast, type StrikeForecast } from "./forecast";
import { BattleSession } from "./session";

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
});

/** A test creature: attack 10, defense 10, damage 20–40, health 100000, speed 6, one hex; overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 40, hp: 100_000, speed: 6, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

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

interface Stand {
  creature: string;
  count: number;
  x: number;
  y: number;
}

/** A field battle of the human hero's stacks (side 0, the first one acting) against one neutral stack, in these places. */
function battle(own: Stand[], foe: Stand): { world: World; b: BattleState } {
  const [first, second] = Object.keys(FACTIONS);
  const world = createWorld(
    newGame({
      size: "S",
      players: [
        { color: "blue", faction: first, isHuman: true },
        { color: "red", faction: second ?? first, isHuman: false },
      ],
      difficulty: 1,
      seed: 5,
      cheats: true,
    }),
  );
  const { state } = world;
  const hero = state.heroes.find((h) => h.owner === state.players.find((p) => p.isHuman)!.id)!;
  hero.army = own.map(({ creature: c, count }) => ({ creature: c, count }));
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.skills = [];
  hero.effects = [];
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  const monster = state.objects.find((o) => o.kind === "monster")!;
  if (monster.kind !== "monster") throw new Error("no monster");
  Object.assign(monster, { creature: foe.creature, count: 1 });
  const start = dispatch(world, { type: "startBattle", heroId: hero.id, target: { kind: "monster", id: monster.id } });
  if (!start.ok) throw new Error(String(start.reason));
  const b = state.battle!;
  // Hand-made places, no obstacles, no hero's bonus and no banner: only what a test puts there counts.
  b.obstacles = [];
  b.terrain = "grass";
  b.units = [...b.units.filter((u) => u.side === 0), ...b.units.filter((u) => u.side === 1)];
  b.units.forEach((u, i) => {
    const place = u.side === 0 ? own[i] : foe;
    Object.assign(u, { x: place.x, y: place.y, count: place.count, initialCount: place.count, effects: [] });
  });
  b.sides[0].bonuses = b.sides[1].bonuses = [];
  b.sides[0].banner = null;
  b.activeId = b.units[0].id;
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

/** The pointer over `hex`, nearest to `from`. */
const over = (hex: Hex, from: Hex) => ({ hex, byPointer: [from] });
const lines = () => {
  const f = useBattleUI.getState().forecast;
  return f ? forecastLines(f) : [];
};
/** The arguments of the last call of a scene method. */
const last = (calls: Call[], name: string) => calls.filter((c) => c.name === name).at(-1)?.args;

type Strike = Extract<BattleEvent, { type: "strike" }>;

describe("strikeForecast", () => {
  const FROM = { x: 6, y: 5 };
  const TARGET = { x: 7, y: 5 };
  // 200–400 without a bonus; two helpers +20 %; a run-up of 4 hexes +20 % for a charging creature.
  const cases: { name: string; own: () => Stand[]; foe: () => Stand; want: [number, number]; percent: number | null; helpers: number[] }[] = [
    { name: "from the present hex, nobody beside the target", own: () => [{ creature: creature("tOwn"), count: 10, ...FROM }], foe: () => ({ creature: creature("tFoe"), count: 10, ...TARGET }), want: [200, 400], percent: null, helpers: [] },
    {
      name: "from the present hex, two helpers",
      own: () => [{ creature: creature("tOwn"), count: 10, ...FROM }, { creature: "tOwn", count: 1, x: 8, y: 5 }, { creature: "tOwn", count: 1, x: 8, y: 4 }],
      foe: () => ({ creature: creature("tFoe"), count: 10, ...TARGET }),
      want: [240, 480],
      percent: 20,
      helpers: [1, 2],
    },
    {
      name: "after a walk, two helpers",
      own: () => [{ creature: creature("tOwn"), count: 10, x: 2, y: 5 }, { creature: "tOwn", count: 1, x: 8, y: 5 }, { creature: "tOwn", count: 1, x: 8, y: 4 }],
      foe: () => ({ creature: creature("tFoe"), count: 10, ...TARGET }),
      want: [240, 480],
      percent: 20,
      helpers: [1, 2],
    },
    {
      name: "after a walk with a run-up of 4 hexes, two helpers",
      own: () => [{ creature: creature("tRider", { abilities: [{ id: "chargeBonus" }] }), count: 10, x: 2, y: 5 }, { creature: "tRider", count: 1, x: 8, y: 5 }, { creature: "tRider", count: 1, x: 8, y: 4 }],
      foe: () => ({ creature: creature("tFoe"), count: 10, ...TARGET }),
      want: [288, 576],
      percent: 20,
      helpers: [1, 2],
    },
    {
      name: "a large target flanked at its back hex by four stacks: three count, all four help",
      own: () => [
        { creature: creature("tOwn"), count: 10, x: 2, y: 5 },
        { creature: "tOwn", count: 1, x: 9, y: 5 },
        { creature: "tOwn", count: 1, x: 9, y: 4 },
        { creature: "tOwn", count: 1, x: 9, y: 6 },
        { creature: "tOwn", count: 1, x: 8, y: 6 },
      ],
      foe: () => ({ creature: creature("tGiant", { size: 2 }), count: 10, ...TARGET }),
      want: [260, 520],
      percent: 30,
      helpers: [1, 2, 3, 4],
    },
  ];

  for (const c of cases) {
    it(`${c.name}: ${c.want.join("–")}, the numbers of the core and of the strike itself`, () => {
      const { world, b } = battle(c.own(), c.foe());
      const [attacker] = b.units;
      const target = b.units.at(-1)!;
      const f = strikeForecast(world.state, b, attacker, { type: "melee", targetId: target.id, place: { from: FROM } })!;
      expect(f.damage).toEqual(c.want);
      expect(f.damage).toEqual(damageRange(world.state, b, attacker, target, false, false, { from: FROM }));
      expect(f.terms).toEqual(c.percent === null ? [] : [{ kind: "surround", percent: c.percent }]);
      expect(f.terms).toEqual(strikeTerms(world.state, b, attacker, target, false, FROM));
      expect(forecastLines(f)).toEqual(c.percent === null ? [] : [`Окружение +${c.percent}%`]);
      expect(f.helpers).toEqual(c.helpers.map((i) => b.units[i].id));
      // Every roll of the real strike stays inside the forecast; the lowest and the highest one reach its bounds.
      const dealt = new Set<number>();
      for (let rngState = 0; rngState < 4000; rngState++) {
        const copy = { ...createWorldCopy(world) };
        copy.state.battle!.rngState = rngState * 7919;
        const r = dispatch(copy, { type: "battleAction", action: { type: "attack", targetId: target.id, from: FROM } });
        if (!r.ok) throw new Error(String(r.reason));
        dealt.add(r.events.find((e): e is Strike => e.type === "strike")!.damage);
        if (dealt.has(c.want[0]) && dealt.has(c.want[1])) break;
      }
      expect([Math.min(...dealt), Math.max(...dealt)]).toEqual(c.want);
    });
  }
});

/** The same battle again: a copy of the state's battle in a world that shares the rest. */
function createWorldCopy(world: World): World {
  return { ...world, state: { ...world.state, battle: structuredClone(world.state.battle), heroes: structuredClone(world.state.heroes) } };
}

describe("aiming a strike", () => {
  const surrounded = (helpers = 2, attackerAt: Hex = { x: 2, y: 5 }) => {
    const own = creature("tOwn");
    const places = [
      { x: 8, y: 5 },
      { x: 8, y: 4 },
      { x: 7, y: 4 },
      { x: 8, y: 6 },
    ];
    return battle([{ creature: own, count: 10, ...attackerAt }, ...places.slice(0, helpers).map((p) => ({ creature: own, count: 1, ...p }))], { creature: creature("tFoe"), count: 10, x: 7, y: 5 });
  };
  const TARGET = { x: 7, y: 5 };
  const FROM = { x: 6, y: 5 };

  it("the pointer over the target: the line with the percent, the damage from the chosen hex, the helpers outlined", async () => {
    const { world, b } = surrounded();
    const { s, calls, sent } = await play(world, b);
    s.onHover(over(TARGET, FROM));
    expect(lines(), "the surround line").toEqual(["Окружение +20%"]);
    expect(useUI.getState().status).toContain("урон 240–480");
    const helpers = b.units.slice(1, 3).map((u) => u.id);
    expect(last(calls, "markHelpers"), "the helping stacks are outlined").toEqual([helpers, b.units[3].id]);
    // The pointer leaves the target: nothing is aimed any more.
    s.onHover(null);
    expect(lines()).toEqual([]);
    expect(last(calls, "markHelpers")).toEqual([[], null]);
    expect(sent).toEqual([]);
  });

  it("four helpers: +30 %, all four outlined", async () => {
    const { world, b } = surrounded(4);
    const { s, calls } = await play(world, b);
    s.onHover(over(TARGET, FROM));
    expect(lines()).toEqual(["Окружение +30%"]);
    expect(last(calls, "markHelpers")).toEqual([b.units.slice(1, 5).map((u) => u.id), b.units[5].id]);
  });

  it("nobody beside the target: no line and no outline", async () => {
    const { world, b } = surrounded(0);
    const { s, calls } = await play(world, b);
    s.onHover(over(TARGET, FROM));
    expect(useBattleUI.getState().forecast?.damage).toEqual([200, 400]);
    expect(lines()).toEqual([]);
    expect(last(calls, "markHelpers")).toEqual([[], b.units[1].id]);
  });

  it("the first touch previews with the line and the outline, the second strikes and the log names the percent", async () => {
    const { world, b } = surrounded();
    const { s, calls, sent, events } = await play(world, b);
    const [me, , , foe] = b.units;
    expect(activeUnit(b).id).toBe(me.id);
    s.onTap(over(TARGET, FROM));
    expect(sent, "the first touch sends nothing").toEqual([]);
    expect(lines()).toEqual(["Окружение +20%"]);
    expect(last(calls, "markHelpers")).toEqual([[b.units[1].id, b.units[2].id], foe.id]);
    s.onTap(over(TARGET, FROM));
    await until(() => sent.length === 1 && s.log.some((l) => l.text.includes("урон")));
    expect(sent).toEqual([{ type: "attack", targetId: foe.id, from: FROM }]);
    // What was aimed is cleared once the strike is made.
    expect(lines()).toEqual([]);
    const strike = events.find((e): e is Strike => e.type === "strike")!;
    expect(strike.surround).toBe(2);
    const line = s.log.find((l) => l.text.includes(`урон ${strike.damage}`))!.text;
    expect(line).toBe(t.battle.strike("tOwn", "attack", "tFoe", strike.damage, 0, 20));
    expect(line).toContain("окружение +20%");
  });

  it("the place follows the point of the pointer inside the target, and one click strikes from the place shown last", async () => {
    const { world, b } = surrounded(0, FROM);
    const { s, calls, sent } = await play(world, b);
    const ghost = () => (last(calls, "showAim")?.[0] as AimView | null)?.ghost?.hexes ?? null;
    // The middle of the hex (7, 5) is at (7.5, 4.33) in widths of a hex.
    const at = (dx: number, dy: number) => ({ hex: TARGET, byPointer: [], at: { x: 7.5 + dx, y: (5 * Math.sqrt(3)) / 2 + dy } });
    s.onHover(at(-0.3, 0));
    expect(ghost()).toEqual([FROM]);
    s.onHover(at(-0.15, 0.3));
    expect(ghost()).toEqual([{ x: 7, y: 6 }]);
    s.onClick(at(-0.3, 0), 0);
    // The enemy's turn is over too: nothing is left running.
    await until(() => sent.length > 1 && s.playerTurn);
    expect(sent[0]).toEqual({ type: "attack", targetId: b.units.at(-1)!.id, from: { x: 7, y: 6 } });
  });

  it("a finger: the marker moves the ghost, «Отмена» and a window drop the aim, a card does not", async () => {
    const { world, b } = surrounded(0, FROM);
    const { s, calls, sent } = await play(world, b);
    const view = () => last(calls, "showAim")?.[0] as AimView | null;
    const touch = (hex: Hex) => s.onTap({ hex, byPointer: [] });
    touch(TARGET);
    const [marker] = view()!.markers;
    touch(marker[0]);
    touch(marker[0]);
    expect(view()!.ghost!.hexes).toEqual(marker);
    expect(sent).toEqual([]);
    battleUI.openUnit(b.units[0].id);
    battleUI.closeCard();
    expect(view()!.ghost!.hexes).toEqual(marker);
    s.aimCommand("cancel");
    expect(view()).toBeNull();
    touch(TARGET);
    battleUI.setSheet(true);
    expect([view(), useBattleUI.getState().aim?.targetId]).toEqual([null, null]);
    battleUI.setSheet(false);
    touch(TARGET);
    s.aimCommand("confirm");
    await until(() => sent.length > 1 && s.playerTurn);
    expect(sent[0].type).toBe("attack");
  });

  it("the type: a shooter chooses melee, Esc takes back the aim, then the type, then nothing", async () => {
    const own = creature("tBow", { shots: 5, abilities: [{ id: "shooter" }] });
    const { world, b } = battle([{ creature: own, count: 10, x: 2, y: 5 }], { creature: creature("tFoe"), count: 10, x: 7, y: 5 });
    const { s, calls } = await play(world, b);
    const shown = () => useBattleUI.getState().aim!;
    expect(shown().options.map((o) => [o.type, o.left])).toEqual([["melee", null], ["shoot", 5]]);
    expect(shown().type).toBe("shoot");
    s.onTap({ hex: TARGET, byPointer: [] });
    expect(last(calls, "showAim")![0]).toMatchObject({ type: "shoot", ghost: null, markers: [] });
    s.chooseType("melee");
    expect(shown()).toMatchObject({ type: "melee", targetId: b.units[1].id, touch: true });
    expect([s.stepBack(), shown().targetId, shown().type]).toEqual([true, null, "melee"]);
    expect([s.stepBack(), shown().type]).toEqual([true, "shoot"]);
    expect(s.stepBack()).toBe(false);
  });

  it("a strike without the bonus is not marked in the log", () => {
    expect(t.battle.strike("tOwn", "attack", "tFoe", 200, 0, 0)).not.toMatch(/окружение/i);
  });

  it("aiming a spell drops the aimed strike: the next touch previews again", async () => {
    const { world, b } = surrounded();
    const { s, calls, sent } = await play(world, b);
    s.onTap(over(TARGET, FROM));
    s.showSpell({ valid: [], hex: null, affected: [] });
    expect(lines()).toEqual([]);
    expect(last(calls, "markHelpers")).toEqual([[], null]);
    s.showSpell(null);
    s.onTap(over(TARGET, FROM));
    expect(sent).toEqual([]);
    expect(lines()).toEqual(["Окружение +20%"]);
  });
});

describe("the lines of the forecast window", () => {
  const forecast = (more: Partial<StrikeForecast>): StrikeForecast => ({ type: "melee", targetId: 1, name: "Волк", damage: [10, 20], kills: [1, 2], retaliation: null, terms: [], hits: [], helpers: [], holders: [], ...more });
  const hit = (name: string, own: boolean) => ({ unitId: 7, name, own, damage: [3, 5] as [number, number], kills: [0, 1] as [number, number] });
  const texts = (f: StrikeForecast, short = false) => forecastRows(f, short).map((r) => `${r.kind}: ${r.text}`);

  it("the blow, the answer, the causes, everyone hit and the other zones, in this order", () => {
    expect(texts(forecast({ retaliation: { damage: [4, 4], kills: [0, 0] }, terms: [{ kind: "surround", percent: 20 }], hits: [hit("Медведь", false), hit("Лев", true)], holders: [5, 6] }))).toEqual([
      "blow: Удар: урон 10–20, погибнет 1–2",
      "answer: Ответ врага: урон 4, погибнет 0",
      "term: Окружение +20%",
      "hit: Заденет: Медведь — урон 3–5, погибнет 0–1",
      "own: Свои: Лев — урон 3–5, погибнет 0–1",
      "zone: рядом ещё 2 врага",
    ]);
  });

  it("short: totals for more than one stack, the own ones apart", () => {
    expect(texts(forecast({ hits: [hit("А", false), hit("Б", false), hit("В", true)] }), true).slice(1)).toEqual(["hit: Заденет: 2 отряда — урон 6–10, погибнет 0–2", "own: Свои: В — урон 3–5, погибнет 0–1"]);
  });

  it.each([[1, "враг"], [2, "врага"], [4, "врага"], [5, "врагов"], [11, "врагов"], [21, "враг"]])("%i other enemies: «%s»", (n, word) => {
    expect(texts(forecast({ holders: Array.from({ length: n }, (_, i) => i) })).at(-1)).toBe(`zone: рядом ещё ${n} ${word}`);
  });
});
