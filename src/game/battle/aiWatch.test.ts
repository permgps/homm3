// What a side played with a tactic remembers between its decisions: when the end of the guard is seen, that it is for good,
// and that a tactic chosen anew begins afresh, wherever the stacks stand. Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { afterEach, describe, expect, it } from "vitest";
import { actingSide, applyAction, autoResolve, buildSiege, chooseAction, chooseTurn, hexDistance, isLegal, type BattleAction, type GuardWatch } from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { AI_GUARD_RADIUS } from "../config";
import type { BattleState, BattleTactic, BattleUnit, GameState, Side } from "../core";
import { battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});
/** Attack and defense 5, damage 10, health 100, speed 5 (four steps), AI value 100, one hex, no shots. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", attack: 5, defense: 5, minDamage: 10, maxDamage: 10, hp: 100, speed: 5, shots: 0, size: 1, aiValue: 100, abilities: [], ...stats };
  added.push(id);
  return id;
}
const archer = (stats: Partial<CreatureDef> = {}) => creature("tArcher", { shots: 24, abilities: [{ id: "shooter" }], ...stats });

type Spec = Parameters<typeof battleOf>[0][number];
type Fight = { state: GameState; b: BattleState };
const own = (id: string, x: number, y: number, count = 10): Spec => ({ side: 0, creature: id, count, x, y });
const foe = (id: string, x: number, y: number, count = 10): Spec => ({ side: 1, creature: id, count, x, y });
function field(units: Spec[], change: (b: BattleState) => void = () => {}): Fight {
  const state = flatWorld(8, 8);
  const b = battleOf(units);
  b.terrain = "sand";
  b.queue.sort((p, q) => p - q);
  state.battle = b;
  change(b);
  return { state, b };
}
const effect = (subtype: string, rounds: number): BattleUnit["effects"][number] => ({ type: "control", subtype, value: 0, mode: "add", source: { kind: "spell", id: subtype }, duration: { kind: "rounds", rounds } });

/** A side played by hand of the test: it hands the watch from one decision to the next, as the battle screen does. */
class Player {
  watch: GuardWatch | null = null;
  constructor(
    readonly f: Fight,
    public tactic: BattleTactic = "guard",
    readonly side: Side = 0,
  ) {}
  /** Chooses the tactic, the same one again included. */
  choose(tactic: BattleTactic): void {
    this.tactic = tactic;
    this.watch = null;
  }
  decide(): BattleAction {
    const turn = chooseTurn(this.f.state, this.f.b, this.tactic, this.watch);
    this.watch = turn.watch;
    return turn.action;
  }
  /** Plays both sides until `until`; `seen` gets every action of this side before it is done. */
  play(until: (b: BattleState) => boolean, seen: (unit: BattleUnit, action: BattleAction) => void = () => {}): void {
    const { state, b } = this.f;
    for (let i = 0; i < 3000 && b.winner === null && !until(b); i++) {
      const unit = b.units.find((u) => u.id === b.activeId)!;
      const mine = actingSide(b) === this.side;
      const action = mine ? this.decide() : chooseAction(state, b);
      expect(isLegal(state, b, action)).toBe(true);
      if (mine) seen({ ...unit }, action);
      applyAction(state, b, action);
    }
  }
}
const rush = ({ state, b }: Fight): BattleAction => chooseAction(state, b, "rush");
const shooters = (b: BattleState, side: Side = 0) => b.units.filter((u) => u.side === side && u.count > 0 && u.shots > 0 && u.machine === null);
/** The distance of a hex to the nearest shooter of the side. */
const away = (b: BattleState, hex: { x: number; y: number }, side: Side = 0) => Math.min(...shooters(b, side).map((s) => hexDistance(s, hex)));
const guards = (b: BattleState) => b.units.filter((u) => u.side === 0 && u.count > 0 && u.shots === 0 && u.machine === null);
/** The place in which the action leaves the stack. */
const placeOf = (unit: { x: number; y: number }, action: BattleAction) => (action.type === "move" ? action.to : action.type === "attack" ? action.from : unit);
/** Same stack, a later round, its waiting over: what the next look at the battle finds. */
const nextRound = (b: BattleState) => void (b.round += 1);
const waited = (b: BattleState) => void (b.units[0].waited = true);

describe("an enemy that comes to strike a guard in its place comes", () => {
  /** The exchange of shots is lost, 10 archers against 30, and one stack of the enemy walks in. */
  const lost = (x: number, stats: Partial<CreatureDef> = {}): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0), foe("tArcher", 14, 0, 30), foe(creature("tComer", stats), x, 0)];

  it.each([6, 8])("the walker at column %i: the guard stays beside its archer, round after round", (x) => {
    const p = new Player(field(lost(x), waited));
    for (let k = 0; k < 4; k++, nextRound(p.f.b)) {
      const action = p.decide();
      expect(action).not.toEqual(rush(p.f));
      expect(away(p.f.b, placeOf(p.f.b.units[0], action))).toBeLessThanOrEqual(AI_GUARD_RADIUS);
    }
  });

  it.each<[string, Partial<CreatureDef>, number[]]>([
    ["slow", { speed: 3 }, [3, 4, 5, 6, 8, 10, 12]],
    ["on foot", {}, [2, 3, 4, 5, 6, 7, 8, 10, 12]],
    ["fast", { speed: 9 }, [4, 6, 8, 10, 12]],
    ["on wings", { speed: 7, abilities: [{ id: "flying" }] }, [4, 6, 8, 10, 12]],
    ["of two hexes", { size: 2, speed: 5 }, [3, 5, 6, 7, 8, 10, 12]],
  ])("so does one %s, from every column", (_, stats, columns) => {
    for (const x of columns) {
      const p = new Player(field(lost(x, stats), waited));
      p.decide();
      nextRound(p.f.b);
      p.decide();
      expect({ x, over: p.watch!.over }).toEqual({ x, over: false });
    }
  });

  it("in the whole battle no guard leaves the archer before the walker is dead", () => {
    for (const x of [6, 8, 13]) {
      const p = new Player(field(lost(x)));
      const alive = () => p.f.b.units[3].count > 0;
      p.play(
        (b) => !alive() || shooters(b).length === 0,
        (unit, action) => unit.shots === 0 && expect(away(p.f.b, placeOf(unit, action))).toBeLessThanOrEqual(AI_GUARD_RADIUS),
      );
    }
  });

  it("a stack that only covers its shooters does not come, though it could be at ours within a turn", () => {
    const covering = [own(creature("tGuard"), 1, 0), own(archer(), 0, 0), own(creature("tNear", { speed: 7 }), 9, 0, 100), foe("tArcher", 14, 0, 30), foe(creature("tCover", { speed: 19 }), 13, 0)];
    const p = new Player(field(covering, waited));
    p.decide();
    nextRound(p.f.b);
    expect(p.decide()).toEqual(rush(p.f));
  });
});

describe("the shooters change, the guard goes where one is left", () => {
  // The guard stands beside the second archer; it is no fault of its own that this one is gone.
  const pair = (mine: number, theirs: number): Spec[] => [own(creature("tGuard"), 2, 9), own(archer(), 0, 0, mine), own("tArcher", 0, 10, mine), foe("tArcher", 14, 5, theirs), foe(creature("tComer"), 14, 2)];

  it.each<[string, (u: BattleUnit) => void]>([
    ["falls", (u) => (u.count = 0)],
    ["runs out of shots", (u) => (u.shots = 0)],
  ])("one of two archers %s", (_, gone) => {
    for (const [mine, theirs] of [[30, 10], [10, 10], [10, 30]]) {
      const p = new Player(field(pair(mine, theirs)));
      p.decide();
      p.f.b.round = 3;
      gone(p.f.b.units[2]);
      const action = p.decide();
      expect(action).toMatchObject({ type: "move" });
      expect(away(p.f.b, placeOf(p.f.b.units[0], action))).toBeLessThan(away(p.f.b, p.f.b.units[0]));
    }
  });

  it("with the last one gone the side plays as all forward; when a shooter comes back to the side, so does its guard", () => {
    const p = new Player(field([own(creature("tGuard"), 4, 0), own(archer(), 0, 0, 30), foe(creature("tComer"), 14, 2)], waited));
    const [guard, shooter] = p.f.b.units;
    shooter.side = 1;
    shooter.effects = [{ ...effect("hypnotize", 1), value: 0 }];
    expect(p.decide()).toEqual(rush(p.f));
    shooter.side = 0;
    shooter.effects = [];
    nextRound(p.f.b);
    expect(away(p.f.b, placeOf(guard, p.decide()))).toBeLessThan(away(p.f.b, guard));
  });
});

describe("stacks that are out come back", () => {
  /** A guard far out at (x, 5); 30 archers against 10 or 10 against 30, an enemy walking in. */
  const out = (x: number, mine: number, theirs: number, stats: Partial<CreatureDef> = {}): Spec[] => [own(creature("tGuard", stats), x, 5), own(archer(), 0, 0, mine), foe("tArcher", 14, 8, theirs), foe(creature("tComer"), 14, 2)];

  it.each([1, 2, 3])("led out by hand till round %i, then auto-battle", (round) => {
    for (const x of [2, 4, 7, 9]) {
      for (const [mine, theirs] of [[30, 10], [10, 30]]) {
        const p = new Player(field(out(x, mine, theirs), (b) => void (b.round = round)));
        const action = p.decide();
        expect(away(p.f.b, placeOf(p.f.b.units[0], action))).toBeLessThan(away(p.f.b, p.f.b.units[0]));
      }
    }
  });

  it.each<[string, Partial<CreatureDef>]>([
    ["slow", { speed: 3 }],
    ["fast", { speed: 9 }],
    ["on wings", { speed: 9, abilities: [{ id: "flying" }] }],
    ["of two hexes", { size: 2 }],
  ])("a stack %s", (_, stats) => {
    const p = new Player(field(out(8, 30, 10, stats), (b) => void (b.round = 3)));
    expect(away(p.f.b, placeOf(p.f.b.units[0], p.decide()))).toBeLessThan(away(p.f.b, p.f.b.units[0]));
  });

  it("they come all the way and stay", () => {
    const p = new Player(field([own(creature("tGuard"), 8, 5), own("tGuard", 6, 8), own(archer(), 0, 0, 40), foe("tArcher", 14, 8, 5), foe(creature("tComer", { speed: 2 }), 14, 2, 30)], (b) => void (b.round = 3)));
    let last = 99;
    p.play((b) => b.round > 8, (unit, action) => {
      if (unit.id !== 1) return;
      const now = away(p.f.b, placeOf(unit, action));
      expect(now).toBeLessThanOrEqual(Math.max(last, AI_GUARD_RADIUS));
      last = now;
    });
    for (const u of guards(p.f.b)) expect(away(p.f.b, u)).toBeLessThanOrEqual(AI_GUARD_RADIUS);
  });

  it("with an enemy beside it a stack far out goes to its place; one that cannot get away strikes", () => {
    const beside = (more: Spec[]): Spec[] => [own(creature("tGuard"), 8, 5), own(archer(), 0, 0, 30), foe(creature("tComer"), 9, 5), ...more];
    const free = new Player(field(beside([]), (b) => void (b.round = 3)));
    const action = free.decide();
    expect(action.type).toBe("move");
    expect(away(free.f.b, placeOf(free.f.b.units[0], action))).toBeLessThan(away(free.f.b, free.f.b.units[0]));
    // Around (8, 5) every hex is taken.
    const shut = new Player(field(beside([foe("tComer", 7, 5), foe("tComer", 8, 4), foe("tComer", 9, 4), foe("tComer", 8, 6), foe("tComer", 9, 6)]), (b) => void (b.round = 3)));
    expect(shut.decide()).toMatchObject({ type: "attack", from: { x: 8, y: 5 } });
  });

  it("two rounds of all forward, then the guard: from the next decision they turn back", () => {
    const p = new Player(field([own(creature("tGuard"), 0, 3), own("tGuard", 0, 7), own(archer(), 0, 0, 40), foe("tArcher", 14, 5, 10), foe(creature("tComer", { speed: 3 }), 14, 9, 20)]), "rush");
    p.play((b) => b.round > 2);
    const ahead = guards(p.f.b).filter((u) => away(p.f.b, u) > AI_GUARD_RADIUS && u.x > 1);
    expect(ahead).toHaveLength(2);
    p.choose("guard");
    const acted = new Set<number>();
    p.play((b) => b.round > 3, (unit, action) => {
      if (unit.shots > 0) return;
      acted.add(unit.id);
      expect(away(p.f.b, placeOf(unit, action))).toBeLessThan(away(p.f.b, unit));
    });
    expect(acted.size).toBe(2);
    p.play((b) => b.round > 7);
    for (const u of guards(p.f.b)) expect(away(p.f.b, u)).toBeLessThanOrEqual(AI_GUARD_RADIUS);
  });

  it("and the guard, then all forward: from the next decision they go", () => {
    const p = new Player(field([own(creature("tGuard"), 1, 0), own(archer(), 0, 0, 30), foe(creature("tComer"), 14, 5)], waited));
    expect(p.decide()).not.toEqual(rush(p.f));
    p.choose("rush");
    expect(p.decide()).toEqual(rush(p.f));
  });
});

describe("the end is seen over more than one turn", () => {
  const lost = (...more: Spec[]): Spec[] => [own(creature("tGuard"), 1, 0), own("tGuard", 0, 1), own(archer(), 0, 0), foe("tArcher", 14, 0, 30), ...more];

  it("a walker that loses one turn to a spell is no end; one that never moves is", () => {
    const blinded = (rounds: number[]) => {
      const p = new Player(field(lost(foe(creature("tComer"), 13, 5)), waited));
      for (let round = 1; round <= 4; round++) {
        p.f.b.round = round;
        p.f.b.units[4].effects = rounds.includes(round) ? [effect("blind", 1)] : [];
        p.decide();
      }
      return p.watch!.over;
    };
    expect(blinded([1])).toBe(false);
    expect(blinded([2])).toBe(false);
    expect(blinded([1, 3])).toBe(false);
    expect(blinded([1, 2, 3, 4])).toBe(true);
  });

  it("no end within the round in which it is first seen, whichever stack looks", () => {
    const p = new Player(field(lost(), waited));
    for (const id of [1, 2, 3]) {
      p.f.b.activeId = id;
      p.decide();
      expect(p.watch!.over).toBe(false);
    }
    nextRound(p.f.b);
    p.f.b.activeId = 1;
    p.decide();
    expect(p.watch!.over).toBe(true);
  });

  it("chosen in the middle of a round, that round does not count", () => {
    const p = new Player(field(lost(), (b) => ((b.activeId = 2), (b.queue = [3, 4]), (b.round = 5))));
    p.decide();
    nextRound(p.f.b);
    p.decide();
    expect(p.watch!.over).toBe(false);
    nextRound(p.f.b);
    p.decide();
    expect(p.watch!.over).toBe(true);
  });
});

describe("the end is for good, until a tactic is chosen anew", () => {
  /** A guard that is over, 10 archers against 30, and nobody came. */
  const ended = (tactic: BattleTactic = "guard"): Player => {
    const p = new Player(field([own(creature("tGuard"), 1, 0), own(archer(), 0, 0), foe("tArcher", 14, 0, 30), foe(creature("tSitter"), 14, 9)], waited), tactic);
    p.f.b.units[3].effects = [effect("blind", 9)];
    p.decide();
    nextRound(p.f.b);
    expect(p.decide()).toEqual(rush(p.f));
    return p;
  };

  it("whatever becomes of the shots and of the enemy, and wherever the stack stands", () => {
    const p = ended();
    const [guard, shooter, theirs, sitter] = p.f.b.units;
    for (const change of [() => (sitter.effects = []), () => (theirs.count = 1), () => (shooter.count = 60), () => (theirs.count = 0), () => (sitter.x = 5), () => (guard.x = 6)]) {
      change();
      nextRound(p.f.b);
      expect(p.decide()).toEqual(rush(p.f));
    }
  });

  it("the same tactic chosen again guards again, and so does another one", () => {
    for (const tactic of ["guard", "hunt"] as const) {
      const p = ended();
      Object.assign(p.f.b.units[0], { x: 6, y: 0 });
      p.f.b.units[3].effects = [];
      nextRound(p.f.b);
      expect(p.decide()).toEqual(rush(p.f));
      p.choose(tactic);
      expect(away(p.f.b, placeOf(p.f.b.units[0], p.decide()))).toBeLessThan(6);
    }
  });

  it("another tactic begins afresh though nobody says so, and all forward leaves nothing behind", () => {
    const p = ended();
    p.f.b.units[3].effects = [];
    p.tactic = "hunt";
    expect(p.decide()).not.toEqual(rush(p.f));
    p.tactic = "rush";
    p.decide();
    expect(p.watch).toBeNull();
  });

  it("nothing of it enters the state: after a load the battle is looked at afresh", () => {
    const p = ended();
    const { state, b } = p.f;
    const before = JSON.stringify(state);
    p.decide();
    expect(JSON.stringify(state)).toBe(before);
    const loaded = JSON.parse(before) as GameState;
    expect(chooseTurn(loaded, loaded.battle!, "guard").watch!.over).toBe(false);
    expect(b.round).toBe(loaded.battle!.round);
  });
});

describe("a battle fought at once remembers as the battle screen does", () => {
  it("the same actions as a player who hands the watch on, for either side", () => {
    let over = 0;
    for (const side of [0, 1] as const) {
      for (const [mine, theirs] of [[10, 14], [12, 13], [9, 20], [20, 10]]) {
        const units = (): Spec[] => [own(creature("tGuard"), 0, 3), own("tGuard", 0, 7), own(archer(), 0, 0, mine), foe("tArcher", 14, 0, theirs), foe(creature("tComer"), 14, 5, 6), foe("tComer", 14, 7, 6)];
        const once = field(units());
        autoResolve(once.state, once.b, { [side]: "guard" });
        const p = new Player(field(units()), "guard", side);
        p.play(() => false);
        if (p.watch?.over) over++;
        expect(JSON.stringify(once.b)).toBe(JSON.stringify(p.f.b));
      }
    }
    expect(over).toBeGreaterThan(0);
  });
});

describe("the hunt goes on", () => {
  it("a hunter held up on its way does not turn back, and comes to the own shooters when the enemy's are gone", () => {
    const p = new Player(field([own(creature("tRunner", { speed: 7 }), 5, 5), own(archer(), 0, 0, 30), foe("tArcher", 14, 5, 10), foe(creature("tComer"), 14, 1)]), "hunt");
    const [runner, , prey] = p.f.b.units;
    expect(placeOf(runner, p.decide()).x).toBeGreaterThan(5);
    // Farther from the enemy's archer than a hunt begins.
    Object.assign(runner, { x: 1, y: 5 });
    nextRound(p.f.b);
    expect(chooseTurn(p.f.state, p.f.b, "hunt").action).not.toEqual(p.decide());
    expect(placeOf(runner, p.decide()).x).toBeGreaterThan(1);
    Object.assign(runner, { x: 9, y: 5 });
    prey.count = 0;
    nextRound(p.f.b);
    expect(away(p.f.b, placeOf(runner, p.decide()))).toBeLessThan(away(p.f.b, runner));
  });
});

describe("the walls of a town", () => {
  const besieged = (units: Spec[], active: number) =>
    field(units, (b) => {
      const layout = SIEGE_LAYOUTS[Object.keys(SIEGE_LAYOUTS)[0]];
      b.siege = buildSiege(layout, 1);
      b.obstacles = [...layout.fixed!];
      b.activeId = active;
    });

  it("a besieger led to the wall comes back to the archers while their shots pay", () => {
    const p = new Player(besieged([own(creature("tGuard"), 7, 3), own(archer(), 0, 5, 30), foe(creature("tInside"), 13, 5)], 1));
    p.f.b.round = 3;
    expect(away(p.f.b, placeOf(p.f.b.units[0], p.decide()))).toBeLessThan(away(p.f.b, p.f.b.units[0]));
  });

  it("a defender led out through the gate goes back in and stays there", () => {
    const p = new Player(besieged([own(creature("tComer", { speed: 2 }), 1, 1, 30), foe(creature("tGuard", { speed: 9 }), 6, 5), foe(archer(), 14, 5)], 2), "guard", 1);
    p.f.b.round = 3;
    const first = p.decide();
    expect(away(p.f.b, placeOf(p.f.b.units[1], first), 1)).toBeLessThan(away(p.f.b, p.f.b.units[1], 1));
    p.play((b) => b.round > 6);
    expect(p.f.b.units[1].x).toBeGreaterThanOrEqual(9);
  });

  it("defenders who keep inside do not come: the besiegers storm after a round of a lost exchange, and not before", () => {
    const p = new Player(besieged([own(creature("tGuard"), 1, 4), own(archer(), 0, 5, 1), foe(creature("tInside"), 13, 5), foe("tArcher", 14, 5, 30)], 1));
    p.f.b.units[0].waited = true;
    expect(p.decide()).not.toEqual(rush(p.f));
    nextRound(p.f.b);
    expect(p.decide()).toEqual(rush(p.f));
  });
});
