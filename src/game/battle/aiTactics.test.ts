// The tactics of auto-battle: whom the guard keeps, when it is over, whom the hunt goes after, and what is left to the
// play of ai.ts. What a side remembers from one decision to the next has its own file, aiWatch.test.ts.
// Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle; the places are literals found by hand.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, autoResolve, buildSiege, chooseAction, chooseTurn, hexDistance, isLegal, type BattleAction } from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { AI_GUARD_RADIUS, MAX_BATTLE_ROUNDS } from "../config";
import type { BattleState, BattleTactic, BattleUnit, GameState } from "../core";
import { addHero, battleOf, flatWorld } from "../testing";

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
const flyer = (stats: Partial<CreatureDef> = {}) => creature("tFlyer", { speed: 9, abilities: [{ id: "flying" }], ...stats });

type Spec = Parameters<typeof battleOf>[0][number];
const own = (id: string, x: number, y: number, count = 10): Spec => ({ side: 0, creature: id, count, x, y });
const foe = (id: string, x: number, y: number, count = 10): Spec => ({ side: 1, creature: id, count, x, y });
/** The field on sand, where nobody is at home; the first unit acts. */
function field(units: Spec[], change: (b: BattleState) => void = () => {}): { state: GameState; b: BattleState } {
  const state = flatWorld(8, 8);
  const b = battleOf(units);
  b.terrain = "sand";
  state.battle = b;
  change(b);
  return { state, b };
}
/** What the first unit does with the tactic. */
function decide(tactic: BattleTactic | undefined, units: Spec[], change?: (b: BattleState) => void): BattleAction {
  const { state, b } = field(units, change);
  const action = chooseAction(state, b, tactic);
  expect(isLegal(state, b, action)).toBe(true);
  return action;
}
/** Plays with the tactic for side 0 until `until`; every action is legal. */
function play({ state, b }: { state: GameState; b: BattleState }, tactic: BattleTactic, until: (b: BattleState) => boolean, seen: (unit: BattleUnit, action: BattleAction) => void = () => {}): void {
  for (let i = 0; i < 2000 && b.winner === null && !until(b); i++) {
    const unit = b.units.find((u) => u.id === b.activeId)!;
    const action = chooseAction(state, b, unit.side === 0 ? tactic : undefined);
    expect(isLegal(state, b, action)).toBe(true);
    seen({ ...unit }, action);
    applyAction(state, b, action);
  }
}
const left = (b: BattleState, side: 0 | 1): number => b.units.filter((u) => u.side === side).reduce((n, u) => n + u.count, 0);
const passive = (action: BattleAction): boolean => action.type === "wait" || action.type === "defend";

describe("the shooters kill the enemy on its way", () => {
  // Two stacks of archers kill what comes in the rounds it needs to cross the field; whoever goes out to meet it is struck.
  const meeting = () => field([own(archer(), 0, 2, 20), own("tArcher", 0, 6, 20), own(creature("tGuard"), 0, 3, 5), own("tGuard", 0, 5, 5), foe(creature("tComer", { speed: 6 }), 14, 3, 7), foe("tComer", 14, 7, 7)]);
  const fight = (tactic: BattleTactic) => {
    const { state, b } = meeting();
    const begun = left(b, 0);
    autoResolve(state, b, { 0: tactic });
    expect(b.winner).toBe(0);
    return begun - left(b, 0);
  };

  it("under guard nobody is lost, all forward loses creatures", () => {
    expect(fight("rush")).toBeGreaterThan(0);
    expect(fight("guard")).toBe(0);
  });
});

describe("the guard", () => {
  it("comes to the shooters, stands still there and leaves the enemy the most turns", () => {
    const f = field([own(creature("tGuard"), 0, 8), own("tGuard", 0, 5), own(archer({ minDamage: 0, maxDamage: 0 }), 0, 0, 1), foe(creature("tSlow", { speed: 1 }), 14, 5)]);
    const places: string[] = [];
    play(f, "guard", (b) => b.round > 5, (unit) => unit.id === 1 && places.push(f.b.units.slice(0, 2).map((u) => `${u.x},${u.y}`).join(" ")));
    // A corner has two hexes beside it: both are taken, and from round 3 on nobody moves.
    for (const u of f.b.units.slice(0, 2)) expect(hexDistance(u, f.b.units[2])).toBeLessThanOrEqual(2);
    expect(new Set(places.slice(2)).size).toBe(1);
  });

  it("does not walk out to strike an enemy the shooters are left open by, and strikes it from its place", () => {
    const units = (x: number): Spec[] => [own(creature("tGuard"), 1, 0), own("tGuard", 0, 1), own(archer(), 0, 0), foe(creature("tComer"), x, 0, 8)];
    expect(decide("rush", units(5)).type).toBe("attack");
    expect(passive(decide("guard", units(5)))).toBe(true);
    expect(decide("guard", units(2))).toMatchObject({ type: "attack", targetId: 4, from: { x: 1, y: 0 } });
  });

  it("leaves alone an enemy that would strike back and that the shots due before its turn kill", () => {
    const beside = (archers: number): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0, archers), foe(creature("tComer"), 2, 0, 5), foe("tComer", 13, 9)];
    expect(passive(decide("guard", beside(80)))).toBe(true);
    expect(decide("guard", beside(1)).type).toBe("attack");
  });

  it("strikes an enemy it does not reach from its hex, from another place that guards the shooter as well", () => {
    // The guard stands behind the archer in the corner; the enemy before it is two hexes away.
    const action = decide("guard", [own(creature("tGuard"), 0, 1), own(archer({ minDamage: 0, maxDamage: 0 }), 0, 0, 1), foe(creature("tComer", { hp: 10 }), 2, 1, 5)]);
    expect(action).toMatchObject({ type: "attack", targetId: 3 });
    if (action.type === "attack") expect(hexDistance(action.from, { x: 0, y: 0 })).toBeLessThanOrEqual(AI_GUARD_RADIUS);
  });

  it("closes the way of a flyer too: both hexes beside a shooter in the corner", () => {
    const f = field([own(creature("tGuard"), 2, 2), own("tGuard", 0, 3), own(archer({ minDamage: 0, maxDamage: 0 }), 0, 0, 1), foe(flyer(), 14, 5)]);
    play(f, "guard", (b) => b.round > 1);
    expect(f.b.units.slice(0, 2).map((u) => `${u.x},${u.y}`).sort()).toEqual(["0,1", "1,0"]);
  });

  it("a stack of two hexes closes two hexes with its body", () => {
    const f = field([own(creature("tWide", { size: 2, speed: 9 }), 5, 3), own(archer({ minDamage: 0, maxDamage: 0 }), 0, 0, 1), own(creature("tGuard"), 1, 2), foe(flyer(), 14, 5)]);
    play(f, "guard", (b) => b.round > 1);
    expect(hexDistance(f.b.units[0], f.b.units[1])).toBeLessThanOrEqual(2);
  });

  it("a shooter waits when an enemy still to act comes near enough for a full shot", () => {
    const units: Spec[] = [own(archer(), 0, 5), foe(creature("tComer", { speed: 6 }), 8, 5)];
    expect(decide("rush", units).type).toBe("shoot");
    expect(decide("guard", units).type).toBe("wait");
    expect(decide("guard", units, (b) => (b.units[0].waited = true)).type).toBe("shoot");
  });
});

/** The first unit has waited already: its waiting is the same under every tactic and hides what it is going to do. */
const waited = (change: (b: BattleState) => void = () => {}) => (b: BattleState) => ((b.units[0].waited = true), change(b));
const same = (units: Spec[], change?: (b: BattleState) => void) => expect(decide("guard", units, waited(change))).toEqual(decide("rush", units, waited(change)));
/** The guard ends: it stands through the first round in which it is of no use, and at the next look, a round later, the side plays as all forward. */
function ends(units: Spec[], change?: (b: BattleState) => void): void {
  guards(units, change);
  const { state, b } = field(units, waited(change));
  const { watch } = chooseTurn(state, b, "guard");
  b.round += 1;
  expect(chooseTurn(state, b, "guard", watch).action).toEqual(chooseAction(state, b, "rush"));
}
/** The first unit, a guard beside or near the shooters, stays with them where all forward leaves. */
function guards(units: Spec[], change?: (b: BattleState) => void): void {
  const action = decide("guard", units, waited(change));
  expect(action).not.toEqual(decide("rush", units, waited(change)));
  const { b } = field(units, change);
  if (action.type === "move") expect(Math.min(...b.units.filter((u) => u.side === 0 && u.shots > 0).map((s) => hexDistance(action.to, s)))).toBeLessThanOrEqual(AI_GUARD_RADIUS);
  else expect(passive(action)).toBe(true);
}

describe("while the enemy walks in nobody charges, whoever shoots better", () => {
  /** Archers on both sides, each shot worth 10 a creature, and stacks of the enemy that need two turns to be at ours. */
  const mixed = (mine: number, theirs: number): Spec[] => [own(creature("tGuard"), 1, 1), own("tGuard", 1, 9), own(archer(), 0, 0, mine), own("tArcher", 0, 10, mine), foe("tArcher", 14, 0, theirs), foe("tArcher", 14, 10, theirs), foe(creature("tComer"), 9, 3), foe("tComer", 9, 7)];
  /** The hexes on which the own stacks that do not shoot end the turns of round 1. */
  const firstRound = (tactic: BattleTactic, units: Spec[]): number[] => {
    const f = field(units);
    f.b.queue.sort((p, q) => p - q);
    const away: number[] = [];
    play(f, tactic, (b) => b.round > 1);
    const shooters = f.b.units.filter((u) => u.side === 0 && u.shots > 0);
    for (const u of f.b.units.filter((v) => v.side === 0 && v.shots === 0)) away.push(Math.min(...shooters.map((s) => hexDistance(u, s))));
    return away;
  };

  it.each([[10, 10], [12, 10], [14, 10], [15, 10], [10, 14], [30, 10]])("own archers %i, the enemy's %i: all stay in round 1", (mine, theirs) => {
    guards(mixed(mine, theirs));
    for (const away of firstRound("guard", mixed(mine, theirs))) expect(away).toBeLessThanOrEqual(AI_GUARD_RADIUS);
    expect(Math.max(...firstRound("rush", mixed(mine, theirs)))).toBeGreaterThan(AI_GUARD_RADIUS);
  });

  it("the same for the side on the right", () => {
    const units: Spec[] = [foe(creature("tGuard"), 13, 1), foe(archer(), 14, 0, 14), own("tArcher", 0, 0, 10), own(creature("tComer"), 5, 3)];
    const action = decide("guard", units, waited());
    expect(action).not.toEqual(decide("rush", units, waited()));
    if (action.type === "move") expect(hexDistance(action.to, { x: 14, y: 0 })).toBeLessThanOrEqual(AI_GUARD_RADIUS);
    else expect(passive(action)).toBe(true);
  });

  it("a stack put far out before the battle comes back in round 1", () => {
    const units = [own(creature("tGuard"), 6, 1), ...mixed(14, 10).slice(1)];
    const action = decide("guard", units);
    expect(action.type).toBe("move");
    if (action.type === "move") expect(action.to.x).toBeLessThan(6);
  });
});

describe("when the guard is over the side plays as all forward", () => {
  const guarded = (): Spec[] => [own(creature("tGuard"), 2, 3), own(archer(), 0, 0), foe(creature("tComer"), 13, 5)];
  const shooting = (mine: number, theirs: number, ...more: Spec[]): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0, mine), foe("tArcher", 14, 0, theirs), ...more];

  it("end 1: no shooters, or none with shots left", () => {
    same([own(creature("tGuard"), 1, 0), foe(creature("tComer"), 13, 5)]);
    guards(guarded());
    same(guarded(), (b) => (b.units[1].shots = 0));
  });

  it("end 2: nobody comes and the enemy's shots are worth more; with equal shots or better ones the guard stays", () => {
    ends(shooting(10, 11));
    ends(shooting(10, 30));
    guards(shooting(10, 10));
    guards(shooting(11, 10));
    guards(shooting(30, 10));
  });

  it("end 2: a stack that cannot walk does not come, nor one that stays to cover its shooters", () => {
    ends(shooting(10, 30, foe(creature("tSitter", { speed: 0 }), 13, 5)));
    // The great stack could strike the enemy's archers next turn: the stack before them keeps its place.
    const covering = (tail: Spec[]): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0, 10), own(creature("tNear", { speed: 7 }), 9, 0, 100), foe("tArcher", 14, 0, 30), ...tail];
    ends(covering([foe(creature("tCover"), 13, 0)]));
    guards(covering([foe("tCover", 13, 0), foe(creature("tComer"), 8, 6)]));
  });

  it("no end: the exchange is lost, but a stack of the enemy walks in, or stands near the shooters", () => {
    guards(shooting(10, 30, foe(creature("tComer"), 14, 5)));
    expect(decide("guard", shooting(10, 30, foe(creature("tComer"), 3, 3)))).not.toEqual(decide("rush", shooting(10, 30, foe("tComer", 3, 3))));
  });

  it("an enemy of shooters only is shot from the guard as long as the own shots are worth no less", () => {
    const only = (mine: number): Spec[] => [own(creature("tGuard"), 1, 2), own(archer(), 0, 0, mine), foe("tArcher", 14, 2, 10), foe("tArcher", 14, 8, 10)];
    guards(only(40));
    ends(only(10));
    const f = field(only(60));
    play(f, "guard", (b) => b.units.every((u) => u.side === 0 || u.count === 0), () => expect(hexDistance(f.b.units[0], f.b.units[1])).toBeLessThanOrEqual(3));
    expect(f.b.winner).toBe(0);
  });

  it("end 3: both sides only wait: no shot takes anything and nobody comes", () => {
    const idle = (speed: number): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0), foe(creature("tSitter", { speed }), 13, 5)];
    const forgetful = (b: BattleState) =>
      void (b.units[1].effects = [{ type: "control", subtype: "forgetful", value: 0, mode: "add", source: { kind: "spell", id: "forgetfulness" }, duration: { kind: "rounds", rounds: 3 } }]);
    ends(idle(0), forgetful);
    guards(idle(5), forgetful);
    guards(idle(0));
  });

  it("end 3: thirty rounds have decided nothing", () => {
    // They count from the choice of the tactic.
    for (const units of [shooting(30, 10), guarded()]) {
      for (const chosen of [1, 25]) {
        const at = (round: number) => {
          const { state, b } = field(units, waited((x) => void (x.round = chosen)));
          const { watch } = chooseTurn(state, b, "guard");
          b.round = round;
          return { guard: chooseTurn(state, b, "guard", watch).action, rush: chooseAction(state, b, "rush") };
        };
        expect(at(chosen + 29).guard).not.toEqual(at(chosen + 29).rush);
        expect(at(chosen + 30).guard).toEqual(at(chosen + 30).rush);
      }
    }
  });

  it("the last thirty rounds of a battle have no guard, so that it is decided before it is cut off", () => {
    guards(guarded(), (b) => (b.round = MAX_BATTLE_ROUNDS - 30));
    same(guarded(), (b) => (b.round = MAX_BATTLE_ROUNDS - 29));
  });

  it("a battle in which nobody can hurt the other ends by the rounds, not before", () => {
    const { state, b } = field([own(creature("tGuard", { minDamage: 0, maxDamage: 0 }), 1, 0), own(archer({ minDamage: 0, maxDamage: 0 }), 0, 0), foe(creature("tSitter", { speed: 0 }), 13, 5)]);
    autoResolve(state, b, { 0: "guard" });
    expect(b.winner).not.toBeNull();
    expect(b.round).toBeLessThanOrEqual(MAX_BATTLE_ROUNDS);
  });

  it("an enemy that never comes is shot, then met: the battle ends long before the cap", () => {
    const { state, b } = field([own(creature("tGuard"), 1, 0, 30), own(archer({ shots: 3 }), 0, 0), foe(creature("tSitter", { speed: 0 }), 13, 5, 20)]);
    autoResolve(state, b, { 0: "guard" });
    expect(b.winner).toBe(0);
    expect(b.round).toBeLessThan(MAX_BATTLE_ROUNDS / 2);
  });
});

describe("the hunt", () => {
  const units = (): Spec[] => [own(flyer(), 3, 2), own(archer(), 0, 0, 30), foe("tArcher", 13, 2, 10), foe(creature("tNear"), 7, 2, 5)];
  /** An enemy archer and a dearer stack beside it, both within reach. */
  const dear = (...more: Spec[]): Spec[] => [own(flyer(), 9, 2), ...more, foe(archer(), 13, 2, 10), foe(creature("tDear", { aiValue: 900 }), 13, 3, 10)];
  const strikesArcher = (list: Spec[]) => {
    const { b } = field(list);
    const target = b.units.find((u) => u.side === 1 && u.shots > 0)!.id;
    expect(decide("hunt", list)).toMatchObject({ type: "attack", targetId: target });
    // All forward goes for the dearer stack: the choice is the hunt's.
    expect(decide("rush", list)).not.toMatchObject({ targetId: target });
  };

  it("a fast stack goes for the enemy's shooters past a nearer enemy; under guard it stays", () => {
    const hunt = decide("hunt", units());
    const { b } = field(units());
    expect(hunt.type).toBe("move");
    if (hunt.type === "move") expect(hexDistance(hunt.to, b.units[2])).toBeLessThan(hexDistance(b.units[0], b.units[2]));
    const guard = decide("guard", units());
    if (guard.type === "move") expect(hexDistance(guard.to, b.units[1])).toBeLessThanOrEqual(2);
    else expect(passive(guard)).toBe(true);
  });

  it("strikes a shooter it can reach, not the dearer stack beside it", () => strikesArcher(dear(own(archer(), 0, 0, 30))));

  it("held by an enemy beside it, with no shooter in reach, it strikes instead of circling", () => {
    const held: Spec[] = [own(creature("tRunner", { speed: 9 }), 5, 5), foe(creature("tHolder", { hp: 30 }), 4, 5, 5), foe(archer(), 11, 5, 10)];
    expect(decide("hunt", held)).toMatchObject({ type: "attack", targetId: 2 });
  });

  it("also when the strike is a poor one: stepping on through the zones it would be struck all the same", () => {
    // Ten dear ones at a hundred cheap ones that strike back: the strike loses more than it takes.
    const action = decide("hunt", [own(creature("tFast", { speed: 9, hp: 30, aiValue: 900 }), 7, 5), foe(creature("tGuard", { aiValue: 10 }), 7, 4, 100), foe(archer(), 14, 5)]);
    expect(action).toMatchObject({ type: "attack", targetId: 2 });
  });

  it("a fast stack on foot does so too, a slow one does not", () => {
    const beside = (speed: number): Spec[] => [own(creature("tRunner", { speed }), 10, 2), own(archer(), 0, 0, 30), foe("tArcher", 13, 2, 10), foe(creature("tDear", { aiValue: 900 }), 13, 3, 10)];
    expect(decide("hunt", beside(9))).toMatchObject({ type: "attack", targetId: 3 });
    expect(decide("hunt", beside(4))).toEqual(decide("guard", beside(4)));
  });

  it("does so without own shooters, and with shooters that have no shots left", () => {
    strikesArcher(dear());
    strikesArcher(dear(own(creature("tGuard"), 0, 5)));
  });

  it("does so when the guard is over: the exchange of shots is being lost and nobody comes", () => {
    const lost = (): Spec[] => [own(flyer(), 9, 2), own(archer(), 0, 0, 1), foe("tArcher", 13, 2, 30), foe(creature("tDear", { aiValue: 900, speed: 0 }), 13, 3, 10)];
    strikesArcher(lost());
    // The others charge, a round later.
    const { state, b } = field([own(creature("tGuard"), 1, 0), ...lost()], waited());
    const { watch } = chooseTurn(state, b, "hunt");
    b.round += 1;
    expect(chooseTurn(state, b, "hunt", watch).action).toEqual(chooseAction(state, b, "rush"));
  });

  it("without own shooters the slow stacks play as all forward", () => {
    const slow = (): Spec[] => [own(creature("tGuard"), 1, 1), own(flyer(), 7, 2), foe(archer(), 13, 2, 10), foe(creature("tComer"), 13, 5)];
    expect(decide("hunt", slow())).toEqual(decide("rush", slow()));
  });

  it("a slow stack guards the own shooters, and with no shooter of the enemy all do", () => {
    const slow = (prey: Spec[]): Spec[] => [own(creature("tGuard"), 1, 1), own(archer(), 0, 0, 30), ...prey, foe(creature("tComer"), 13, 5)];
    guards(slow([foe("tArcher", 13, 2, 5)]));
    expect(decide("hunt", slow([foe("tArcher", 13, 2, 5)]))).toEqual(decide("guard", slow([foe("tArcher", 13, 2, 5)])));
    const none = (): Spec[] => [own(flyer(), 1, 1), own(archer(), 0, 0, 30), foe(creature("tComer"), 13, 5)];
    guards(none());
    expect(decide("hunt", none())).toEqual(decide("guard", none()));
  });
});

describe("special stacks and places", () => {
  const besieged = (units: Spec[], active: number) =>
    field(units, (b) => {
      b.siege = buildSiege(SIEGE_LAYOUTS[Object.keys(SIEGE_LAYOUTS)[0]], 1);
      b.obstacles = [[11, 0], [10, 2], [9, 4], [9, 6], [10, 8], [11, 10]].map(([x, y]) => y * 15 + x);
      b.activeId = active;
    });

  it("a defender of a town keeps behind its walls", () => {
    const { state, b } = besieged([own(creature("tComer"), 2, 5, 30), foe(creature("tGuard", { speed: 9 }), 12, 5), foe(archer(), 14, 5)], 2);
    b.siege!.walls[0].hp = 0;
    for (let i = 0; i < 30 && b.winner === null && b.round < 4; i++) {
      const guard = b.activeId === 2;
      const action = chooseAction(state, b, b.units.find((u) => u.id === b.activeId)!.side === 1 ? "guard" : undefined);
      expect(isLegal(state, b, action)).toBe(true);
      applyAction(state, b, action);
      if (guard) expect(b.units[1].x).toBeGreaterThanOrEqual(9);
    }
  });

  it("before whole walls the besiegers guard while their shots pay, and storm when the shots are gone", () => {
    const { state, b } = besieged([own(creature("tGuard"), 1, 4), own(archer(), 0, 5, 30), foe(creature("tInside"), 13, 5)], 1);
    const guarding = chooseAction(state, b, "guard");
    if (guarding.type === "move") expect(hexDistance(guarding.to, b.units[1])).toBeLessThanOrEqual(2);
    else expect(passive(guarding)).toBe(true);
    b.units[1].shots = 0;
    expect(chooseAction(state, b, "guard")).toEqual(chooseAction(state, b, "rush"));
  });

  it("besiegers whose exchange of shots with the walls is lost storm; defenders in the same case keep inside", () => {
    // After a round of it.
    const { state, b } = besieged([own(creature("tGuard"), 1, 4), own(archer(), 0, 5, 1), foe(creature("tInside"), 13, 5), foe("tArcher", 14, 5, 30)], 1);
    b.units[0].waited = true;
    const { action: first, watch } = chooseTurn(state, b, "guard");
    expect(first).not.toEqual(chooseAction(state, b, "rush"));
    b.round += 1;
    expect(chooseTurn(state, b, "guard", watch).action).toEqual(chooseAction(state, b, "rush"));
    const inside = besieged([own(archer(), 0, 5, 30), foe(creature("tInside"), 13, 5), foe("tArcher", 14, 5, 1)], 2);
    const action = chooseAction(inside.state, inside.b, "guard");
    if (action.type === "move") expect(action.to.x).toBeGreaterThan(9);
    else expect(passive(action)).toBe(true);
  });

  it("a summoned stack guards like any other, a subjugated one plays as all forward", () => {
    const units = (): Spec[] => [own(creature("tGuard"), 1, 0), own(archer(), 0, 0), foe(creature("tComer"), 13, 5)];
    expect(passive(decide("guard", units(), (b) => (b.units[0].summoned = true)))).toBe(true);
    const subjugated = (b: BattleState) =>
      void (b.units[0].effects = [{ type: "control", subtype: "hypnotize", value: 1, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 3 } }]);
    expect(decide("guard", units(), subjugated)).toEqual(decide("rush", units(), subjugated));
  });

  it("the hero's spell and the passing of the banner come first under every tactic", () => {
    const led = (change: (b: BattleState) => void) => {
      const f = field([own(creature("tGuard"), 1, 0), own(archer(), 0, 0), foe(creature("tComer", { hp: 25, aiValue: 300 }), 13, 5)]);
      const hero = addHero(f.state, { x: 1, y: 1, army: [] });
      Object.assign(hero, { primary: { attack: 0, defense: 0, power: 9, knowledge: 5 }, skills: [], spells: ["magicArrow"], mana: 50, artifacts: { equipped: { spellbook: "spellbook" }, locked: [], backpack: [] } });
      f.b.sides[0].heroId = hero.id;
      change(f.b);
      return f;
    };
    for (const tactic of ["guard", "rush", "hunt"] as const) {
      const spell = led(() => {});
      expect(chooseAction(spell.state, spell.b, tactic)).toEqual({ type: "cast", spell: "magicArrow", target: { x: 13, y: 5 } });
      // Held by the archers, the banner goes to the stack that does not shoot.
      const banner = led((b) => (b.sides[0].banner = { unitId: 2, fallen: false, passable: true }));
      expect(chooseAction(banner.state, banner.b, tactic)).toEqual({ type: "passBanner", unitId: 1 });
    }
  });

  it("a war machine does the same under every tactic", () => {
    const units = (): Spec[] => [own(creature("tEngine"), 0, 3, 1), own(archer(), 0, 0), foe(creature("tComer"), 13, 5)];
    const machine = (b: BattleState) => void Object.assign(b.units[0], { machine: "ballista", creature: "ballista", shots: 24 });
    expect(decide("guard", units(), machine)).toMatchObject({ type: "shoot" });
    expect(decide("guard", units(), machine)).toEqual(decide("rush", units(), machine));
  });

  it("the tactics phase puts the guards around the shooters and comes to an end", () => {
    const { state, b } = field([own(creature("tGuard"), 0, 8), own("tGuard", 0, 6), own(archer(), 0, 0), foe(creature("tComer"), 14, 5)], (x) => {
      Object.assign(x, { phase: "tactics", activeId: -1, queue: [], round: 0 });
      x.sides[0].tacticsColumns = 3;
    });
    let moves = 0;
    for (let action = chooseAction(state, b, "guard"); action.type !== "endTactics" && moves < 30; action = chooseAction(state, b, "guard"), moves++) {
      expect(isLegal(state, b, action)).toBe(true);
      applyAction(state, b, action);
    }
    expect(moves).toBeLessThan(30);
    expect(b.units.slice(0, 2).map((u) => `${u.x},${u.y}`).sort()).toEqual(["0,1", "1,0"]);
  });
});
