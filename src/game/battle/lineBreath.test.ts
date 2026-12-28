// The breath along a line and what its elements leave. Oracle: docs/mechanics/line-breath.md — lines, damage and lengths
// of time are counted by hand. Field indices are written as hexes: at(x, y).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  applyAction,
  attackHexes,
  battleSteps,
  breathDamage,
  breathLine,
  breathsLeft,
  buildSiege,
  createBattle,
  isLegal,
  strikeOptions,
  strikePlaces,
  strikePreview,
  type BattleAction,
  type BattleEvent,
} from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { type BattleState, type BattleUnit, type Bonus, type GameState, type Hex, type Side, type SpellObstacle } from "../core";
import { MORALE_CHANCE } from "../config";
import { addHero, addMonster, battleOf, flatWorld, rngStateFor, versusMonster } from "../testing";
import { total, unitBonuses } from "../bonus";
import { castSpell } from "./spells";

const table = CREATURES as Record<string, CreatureDef>;
type Ability = CreatureDef["abilities"][number];
const breath = (element: string, length = 3, percent = 75, uses = 2): Ability => ({ id: "lineBreath", params: { element, length, percent, uses } });
/** Attack equals defense: ten breathe for 10 × 20…40 × 75 % = 150…300, and leave a fire of 10 × 30 × 25 % = 75. */
const plain = (stats: Partial<CreatureDef>): CreatureDef => ({ ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 40, speed: 9, hp: 1000, shots: 0, size: 1, abilities: [], ...stats }) as CreatureDef;
const KINDS: Record<string, Partial<CreatureDef>> = {
  bAcid: { abilities: [breath("acid")] },
  bIce: { abilities: [breath("ice")] },
  bFire: { abilities: [breath("fire")] },
  bLarge: { size: 2, abilities: [breath("acid")] },
  bLong: { abilities: [breath("acid", 4, 75, 3)] },
  bShort: { abilities: [breath("fire", 2)] },
  bPlain: {},
  bBig: { size: 2 },
  bNoFireSchool: { abilities: [{ id: "spellImmunity", params: { schools: ["fire"] } }] },
  bNoFireball: { abilities: [{ id: "spellImmunity", params: { spells: ["fireball"] } }] },
  bNoWater: { abilities: [{ id: "spellImmunity", params: { schools: ["water"], maxLevel: 5 } }] },
  bWax: { abilities: [{ id: "elementVulnerability", params: { spells: ["fireBlast"], percent: 100 } }] },
  bResists: { abilities: [{ id: "magicResistance", params: { percent: 100 } }, { id: "spellDamageReduction", params: { percent: 50 } }] },
  bPhoenix: { hp: 10, abilities: [{ id: "rebirth", params: { percent: 100 } }] },
  bBinder: { hp: 10, abilities: [{ id: "binding" }] },
  bFlyer: { abilities: [{ id: "flying" }] },
};
beforeAll(() => {
  for (const [id, stats] of Object.entries(KINDS)) table[id] = plain(stats);
});
afterAll(() => {
  for (const id of Object.keys(KINDS)) delete table[id];
});

type Placed = [side: Side, creature: string, x: number, y: number, count?: number];
const field = (...units: Placed[]): { state: GameState; b: BattleState; u: BattleUnit[] } => {
  const b = battleOf(units.map(([side, creature, x, y, count = 10]) => ({ side, creature, x, y, count })));
  return { state: flatWorld(10, 10), b, u: b.units };
};
const at = (x: number, y: number) => y * 15 + x;
const breathe = (direction: number): BattleAction => ({ type: "breathe", direction });
const of = <K extends BattleEvent["type"]>(events: BattleEvent[], type: K) => events.filter((e): e is Extract<BattleEvent, { type: K }> => e.type === type);
const hits = (events: BattleEvent[]) => of(events, "breathHit").map((e) => e.targetId);
const spell = (type: Bonus["type"], value: number, subtype?: string, mode: Bonus["mode"] = "add"): Bonus => ({ type, value, mode, ...(subtype && { subtype }), source: { kind: "spell", id: "slow" }, duration: { kind: "rounds", rounds: 5 } });
const fire = (x: number, y: number, damage: number, more: Partial<SpellObstacle> = {}): SpellObstacle => ({ hex: at(x, y), obstacle: "breathFire", side: 1, roundsLeft: 2, element: "fire", unitId: 99, damage, revealed: true, ...more });
const burning = (b: BattleState) => b.spellObstacles.filter((o) => o.obstacle === "breathFire").map((o) => o.hex);
/** The unit whose turn it is acts until the given one is active. */
const until = (state: GameState, b: BattleState, id: number): BattleEvent[] => {
  const events: BattleEvent[] = [];
  for (let n = 0; b.activeId !== id && b.winner === null && n < 40; n++) events.push(...applyAction(state, b, { type: "defend" }));
  return events;
};

describe("the line", () => {
  // Odd row 5: up and down to the right the first step adds one to x. Even row 4: the first step to the left takes one.
  const FROM: Record<string, { from: [number, number]; lines: number[][] }> = {
    "an odd row": {
      from: [7, 5],
      lines: [
        [at(8, 5), at(9, 5), at(10, 5)],
        [at(8, 4), at(8, 3), at(9, 2)],
        [at(7, 4), at(6, 3), at(6, 2)],
        [at(6, 5), at(5, 5), at(4, 5)],
        [at(7, 6), at(6, 7), at(6, 8)],
        [at(8, 6), at(8, 7), at(9, 8)],
      ],
    },
    "an even row": {
      from: [7, 4],
      lines: [
        [at(8, 4), at(9, 4), at(10, 4)],
        [at(7, 3), at(8, 2), at(8, 1)],
        [at(6, 3), at(6, 2), at(5, 1)],
        [at(6, 4), at(5, 4), at(4, 4)],
        [at(6, 5), at(6, 6), at(5, 7)],
        [at(7, 5), at(8, 6), at(8, 7)],
      ],
    },
  };
  for (const [name, { from, lines }] of Object.entries(FROM)) {
    it(`goes in six directions from ${name}`, () => {
      lines.forEach((line, direction) => {
        const end = line[2];
        const { state, b, u } = field([0, "bAcid", ...from], [1, "bPlain", end % 15, Math.floor(end / 15)]);
        expect(breathLine(state, b, u[0], direction), `direction ${direction}`).toEqual(line);
        expect(hits(applyAction(state, b, breathe(direction))), `direction ${direction}`).toEqual([2]);
      });
    });
  }

  it("of a large breather: forward from the head, backward from behind the tail, sideways from the head", () => {
    const foes: Placed[] = [[1, "bPlain", 10, 5], [1, "bPlain", 3, 5], [1, "bPlain", 8, 3], [1, "bPlain", 6, 8]];
    const lines = [[at(8, 5), at(9, 5), at(10, 5)], [at(8, 4), at(8, 3), at(9, 2)], null, [at(5, 5), at(4, 5), at(3, 5)], [at(7, 6), at(6, 7), at(6, 8)]];
    lines.forEach((line, direction) => {
      if (!line) return;
      const { state, b, u } = field([0, "bLarge", 7, 5], ...foes);
      expect(breathLine(state, b, u[0], direction)).toEqual(line);
      expect(hits(applyAction(state, b, breathe(direction)))).toHaveLength(1);
    });
    // The right side looks to the left: its tail is on the right.
    const { state, b, u } = field([1, "bLarge", 7, 5], [0, "bPlain", 9, 5]);
    expect(breathLine(state, b, u[0], 0)).toEqual([at(9, 5), at(10, 5), at(11, 5)]);
    expect(breathLine(state, b, u[0], 3)).toEqual([at(6, 5), at(5, 5), at(4, 5)]);
    expect(hits(applyAction(state, b, breathe(0)))).toEqual([2]);
  });

  it("ends at the edge of the field", () => {
    const { state, b, u } = field([0, "bAcid", 1, 5], [1, "bPlain", 0, 5]);
    expect(breathLine(state, b, u[0], 3)).toEqual([at(0, 5)]);
    expect(hits(applyAction(state, b, breathe(3)))).toEqual([2]);
    expect(breathLine(state, b, { ...u[0], x: 0 }, 3)).toEqual([]);
  });

  it("ends at an obstacle and at a blocking obstacle of a spell; fire, mines and stacks let it through", () => {
    const { state, b, u } = field([0, "bAcid", 5, 5], [1, "bPlain", 6, 5], [1, "bPlain", 8, 5]);
    b.obstacles = [at(8, 5)];
    expect(breathLine(state, b, u[0], 0)).toEqual([at(6, 5), at(7, 5)]);
    b.obstacles = [];
    b.spellObstacles = [{ ...fire(8, 5, 0), obstacle: "force" }];
    expect(breathLine(state, b, u[0], 0)).toEqual([at(6, 5), at(7, 5)]);
    b.spellObstacles = [fire(6, 5, 0), { ...fire(7, 5, 0), obstacle: "mine" }];
    expect(breathLine(state, b, u[0], 0)).toEqual([at(6, 5), at(7, 5), at(8, 5)]);
    expect(hits(applyAction(state, b, breathe(0)))).toEqual([2, 3]);
  });

  it("ends at a standing wall and an intact gate, for the defenders too; a breach and a broken gate let it through", () => {
    const siege = buildSiege(SIEGE_LAYOUTS.standard, 1);
    const { state, b, u } = field([0, "bLong", 0, 0], [1, "bLong", 14, 0], [0, "bPlain", 0, 10], [1, "bPlain", 14, 10]);
    b.siege = siege;
    b.obstacles = [...(SIEGE_LAYOUTS.standard.fixed ?? [])];
    const beside = (hex: number, out: number) => ({ x: (hex % 15) + out, y: Math.floor(hex / 15) });
    const wall = siege.walls[0];
    const gate = siege.gate.hexes[0];
    for (const [part, hex] of [[wall, wall.hexes[0]], [siege.gate, gate]] as const) {
      Object.assign(u[0], beside(hex, -1));
      Object.assign(u[1], beside(hex, 1));
      b.activeId = 1;
      expect(breathLine(state, b, u[0], 0)).toEqual([]);
      expect(breathLine(state, b, u[1], 3)).toEqual([]);
      expect(isLegal(state, b, breathe(0))).toBe(false);
      part.hp = 0;
      expect(breathLine(state, b, u[0], 0)).toEqual([hex, hex + 1, hex + 2, hex + 3].filter((i) => Math.floor(i / 15) === Math.floor(hex / 15)));
      expect(breathLine(state, b, u[1], 3)).toHaveLength(4);
      expect(hits(applyAction(state, b, breathe(0)))).toContain(2);
    }
  });
});

describe("whom it hits", () => {
  it("a large target on two hexes of the line once, one's own, and a machine; nobody answers", () => {
    const { state, b, u } = field([0, "bLong", 4, 5], [1, "bBig", 5, 5], [0, "bPlain", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 0, 0]);
    Object.assign(u[3], { machine: "ballista", creature: "ballista", count: 1, hp: 250 });
    const events = applyAction(state, b, breathe(0));
    expect(hits(events)).toEqual([2, 3, 4]);
    expect(of(events, "strike")).toEqual([]);
    expect(u[1].retaliationsLeft).toBe(1);
    expect(u.map((x) => x.count * 1000 - (1000 - x.hp) < 10_000)).toEqual([false, true, true, true, false]);
  });

  it("only a direction with an enemy is allowed: one's own alone is not enough, a machine of the enemy is", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [0, "bPlain", 8, 5], [1, "bPlain", 5, 5], [1, "bPlain", 0, 0]);
    expect([0, 1, 2, 3, 4, 5].filter((d) => isLegal(state, b, breathe(d)))).toEqual([3]);
    Object.assign(u[2], { machine: "ammoCart", creature: "ammoCart", count: 1 });
    expect(isLegal(state, b, breathe(3))).toBe(true);
    for (const d of [6, -3, 3.5, NaN]) expect(isLegal(state, b, breathe(d))).toBe(false);
    expect(strikePlaces(state, b, u[0], "lineBreath", 3)).toEqual({ places: [{ direction: 3 }] });
    expect(strikePlaces(state, b, u[0], "lineBreath", 4)).toEqual({ refusal: "tooFar" });
  });

  it("a subjugated breather spares nobody and aims at those it fights against now", () => {
    const { state, b, u } = field([1, "bAcid", 7, 5], [1, "bPlain", 8, 5], [0, "bPlain", 5, 5]);
    u[0].effects.push({ ...spell("control", 1, "hypnotize"), source: { kind: "spell", id: "hypnotize" } });
    u[0].side = 0;
    expect([0, 3].map((d) => isLegal(state, b, breathe(d)))).toEqual([true, false]);
  });

  it("the forecast names whom the breath hits and holds what it does", () => {
    for (let rngState = 1; rngState <= 40; rngState++) {
      const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5, 3], [0, "bBig", 10, 5], [1, "bNoWater", 0, 0]);
      b.rngState = rngState;
      const preview = strikePreview(state, b, u[0], { type: "lineBreath", targetId: 2, place: { direction: 0 } })!;
      expect([preview.target.min, preview.target.max, preview.hits.map((h) => [h.unitId, h.side, h.min, h.max])]).toEqual([150, 300, [[3, 0, 150, 300]]]);
      expect([preview.retaliation, preview.helpers, preview.terms]).toEqual([null, [], []]);
      for (const e of of(applyAction(state, b, breathe(0)), "breathHit")) expect(e.damage >= 150 && e.damage <= 300).toBe(true);
    }
  });
});

describe("the damage", () => {
  const range = (change: (f: ReturnType<typeof field>) => void = () => {}, target = "bPlain", breather = "bAcid") => {
    const f = field([0, breather, 7, 5], [1, target, 8, 5], [1, "bPlain", 0, 0], [0, "bPlain", 9, 5]);
    change(f);
    return breathDamage(f.state, f.b, f.u[0], f.u[1]);
  };

  it("is the percent of the ordinary damage, attack against defense by the general formula", () => {
    expect(range()).toEqual([150, 300]);
    // Four points of attack more: +20 %. Four points less: −10 %.
    expect(range(({ u }) => u[0].effects.push(spell("attack", 4)))).toEqual([180, 360]);
    expect(range(({ u }) => u[1].effects.push(spell("defense", 4)))).toEqual([135, 270]);
    expect(range(({ u }) => (u[0].count = 5))).toEqual([75, 150]);
  });

  it("counts what changes the roll, the totals or all damage taken", () => {
    expect(range(({ u }) => u[0].effects.push(spell("damageRoll", 0, "max")))).toEqual([300, 300]);
    expect(range(({ u }) => u[0].effects.push(spell("damageRoll", 0, "min")))).toEqual([150, 150]);
    expect(range(({ u }) => u[1].effects.push(spell("damageReductionPercent", 50)))).toEqual([75, 150]);
    // Frenzy: 10 of defense become attack, +50 %.
    expect(range(({ u }) => u[0].effects.push(spell("defenseToAttackPercent", 100)))).toEqual([225, 450]);
    // Defending: 20 % of 10 more defense, −5 %.
    expect(range(({ u }) => (u[1].defending = true))[0]).toBe(142);
  });

  it("leaves out what belongs to a blow or a shot, surround, relief and luck", () => {
    for (const type of ["meleeDamagePercent", "rangedDamagePercent", "meleeAttack", "rangedAttack"] as const) expect(range(({ u }) => u[0].effects.push(spell(type, 50))), type).toEqual([150, 300]);
    for (const kind of ["melee", "ranged"]) expect(range(({ u }) => u[1].effects.push(spell("strikeDamageReductionPercent", 50, kind))), kind).toEqual([150, 300]);
    expect(range(({ b }) => (b.relief = [{ x: 7, y: 5, kind: "hill" }, { x: 8, y: 5, kind: "hill" }]))).toEqual([150, 300]);
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5]);
    u[0].effects.push(spell("luck", 3));
    b.rngState = rngStateFor((r) => r < 0.001);
    const events = applyAction(state, b, breathe(0));
    expect(of(events, "luckTriggered")).toEqual([]);
    expect(of(events, "breathHit")[0].damage).toBe(150);
  });

  it("is rolled for each target apart", () => {
    const { state, b } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 9, 5]);
    b.rngState = rngStateFor((r) => r < 0.001, (r) => r > 0.999);
    expect(of(applyAction(state, b, breathe(0)), "breathHit").map((e) => e.damage)).toEqual([150, 300]);
  });

  it("spares the immune by the school or a spell of the element, and gives them no effect; magic resistance and the level do nothing", () => {
    for (const immune of ["bNoFireSchool", "bNoFireball"]) {
      const { state, b, u } = field([0, "bFire", 7, 5], [1, immune, 8, 5]);
      const events = applyAction(state, b, breathe(0));
      expect(of(events, "breathHit"), immune).toMatchObject([{ targetId: 2, damage: 0, killed: 0, immune: true }]);
      expect([u[1].count, u[1].hp, u[1].effects]).toEqual([10, 1000, []]);
    }
    expect(range(undefined, "bNoFireSchool", "bIce")).toEqual([150, 300]);
    expect(range(undefined, "bNoWater", "bIce")).toEqual([150, 300]);
    expect(range(undefined, "bResists", "bFire")).toEqual([150, 300]);
    expect(range(({ u }) => u[1].effects.push(spell("spellSchoolProtectionPercent", 50, "fire"), spell("magicResistance", 100)), "bPlain", "bFire")).toEqual([150, 300]);
  });

  it("is greater by the percent of a vulnerable one, in its element only", () => {
    expect(range(undefined, "bWax", "bFire")).toEqual([300, 600]);
    expect(range(undefined, "bWax", "bIce")).toEqual([150, 300]);
  });

  it("the present creatures breathe as their table says", () => {
    const of4 = (id: string) => CREATURES[id].abilities.find((a) => a.id === "lineBreath")?.params;
    expect(of4("emeraldSerpent")).toMatchObject({ element: "acid", length: 3 });
    expect(of4("ancientSerpent")).toEqual(of4("emeraldSerpent"));
    expect(of4("fireSpirit")).toEqual({ element: "fire", length: 2, percent: 75, uses: 2 });
    expect(of4("waterSpirit")).toEqual({ element: "ice", length: 3, percent: 60, uses: 2 });
  });
});

describe("the action", () => {
  it("spends a use; without one left it is refused and nothing restores it", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5]);
    expect(breathsLeft(u[0])).toBe(2);
    for (const left of [1, 0]) {
      expect(strikeOptions(state, b, u[0])).toContainEqual({ type: "lineBreath", refusal: null, left: left + 1 });
      expect(applyAction(state, b, breathe(0)).length).toBeGreaterThan(0);
      expect(breathsLeft(u[0])).toBe(left);
      until(state, b, 1);
    }
    expect(isLegal(state, b, breathe(0))).toBe(false);
    expect(strikeOptions(state, b, u[0])).toContainEqual({ type: "lineBreath", refusal: "noUses", left: 0 });
  });

  it("a creature with a line of four and three uses needs no code", () => {
    const { state, b, u } = field([0, "bLong", 4, 5], [1, "bPlain", 8, 5]);
    expect(breathLine(state, b, u[0], 0)).toHaveLength(4);
    for (let n = 0; n < 3; n++) {
      expect(hits(applyAction(state, b, breathe(0)))).toEqual([2]);
      until(state, b, 1);
    }
    expect(isLegal(state, b, breathe(0))).toBe(false);
  });

  it("is done with an enemy beside, from where the stack stands, and takes the turn", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5]);
    expect(attackHexes(state, b, u[0], u[1])).toContainEqual({ x: 7, y: 5 });
    const events = applyAction(state, b, breathe(0));
    expect(hits(events)).toEqual([2]);
    expect([u[0].x, u[0].y, b.activeId]).toEqual([7, 5, 2]);
  });

  it("may be followed by the action of good morale, and settles the banner", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5], [0, "bPlain", 0, 0]);
    b.sides[0].banner = { unitId: 3, fallen: false, passable: true };
    u[0].effects.push(spell("morale", 3));
    b.rngState = rngStateFor(() => true, (r) => r < MORALE_CHANCE[3]);
    const events = applyAction(state, b, breathe(0));
    expect(hits(events)).toEqual([2]);
    expect(of(events, "moraleTriggered")).toMatchObject([{ unitId: 1, good: true }]);
    expect([b.activeId, b.sides[0].banner!.passable]).toEqual([1, false]);
  });

  it("the last stack of a side killed by it ends the battle", () => {
    const { state, b } = field([0, "bAcid", 7, 5], [1, "bBinder", 9, 5, 3]);
    const events = applyAction(state, b, breathe(0));
    expect(of(events, "unitDied")).toEqual([{ type: "unitDied", unitId: 2 }]);
    expect(b.winner).toBe(0);
  });

  it("one log of commands gives one state", () => {
    const play = () => {
      const { state, b } = field([0, "bFire", 4, 5], [1, "bPlain", 6, 5, 40], [0, "bIce", 8, 5], [1, "bAcid", 11, 5]);
      const log: BattleAction[] = [];
      const events: BattleEvent[] = [];
      for (let n = 0; n < 24 && b.winner === null; n++) {
        const direction = [0, 1, 2, 3, 4, 5].find((d) => isLegal(state, b, breathe(d)));
        log.push(direction === undefined ? { type: "defend" } : breathe(direction));
        events.push(...applyAction(state, b, log[n]));
      }
      expect(log.filter((action) => action.type === "breathe")).toHaveLength(6);
      return { b, log, events };
    };
    const [first, second] = [play(), play()];
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    // Saved between two actions and read again, the battle goes on to the same state.
    const { state, b } = field([0, "bFire", 4, 5], [1, "bPlain", 6, 5, 40], [0, "bIce", 8, 5], [1, "bAcid", 11, 5]);
    let read = b;
    for (const action of first.log) {
      applyAction(state, read, action);
      read = JSON.parse(JSON.stringify(read)) as BattleState;
    }
    expect(JSON.stringify(read)).toBe(JSON.stringify(first.b));
  });
});

describe("acid", () => {
  it("takes three points of defense for two rounds; a second one renews it and does not add up", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5]);
    const defense = () => total(unitBonuses(state, b, 2), "defense");
    const events = applyAction(state, b, breathe(0));
    expect(of(events, "breathEffect")).toEqual([{ type: "breathEffect", unitId: 2, element: "acid" }]);
    expect([defense(), u[1].effects[0].source, u[1].effects[0].duration]).toEqual([7, { kind: "breath", id: "acid" }, { kind: "rounds", rounds: 2 }]);
    until(state, b, 1);
    expect([b.round, defense()]).toEqual([2, 7]);
    applyAction(state, b, breathe(0));
    expect([defense(), u[1].effects.length]).toEqual([7, 1]);
    u[0].breathsLeft = 0;
    until(state, b, 1);
    expect([b.round, defense()]).toEqual([3, 7]);
    applyAction(state, b, { type: "defend" });
    const ended = until(state, b, 1);
    expect([b.round, defense(), of(ended, "breathEffectEnded")]).toEqual([4, 10, [{ type: "breathEffectEnded", unitId: 2, element: "acid" }]]);
  });

  it("does not touch the dead", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bBinder", 8, 5, 3], [1, "bPlain", 0, 0]);
    applyAction(state, b, breathe(0));
    expect([u[1].count, u[1].effects]).toEqual([0, []]);
  });
});

describe("ice", () => {
  const cold = (u: BattleUnit) => u.effects.filter((e) => e.source.kind === "breath").length;

  it("takes a quarter of the speed until the target's next turn ends, and the steps follow the table", () => {
    const { state, b, u } = field([0, "bIce", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 0, 0]);
    expect(battleSteps(state, b, u[1])).toBe(5);
    applyAction(state, b, breathe(0));
    // 9 − 25 % = 6 (rounded down): four steps.
    expect([total(unitBonuses(state, b, 2), "speed"), battleSteps(state, b, u[1])]).toEqual([6, 4]);
    expect([b.activeId, cold(u[1])]).toEqual([2, 1]);
    const events = applyAction(state, b, { type: "defend" });
    expect([cold(u[1]), battleSteps(state, b, u[1])]).toEqual([0, 5]);
    expect(of(events, "breathEffectEnded")).toEqual([{ type: "breathEffectEnded", unitId: 2, element: "ice" }]);
  });

  it("is renewed, not added; a target that has had its turn keeps it through the next one", () => {
    const { state, b, u } = field([1, "bPlain", 8, 5], [0, "bIce", 7, 5], [0, "bIce", 9, 5]);
    applyAction(state, b, { type: "defend" });
    applyAction(state, b, breathe(0));
    applyAction(state, b, breathe(3));
    expect([b.round, b.activeId, cold(u[0]), total(unitBonuses(state, b, 1), "speed")]).toEqual([2, 3, 1, 6]);
    until(state, b, 1);
    expect(cold(u[0])).toBe(1);
    applyAction(state, b, { type: "defend" });
    expect(cold(u[0])).toBe(0);
  });

  it("waiting does not end the turn; a lost turn does", () => {
    const { state, b, u } = field([0, "bIce", 7, 5], [1, "bPlain", 8, 5], [0, "bPlain", 0, 0]);
    applyAction(state, b, breathe(0));
    applyAction(state, b, { type: "wait" });
    expect(cold(u[1])).toBe(1);
    until(state, b, 2);
    expect(cold(u[1])).toBe(1);
    applyAction(state, b, { type: "defend" });
    expect(cold(u[1])).toBe(0);

    const lost = field([0, "bIce", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 0, 0]);
    lost.u[1].effects.push(spell("morale", -3));
    lost.b.rngState = rngStateFor(() => true, (r) => r < MORALE_CHANCE[-3]);
    const events = applyAction(lost.state, lost.b, breathe(0));
    expect(of(events, "moraleTriggered")).toMatchObject([{ unitId: 2, good: false }]);
    expect([cold(lost.u[1]), lost.b.activeId]).toEqual([0, 3]);
  });

  it("lasts through both actions of good morale", () => {
    const { state, b, u } = field([0, "bIce", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 0, 0]);
    u[1].effects.push(spell("morale", 3));
    applyAction(state, b, breathe(0));
    b.rngState = rngStateFor((r) => r < MORALE_CHANCE[3]);
    applyAction(state, b, { type: "move", to: { x: 9, y: 5 } });
    expect([b.activeId, u[1].goodMoraleUsed, cold(u[1])]).toEqual([2, true, 1]);
    applyAction(state, b, { type: "defend" });
    expect(cold(u[1])).toBe(0);
  });
});

describe("fire on the ground", () => {
  it("burns on every hex of the line until the next turn of the breather begins", () => {
    const { state, b, u } = field([0, "bFire", 7, 5], [1, "bNoFireSchool", 9, 5], [1, "bPlain", 0, 0]);
    applyAction(state, b, breathe(0));
    expect(burning(b)).toEqual([at(8, 5), at(9, 5), at(10, 5)]);
    expect(b.spellObstacles[0]).toEqual({ hex: at(8, 5), obstacle: "breathFire", side: 0, roundsLeft: 2, element: "fire", unitId: 1, damage: 75, revealed: true });
    applyAction(state, b, { type: "defend" });
    expect([b.round, burning(b).length]).toEqual([1, 3]);
    applyAction(state, b, { type: "defend" });
    expect([b.round, b.activeId, burning(b)]).toEqual([2, 1, []]);
    expect(u[0].count).toBe(10);
  });

  it("goes out also when the breather loses that turn; not when it waits before its action, nor by its own good morale", () => {
    const { state, b, u } = field([0, "bFire", 7, 5], [1, "bNoFireSchool", 9, 5], [1, "bPlain", 0, 0]);
    u[0].effects.push(spell("morale", 3));
    b.rngState = rngStateFor((r) => r < MORALE_CHANCE[3]);
    // The immune one takes no roll: the first is the morale.
    applyAction(state, b, breathe(0));
    expect([b.activeId, u[0].goodMoraleUsed, burning(b).length]).toEqual([1, true, 3]);
    applyAction(state, b, { type: "defend" });
    expect(burning(b)).toHaveLength(3);
    u[0].effects = [{ ...spell("control", 0, "blind"), source: { kind: "spell", id: "blind" } }];
    until(state, b, 3);
    applyAction(state, b, { type: "defend" });
    expect([b.round, burning(b)]).toEqual([2, []]);
  });

  it("without the breather burns to the end of the round after the one it breathed in", () => {
    const { state, b, u } = field([0, "bFire", 7, 5], [1, "bNoFireSchool", 9, 5], [0, "bPlain", 0, 0]);
    applyAction(state, b, breathe(0));
    u[0].count = 0;
    const seen: [number, number][] = [];
    const events: BattleEvent[] = [];
    while (b.round < 3) {
      seen.push([b.round, burning(b).length]);
      events.push(...applyAction(state, b, { type: "defend" }));
    }
    expect(seen).toEqual([[1, 3], [1, 3], [2, 3], [2, 3]]);
    expect([burning(b), of(events, "hexObstacleRemoved").length]).toEqual([[], 3]);
  });

  const walkOver = (creature: string, fires: SpellObstacle[], to: Hex, start: Hex = { x: 5, y: 5 }) => {
    const { state, b, u } = field([0, creature, start.x, start.y], [1, "bPlain", 14, 10], [0, "bPlain", 0, 0]);
    b.spellObstacles = fires;
    return { events: applyAction(state, b, { type: "move", to }), u, b, state };
  };
  const damages = (events: BattleEvent[]) => of(events, "burned").map((e) => [e.unitId, e.damage]);

  it("hurts whoever enters it, once in a turn, also when the turn ends on it", () => {
    expect(damages(walkOver("bPlain", [fire(6, 5, 75)], { x: 6, y: 5 }).events)).toEqual([[1, 75]]);
    // Obstacles on both sides leave the one way through the fire.
    const { state, b, u } = field([0, "bPlain", 0, 5], [1, "bPlain", 14, 10], [0, "bPlain", 9, 9]);
    b.obstacles = [at(0, 4), at(1, 4), at(0, 6), at(1, 6), at(2, 4), at(2, 6)];
    b.spellObstacles = [fire(1, 5, 75), fire(2, 5, 75)];
    const events = applyAction(state, b, { type: "move", to: { x: 3, y: 5 } });
    expect(damages(events)).toEqual([[1, 75]]);
    expect([u[0].hp, u[0].burnt]).toEqual([925, undefined]);
  });

  it("hurts whoever ends its turn on it, by any action, a lost turn too; waiting does not end a turn", () => {
    const { state, b, u } = field([0, "bPlain", 5, 5], [1, "bPlain", 9, 5], [1, "bPlain", 14, 10]);
    b.spellObstacles = [fire(5, 5, 75), fire(9, 5, 40)];
    expect(damages(applyAction(state, b, { type: "wait" }))).toEqual([]);
    u[2].effects.push({ ...spell("control", 0, "blind"), source: { kind: "spell", id: "blind" } });
    b.spellObstacles.push(fire(14, 10, 30));
    const events = applyAction(state, b, { type: "defend" });
    expect(damages(events)).toEqual([[2, 40], [3, 30]]);
    expect(b.activeId).toBe(1);
    expect(damages(applyAction(state, b, { type: "defend" }))[0]).toEqual([1, 75]);
  });

  it("both actions of good morale are one turn", () => {
    const { state, b, u } = field([0, "bPlain", 5, 5], [1, "bPlain", 14, 10]);
    b.spellObstacles = [fire(6, 5, 75)];
    u[0].effects.push(spell("morale", 3));
    b.rngState = rngStateFor((r) => r < MORALE_CHANCE[3]);
    expect(damages(applyAction(state, b, { type: "move", to: { x: 6, y: 5 } }))).toEqual([[1, 75]]);
    expect([b.activeId, u[0].burnt]).toEqual([1, true]);
    expect(damages(applyAction(state, b, { type: "defend" }))).toEqual([]);
    expect(u[0].burnt).toBeUndefined();
  });

  it("of several fires under a stack, on one hex or on two, only the strongest hurts", () => {
    expect(damages(walkOver("bPlain", [fire(6, 5, 30), fire(6, 5, 75, { unitId: 98 }), fire(6, 5, 50, { unitId: 97 })], { x: 6, y: 5 }).events)).toEqual([[1, 75]]);
    const { state, b } = field([0, "bBig", 6, 5], [1, "bPlain", 14, 10]);
    b.spellObstacles = [fire(6, 5, 30), fire(5, 5, 60)];
    expect(damages(applyAction(state, b, { type: "defend" }))).toEqual([[1, 60]]);
  });

  it("touches a flyer only where it lands", () => {
    expect(damages(walkOver("bFlyer", [fire(6, 5, 75), fire(7, 5, 75)], { x: 8, y: 5 }).events)).toEqual([]);
    expect(damages(walkOver("bFlyer", [fire(8, 5, 75)], { x: 8, y: 5 }).events)).toEqual([[1, 75]]);
  });

  it("hurts both sides, the vulnerable by their percent more, the immune not", () => {
    for (const side of [0, 1] as const) expect(damages(walkOver("bPlain", [fire(6, 5, 75, { side })], { x: 6, y: 5 }).events)).toEqual([[1, 75]]);
    expect(damages(walkOver("bWax", [fire(6, 5, 75)], { x: 6, y: 5 }).events)).toEqual([[1, 150]]);
    for (const immune of ["bNoFireSchool", "bNoFireball"]) expect(damages(walkOver(immune, [fire(6, 5, 75)], { x: 6, y: 5 }).events)).toEqual([]);
  });

  it("lies on relief and on a hex with another obstacle that does not block", () => {
    const { state, b } = field([0, "bFire", 7, 5], [1, "bPlain", 9, 5]);
    b.relief = [{ x: 8, y: 5, kind: "forest" }];
    b.spellObstacles = [{ ...fire(9, 5, 0), obstacle: "quicksand" }];
    applyAction(state, b, breathe(0));
    expect(burning(b)).toEqual([at(8, 5), at(9, 5), at(10, 5)]);
  });
});

describe("removing and dying", () => {
  const hero = (spells: string[]) => {
    const state = flatWorld(20, 20);
    const h = addHero(state, { x: 1, y: 1, army: [{ creature: "bPlain", count: 10 }], spells, book: true });
    h.mana = 100;
    h.skills = [{ id: "waterMagic", level: 3 }];
    const b = battleOf([{ side: 0, creature: "bPlain", count: 10, x: 5, y: 5 }, { side: 1, creature: "bFire", count: 10, x: 9, y: 5 }]);
    b.sides[0].heroId = h.id;
    b.sides[0].owner = h.owner;
    return { state, b, u: b.units };
  };

  it("dispelling takes acid and cold off, and at the expert level the fire off the field", () => {
    const { state, b, u } = hero(["dispel"]);
    for (const [id, type] of [["acid", "defense"], ["ice", "speed"]] as const) u[0].effects.push({ type, value: -3, mode: "add", source: { kind: "breath", id }, duration: { kind: "rounds", rounds: 2 } });
    b.spellObstacles = [fire(7, 5, 75)];
    const events = castSpell(state, b, { type: "cast", spell: "dispel", target: null });
    expect([u[0].effects, burning(b)]).toEqual([[], []]);
    expect(of(events, "breathEffectEnded").map((e) => e.element)).toEqual(["acid", "ice"]);
  });

  it("curing takes them off as harmful ones; removing an obstacle puts out one hex", () => {
    const { state, b, u } = hero(["cure", "removeObstacle"]);
    u[0].effects.push({ type: "defense", value: -3, mode: "add", source: { kind: "breath", id: "acid" }, duration: { kind: "rounds", rounds: 2 } });
    castSpell(state, b, { type: "cast", spell: "cure", target: null });
    expect(u[0].effects).toEqual([]);
    b.sides[0].castThisRound = false;
    b.spellObstacles = [fire(7, 5, 75), fire(8, 5, 75)];
    castSpell(state, b, { type: "cast", spell: "removeObstacle", target: { x: 7, y: 5 } });
    expect(burning(b)).toEqual([at(8, 5)]);
  });

  it("a death by breath and a death by fire go through the hooks of every death: banner, rebirth, bonds, copies", () => {
    const byBreath = (f: ReturnType<typeof field>) => applyAction(f.state, f.b, breathe(0));
    const byFire = (f: ReturnType<typeof field>) => {
      f.b.spellObstacles = [fire(8, 5, 5000)];
      f.b.activeId = 2;
      f.b.queue = [3, 4, 1];
      return applyAction(f.state, f.b, { type: "defend" });
    };
    for (const kill of [byBreath, byFire]) {
      const banner = field([0, "bAcid", 7, 5], [1, "bBinder", 8, 5, 3], [1, "bPlain", 0, 0], [0, "bPlain", 0, 9]);
      banner.b.sides[1].banner = { unitId: 2, fallen: false, passable: false };
      banner.u[0].boundBy = 2;
      expect(of(kill(banner), "bannerFallen")).toMatchObject([{ side: 1, unitId: 2 }]);
      expect([banner.b.sides[1].banner!.fallen, banner.u[0].boundBy]).toEqual([true, undefined]);

      const reborn = field([0, "bAcid", 7, 5], [1, "bPhoenix", 8, 5, 3], [1, "bPlain", 0, 0], [0, "bPlain", 0, 9]);
      kill(reborn);
      expect([reborn.u[1].count > 0, reborn.u[1].reborn]).toEqual([true, true]);

      const copy = field([0, "bAcid", 7, 5], [1, "bBinder", 8, 5, 3], [1, "bBinder", 0, 0], [0, "bPlain", 0, 9]);
      copy.u[2].cloneOf = 2;
      kill(copy);
      expect([copy.u[1].count, copy.u[2].count, copy.b.winner]).toEqual([0, 0, 0]);
    }
  });

  it("a copy vanishes at the first damage; a blinded stack is freed by the breath", () => {
    const { state, b, u } = field([0, "bAcid", 7, 5], [1, "bPlain", 8, 5], [1, "bPlain", 9, 5], [1, "bPlain", 0, 0]);
    u[1].cloneOf = 4;
    u[2].effects.push({ ...spell("control", 0, "blind"), source: { kind: "spell", id: "blind" } });
    applyAction(state, b, breathe(0));
    expect([u[1].count, u[2].effects.some((e) => e.type === "control")]).toEqual([0, false]);
  });

  it("the last stack of a side that burns at the end of its turn ends the battle", () => {
    const { state, b } = field([1, "bBinder", 5, 5, 3], [0, "bPlain", 9, 9]);
    b.spellObstacles = [fire(5, 5, 5000)];
    const events = applyAction(state, b, { type: "defend" });
    expect([b.winner, events.at(-1)]).toEqual([0, { type: "battleEnded", winner: 0 }]);
  });

  it("a new battle gives every breather its supply and nobody else one", () => {
    const state = flatWorld(20, 20);
    const h = addHero(state, { x: 1, y: 1, army: [{ creature: "bLong", count: 1 }, { creature: "bPlain", count: 1 }] });
    const m = addMonster(state, { x: 2, y: 1, creature: "bFire", count: 1 });
    const b = createBattle(state, versusMonster(h.id, m.id));
    expect(b.units.filter((x) => x.machine === null).map((x) => x.breathsLeft)).toEqual([3, undefined, 2]);
  });
});
