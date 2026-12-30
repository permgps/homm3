// The queries of a strike: what a stack can strike with, from where, and what comes of it. Oracle: the rules of
// docs/mechanics/battle-interface.md#strike-queries — on a generated set of fields every offered place is legal and no
// other is, and the forecast names whom the real strike hits and holds its damage; reasons and ranges by hand below.
// Neighbours of (x, 5), an odd row: (x ± 1, 5), (x, 4), (x + 1, 4), (x, 6), (x + 1, 6).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  STRIKE_TYPES,
  applyAction,
  buildSiege,
  castRefusal,
  chooseAction,
  isLegal,
  movePath,
  reachable,
  strikeAction,
  strikeOptions,
  strikePlaces,
  strikePreview,
  type AimedStrike,
  type BattleAction,
  type BattleEvent,
  type StrikeChoice,
  type StrikePlace,
} from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { createRng, hexesAdjacent, hexesAt, occupiedHexes, type BattleState, type BattleUnit, type Bonus, type GameState, type Hex, type Side, type SpellObstacle } from "../core";
import { battleOf, flatWorld } from "../testing";
import type { Rehearsal } from "./rng";
import { performStrike } from "./strikes";

const table = CREATURES as Record<string, CreatureDef>;
/** Speed 9 is five steps; attack and defense are even, so a stack of 10 deals 200–400. */
const plain = (stats: Partial<CreatureDef>): CreatureDef => ({ ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 40, speed: 9, hp: 1000, shots: 0, size: 1, abilities: [], ...stats }) as CreatureDef;
const control = (subtype: string, value = 0): Bonus => ({ type: "control", subtype, value, mode: "add", source: { kind: "spell", id: subtype }, duration: { kind: "rounds", rounds: 3 } });

type Strike = Extract<BattleEvent, { type: "strike" }>;
/** The blows of the action itself: whatever a later turn brings is left out. */
function blows(events: BattleEvent[]): Strike[] {
  const over = events.findIndex((e) => e.type === "turnStarted" || e.type === "roundStarted" || e.type === "moraleTriggered" || e.type === "towerShot");
  return (over < 0 ? events : events.slice(0, over)).filter((e): e is Strike => e.type === "strike");
}
const strikeOn = (state: GameState, b: BattleState, action: BattleAction, rngState: number): Strike[] => {
  const copy = structuredClone(b);
  copy.rngState = rngState;
  return blows(applyAction(state, copy, action));
};
const places = (r: ReturnType<typeof strikePlaces>): StrikePlace[] => ("places" in r ? r.places : []);

// ---------------------------------------------------------------------------
// The generated set. Chances (luck, a death blow, a spell on a hit) are left out of the forecast, so the creatures of
// the set have none that could come true: no stack has luck, and the abilities that act by chance are not among theirs.

const KINDS: Record<string, Partial<CreatureDef>> = {
  gPlain: { hp: 30 },
  gLarge: { size: 2, hp: 60, speed: 6 },
  gTwice: { abilities: [{ id: "doubleStrike" }], hp: 25 },
  gBreath: { size: 2, abilities: [{ id: "breath" }], hp: 90, speed: 13 },
  gAround: { size: 2, abilities: [{ id: "attackAllAdjacent" }], hp: 120 },
  gArc: { abilities: [{ id: "frontArcAttack" }, { id: "doubleStrike" }], hp: 40 },
  gFlyer: { abilities: [{ id: "flying" }, { id: "strikeAndReturn" }, { id: "noRetaliation" }], hp: 15 },
  gDrinker: { abilities: [{ id: "lifeDrain" }, { id: "doubleStrike" }], hp: 35 },
  gGuard: { abilities: [{ id: "retaliations", params: { count: "unlimited" } }], hp: 55, defense: 14 },
  gRider: { abilities: [{ id: "chargeBonus" }], hp: 45, speed: 12 },
  gArcher: { abilities: [{ id: "shooter" }], shots: 5, hp: 20, speed: 4 },
  gDouble: { abilities: [{ id: "shooter" }, { id: "doubleShot" }], shots: 5, hp: 20, speed: 4 },
  gBomber: { abilities: [{ id: "shooter" }, { id: "areaShot", params: { radius: 1 } }], shots: 5, hp: 30, speed: 3 },
};
const FIELDS = 240;
const TERRAINS = ["grass", "snow", "swamp"] as const;

interface Made {
  name: string;
  b: BattleState;
}

function made(seed: number): Made {
  const rng = createRng(seed);
  const int = (n: number) => Math.floor(rng() * n);
  const ids = Object.keys(KINDS);
  const b = battleOf([], {});
  const siege = seed % 4 === 0;
  b.terrain = TERRAINS[seed % 3];
  if (siege) {
    b.siege = buildSiege(SIEGE_LAYOUTS.standard, (1 + (seed % 3)) as 1 | 2 | 3);
    b.obstacles = [...(SIEGE_LAYOUTS.standard.fixed ?? [])];
    // A breach, and in every second siege a broken gate.
    b.siege.walls[int(b.siege.walls.length)].hp = 0;
    if (seed % 8 === 0) b.siege.gate.hp = 0;
  }
  const closed = new Set([...b.obstacles, ...(b.siege ? [...b.siege.walls.flatMap((w) => w.hexes), ...b.siege.gate.hexes] : [])]);
  const free = (hexes: Hex[]) => hexes.every((h) => h.x >= 0 && h.y >= 0 && h.x < b.width && h.y < b.height && !closed.has(h.y * b.width + h.x));
  if (!siege) for (let i = 0; i < 6; i++) b.obstacles.push(int(b.width * b.height));
  for (const i of b.obstacles) closed.add(i);
  const stacks = 7 + int(6);
  // The stacks stand close together, so that zones, helpers and neighbours meet.
  for (let i = 0; i < stacks; i++) {
    const side = (i % 2) as Side;
    const creature = ids[int(ids.length)];
    const [unit] = battleOf([{ side, creature, count: 1 + int(12), x: 0, y: 0 }]).units;
    for (let tries = 0; tries < 200; tries++) {
      const head = siege ? { x: int(b.width), y: int(b.height) } : { x: 3 + int(8), y: 1 + int(9) };
      const hexes = hexesAt(unit.size, unit.facing, head);
      if (!free(hexes)) continue;
      for (const h of hexes) closed.add(h.y * b.width + h.x);
      b.units.push({ ...unit, ...head, id: b.units.length + 1 });
      break;
    }
  }
  for (const u of b.units) {
    if (u.shots > 0 && int(4) === 0) u.shots = int(2);
    if (int(4) === 0) u.hp = 1 + int(u.hp);
    if (int(5) === 0) u.retaliationsLeft = 0;
    if (int(6) === 0) u.defending = true;
    const effect = int(14);
    if (u.id > 2 && effect === 0) u.effects.push(control("blind", [0, 50][int(2)]));
    if (effect === 1) u.effects.push(control("forgetful", [0, 50][int(2)]));
    if (u.id > 2 && effect === 2) {
      u.effects.push(control("hypnotize", u.side));
      u.side = (1 - u.side) as Side;
    }
  }
  const [first] = b.units;
  if (int(12) === 0) first.boundBy = b.units.find((u) => u.side !== first.side)?.id;
  if (seed % 5 === 0) {
    const machine = b.units.find((u) => u.side === first.side && u.id !== first.id && u.size === 1);
    if (machine) Object.assign(machine, { machine: "ballista", creature: "ballista", count: 1, hp: 250, shots: Number.MAX_SAFE_INTEGER, effects: [] });
    if (machine && seed % 10 === 0) b.activeId = machine.id;
  }
  if (seed % 3 === 0) for (const side of [0, 1] as const) b.sides[side].banner = { unitId: b.units.find((u) => u.side === side && u.machine === null)!.id, fallen: false, passable: false };
  const kinds = b.terrain === "swamp" ? ["swamp", "forest"] : ["hill", "forest"];
  if (!siege) for (let i = 0; i < 10; i++) b.relief.push({ x: 3 + int(8), y: int(b.height), kind: kinds[int(2)] });
  b.relief = b.relief.filter((r, i) => b.relief.findIndex((q) => q.x === r.x && q.y === r.y) === i);
  if (seed % 6 === 1) b.spellObstacles.push(obstacle({ x: 3 + int(8), y: int(b.height) }, "fire", 1, true, 60));
  if (b.activeId < 0) b.activeId = first.id;
  b.queue = b.units.filter((u) => u.id !== b.activeId).map((u) => u.id);
  return { name: `field ${seed}${siege ? ", siege" : ""}, ${b.units.find((u) => u.id === b.activeId)!.creature}`, b };
}

const obstacle = (at: Hex, kind: string, side: Side, revealed: boolean, damage = 0): SpellObstacle => ({
  hex: at.y * 15 + at.x,
  obstacle: kind,
  side,
  roundsLeft: null,
  spell: { fire: "fireWall", mine: "landMine", quicksand: "quicksand" }[kind]!,
  damage,
  revealed,
});

/** The choices the queries offer on the field to the stack whose turn it is. */
function offers(state: GameState, b: BattleState): StrikeChoice[] {
  const me = b.units.find((u) => u.id === b.activeId)!;
  return (["melee", "shoot"] as const).flatMap((type) => b.units.flatMap((t) => places(strikePlaces(state, b, me, type, t.id)).map((place): StrikeChoice => ({ type, targetId: t.id, place }))));
}

describe("the set of fields", () => {
  let state: GameState;
  let fields: Made[];
  beforeAll(() => {
    for (const [id, stats] of Object.entries(KINDS)) table[id] = plain(stats);
    state = flatWorld(8, 8);
    fields = Array.from({ length: FIELDS }, (_, i) => made(i + 1));
  });
  afterAll(() => {
    for (const id of Object.keys(KINDS)) delete table[id];
  });

  it("holds what it should: sieges, large stacks, relief, machines, stops in zones, shots and blows on several", () => {
    const active = fields.map(({ b }) => b.units.find((u) => u.id === b.activeId)!);
    expect(fields.filter(({ b }) => b.siege).length).toBeGreaterThan(20);
    expect(active.filter((u) => u.size === 2).length).toBeGreaterThan(15);
    expect(active.filter((u) => u.machine === "ballista").length).toBeGreaterThan(5);
    expect(new Set(active.map((u) => u.creature)).size).toBe(Object.keys(KINDS).length + 1);
    expect(fields.filter(({ b }) => b.relief.length > 0).length).toBeGreaterThan(100);
    const refused = (why: string) => fields.filter(({ b }, i) => b.units.some((t) => JSON.stringify(strikePlaces(state, b, active[i], "melee", t.id)) === JSON.stringify({ refusal: why }))).length;
    for (const why of ["zone", "tooFar", "noRoom", "notEnemy", "held"]) expect(refused(why), why).toBeGreaterThan(why === "zone" ? 40 : 3);
  });

  it("every offered place and type is legal, every other place is refused", () => {
    const seen = { melee: 0, shoot: 0, refused: 0 };
    for (const { name, b } of fields) {
      const me = b.units.find((u) => u.id === b.activeId)!;
      const reach = reachable(state, b, me);
      // What the rules leave open, worked out here from the walk alone: an enemy, and a head beside it that is the stack's own or within its reach.
      const enemy = (t: BattleUnit) => t.count > 0 && t.side !== me.side;
      const open = (t: BattleUnit, h: Hex) =>
        me.machine === null && enemy(t) && ((h.x === me.x && h.y === me.y) || reach.has(h.y * b.width + h.x)) && hexesAdjacent(hexesAt(me.size, me.facing, h), occupiedHexes(t));
      for (const t of b.units) {
        const offered = places(strikePlaces(state, b, me, "melee", t.id)).map((p) => ("from" in p ? `${p.from.x},${p.from.y}` : "?"));
        for (let i = 0; i < b.width * b.height; i++) {
          const from = { x: i % b.width, y: Math.floor(i / b.width) };
          const is = offered.includes(`${from.x},${from.y}`);
          const legal = isLegal(state, b, strikeAction({ type: "melee", targetId: t.id, place: { from } }));
          if (is !== legal || is !== open(t, from)) expect.fail(`${name}: melee at ${t.id} from ${from.x},${from.y}: offered ${is}, legal ${legal}, open by the rules ${open(t, from)}`);
          seen[is ? "melee" : "refused"]++;
        }
        const shot = places(strikePlaces(state, b, me, "shoot", t.id));
        const near = b.units.some((u) => enemy(u) && hexesAdjacent(occupiedHexes(u), occupiedHexes(me)));
        const shoots = me.machine === "ballista" || (me.shots > 0 && !near);
        const may = enemy(t) && shoots && !me.effects.some((e) => e.subtype === "forgetful" && e.value === 0);
        expect([shot.length > 0, isLegal(state, b, { type: "shoot", targetId: t.id })], `${name}: shot at ${t.id}`).toEqual([may, may]);
        if (may) expect(shot).toEqual([{ from: { x: me.x, y: me.y } }]);
        seen[may ? "shoot" : "refused"]++;
      }
      // A type is refused, or something can be struck with it.
      for (const o of strikeOptions(state, b, me)) {
        const some = b.units.some((t) => places(strikePlaces(state, b, me, o.type as AimedStrike, t.id)).length > 0);
        expect(some, `${name}: ${o.type}, ${o.refusal}`).toBe(o.refusal === null);
      }
    }
    expect(seen.melee).toBeGreaterThan(300);
    expect(seen.shoot).toBeGreaterThan(40);
  });

  it("the forecast names whom the strike hits and holds its damage, losses and retaliation", () => {
    const seen = { strikes: 0, others: 0, own: 0, retaliations: 0, edges: 0 };
    for (const { name, b } of fields) {
      const me = b.units.find((u) => u.id === b.activeId)!;
      const all = offers(state, b);
      // A dozen of them at the most, so that all kinds of fields have their turn.
      for (const choice of all.filter((_, i) => i % Math.ceil(all.length / 12) === 0)) {
        const at = `${name}: ${JSON.stringify(choice)}`;
        const before = JSON.stringify(b);
        const p = strikePreview(state, b, me, choice);
        expect(JSON.stringify(b), `${at} changes nothing`).toBe(before);
        if (!p) return expect.fail(`${at}: no forecast`);
        for (let roll = 0; roll < 12; roll++) {
          const struck = strikeOn(state, b, strikeAction(choice), roll * 7919 + 13);
          const [own, back] = [struck.filter((e) => !e.retaliation), struck.filter((e) => e.retaliation)];
          const sum = (list: Strike[], key: "damage" | "killed") => list.reduce((n, e) => n + e[key], 0);
          const within = (list: Strike[], hit: { min: number; max: number; killsMin: number; killsMax: number }, who: string) => {
            const [damage, killed] = [sum(list, "damage"), sum(list, "killed")];
            if (damage < hit.min || damage > hit.max || killed < hit.killsMin || killed > hit.killsMax) expect.fail(`${at}: ${who} took ${damage} (${killed} killed), foretold ${JSON.stringify(hit)}`);
          };
          within(own.filter((e) => e.targetId === choice.targetId), p.target, "the target");
          within(back, p.retaliation ?? { min: 0, max: 0, killsMin: 0, killsMax: 0 }, "the attacker");
          const others = [...new Set(own.map((e) => e.targetId))].filter((id) => id !== choice.targetId).sort((x, y) => x - y);
          expect(p.hits.map((h) => h.unitId), `${at}: those hit besides`).toEqual(expect.arrayContaining(others));
          for (const hit of p.hits) {
            within(own.filter((e) => e.targetId === hit.unitId), hit, `stack ${hit.unitId}`);
            expect(hit.side).toBe(b.units.find((u) => u.id === hit.unitId)!.side);
          }
          if (p.hits.some((h) => h.min > 0 && !others.includes(h.unitId))) expect.fail(`${at}: foretold for certain but not hit`);
          seen.retaliations += back.length;
        }
        seen.strikes++;
        seen.others += p.hits.length;
        seen.own += p.hits.filter((h) => h.side === me.side).length;
      }
    }
    expect(seen.strikes).toBeGreaterThan(300);
    expect(seen.others).toBeGreaterThan(60);
    expect(seen.own).toBeGreaterThan(3);
    expect(seen.retaliations).toBeGreaterThan(500);
  }, 120_000);
});

// ---------------------------------------------------------------------------
// By hand

const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = plain(stats);
  added.push(id);
  return id;
}
type Place = [number, number];
interface Field {
  state: GameState;
  b: BattleState;
  me: BattleUnit;
  foes: BattleUnit[];
}
/** The stack to act at `at` and enemies at `foes`, on sand, where nobody is at home. */
function field(at: Place, foes: Place[], opts: { me?: Partial<CreatureDef>; foe?: Partial<CreatureDef>; obstacles?: Place[]; count?: number; foeCount?: number } = {}): Field {
  const state = flatWorld(8, 8);
  const [own, foe] = [creature("tMe", opts.me), creature("tFoe", opts.foe)];
  const b = battleOf([{ side: 0, creature: own, count: opts.count ?? 10, x: at[0], y: at[1] }, ...foes.map(([x, y]) => ({ side: 1 as const, creature: foe, count: opts.foeCount ?? 10, x, y }))], {
    obstacles: (opts.obstacles ?? []).map(([x, y]) => y * 15 + x),
  });
  b.terrain = "sand";
  return { state, b, me: b.units[0], foes: b.units.slice(1) };
}
const from = (x: number, y: number): StrikePlace => ({ from: { x, y } });
const option = (f: Field, type: string) => strikeOptions(f.state, f.b, f.me).find((o) => o.type === type);
const why = (f: Field, type: AimedStrike, id: number) => {
  const r = strikePlaces(f.state, f.b, f.me, type, id);
  return "refusal" in r ? r.refusal : r.places.length;
};
const SHOOTER: Partial<CreatureDef> = { abilities: [{ id: "shooter" }], shots: 7 };

describe("strikeOptions", () => {
  it("the types a stack has at all, with what is left of their supply", () => {
    expect(strikeOptions(...args(field([5, 5], [[7, 5]])))).toEqual([{ type: "melee", refusal: null, left: null }]);
    expect(strikeOptions(...args(field([5, 5], [[7, 5]], { me: SHOOTER })))).toEqual([
      { type: "melee", refusal: null, left: null },
      { type: "shoot", refusal: null, left: 7 },
    ]);
  });

  it("the first true reason of a shot: controlled, noShots, enemyNear, noTarget", () => {
    const f = field([5, 5], [[6, 5]], { me: SHOOTER });
    expect(option(f, "shoot")!.refusal).toBe("enemyNear");
    f.me.shots = 0;
    expect(option(f, "shoot")).toEqual({ type: "shoot", refusal: "noShots", left: 0 });
    f.me.effects = [control("forgetful", 0)];
    expect(option(f, "shoot")!.refusal).toBe("controlled");
    const alone = field([5, 5], [[9, 5]], { me: SHOOTER });
    alone.foes[0].side = 0;
    expect(option(alone, "shoot")!.refusal).toBe("noTarget");
  });

  it("a blow with nobody to reach is noTarget; each target still has its own reason", () => {
    const f = field([0, 5], [[12, 5]]);
    expect(option(f, "melee")!.refusal).toBe("noTarget");
    expect(why(f, "melee", 2)).toBe("tooFar");
  });

  it("the ballista only shoots, also with an enemy beside it, and its bolts are no supply", () => {
    const f = field([5, 5], [[6, 5]]);
    Object.assign(f.me, { machine: "ballista", creature: "ballista", count: 1, shots: Number.MAX_SAFE_INTEGER });
    expect(strikeOptions(...args(f))).toEqual([{ type: "shoot", refusal: null, left: null }]);
    expect(why(f, "melee", 2)).toBe("typeRefused");
  });

  it("a caster: the casts left, noUses, and noTarget exactly when no cast is allowed", () => {
    const f = field([5, 5], [[9, 5]], { me: { abilities: [{ id: "spellcaster", params: { spells: ["bless"], casts: 2, schoolLevel: 2, power: 6, target: "ally", choice: "fixed" } }] } });
    f.me.castsLeft = 2;
    expect(option(f, "creatureCast")).toEqual({ type: "creatureCast", refusal: null, left: 2 });
    expect(castRefusal(f.state, f.b, { type: "creatureCast", spell: "bless", target: { x: 5, y: 5 } })).toBeNull();
    f.me.castsLeft = 0;
    expect(option(f, "creatureCast")).toEqual({ type: "creatureCast", refusal: "noUses", left: 0 });
    const enemy = field([5, 5], [[9, 5]], { me: { abilities: [{ id: "spellcaster", params: { spells: ["slow"], casts: 2, schoolLevel: 1, power: 6, target: "enemy", choice: "fixed" } }] } });
    enemy.me.castsLeft = 2;
    enemy.foes[0].side = 0;
    expect(option(enemy, "creatureCast")!.refusal).toBe("noTarget");
  });

  it("nothing is offered in the placement and after the end", () => {
    const f = field([5, 5], [[6, 5]]);
    f.b.phase = "tactics";
    expect(strikeOptions(...args(f))).toEqual([]);
    expect(why(f, "melee", 2)).toBe("typeRefused");
    Object.assign(f.b, { phase: "fight", winner: 0 });
    expect(strikeOptions(...args(f))).toEqual([]);
  });

  it("a record of the table is all a type needs", () => {
    expect(Object.keys(STRIKE_TYPES)).toEqual(["melee", "shoot", "lineBreath", "creatureCast"]);
  });
});

describe("strikePlaces", () => {
  it("melee: every hex beside the target the stack can stand on; a shot: where it stands", () => {
    const f = field([5, 5], [[7, 5]], { me: SHOOTER });
    expect(strikePlaces(...args(f), "shoot", 2)).toEqual({ places: [from(5, 5)] });
    // Speed 9 walks round to the far side only through the zone: the three hexes that face it are open.
    const heads = places(strikePlaces(...args(f), "melee", 2)).map((p) => ("from" in p ? `${p.from.x},${p.from.y}` : ""));
    expect(heads.sort()).toEqual(["6,5", "7,4", "7,6", "8,4", "8,6"].sort());
  });

  it("notEnemy: a friend, the stack itself, a dead one, nobody", () => {
    const f = field([5, 5], [[6, 5], [6, 4]]);
    f.foes[1].count = 0;
    expect([1, 3, 99].map((id) => why(f, "melee", id))).toEqual(["notEnemy", "notEnemy", "notEnemy"]);
    f.foes[0].side = 0;
    expect(why(f, "melee", 2)).toBe("notEnemy");
  });

  it("typeRefused: the type itself is refused now, or the stack has none", () => {
    const f = field([5, 5], [[6, 5], [12, 5]], { me: SHOOTER });
    expect([why(f, "shoot", 2), why(f, "shoot", 3)]).toEqual(["typeRefused", "typeRefused"]);
    expect(why(field([5, 5], [[9, 5]]), "shoot", 2)).toBe("typeRefused");
    expect(why(field([5, 5], [[6, 5]]), "lineBreath", 2)).toBe("typeRefused");
  });

  it("held: a bound stack, which still strikes whoever stands beside it", () => {
    const f = field([5, 5], [[6, 5], [8, 5]]);
    f.me.boundBy = 2;
    expect([why(f, "melee", 2), why(f, "melee", 3)]).toEqual([1, "held"]);
  });

  it("zone: without zones it would be reached", () => {
    // From beside the first enemy one step is left; the second is three hexes on.
    const f = field([5, 5], [[6, 5], [9, 5]]);
    expect(why(f, "melee", 3)).toBe("zone");
    f.foes[0].effects = [control("blind")];
    expect(why(f, "melee", 3)).not.toBe("zone");
  });

  it("noRoom: a hex beside it lies within the steps, but all of them are taken; tooFar: none does", () => {
    // The corner (0, 0), an even row: its neighbours are (1, 0) and (0, 1).
    const corner = (at: Place) => field(at, [[0, 0]], { obstacles: [[1, 0], [0, 1]] });
    expect(why(corner([3, 0]), "melee", 2)).toBe("noRoom");
    expect(why(corner([12, 0]), "melee", 2)).toBe("tooFar");
    const flyer = corner([4, 2]);
    table.tMe.abilities = [{ id: "flying" }];
    expect(why(flyer, "melee", 2)).toBe("noRoom");
  });
});

describe("strikePreview", () => {
  const preview = (f: Field, place: StrikePlace, type: AimedStrike = "melee", targetId = 2) => strikePreview(f.state, f.b, f.me, { type, targetId, place });

  it("null only for a choice that is not legal", () => {
    const f = field([5, 5], [[7, 5]]);
    expect(preview(f, from(6, 5))).not.toBeNull();
    expect([preview(f, from(5, 5)), preview(f, from(7, 5)), preview(f, { direction: 0 }), preview(f, from(6, 5), "shoot"), preview(f, from(6, 5), "melee", 1)]).toEqual([null, null, null, null, null]);
  });

  it("one blow with its answer: 10 deal 200–400, the rest of the 1000-health stack strike back", () => {
    const f = field([5, 5], [[7, 5]]);
    expect(preview(f, from(6, 5))).toEqual({
      target: { unitId: 2, side: 1, min: 200, max: 400, killsMin: 0, killsMax: 0 },
      retaliation: { unitId: 1, side: 0, min: 200, max: 400, killsMin: 0, killsMax: 0 },
      terms: [],
      hits: [],
      helpers: [],
      zoneOwners: [2],
    });
  });

  it("the answer comes from those the blow leaves, and there is none from a stack that dies for certain", () => {
    // 10 with 40 health: 200 kill 5, 400 kill all. The 5 left deal 100–200; none left deal nothing.
    const some = preview(field([5, 5], [[6, 5]], { foe: { hp: 40 } }), from(5, 5))!;
    expect(some.target).toMatchObject({ min: 200, max: 400, killsMin: 5, killsMax: 10 });
    expect(some.retaliation).toMatchObject({ min: 0, max: 200 });
    const all = preview(field([5, 5], [[6, 5]], { foe: { hp: 20 } }), from(5, 5))!;
    expect(all.target).toMatchObject({ killsMin: 10, killsMax: 10 });
    expect(all.retaliation).toBeNull();
  });

  it("both blows of a double strike, the second by those the answer leaves; both shots of a double shot, as many as there are", () => {
    // The answer of 200–400 kills 2–4 of 10 with 100 health: the second blow is 120–320.
    const twice = preview(field([5, 5], [[6, 5]], { me: { abilities: [{ id: "doubleStrike" }], hp: 100 } }), from(5, 5))!;
    expect([twice.target.min, twice.target.max]).toEqual([200 + 120, 400 + 320]);
    expect(twice.retaliation).toMatchObject({ min: 200, max: 400, killsMin: 2, killsMax: 4 });
    const f = field([5, 5], [[9, 5]], { me: { abilities: [{ id: "shooter" }, { id: "doubleShot" }], shots: 7 } });
    expect(preview(f, from(5, 5), "shoot")!.target).toMatchObject({ min: 400, max: 800 });
    f.me.shots = 1;
    expect(preview(f, from(5, 5), "shoot")!.target).toMatchObject({ min: 200, max: 400 });
  });

  it("a second blow falls only on a target that stands: the greatest sum stops just before its death", () => {
    // 10 with 30 health have 300: a first blow of 299 leaves one, which answers for 20–40; the second blow is 200–400 again.
    const p = preview(field([5, 5], [[6, 5]], { me: { abilities: [{ id: "doubleStrike" }] }, foe: { hp: 30 } }), from(5, 5))!;
    expect(p.target).toMatchObject({ min: 300, max: 299 + 400, killsMin: 10, killsMax: 10 });
  });

  it("the least first blow may cost the attacker its second one: the answer of many kills it, that of few does not", () => {
    // 10 with 8 health against 10 with 40. A first blow of 200 leaves five, which answer for 100–200 and kill all; one of
    // 399 leaves one, which kills two or more of the ten with 20–40: eight strike again for up to 320.
    const f = field([5, 5], [[6, 5]], { me: { abilities: [{ id: "doubleStrike" }], hp: 8 }, foe: { hp: 40 } });
    const p = preview(f, from(5, 5))!;
    expect(p.target).toMatchObject({ min: 200, max: 399 + 320, killsMin: 5, killsMax: 10 });
    expect(p.retaliation).toMatchObject({ min: 0, max: 200, killsMin: 0, killsMax: 10 });
  });

  it("a double strike at a stack that throws damage back: a stronger first blow costs the second", () => {
    // A fifth of 200–400 burns 40–80, and 10 with 8 health have 80. Every 40 more dealt costs one creature and
    // its 40 of the second blow, so the greatest sum lies just before such a step: 239 burn 47 and leave five, 200 more.
    const f = field([5, 5], [[6, 5]], { me: { abilities: [{ id: "doubleStrike" }], hp: 8 }, foe: { abilities: [{ id: "damageReflect", params: { percent: 20 } }] } });
    f.foes[0].retaliationsLeft = 0;
    expect(preview(f, from(5, 5))!.target).toMatchObject({ min: 200 + 100, max: 239 + 200 });
  });

  it("everyone hit besides, with the side it fights for now: a friend behind the target too", () => {
    const f = field([5, 5], [[6, 5], [7, 5]], { me: { abilities: [{ id: "breath" }] } });
    f.foes[1].side = 0;
    expect(preview(f, from(5, 5))!.hits).toEqual([{ unitId: 3, side: 0, min: 200, max: 400, killsMin: 0, killsMax: 0 }]);
    // The stack behind the target is an ally beside it, so the blow is stronger by one helper.
    expect(preview(f, from(5, 5))!.helpers).toEqual([3]);
    expect(preview(f, from(5, 5))!.terms).toEqual([{ kind: "surround", percent: 10 }]);
  });

  it("luck and chance abilities are left out, a certain one is not", () => {
    const f = field([5, 5], [[6, 5]], { me: { abilities: [{ id: "deathBlow", params: { chance: 20 } }] } });
    f.me.effects = [{ type: "luck", value: 3, mode: "add", source: { kind: "spell", id: "fortune" }, duration: { kind: "rounds", rounds: 3 } }];
    expect(preview(f, from(5, 5))!.target).toMatchObject({ min: 200, max: 400 });
    table.tMe.abilities = [{ id: "deathBlow", params: { chance: 100 } }];
    expect(preview(f, from(5, 5))!.target).toMatchObject({ min: 400, max: 800 });
  });

  it("the enemies in whose zone the place lies", () => {
    const f = field([2, 5], [[7, 5], [7, 7]]);
    // (7, 6), an even row: beside (7, 5) and beside (7, 7).
    expect(preview(f, from(7, 6))!.zoneOwners).toEqual([2, 3]);
    expect(preview(f, from(6, 5))!.zoneOwners).toEqual([2]);
  });
});

describe("a forecast against every result of the strike", () => {
  /** The least and the greatest sum of damage and of losses. */
  type Span = [damageMin: number, damageMax: number, killsMin: number, killsMax: number];
  const spanOf = (h: { min: number; max: number; killsMin: number; killsMax: number } | null): Span => (h ? [h.min, h.max, h.killsMin, h.killsMax] : [0, 0, 0, 0]);

  /** What the strike comes to over every whole amount of every blow, by the rules of the strike and with no chance come true. */
  function everyResult({ state, b, me }: Field, targets: number[]): { spans: Record<string, Span>; results: number } {
    const spans: Record<string, Span> = {};
    const add = (key: string, damage: number, killed: number) => {
      const s = (spans[key] ??= [damage, damage, killed, killed]);
      spans[key] = [Math.min(s[0], damage), Math.max(s[1], damage), Math.min(s[2], killed), Math.max(s[3], killed)];
    };
    let script: number[] = [];
    let results = 0;
    for (let again = true; again; results++) {
      const ways: number[] = [];
      const dealt = (lo: number, hi: number): number => lo + (script[ways.push(hi - lo + 1) - 1] ?? 0);
      const copy: Rehearsal = Object.assign(structuredClone(b), { dealt });
      const events: BattleEvent[] = [];
      performStrike(state, copy, copy.units.find((u) => u.id === me.id)!, { type: "attack", targetId: 2, from: { x: me.x, y: me.y } }, events);
      const struck = blows(events);
      const sum = (list: Strike[]): [number, number] => [list.reduce((n, e) => n + e.damage, 0), list.reduce((n, e) => n + e.killed, 0)];
      for (const id of targets) add(`${id}`, ...sum(struck.filter((e) => !e.retaliation && e.targetId === id)));
      add("answer", ...sum(struck.filter((e) => e.retaliation)));
      let k = ways.length - 1;
      while (k >= 0 && (script[k] ?? 0) + 1 >= ways[k]) k--;
      again = k >= 0;
      script = Array.from({ length: k + 1 }, (_, i) => (script[i] ?? 0) + (i === k ? 1 : 0));
    }
    return { spans, results };
  }

  /** Small stacks of small numbers, so that every result can be tried: a creature more or less changes everything. */
  function duel(seed: number, neighbour: boolean): { f: Field; name: string } {
    const rng = createRng(seed);
    const int = (from: number, to: number) => from + Math.floor(rng() * (to - from + 1));
    const some = (percent: number) => int(1, 100) <= percent;
    const widest = neighbour ? 1 : 3;
    const stats = (): Partial<CreatureDef> => {
      const minDamage = int(1, 4);
      return { hp: int(2, 14), minDamage, maxDamage: minDamage + int(1, widest) };
    };
    const reflect = { id: "damageReflect" as const, params: { percent: [20, 25, 30, 50][int(0, 3)] } };
    // No creature both drinks and sweeps.
    const mine = [...(!neighbour || some(75) ? [{ id: "doubleStrike" as const }] : []), ...(!neighbour && some(25) ? [{ id: "lifeDrain" as const }] : []), ...(some(20) ? [reflect] : []), ...(neighbour ? [{ id: "frontArcAttack" as const }] : [])];
    const theirs = [...(some(55) ? [reflect] : []), ...(some(25) ? [{ id: "lifeDrain" as const }] : []), ...(some(15) ? [{ id: "rebirth" as const, params: { percent: 50 } }] : [])];
    const most = neighbour ? 3 : 7;
    const f = field([5, 5], neighbour ? [[6, 5], [6, 4]] : [[6, 5]], { me: { ...stats(), abilities: mine }, foe: { ...stats(), abilities: theirs }, count: int(2, most), foeCount: int(2, most) });
    f.b.units.forEach((u) => {
      u.initialCount = u.count + int(0, 2);
      u.hp = int(1, table[u.creature].hp);
    });
    if (some(20)) f.foes[0].retaliationsLeft = 0;
    if (neighbour && some(40)) f.b.sides[1].banner = { unitId: 3, fallen: false, passable: false };
    return { f, name: `seed ${seed}: ${JSON.stringify([table.tMe, table.tFoe].map(({ hp, minDamage, maxDamage, abilities }) => ({ hp, minDamage, maxDamage, abilities })))} ${JSON.stringify(f.b.units.map((u) => [u.count, u.hp]))}` };
  }

  it.each([
    { what: "a double strike one against one", neighbour: false, seeds: 260, loose: 0.02 },
    { what: "a strike along an arc with another stack in it", neighbour: true, seeds: 260, loose: 0.05 },
  ])("$what: no result lies outside, and hardly more is foretold than can happen", ({ neighbour, seeds, loose }) => {
    let [results, wide, all, exact, spans] = [0, 0, 0, 0, 0];
    for (let seed = 1; seed <= seeds; seed++) {
      const { f, name } = duel(seed, neighbour);
      const p = strikePreview(f.state, f.b, f.me, { type: "melee", targetId: 2, place: from(5, 5) })!;
      const real = everyResult(f, neighbour ? [2, 3] : [2]);
      results += real.results;
      const foretold: Record<string, Span> = { "2": spanOf(p.target), answer: spanOf(p.retaliation), ...(neighbour ? { "3": spanOf(p.hits[0] ?? null) } : {}) };
      for (const [who, [min, max, killsMin, killsMax]] of Object.entries(real.spans)) {
        const [a, z, ka, kz] = foretold[who];
        if (a > min || z < max || ka > killsMin || kz < killsMax) expect.fail(`${name}: ${who} foretold ${foretold[who]}, happens ${real.spans[who]}`);
        // The losses are off by a creature or so, and seldom; the damage is as good as exact.
        if (killsMin - ka > 3 || kz - killsMax > 3) expect.fail(`${name}: losses of ${who} foretold ${foretold[who]}, happen ${real.spans[who]}`);
        exact += ka === killsMin && kz === killsMax ? 1 : 0;
        spans++;
        wide += min - a + (z - max);
        all += max - min;
      }
    }
    expect(results).toBeGreaterThan(20_000);
    expect(wide / all).toBeLessThan(loose);
    expect(exact / spans).toBeGreaterThan(0.75);
  }, 120_000);

  it("another stack that throws damage back and falls costs the attacker one creature more before the next blow", () => {
    // 20 with a top creature of 8 health; the boars before the target's other neighbour have 500 health together. A blow of
    // 499 on them burns 99 and leaves 18, one of 500 kills them, burns 100 and leaves 17: 357 and 357 on the last stack.
    const state = flatWorld(8, 8);
    const b = battleOf([
      { side: 0, creature: "lineMarshal", count: 20, x: 5, y: 5 },
      { side: 1, creature: "swordsman", count: 500, x: 6, y: 5 },
      { side: 1, creature: "bristleback", count: 15, x: 6, y: 4 },
      { side: 1, creature: "swordsman", count: 200, x: 6, y: 6 },
    ]);
    b.terrain = "sand";
    state.battle = b;
    const me = b.units[0];
    Object.assign(me, { hp: 8, path: ["commander"] });
    b.units[1].retaliationsLeft = 0;
    b.units[2].hp = 24;
    const copy: Rehearsal = Object.assign(structuredClone(b), { dealt: (lo: number, hi: number, _: BattleUnit, target: BattleUnit) => (target.id === 3 ? Math.min(hi, 500) : lo) });
    const events: BattleEvent[] = [];
    performStrike(state, copy, copy.units[0], { type: "attack", targetId: 2, from: { x: 5, y: 5 } }, events);
    const real = blows(events).filter((e) => e.targetId === 4);
    const [damage, killed] = [real.reduce((n, e) => n + e.damage, 0), real.reduce((n, e) => n + e.killed, 0)];
    expect(real.map((e) => e.damage)).toEqual([357, 357]);
    const hit = strikePreview(state, b, me, { type: "melee", targetId: 2, place: from(5, 5) })!.hits.find((h) => h.unitId === 4)!;
    expect(hit.min).toBe(damage);
    expect(hit.killsMin).toBeLessThanOrEqual(killed);
  });

  it("a strike along an arc with two other stacks in it: no result lies outside", () => {
    let results = 0;
    for (let seed = 1; seed <= 90; seed++) {
      const rng = createRng(seed);
      const int = (from: number, to: number) => from + Math.floor(rng() * (to - from + 1));
      const f = field([5, 5], [[6, 5], [6, 4], [6, 6]], { me: { hp: int(2, 5), minDamage: int(1, 3), abilities: [{ id: "frontArcAttack" }, ...(int(1, 4) > 1 ? [{ id: "doubleStrike" as const }] : [])] }, foe: { hp: int(2, 9), abilities: [{ id: "damageReflect", params: { percent: [20, 25, 30, 50][int(0, 3)] } }] }, count: int(2, 4), foeCount: int(1, 3) });
      table.tMe.maxDamage = table.tMe.minDamage + 1;
      f.b.units.forEach((u) => (u.hp = int(1, table[u.creature].hp)));
      f.foes[0].retaliationsLeft = 0;
      const p = strikePreview(f.state, f.b, f.me, { type: "melee", targetId: 2, place: from(5, 5) })!;
      const real = everyResult(f, [2, 3, 4]);
      results += real.results;
      for (const id of [3, 4]) {
        const [min, max, killsMin, killsMax] = real.spans[id];
        const [a, z, ka, kz] = spanOf(p.hits.find((h) => h.unitId === id) ?? null);
        if (a > min || z < max || ka > killsMin || kz < killsMax) expect.fail(`seed ${seed}: ${JSON.stringify([table.tMe, table.tFoe].map(({ hp, minDamage, maxDamage, abilities }) => ({ hp, minDamage, maxDamage, abilities })))} ${JSON.stringify(f.b.units.map((u) => [u.count, u.hp]))}: ${id} foretold ${[a, z, ka, kz]}, happens ${real.spans[id]}`);
      }
    }
    expect(results).toBeGreaterThan(20_000);
  }, 120_000);
});

describe("what the enemy has hidden stays hidden", () => {
  /** The straight way from (2, 5) to (6, 5) with a trap on every hex of the two columns before the target. */
  const trapped = (kind: string, side: Side, revealed: boolean) => {
    const f = field([2, 5], [[7, 5]]);
    f.b.spellObstacles = Array.from({ length: 11 }, (_, y) => [4, 5].map((x) => obstacle({ x, y }, kind, side, revealed, 500))).flat();
    return f;
  };
  it.each(["mine", "quicksand"])("%s: the path, the places, the forecast and the computer's choice are those of a clean field", (kind) => {
    const clean = field([2, 5], [[7, 5]]);
    const f = trapped(kind, 1, false);
    const asked = ({ state, b, me }: Field) => [
      movePath(state, b, me, { x: 6, y: 5 }),
      strikeOptions(state, b, me),
      strikePlaces(state, b, me, "melee", 2),
      strikePreview(state, b, me, { type: "melee", targetId: 2, place: from(6, 5) }),
      chooseAction(state, b),
    ];
    expect(asked(f)).toEqual(asked(clean));
    expect(asked(f)[3]).toMatchObject({ target: { min: 200, max: 400 } });
  });
  it("a trap the player sees counts: its own quicksand halts the stack before the strike", () => {
    const f = trapped("quicksand", 0, false);
    expect(strikePreview(f.state, f.b, f.me, { type: "melee", targetId: 2, place: from(6, 5) })).toMatchObject({ target: { min: 0, max: 0 }, retaliation: null });
  });
});

describe("movePath", () => {
  it("the hexes in order, and whose zone stops the move there", () => {
    const f = field([2, 5], [[7, 5]]);
    expect(movePath(...args(f), { x: 4, y: 5 })).toEqual({ hexes: [{ x: 3, y: 5 }, { x: 4, y: 5 }], flies: false, stoppedBy: [] });
    expect(movePath(...args(f), { x: 6, y: 5 })).toMatchObject({ stoppedBy: [2] });
    expect(movePath(...args(f), { x: 8, y: 5 }), "behind the zone").toBeNull();
    expect(movePath(...args(f), { x: 2, y: 5 }), "where it stands").toBeNull();
  });
  it("a flyer has its landing hex alone, whatever zones lie between", () => {
    const f = field([2, 5], [[4, 5], [6, 8]], { me: { abilities: [{ id: "flying" }] } });
    expect(movePath(...args(f), { x: 6, y: 5 })).toEqual({ hexes: [{ x: 6, y: 5 }], flies: true, stoppedBy: [] });
    expect(movePath(...args(f), { x: 5, y: 5 })).toEqual({ hexes: [{ x: 5, y: 5 }], flies: true, stoppedBy: [2] });
  });
});

function args(f: Field): [GameState, BattleState, BattleUnit] {
  return [f.state, f.b, f.me];
}
