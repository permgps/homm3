// The aim of a strike. Oracle: docs/mechanics/battle-interface.md#aiming-a-strike. First every transition by mouse and by
// touch on places written by hand; then a generated set of fields, where the strike made is held against the place and
// the list of those hit that were shown.
// Hand-made places: the target in (0, 0), the unit is the width of a hex, y goes down.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CREATURES, activeUnit, applyAction, battleSetup, createBattle, createRng, hexesAt, occupiedHexes, strikeAction, unitAt, type AimedStrike, type BattleEvent, type BattleState, type CreatureDef, type GameState, type Hex, type StrikePlace } from "../../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";
import { AIM_SWITCH_MARGIN, NO_AIM, aimReduce, aimedStrike, strikeType, touchInput, type AimContext, type AimInput, type AimLine, type AimPlace, type AimState, type Point, type Touch } from "./aim";
import { aimContext, hexPoint } from "./aimContext";
import { strikeForecast } from "./forecast";

const at = (x: number, y = 5): StrikePlace => ({ from: { x, y } });
/** A place whose body stands in the direction `degrees` from the target (0: to the right, 90: below). */
const place = (index: number, degrees: number, more: Partial<AimPlace> = {}): AimPlace => ({
  place: at(index),
  centre: { x: Math.cos((degrees * Math.PI) / 180), y: Math.sin((degrees * Math.PI) / 180) },
  covers: [{ x: index, y: 5 }],
  worth: 10,
  steps: 1,
  index,
  ...more,
});

/** The enemy 1 has places on the right, below and on the left; 2 is struck from 11 and 30 only; 3 from nowhere. */
const RING = [place(10, 0), place(11, 90, { worth: 20 }), place(12, 180)];
const SECOND = [place(11, 0), place(30, 90, { worth: 50 })];
const context = (more: Partial<AimContext> & { ring?: AimPlace[]; closed?: AimedStrike[] } = {}): AimContext => {
  const { ring = RING, closed = ["shoot"], ...rest } = more;
  const open = (type: AimedStrike) => !closed.includes(type);
  return {
    defaultType: open("shoot") ? "shoot" : "melee",
    open,
    places: (type, id) => (!open(type) ? [] : type === "shoot" ? [place(5, 180, { place: at(5) })] : id === 1 ? ring : id === 2 ? SECOND : []),
    centre: () => ({ x: 0, y: 0 }),
    lines: () => [],
    mouth: { x: 0, y: 0 },
    ...rest,
  };
};
const MELEE = context();
const SHOOTER = context({ closed: [] });

/** The inputs one after another; the last aim and every strike asked for. */
function run(ctx: AimContext, inputs: AimInput[], start: AimState = NO_AIM) {
  let aim = start;
  const acts: unknown[] = [];
  for (const input of inputs) {
    const r = aimReduce(aim, input, ctx);
    aim = r.aim;
    if (r.act) acts.push(r.act);
  }
  return { aim, acts };
}
const point = (degrees: number, targetId: number | null = 1, r = 0.4): AimInput => ({ kind: "pointer", targetId, at: { x: r * Math.cos((degrees * Math.PI) / 180), y: r * Math.sin((degrees * Math.PI) / 180) } });
const tap = (targetId: number): AimInput => ({ kind: "tapTarget", targetId });
const marker = (x: number): AimInput => ({ kind: "tapMarker", place: at(x) });
const hex = (x: number | null): AimInput => ({ kind: "tapHex", hex: x === null ? null : { x, y: 5 } });
const type = (t: AimedStrike | null): AimInput => ({ kind: "chooseType", type: t });
const CONFIRM: AimInput = { kind: "confirm" };
const melee = (x: number, targetId = 1) => ({ type: "melee", targetId, place: at(x) });

describe("the mouse", () => {
  it("the place on the side of the pointer is chosen", () => {
    for (const [degrees, x] of [[0, 10], [40, 10], [50, 11], [90, 11], [130, 11], [170, 12], [-100, 12], [-80, 10]]) expect(run(MELEE, [point(degrees)]).aim, `${degrees}°`).toEqual({ ...NO_AIM, targetId: 1, place: at(x) });
  });

  it("the place changes only when the pointer is nearer to another one by the margin", () => {
    expect(AIM_SWITCH_MARGIN).toBe(5);
    // Between 0° and 90° the angles are equal at 45°: at 47° they differ by 4°, at 48° by 6°.
    expect(run(MELEE, [point(10), point(47)]).aim.place).toEqual(at(10));
    expect(run(MELEE, [point(10), point(48)]).aim.place).toEqual(at(11));
    expect(run(MELEE, [point(80), point(43)]).aim.place).toEqual(at(11));
    expect(run(MELEE, [point(80), point(42)]).aim.place).toEqual(at(10));
    // Another target knows nothing of the place before.
    expect(run(MELEE, [point(10, 2), point(47)]).aim.place).toEqual(at(11));
  });

  it("equal angles take the lower hex index; in the very centre the choice stays, and the first one is the best place", () => {
    expect(run(MELEE, [point(45)]).aim.place).toEqual(at(10));
    expect(run(MELEE, [point(170), point(0, 1, 0)]).aim.place).toEqual(at(12));
    expect(run(MELEE, [point(0, 1, 0)]).aim.place).toEqual(at(11));
  });

  it("every place can be reached inside the target, however they stand around it", () => {
    const ring = [0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((d, i) => place(i, d));
    const ctx = context({ ring });
    for (const start of ring) for (const goal of ring) expect(run(ctx, [point(start.index, 1), point([0, 30, 60, 120, 150, 180, 210, 240, 300, 330][goal.index])]).aim.place).toEqual(goal.place);
  });

  it("one click strikes what is shown", () => {
    expect(run(MELEE, [point(170), CONFIRM]).acts).toEqual([melee(12)]);
    expect(run(SHOOTER, [point(170), CONFIRM]).acts).toEqual([{ type: "shoot", targetId: 1, place: at(5) }]);
  });

  it("off the enemy, and over one that cannot be struck, nothing is aimed and a click does nothing", () => {
    expect(run(MELEE, [point(0), point(0, null)]).aim).toEqual(NO_AIM);
    expect(run(MELEE, [point(0), point(0, 3)]).aim).toEqual(NO_AIM);
    expect(run(MELEE, [point(0), point(0, 3), CONFIRM]).acts).toEqual([]);
    expect(run(MELEE, [CONFIRM]).acts).toEqual([]);
  });

  it("pointing keeps the chosen type", () => {
    const { aim, acts } = run(SHOOTER, [type("melee"), point(0, null), point(100), CONFIRM]);
    expect(aim).toEqual({ type: "melee", targetId: 1, place: at(11), from: null });
    expect(acts).toEqual([melee(11)]);
  });
});

describe("the finger", () => {
  it("the first touch aims at the best place and strikes nothing", () => {
    expect(run(MELEE, [tap(1)])).toEqual({ aim: { ...NO_AIM, targetId: 1, place: at(11) }, acts: [] });
  });

  it("the best place: the higher worth, then the shorter way, then the lower index", () => {
    const best = (...ring: AimPlace[]) => run(context({ ring }), [tap(1)]).aim.place;
    expect(best(place(1, 0, { worth: 5, steps: 0 }), place(2, 90, { worth: 9, steps: 7 }))).toEqual(at(2));
    expect(best(place(1, 0, { steps: 3 }), place(2, 90, { steps: 2 }))).toEqual(at(2));
    expect(best(place(8, 0), place(4, 90), place(6, 180))).toEqual(at(4));
  });

  it("a marker moves the place and never strikes, however often it is touched", () => {
    expect(run(MELEE, [tap(1), marker(12), marker(12), marker(12)])).toEqual({ aim: { ...NO_AIM, targetId: 1, place: at(12) }, acts: [] });
    // The ghost's own centre changes nothing, and neither does a place that is none.
    expect(run(MELEE, [tap(1), marker(11)]).aim).toEqual(run(MELEE, [tap(1)]).aim);
    expect(run(MELEE, [tap(1), marker(25)]).aim).toEqual(run(MELEE, [tap(1)]).aim);
    expect(run(MELEE, [marker(12)]).aim).toEqual(NO_AIM);
  });

  it("the target touched again, or the button, strikes from the chosen place", () => {
    expect(run(MELEE, [tap(1), marker(12), tap(1)]).acts).toEqual([melee(12)]);
    expect(run(MELEE, [tap(1), marker(10), CONFIRM]).acts).toEqual([melee(10)]);
    expect(run(SHOOTER, [tap(1), tap(1)]).acts).toEqual([{ type: "shoot", targetId: 1, place: at(5) }]);
  });

  it("«Отмена» and a touch elsewhere cancel; a move hex touched so is not remembered", () => {
    for (const input of [{ kind: "cancel" } as const, hex(null), hex(12)]) expect(run(MELEE, [tap(1), input]).aim).toEqual(NO_AIM);
    expect(run(MELEE, [tap(1), hex(12), tap(1)]).aim.place).toEqual(at(11));
    // The next touch of it is an ordinary first one.
    expect(run(MELEE, [tap(1), hex(12), hex(12)]).aim).toEqual({ ...NO_AIM, from: { x: 12, y: 5 } });
  });

  it("another enemy takes the aim; one without a place drops it", () => {
    expect(run(MELEE, [tap(1), tap(2)])).toEqual({ aim: { ...NO_AIM, targetId: 2, place: at(30) }, acts: [] });
    expect(run(MELEE, [tap(1), tap(3)])).toEqual({ aim: NO_AIM, acts: [] });
    // Coming back it is the first touch again.
    expect(run(MELEE, [tap(1), tap(2), tap(1)]).acts).toEqual([]);
  });

  it("first the place, then the target: the aim starts from the hex touched before", () => {
    expect(run(MELEE, [hex(12), tap(1)]).aim).toEqual({ type: null, targetId: 1, place: at(12), from: { x: 12, y: 5 } });
    expect(run(MELEE, [hex(12), tap(1), tap(1)]).acts).toEqual([melee(12)]);
    // A hex from which the target cannot be struck is forgotten, and so is one touched before another.
    expect(run(MELEE, [hex(25), tap(1)]).aim).toEqual({ ...NO_AIM, targetId: 1, place: at(11) });
    expect(run(MELEE, [hex(12), hex(null), tap(1)]).aim.place).toEqual(at(11));
  });

  it("the hex touched before stays with the aim when another enemy can be struck from it too, else it is forgotten", () => {
    expect(run(MELEE, [hex(11), tap(1), tap(2)]).aim).toEqual({ type: null, targetId: 2, place: at(11), from: { x: 11, y: 5 } });
    expect(run(MELEE, [hex(12), tap(1), tap(2)]).aim).toEqual({ ...NO_AIM, targetId: 2, place: at(30) });
    // A marker is a newer word about where to stand.
    expect(run(MELEE, [hex(11), tap(1), marker(12), tap(2)]).aim.place).toEqual(at(30));
  });

  it("a shooter told where to stand fights hand to hand", () => {
    expect(run(SHOOTER, [hex(12), tap(1)]).aim).toEqual({ type: "melee", targetId: 1, place: at(12), from: { x: 12, y: 5 } });
    expect(run(SHOOTER, [hex(25), tap(1)]).aim).toEqual({ ...NO_AIM, targetId: 1, place: at(5) });
  });
});

describe("the type", () => {
  it("is the default one until another is chosen, and again when the chosen one is closed", () => {
    expect([strikeType(NO_AIM, SHOOTER), strikeType(NO_AIM, MELEE)]).toEqual(["shoot", "melee"]);
    expect(strikeType({ ...NO_AIM, type: "melee" }, SHOOTER)).toBe("melee");
    expect(strikeType({ ...NO_AIM, type: "shoot" }, MELEE)).toBe("melee");
    expect(run(MELEE, [type("shoot")]).aim).toEqual(NO_AIM);
    expect(run(SHOOTER, [type("melee"), type(null)]).aim).toEqual(NO_AIM);
  });

  it("a change keeps the target when the new type can strike it, else drops it", () => {
    expect(run(SHOOTER, [tap(1), type("melee")]).aim).toEqual({ type: "melee", targetId: 1, place: at(11), from: null });
    expect(run(SHOOTER, [tap(1), type("melee"), marker(12), type("shoot")]).aim).toEqual({ type: "shoot", targetId: 1, place: at(5), from: null });
    expect(run(SHOOTER, [tap(3), type("melee")]).aim).toEqual({ ...NO_AIM, type: "melee" });
    // The same type once more leaves the place alone.
    expect(run(SHOOTER, [type("melee"), tap(1), marker(12), type("melee")]).aim.place).toEqual(at(12));
  });

  it("a shot chosen after a touch of a move hex forgets the hex; «Ближний бой» keeps it", () => {
    // Pressed for the first time, pressed again, and brought back by `Esc`.
    for (const word of [[type("shoot")], [type("melee"), type("shoot")], [type("melee"), type(null)]]) {
      const { aim } = run(SHOOTER, [hex(12), ...word]);
      expect(aim.from).toBeNull();
      expect(strikeType(run(SHOOTER, [tap(1)], aim).aim, SHOOTER)).toBe("shoot");
    }
    expect(run(SHOOTER, [hex(12), type("melee"), tap(1)]).aim).toEqual({ type: "melee", targetId: 1, place: at(12), from: { x: 12, y: 5 } });
    // A hex touched after the button is the newer word.
    expect(run(SHOOTER, [type("shoot"), hex(12), tap(1)]).aim.type).toBe("melee");
  });

  it("is kept through a drop and a cancel and goes with the turn", () => {
    const aimed = run(SHOOTER, [hex(12), type("melee"), tap(1)]).aim;
    for (const kind of ["drop", "cancel"] as const) expect(aimReduce(aimed, { kind }, SHOOTER)).toEqual({ aim: { ...NO_AIM, type: "melee" }, act: null });
    expect(aimReduce(aimed, { kind: "endTurn" }, SHOOTER)).toEqual({ aim: NO_AIM, act: null });
  });

  it("no input changes the aim it was given", () => {
    const aimed = Object.freeze(run(MELEE, [hex(12), tap(1)]).aim);
    for (const input of [point(0), tap(1), tap(2), marker(10), hex(3), CONFIRM, type("melee"), { kind: "drop" }, { kind: "endTurn" }] as AimInput[]) aimReduce(aimed, input, MELEE);
    expect(aimed).toEqual({ type: null, targetId: 1, place: at(12), from: { x: 12, y: 5 } });
  });
});

describe("what a finger means", () => {
  const touch = (more: Partial<Touch>): Touch => ({ hex: { x: 40, y: 5 }, at: { x: 9, y: 9 }, reach: 0.5, enemyId: null, walkable: false, ...more });
  const aimed = run(MELEE, [tap(1)]).aim;

  it("a hex with an enemy is that enemy, also near a marker", () => {
    expect(touchInput(aimed, touch({ enemyId: 2, at: RING[0].centre }), MELEE)).toEqual(tap(2));
    expect(touchInput(NO_AIM, touch({ enemyId: 1 }), MELEE)).toEqual(tap(1));
  });

  it("the nearest centre among the places that cover the hex and those within reach", () => {
    expect(touchInput(aimed, touch({ at: { x: 1.4, y: 0 } }), MELEE)).toEqual(marker(10));
    expect(touchInput(aimed, touch({ at: { x: 1.6, y: 0 } }), MELEE)).toEqual(hex(null));
    // Covered, though its centre is far.
    expect(touchInput(aimed, touch({ hex: { x: 12, y: 5 }, at: { x: -1.7, y: 0 } }), MELEE)).toEqual(marker(12));
    // Two within reach: the nearer one; the ghost has a centre like the others.
    const near = { reach: 2 };
    expect(touchInput(aimed, touch({ ...near, at: { x: 0.6, y: 0.5 } }), MELEE)).toEqual(marker(10));
    expect(touchInput(aimed, touch({ ...near, at: { x: 0.5, y: 0.6 } }), MELEE)).toEqual(marker(11));
  });

  it("without an aim, and with a shot, there are no markers", () => {
    expect(touchInput(NO_AIM, touch({ at: RING[0].centre, hex: { x: 10, y: 5 }, walkable: true }), MELEE)).toEqual(hex(10));
    expect(touchInput(run(SHOOTER, [tap(1)]).aim, touch({ hex: { x: 5, y: 5 }, at: { x: -1, y: 0 } }), SHOOTER)).toEqual(hex(null));
  });
});

// ---------------------------------------------------------------------------
// Shown against struck

const table = CREATURES as Record<string, CreatureDef>;
/** Nothing here acts by chance, and no stack has luck: what is shown is what must happen. */
const KINDS: Record<string, Partial<CreatureDef>> = {
  aPlain: {},
  aLarge: { size: 2 },
  aShooter: { shots: 6, abilities: [{ id: "shooter" }] },
  aBreath: { size: 2, abilities: [{ id: "breath" }] },
  aAround: { size: 2, abilities: [{ id: "attackAllAdjacent" }] },
  aArc: { abilities: [{ id: "frontArcAttack" }] },
  aFlyer: { abilities: [{ id: "flying" }] },
};
beforeAll(() => {
  for (const [id, stats] of Object.entries(KINDS)) table[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 2, maxDamage: 4, speed: 9, hp: 40, shots: 0, size: 1, abilities: [], ...stats } as CreatureDef;
});
afterAll(() => {
  for (const id of Object.keys(KINDS)) delete table[id];
});

/** A crowded field: the acting stack of side 0 and ten others in places drawn by the seed. */
function crowd(seed: number): { state: GameState; b: BattleState } {
  const rng = createRng(seed);
  const n = (limit: number) => Math.floor(rng() * limit);
  const kinds = Object.keys(KINDS);
  const { state } = captivityWorld();
  const army = () => Array.from({ length: 5 }, () => ({ creature: kinds[n(kinds.length)], count: 5 + n(20) }));
  const heroes = [ORDER_HEROES[0], FOREST_HEROES[0]].map((defId, owner) => placeHero(state, { defId, owner, x: 10 + owner, y: 10, army: army() }));
  for (const hero of heroes) Object.assign(hero, { skills: [], primary: { attack: 0, defense: 0, power: 0, knowledge: 0 } });
  const b = createBattle(state, battleSetup(state, heroes[0].id, { kind: "hero", id: heroes[1].id }));
  b.units = b.units.filter((u) => u.machine === null);
  for (const side of b.sides) Object.assign(side, { bonuses: [], banner: null });
  const taken = new Set<string>();
  const key = (h: Hex) => `${h.x},${h.y}`;
  for (const u of b.units)
    for (;;) {
      const head = { x: 3 + n(9), y: 2 + n(7) };
      const hexes = hexesAt(u.size, u.facing, head);
      if (hexes.some((h) => taken.has(key(h)))) continue;
      hexes.forEach((h) => taken.add(key(h)));
      Object.assign(u, head);
      break;
    }
  const me = b.units[0];
  Object.assign(b, { phase: "fight", activeId: me.id, queue: b.units.slice(1).map((u) => u.id), waitQueue: [], obstacles: [] });
  return { state, b };
}

type Strike = Extract<BattleEvent, { type: "strike" }>;

describe("on a set of fields the strike is the one shown", () => {
  it("by mouse from every side and by touch from every marker: the same place, the same stacks hit", () => {
    const seen = { fields: 0, blows: 0, shots: 0, several: 0, large: 0, own: 0 };
    for (let seed = 1; seed <= 150; seed++) {
      const { state, b } = crowd(seed);
      const me = activeUnit(b);
      const ctx = aimContext(state, b, me);
      seen.fields++;
      const strike = (aim: AimState, act: { type: AimedStrike; targetId: number; place: StrikePlace } | null, name: string) => {
        expect(act, name).toEqual({ type: strikeType(aim, ctx), targetId: aim.targetId, place: aim.place });
        const told = strikeForecast(state, b, me, act!)!;
        const copy = structuredClone(b);
        const events = applyAction(state, copy, strikeAction(act!));
        const over = events.findIndex((e) => e.type === "turnStarted" || e.type === "roundStarted");
        const blows = events.slice(0, over < 0 ? undefined : over).filter((e): e is Strike => e.type === "strike");
        const hit = new Set(blows.filter((e) => !e.retaliation).map((e) => e.targetId));
        expect([...hit].sort((x, y) => x - y), name).toEqual([act!.targetId, ...told.hits.map((h) => h.unitId)].sort((x, y) => x - y));
        if (act!.type === "melee") {
          // It stands on the hexes shown, whichever of them its head has taken.
          const stands = occupiedHexes(copy.units.find((u) => u.id === me.id)!).map((h) => `${h.x},${h.y}`).sort();
          const shown = hexesAt(me.size, me.facing, (act!.place as { from: Hex }).from).map((h) => `${h.x},${h.y}`).sort();
          expect(stands, name).toEqual(shown);
          seen.blows++;
          if (me.size === 2) seen.large++;
        } else seen.shots++;
        if (told.hits.length > 0) seen.several++;
        if (told.hits.some((h) => h.own)) seen.own++;
      };
      for (const foe of b.units.filter((u) => u.side !== me.side)) {
        for (const chosen of ctx.open("shoot") ? (["shoot", "melee"] as const) : (["melee"] as const)) {
          const start = aimReduce(NO_AIM, type(chosen), ctx).aim;
          const places = ctx.places(chosen, foe.id);
          const centre = ctx.centre(foe.id);
          for (const p of places) {
            // The pointer stays inside the target, on the side of the place.
            const [dx, dy] = [p.centre.x - centre.x, p.centre.y - centre.y];
            const d = Math.hypot(dx, dy);
            const spot: Point = { x: centre.x + (dx / d) * 0.3, y: centre.y + (dy / d) * 0.3 };
            const mouse = aimReduce(start, { kind: "pointer", targetId: foe.id, at: spot }, ctx).aim;
            expect(mouse.place, `seed ${seed}: the pointer toward ${JSON.stringify(p.place)}`).toEqual(p.place);
            strike(mouse, aimReduce(mouse, CONFIRM, ctx).act, `seed ${seed}, mouse`);
            if (chosen !== "melee") continue;
            // A finger: the target, the marker of the place, the target again.
            let aim = aimReduce(start, tap(foe.id), ctx).aim;
            const input = touchInput(aim, { hex: p.covers[0], at: p.centre, reach: 0.5, enemyId: null, walkable: false }, ctx);
            expect(input).toEqual({ kind: "tapMarker", place: p.place });
            aim = aimReduce(aim, input, ctx).aim;
            expect(aim.place).toEqual(p.place);
            strike(aim, aimReduce(aim, tap(foe.id), ctx).act, `seed ${seed}, touch`);
          }
        }
      }
    }
    // The set holds what it is made for.
    expect(seen.blows).toBeGreaterThan(1000);
    for (const n of [seen.several, seen.large]) expect(n).toBeGreaterThan(100);
    for (const n of [seen.shots, seen.own]) expect(n).toBeGreaterThan(10);
  }, 120_000);

  it("no two places of a target share a centre, and hexPoint puts six neighbours at the distance 1", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { state, b } = crowd(seed);
      const ctx = aimContext(state, b, activeUnit(b));
      for (const foe of b.units.filter((u) => u.side === 1)) {
        const centres = ctx.places("melee", foe.id).map((p) => `${p.centre.x.toFixed(3)},${p.centre.y.toFixed(3)}`);
        expect(new Set(centres).size).toBe(centres.length);
        for (const p of ctx.places("melee", foe.id)) for (const h of p.covers) expect([undefined, activeUnit(b)]).toContain(unitAt(b, h.x, h.y));
      }
    }
    const c = hexPoint({ x: 4, y: 5 });
    for (const [x, y] of [[3, 5], [5, 5], [4, 4], [5, 4], [4, 6], [5, 6]]) expect(Math.hypot(hexPoint({ x, y }).x - c.x, hexPoint({ x, y }).y - c.y)).toBeCloseTo(1, 6);
  });
});

// Oracle: docs/mechanics/line-breath.md#coverage. The breather is in (0, 0); the lines 0, 1 and 3 have enemies on them, 2 has
// none, 4 and 5 have no hex at all (an edge). The enemy 1 is on the lines 0 and 1, the enemy 2 on 1, 3 on 3.
describe("a breath along a line", () => {
  const line = (direction: number, enemies: number[]): AimLine => ({
    place: { direction },
    centre: { x: Math.cos((direction * Math.PI) / 3), y: Math.sin((direction * Math.PI) / 3) },
    covers: [{ x: 10 + direction, y: 5 }],
    hexes: [{ x: 10 + direction, y: 5 }],
    enemies,
    worth: 0,
    steps: 0,
    index: direction,
  });
  const LINES = [line(0, [1]), line(1, [2, 1]), line(2, []), line(3, [3])];
  const breath = (worth: number[] = [10, 10, 0, 10]) =>
    context({ closed: ["shoot"], lines: () => LINES, places: (kind, id) => (kind === "lineBreath" ? LINES.filter((l) => l.enemies.includes(id)).map((l) => ({ ...l, worth: worth[l.index] })) : id === 1 ? RING : []) });
  const BREATHE = type("lineBreath");
  const mark = (direction: number): AimInput => ({ kind: "tapMarker", place: { direction } });
  const along = (direction: number, targetId: number) => ({ type: "lineBreath", targetId, place: { direction } });

  it("the mouse turns the line whatever it is over, by the margin; a click breathes, on a closed line nothing", () => {
    const ctx = breath();
    expect(run(ctx, [BREATHE, point(5, null, 7)]).aim).toMatchObject({ targetId: null, place: { direction: 0 } });
    expect(run(ctx, [BREATHE, point(5), point(32)]).aim.place).toEqual({ direction: 0 });
    expect(run(ctx, [BREATHE, point(5), point(33)]).aim.place).toEqual({ direction: 1 });
    expect(run(ctx, [BREATHE, point(61, null), CONFIRM]).acts).toEqual([along(1, 2)]);
    const closed = run(ctx, [BREATHE, point(120, 1), CONFIRM]);
    expect([closed.aim.place, closed.acts]).toEqual([{ direction: 2 }, []]);
    // Beyond the edge the nearest line there is.
    expect(run(ctx, [BREATHE, point(230)]).aim.place).toEqual({ direction: 3 });
  });

  it("a marker chooses the direction and never confirms; a closed one changes nothing", () => {
    const ctx = breath();
    const chosen = run(ctx, [BREATHE, mark(1), mark(1), mark(1)]);
    expect(chosen).toMatchObject({ aim: { targetId: null, place: { direction: 1 } }, acts: [] });
    expect(run(ctx, [BREATHE, mark(1), mark(2)]).aim.place).toEqual({ direction: 1 });
    expect(run(ctx, [BREATHE, mark(2)]).aim.place).toBeNull();
    expect(run(ctx, [BREATHE, mark(1), CONFIRM]).acts).toEqual([along(1, 2)]);
  });

  it("the first touch of an enemy, after a marker too, chooses the direction that hits it; the next one breathes", () => {
    const ctx = breath();
    expect(run(ctx, [BREATHE, tap(1)])).toMatchObject({ aim: { targetId: 1, place: { direction: 0 } }, acts: [] });
    expect(run(ctx, [BREATHE, tap(1), tap(1)]).acts).toEqual([along(0, 1)]);
    // The present direction hits it: it stays, and one more touch is needed.
    expect(run(ctx, [BREATHE, mark(1), tap(1)])).toMatchObject({ aim: { targetId: 1, place: { direction: 1 } }, acts: [] });
    expect(run(ctx, [BREATHE, mark(1), tap(1), tap(1)]).acts).toEqual([along(1, 1)]);
    // The present one does not: the line that does.
    expect(run(ctx, [BREATHE, mark(0), tap(3)])).toMatchObject({ aim: { targetId: 3, place: { direction: 3 } }, acts: [] });
    // Of several the higher worth, then the lower number.
    expect(run(breath([10, 11, 0, 10]), [BREATHE, tap(1)]).aim.place).toEqual({ direction: 1 });
    // On no line: nothing is aimed.
    expect(run(ctx, [BREATHE, mark(1), tap(9)]).aim).toEqual({ ...NO_AIM, type: "lineBreath" });
  });

  it("a touch elsewhere and «Отмена» take the direction back, the type stays; another type begins anew", () => {
    const ctx = breath();
    for (const input of [hex(3), hex(null), { kind: "cancel" } as AimInput]) expect(run(ctx, [BREATHE, mark(1), input]).aim).toEqual({ ...NO_AIM, type: "lineBreath" });
    const melee = run(ctx, [BREATHE, mark(1), type("melee")]).aim;
    expect([melee, aimedStrike(melee, ctx)]).toEqual([{ ...NO_AIM, type: "melee" }, null]);
    expect(run(ctx, [tap(1), BREATHE]).aim).toMatchObject({ targetId: 1, place: { direction: 0 } });
  });

  it("a finger near a marker means it, on the figure of an enemy the enemy", () => {
    const ctx = breath();
    const aim = { ...NO_AIM, type: "lineBreath" as const };
    const near = { at: { x: 0.7, y: 0.9 }, reach: 0.6, walkable: true };
    expect(touchInput(aim, { ...near, hex: { x: 99, y: 9 }, enemyId: null }, ctx)).toEqual({ kind: "tapMarker", place: { direction: 1 } });
    expect(touchInput(aim, { ...near, hex: { x: 99, y: 9 }, enemyId: 2 }, ctx)).toEqual({ kind: "tapTarget", targetId: 2 });
    expect(touchInput(aim, { at: { x: 5, y: 5 }, reach: 0.6, walkable: true, hex: { x: 99, y: 9 }, enemyId: null }, ctx)).toEqual({ kind: "tapHex", hex: { x: 99, y: 9 } });
  });
});
