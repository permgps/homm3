// Where two stacks stand when a melee blow falls, and what the computer player makes of it. Oracle:
// docs/mechanics/two-hex-creatures.md (turning), docs/mechanics/battle-relief.md (the head's hex counts). A strike of a
// test creature deals 200 on plain ground, 180 at a stack on a hill; every expected number is a literal.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, chooseAction, damageRange, occupiedHexes, strikeStance, strikeTerms, type BattleEvent } from ".";
import { CREATURES, type AbilitySpec, type CreatureDef } from "../content";
import type { BattleState, BattleUnit, Hex, Side } from "../core";
import { battleOf, flatWorld } from "../testing";
import { meleeScore } from "./ai";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
});

/** A test creature: damage 20, health 100000 (a blow kills nobody), speed 5; overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}, abilities: AbilitySpec[] = []): string {
  table[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100_000, speed: 5, shots: 0, size: 1, aiValue: 100_000, abilities, ...stats };
  added.push(id);
  return id;
}

const HEAD = { x: 9, y: 5 };
const TAIL = { x: 10, y: 5 };
const FRONT = { x: 8, y: 5 };
const BEHIND = { x: 11, y: 5 };
const hill = (...hexes: Hex[]): BattleState["relief"] => hexes.map(({ x, y }) => ({ x, y, kind: "hill" }));

/** Ten creatures a stack; the first is active. Side 0 looks right, side 1 left. */
function field(units: [Side, string, Hex][], relief: BattleState["relief"] = []) {
  const b = battleOf(units.map(([side, id, at]) => ({ side, creature: id, count: 10, ...at })));
  b.relief = relief;
  b.terrain = "sand";
  return { state: flatWorld(4, 4), b, units: b.units };
}
const strikes = (events: BattleEvent[]) => events.filter((e): e is Extract<BattleEvent, { type: "strike" }> => e.type === "strike");
const place = (u: BattleUnit) => ({ x: u.x, y: u.y, facing: u.facing });

describe("the stance of a strike", () => {
  it("turns both stacks to each other, keeps their hexes, changes nothing asked twice and moves nobody", () => {
    const [s, l] = [creature("tSmall"), creature("tLarge", { size: 2 })];
    const { b, units } = field([[0, s, { x: 13, y: 5 }], [1, l, HEAD]]);
    const before = structuredClone(b);
    const stance = strikeStance(units[0], units[1], BEHIND);
    expect(place(stance.attacker)).toEqual({ ...BEHIND, facing: 0 });
    expect(place(stance.target)).toEqual({ ...TAIL, facing: 1 });
    expect(occupiedHexes(stance.target)).toEqual([TAIL, HEAD]);
    const again = strikeStance(stance.attacker, stance.target);
    expect([again.attacker, again.target]).toEqual([stance.attacker, stance.target]);
    // From in front nobody turns.
    const front = strikeStance({ ...units[0], facing: 1 }, units[1], FRONT);
    expect([place(front.attacker), place(front.target)]).toEqual([{ ...FRONT, facing: 1 }, { ...HEAD, facing: 0 }]);
    expect(b).toEqual(before);
  });

  it("is where the attack itself leaves them", () => {
    const [s, l] = [creature("tSmall"), creature("tLarge", { size: 2 })];
    for (const from of [FRONT, BEHIND, { x: 11, y: 4 }, { x: 9, y: 4 }, { x: 10, y: 6 }]) {
      const { state, b, units } = field([[0, s, from], [1, l, HEAD]]);
      const stance = strikeStance(units[0], units[1], from);
      const told = [place(stance.attacker), place(stance.target)];
      applyAction(state, b, { type: "attack", targetId: 2, from });
      expect([place(units[0]), place(units[1])]).toEqual(told);
    }
  });
});

describe("a strike foretold", () => {
  it("a large attacker that turns is answered on the hex its head comes to", () => {
    const [s, l] = [creature("tSmall"), creature("tLarge", { size: 2 })];
    // Side 0 looks right: head (10, 5), tail (9, 5); the target stands behind it at (8, 5).
    for (const [relief, answer] of [[hill(HEAD), 180], [hill(TAIL), 200]] as const) {
      const { state, b, units } = field([[0, l, TAIL], [1, s, FRONT]], relief);
      expect(damageRange(state, b, units[1], units[0], false, false, { retaliation: true })).toEqual([answer, answer]);
      const blows = strikes(applyAction(state, b, { type: "attack", targetId: 2, from: TAIL }));
      expect(blows.map((e) => [e.retaliation, e.damage])).toEqual([[false, 200], [true, answer]]);
    }
  });

  it("both blows of a double striker count the hex the target has turned to", () => {
    const [s, l] = [creature("tTwice", {}, [{ id: "doubleStrike" }]), creature("tLarge", { size: 2 })];
    const { state, b } = field([[0, s, BEHIND], [1, l, HEAD]], hill(TAIL));
    const blows = strikes(applyAction(state, b, { type: "attack", targetId: 2, from: BEHIND }));
    expect(blows.filter((e) => !e.retaliation).map((e) => e.damage)).toEqual([180, 180]);
  });

  it("an extra target does not turn: its head's hex counts as it stands", () => {
    const [s, l] = [creature("tAround", {}, [{ id: "attackAllAdjacent" }]), creature("tLarge", { size: 2 })];
    // The other large stack stands with its tail beside the attacker at (11, 4): head (10, 4), tail (11, 4).
    for (const [relief, dealt] of [[hill({ x: 10, y: 4 }), 180], [hill({ x: 11, y: 4 }), 200]] as const) {
      const { state, b, units } = field([[0, s, BEHIND], [1, l, HEAD], [1, l, { x: 10, y: 4 }]], relief);
      expect(damageRange(state, b, units[0], units[2], false, false, { secondary: true })).toEqual([dealt, dealt]);
      const blows = strikes(applyAction(state, b, { type: "attack", targetId: 2, from: BEHIND }));
      expect(blows.find((e) => e.targetId === 3)!.damage).toBe(dealt);
    }
  });

  it("a shooter that strikes by hand counts the hex the target has turned to, a shot the hex it stands on", () => {
    const [s, l] = [creature("tShot", { shots: 10 }, [{ id: "shooter" }]), creature("tLarge", { size: 2 })];
    // By hand a shooter deals half: 100, at a stack on a hill 90.
    const { state, b, units } = field([[0, s, BEHIND], [1, l, HEAD]], hill(TAIL));
    expect(damageRange(state, b, units[0], units[1], false)).toEqual([90, 90]);
    expect(strikes(applyAction(state, b, { type: "attack", targetId: 2, from: BEHIND }))[0].damage).toBe(90);
    const far = field([[0, s, { x: 13, y: 5 }], [1, l, HEAD]], [{ ...TAIL, kind: "forest" }]);
    expect(damageRange(far.state, far.b, far.units[0], far.units[1], true)).toEqual([200, 200]);
  });

  it("turning leaves the surround as it is", () => {
    const [s, l] = [creature("tSmall"), creature("tLarge", { size: 2 })];
    const { state, b, units } = field([[0, s, BEHIND], [1, l, HEAD], [0, s, FRONT]], hill(TAIL));
    expect(strikeTerms(state, b, units[0], units[1], false, BEHIND)).toEqual([{ kind: "surround", percent: 10 }, { kind: "relief", percent: -10, id: "hill" }]);
    // 200 × 1.1 × 0.9
    expect(damageRange(state, b, units[0], units[1], false)).toEqual([198, 198]);
    expect(strikes(applyAction(state, b, { type: "attack", targetId: 2, from: BEHIND }))[0]).toMatchObject({ damage: 198, surround: 1 });
  });
});

describe("the computer player", () => {
  it("the computer player's score of a strike uses the same hex", () => {
    const [s, l] = [creature("tSmall", { speed: 1 }, [{ id: "noRetaliation" }]), creature("tLarge", { size: 2 })];
    // Between two large stacks, both struck from behind: it takes the one whose head does not come onto the hill.
    const at = { x: 11, y: 5 };
    const [second, secondTail] = [{ x: 10, y: 6 }, { x: 11, y: 6 }];
    const choice = (relief: BattleState["relief"]) => {
      const { state, b } = field([[0, s, at], [1, l, HEAD], [1, l, second]], relief);
      const action = chooseAction(state, b);
      return action.type === "attack" ? action.targetId : action.type;
    };
    expect(choice([])).toBe(2);
    expect(choice(hill(TAIL))).toBe(3);
    expect(choice(hill(HEAD))).toBe(2);
    expect(choice(hill(TAIL, secondTail))).toBe(2);

    // The figure itself: a creature of 100 000 health is worth 100 000, a wound a quarter of what it takes of one.
    for (const [from, relief, damage] of [
      [FRONT, hill(HEAD), 180],
      [FRONT, hill(TAIL), 200],
      [FRONT, hill(HEAD, TAIL), 180],
      [BEHIND, hill(HEAD), 200],
      [BEHIND, hill(TAIL), 180],
      [BEHIND, hill(HEAD, TAIL), 180],
    ] as const) {
      const { state, b, units } = field([[0, s, from], [1, l, HEAD]], relief);
      expect(meleeScore(state, b, units[0], units[1], from)).toBeCloseTo(damage / 4, 6);
      expect(strikes(applyAction(state, b, { type: "attack", targetId: 2, from }))[0].damage).toBe(damage);
    }

    // The answer is rated on the hex the head of a large attacker comes to: 200 dealt, 180 or 200 taken.
    const [big, foe] = [creature("tBig", { size: 2 }), creature("tFoe")];
    for (const [relief, taken] of [[hill(HEAD), 180], [hill(TAIL), 200]] as const) {
      const { state, b, units } = field([[0, big, TAIL], [1, foe, FRONT]], relief);
      expect(meleeScore(state, b, units[0], units[1], TAIL)).toBeCloseTo((200 - taken) / 4, 6);
    }
  });

  it("of attack hexes that are worth the same a large stack takes the one that brings its head onto the hill", () => {
    const [big, foe] = [creature("tBig", { size: 2, speed: 5 }, [{ id: "noRetaliation" }]), creature("tFoe")];
    // It comes from the right of its target, looking right: it turns, and its head stands where its tail came to.
    const { state, b, units } = field([[0, big, { x: 13, y: 5 }], [1, foe, { x: 8, y: 5 }]], hill({ x: 9, y: 5 }));
    const action = chooseAction(state, b);
    expect(action).toEqual({ type: "attack", targetId: 2, from: { x: 10, y: 5 } });
    applyAction(state, b, action);
    expect(place(units[0])).toEqual({ x: 9, y: 5, facing: 0 });
  });
});
