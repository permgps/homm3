// The zone of control in battle: who holds one, where a move stops and what a start inside one leaves. Oracle:
// docs/mechanics/battle-zones.md#tests; the hexes are literals read off the field by hand. Neighbours of (x, 5), an odd
// row: (x ± 1, 5), (x, 4), (x + 1, 4), (x, 6), (x + 1, 6); of an even row the two columns are x − 1 and x.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, attackHexes, buildSiege, castRefusal, enemyZone, holdsZone, isLegal, reachable, zoneOwners, type BattleAction } from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import type { BattleState, BattleUnit, Bonus, GameState } from "../core";
import { addHero, battleOf, flatWorld, rngStateFor } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});
/** Speed 9 is five steps; no abilities, one hex. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", speed: 9, hp: 1000, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

type Place = [number, number];
interface Field {
  state: GameState;
  b: BattleState;
  /** The mover, of side 0 and on its turn. */
  me: BattleUnit;
  foes: BattleUnit[];
}
/** The mover at `at` and enemies at `foes`, on sand, where nobody is at home. */
function field(at: Place, foes: Place[], opts: { me?: Partial<CreatureDef>; foe?: Partial<CreatureDef>; obstacles?: Place[] } = {}): Field {
  const state = flatWorld(8, 8);
  const [own, foe] = [creature("tMover", opts.me), creature("tHolder", opts.foe)];
  const b = battleOf([{ side: 0, creature: own, count: 10, x: at[0], y: at[1] }, ...foes.map(([x, y]) => ({ side: 1 as const, creature: foe, count: 10, x, y }))], {
    obstacles: (opts.obstacles ?? []).map(([x, y]) => y * 15 + x),
  });
  b.terrain = "sand";
  state.battle = b;
  return { state, b, me: b.units[0], foes: b.units.slice(1) };
}
const places = (b: BattleState, indices: Iterable<number>): string[] => [...indices].sort((p, q) => p - q).map((i) => `${i % b.width},${Math.floor(i / b.width)}`);
const reach = (f: Field) => places(f.b, reachable(f.state, f.b, f.me).keys());
const control = (subtype: string, value = 0): Bonus => ({ type: "control", subtype, value, mode: "add", source: { kind: "spell", id: subtype }, duration: { kind: "rounds", rounds: 3 } });
const AROUND_7_5 = ["7,4", "8,4", "6,5", "8,5", "7,6", "8,6"];

describe("zone of control: who holds one", () => {
  it("every hex beside the enemy stack, and the stacks that own a place", () => {
    const f = field([1, 5], [[7, 5], [7, 8]]);
    expect(places(f.b, enemyZone(f.b, f.me))).toEqual(expect.arrayContaining(AROUND_7_5));
    expect(enemyZone(f.b, f.me).size).toBe(12);
    const owners = (x: number, y: number) => zoneOwners(f.b, f.me, { x, y }).map((u) => u.id);
    // (7, 7) lies beside the second only: an odd row, its neighbours in row 8 are 7 and 8.
    expect([owners(6, 5), owners(7, 7), owners(5, 5)]).toEqual([[2], [3], []]);
    // For the enemy the mover's own zone counts, its fellows' does not.
    expect(places(f.b, enemyZone(f.b, f.foes[0]))).toEqual(["1,4", "2,4", "0,5", "2,5", "1,6", "2,6"]);
  });

  it("a blinded stack, a machine and a dead one hold nothing; a bound, a berserk, a summoned stack and a copy do", () => {
    const f = field([4, 5], [[7, 5]]);
    const [foe] = f.foes;
    const holds = (change: Partial<BattleUnit>) => {
      Object.assign(foe, { effects: [], machine: null, count: 10, summoned: false, cloneOf: undefined, boundBy: undefined }, change);
      return [holdsZone(f.b, foe), enemyZone(f.b, f.me).size, zoneOwners(f.b, f.me, { x: 6, y: 5 }).length];
    };
    for (const change of [{ effects: [control("blind")] }, { machine: "catapult" }, { count: 0 }]) expect(holds(change)).toEqual([false, 0, 0]);
    for (const change of [{}, { boundBy: 1 }, { effects: [control("berserk")] }, { summoned: true }, { summoned: true, cloneOf: 1 }]) expect(holds(change)).toEqual([true, 6, 1]);
  });

  it("a blinded stack lets a walker by; once it can act again it stops it", () => {
    // A corridor of row 5 beside the enemy at (4, 6): its zone holds (4, 5) and (3, 5).
    const obstacles: Place[] = Array.from({ length: 15 }, (_, x): Place => [x, 4]).concat(Array.from({ length: 15 }, (_, x): Place => [x, 6]).filter(([x]) => x !== 4));
    const f = field([1, 5], [[4, 6]], { obstacles });
    expect(reach(f)).toEqual(["0,5", "2,5", "3,5"]);
    f.foes[0].effects = [control("blind")];
    expect(reach(f)).toEqual(["0,5", "2,5", "3,5", "4,5", "5,5", "6,5"]);
  });

  it("a subjugated stack holds for the side it fights for now", () => {
    const f = field([1, 5], [[7, 5], [12, 5]]);
    Object.assign(f.foes[0], { side: 0, effects: [control("hypnotize", 1)] });
    expect(zoneOwners(f.b, f.me, { x: 6, y: 5 })).toEqual([]);
    expect(zoneOwners(f.b, f.foes[1], { x: 8, y: 5 }).map((u) => u.id)).toEqual([2]);
  });
});

describe("zone of control: moves", () => {
  it("entry: the hex is the last of the way, never one between", () => {
    // Five steps along row 5: (6, 5) is entered and nothing behind it is reached through it.
    const f = field([3, 5], [[7, 5]]);
    const got = reach(f);
    expect(got).toEqual(expect.arrayContaining(["6,5", "7,4", "7,6"]));
    // (8, 4) is five steps away, all ways of five lead through the zone; without a zone it is open.
    expect(got).not.toContain("8,4");
    f.foes[0].effects = [control("blind")];
    expect(reach(f)).toContain("8,4");
  });

  it("start in a zone: one step outward, along the enemy or into another zone, whatever the steps", () => {
    const f = field([6, 5], [[7, 5], [5, 7]]);
    // Every free neighbour of (6, 5): (5, 5) and (6, 4) outward, (7, 4) and (7, 6) along the enemy; (6, 6) and (7, 6): row 6.
    expect(reach(f)).toEqual(["6,4", "7,4", "5,5", "6,6", "7,6"]);
    // (6, 6) is in the zone of the second enemy: its row 7 neighbours are (5, 7) and (6, 7).
    expect(zoneOwners(f.b, f.me, { x: 6, y: 6 }).map((u) => u.id)).toEqual([3]);
    expect(isLegal(f.state, f.b, { type: "move", to: { x: 4, y: 5 } })).toBe(false);
    f.me.creature = creature("tSwift", { speed: 13 });
    expect(reach(f)).toHaveLength(5);
    f.me.creature = creature("tStill", { speed: 0 });
    expect(reach(f)).toEqual([]);
  });

  /** Two enemies in column 7 with `gap` empty hexes between them, obstacles above and below: is the column passed in one move? */
  const passes = (gap: number): boolean => {
    const [top, bottom] = [3, 4 + gap];
    const obstacles = Array.from({ length: 11 }, (_, y): Place => [7, y]).filter(([, y]) => y < top || y > bottom);
    const f = field([5, 5], [[7, top], [7, bottom]], { me: { speed: 13 }, obstacles });
    return [...reachable(f.state, f.b, f.me).keys()].some((i) => i % 15 >= 9);
  };
  it("two empty hexes between two stacks let no walker through, three do", () => {
    expect(passes(2)).toBe(false);
    expect(passes(3)).toBe(true);
  });

  it("a large stack holds a zone around its head and its tail", () => {
    // Looking left: the head on (7, 5), the tail on (8, 5).
    const f = field([1, 5], [[7, 5]], { foe: { size: 2 } });
    const zone = places(f.b, enemyZone(f.b, f.me));
    expect(zone).toEqual(expect.arrayContaining(["6,5", "9,5", "7,4", "8,4", "9,4", "7,6", "8,6", "9,6"]));
    expect(zoneOwners(f.b, f.me, { x: 9, y: 5 }).map((u) => u.id)).toEqual([2]);
  });

  it("a large traveller is in a zone by its head or by its tail", () => {
    // Looking right: the tail stands one column behind the head.
    const f = field([4, 5], [[7, 5]], { me: { size: 2 } });
    const owners = (x: number, y: number) => zoneOwners(f.b, f.me, { x, y }).length;
    // The head at (6, 5); the tail alone, with the head at (9, 5) and the tail on (8, 5); neither.
    expect([owners(6, 5), owners(9, 5), owners(5, 5), owners(10, 5)]).toEqual([1, 1, 0, 0]);
    const held = (x: number) => {
      f.me.x = x;
      return reach(f);
    };
    // By the tail alone one step only: the free neighbours of (9, 5), where the tail fits too.
    expect(held(9)).toEqual(["9,4", "10,4", "10,5", "9,6", "10,6"]);
    expect(held(10).length).toBeGreaterThan(6);
  });

  it("a flyer passes over zones, and one that takes off in a zone has one hex", () => {
    const fly = { abilities: [{ id: "flying" as const }] };
    const line: Place[] = Array.from({ length: 11 }, (_, y): Place => [4, y]);
    const over = field([1, 5], line, { me: fly });
    // Five hexes over the closed line, both beside it and behind its zone.
    expect(reach(over)).toEqual(expect.arrayContaining(["5,5", "6,5"]));
    const off = field([3, 5], line, { me: fly });
    expect(reach(off)).toEqual(["3,4", "2,5", "3,6"]);
  });

  it("obstacles close the way as before, a swamp keeps its price beside a zone", () => {
    const f = field([6, 5], [[7, 5]], { obstacles: [[5, 5], [6, 4]] });
    expect(reach(f)).toEqual(["7,4", "6,6", "7,6"]);
    // One step into a swamp from inside a zone, also with one point; and a walk into the zone over a swamp hex.
    f.b.relief = [{ x: 7, y: 4, kind: "swamp" }];
    f.me.creature = creature("tOnePoint", { speed: 1 });
    expect(reach(f)).toEqual(["7,4", "6,6", "7,6"]);
    const w = field([4, 5], [[7, 5]], { me: { speed: 3 } });
    w.b.relief = [{ x: 5, y: 5, kind: "swamp" }, { x: 6, y: 5, kind: "swamp" }];
    // Three points: (5, 5) costs two, (6, 5) two more; around it (5, 4) and (6, 4) cost one each, then (6, 5) two.
    expect(reach(w)).toContain("5,5");
    expect(reach(w)).not.toContain("6,5");
  });

  it("gate and breach of a siege: a defender behind the gate stops who comes through a breach, and the gate opens for the defenders only", () => {
    const f = field([7, 3], [[10, 5]]);
    f.b.siege = buildSiege(SIEGE_LAYOUTS[Object.keys(SIEGE_LAYOUTS)[0]], 1);
    f.b.obstacles = [[11, 0], [10, 2], [9, 4], [9, 6], [10, 8], [11, 10]].map(([x, y]) => y * 15 + x);
    // The gate (9, 5) lies beside the defender; the wall stands: the attacker gets neither through it nor behind it.
    const wall = [11, 10, 10, 9, 9, 9, 9, 9, 10, 10, 11];
    const behind = (h: string) => Number(h.split(",")[0]) >= wall[Number(h.split(",")[1])];
    expect(reach(f).filter(behind)).toEqual([]);
    // The breach at (9, 3): two steps, then (10, 4) lies in the defender's zone and is the end of the way.
    f.b.siege.walls.find((w) => w.id === "upperMiddle")!.hp = 0;
    const got = reach(f);
    expect(got).toEqual(expect.arrayContaining(["9,3", "10,3", "10,4", "11,4"]));
    expect(got).not.toContain("11,5");
    expect(zoneOwners(f.b, f.me, { x: 10, y: 4 }).map((u) => u.id)).toEqual([2]);
    // The gate broken: its hex can be entered and holds whoever stands on it.
    f.b.siege.gate.hp = 0;
    f.me.x = 8;
    f.me.y = 5;
    expect(reach(f)).toContain("9,5");
    f.me.x = 9;
    expect(reach(f)).toEqual(["10,4", "8,5", "10,6"]);
    // The defender goes out through its whole gate and stops in the zone of an attacker before it.
    f.b.siege.gate.hp = f.b.siege.gate.maxHp;
    for (const w of f.b.siege.walls) w.hp = w.maxHp;
    f.me.x = 7;
    const out = places(f.b, reachable(f.state, f.b, f.foes[0]).keys());
    expect(out).toEqual(expect.arrayContaining(["9,5", "8,5"]));
    expect(out).not.toContain("8,4");
  });
});

describe("zone of control: strikes and turns", () => {
  it("a strike is possible after the entry and after the one step; its places are those the rules leave open", () => {
    const from = (f: Field) => attackHexes(f.state, f.b, f.me, f.foes[0]).map((h) => `${h.x},${h.y}`).sort();
    // Five steps from (3, 5): the near side of the enemy, not the far one.
    expect(from(field([3, 5], [[7, 5]]))).toEqual(["6,5", "7,4", "7,6"]);
    // Beside it: where it stands and the two hexes one step along the enemy.
    const f = field([6, 5], [[7, 5]]);
    expect(from(f)).toEqual(["6,5", "7,4", "7,6"]);
    const strike: BattleAction = { type: "attack", targetId: 2, from: { x: 7, y: 4 } };
    expect(applyAction(f.state, f.b, strike).some((e) => e.type === "strike" && e.attackerId === 1)).toBe(true);
    expect([f.me.x, f.me.y]).toEqual([7, 4]);
    // Held by the first, a second enemy three hexes away cannot be struck.
    const g = field([6, 5], [[7, 5], [6, 8]]);
    expect(attackHexes(g.state, g.b, g.me, g.foes[1])).toEqual([]);
  });

  it("strike and return: the dog is not left beside the enemy", () => {
    const f = field([2, 5], [[7, 5]], { me: { abilities: [{ id: "strikeAndReturn" }] } });
    applyAction(f.state, f.b, { type: "attack", targetId: 2, from: { x: 6, y: 5 } });
    expect([f.me.x, f.me.y]).toEqual([2, 5]);
    expect(zoneOwners(f.b, f.me, f.me)).toEqual([]);
  });

  it("a stop in a zone ends the movement alone: good morale still gives the turn after it, and that one starts in the zone", () => {
    const f = field([3, 5], [[7, 5]]);
    f.me.effects = [{ type: "morale", value: 3, mode: "add", source: { kind: "spell", id: "mirth" }, duration: { kind: "rounds", rounds: 3 } }];
    f.b.rngState = rngStateFor((r) => r < 0.001);
    const events = applyAction(f.state, f.b, { type: "move", to: { x: 6, y: 5 } });
    expect(events.map((e) => e.type)).toEqual(["unitMoved", "moraleTriggered", "turnStarted"]);
    expect(f.b.activeId).toBe(1);
    expect(reach(f)).toEqual(["6,4", "7,4", "5,5", "6,6", "7,6"]);
  });

  it("a berserk stack walks by the same rules and is stopped by those it does not fight beside now", () => {
    // The nearest is its own fellow at (5, 5), two hexes away behind an obstacle. Row 4 is closed, so the one way leads
    // below, by (3, 6), (3, 7), (4, 7) to (5, 6): four of its five steps, past the third stack at (5, 8), whose zone holds
    // (4, 7). An enemy there ends the walk, and the berserk stack strikes that one.
    const struck = (guardFightsBeside: boolean) => {
      const state = flatWorld(8, 8);
      const [own, foe] = [creature("tMover", { speed: 9 }), creature("tHolder")];
      const b = battleOf(
        [
          { side: 1, creature: foe, count: 10, x: 5, y: 8 },
          { side: 0, creature: own, count: 10, x: 3, y: 5 },
          { side: 0, creature: own, count: 10, x: 5, y: 5 },
          { side: 1, creature: foe, count: 10, x: 14, y: 0 },
        ],
        { obstacles: [...Array.from({ length: 15 }, (_, x) => 4 * 15 + x), 5 * 15 + 4, 6 * 15 + 4] },
      );
      b.terrain = "sand";
      b.units[1].effects = [control("berserk")];
      if (guardFightsBeside) Object.assign(b.units[0], { side: 0, effects: [control("hypnotize", 1)] });
      const events = applyAction(state, b, { type: "defend" });
      const [blow] = events.flatMap((e) => (e.type === "strike" && e.attackerId === 2 && !e.retaliation ? [e.targetId] : []));
      return [blow, b.units[1].x, b.units[1].y];
    };
    expect(struck(false)).toEqual([1, 4, 7]);
    // Subjugated, the same stack fights beside it now and holds no zone against it: the way to the fellow is open.
    expect(struck(true)).toEqual([3, 5, 6]);
  });

  it("a teleport does not notice zones, from inside one and into another", () => {
    const f = field([6, 5], [[7, 5], [12, 5]]);
    const hero = addHero(f.state, { x: 1, y: 1, book: true, spells: ["teleport"] });
    hero.mana = 100;
    Object.assign(f.b.sides[0], { heroId: hero.id, owner: hero.owner });
    const cast = { type: "cast", spell: "teleport", target: { x: 6, y: 5 }, to: { x: 11, y: 5 } } as const;
    expect(castRefusal(f.state, f.b, cast)).toBeNull();
    applyAction(f.state, f.b, cast);
    expect([f.me.x, f.me.y]).toEqual([11, 5]);
  });

  it("the tactics phase knows no zones: a stack is put anywhere in the strip", () => {
    const f = field([1, 5], [[4, 5]]);
    Object.assign(f.b, { phase: "tactics", activeId: -1, queue: [], round: 0 });
    f.b.sides[0].tacticsColumns = 5;
    expect(isLegal(f.state, f.b, { type: "tacticsMove", unitId: 1, to: { x: 4, y: 4 } })).toBe(true);
    expect(isLegal(f.state, f.b, { type: "tacticsMove", unitId: 1, to: { x: 4, y: 10 } })).toBe(true);
  });

  it("the same for the neutral side", () => {
    const f = field([3, 5], [[7, 5]]);
    f.b.activeId = 2;
    // The enemy, five steps, toward the mover's zone: (4, 5) is entered, (3, 6) and (4, 6) too, nothing beyond.
    const got = places(f.b, reachable(f.state, f.b, f.foes[0]).keys());
    expect(got).toEqual(expect.arrayContaining(["4,5", "4,6"]));
    expect(got).not.toContain("3,6");
  });
});
