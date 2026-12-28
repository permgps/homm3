// What the level and the path of a stack do in battle. Expected values come from the brief. brief: docs/mechanics/creature-growth-paths.md
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAX_STACK_LEVEL, expOfLevel, type ArmySlot, type BattleState, type BattleUnit, type GameState } from "../core";
import { CREATURES, DIRECTIONS, stackAbilities } from "../content";
import { LEVEL_INCREASES } from "../config";
import { total, unitBonuses } from "../bonus";
import { addHero, addMonster, addTown, flatWorld, installStageFaction, stageCreature, stageTrait, versusMonster } from "../testing";
import { applyAction, createBattle, moraleOf } from ".";

/** A battle of a hero's army against twenty bandits (speed 6). */
function fight(army: ArmySlot[]): { state: GameState; b: BattleState; own: BattleUnit[] } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 3, y: 3, army });
  const monster = addMonster(state, { x: 4, y: 3, creature: "bandit", count: 20 });
  const b = createBattle(state, versusMonster(hero.id, monster.id));
  return { state, b, own: b.units.filter((u) => u.side === 0 && u.machine === null) };
}
const stats = (state: GameState, b: BattleState, u: BattleUnit) => {
  const bonuses = unitBonuses(state, b, u.id);
  return [...(["attack", "defense", "speed"] as const).map((type) => total(bonuses, type)), moraleOf(state, b, u)];
};

describe("levels in battle", () => {
  it("a unit has its stack's experience, one of recruits has no field; wandering base creatures and machines have none", () => {
    const { b, own } = fight([{ creature: "militia", count: 5 }, { creature: "archer", count: 5, exp: 81 }]);
    expect(own.map((u) => u.exp)).toEqual([undefined, 81]);
    expect(own[0]).not.toHaveProperty("exp");
    for (const u of b.units) if (u.side === 1 || u.machine !== null) expect(u).not.toHaveProperty("exp");
  });

  it("the garrison of a town brings its experience too", () => {
    const state = flatWorld(12, 12);
    const hero = addHero(state, { x: 3, y: 3 });
    const town = addTown(state, "order", ["villageHall"], { x: 4, y: 3, owner: 1 });
    const army = [{ creature: "militia", count: 5, exp: 33 }];
    const b = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army, fortLevel: 0, defenderBonuses: [] } });
    expect(b.units.filter((u) => u.side === 1).map((u) => u.exp)).toEqual([33]);
  });

  it("gives +1/+1 at the levels 5, 15 and 25 and morale +1 at 30, never speed: each from its level on, all together", () => {
    // Levels 1, 4, 5, 14, 15, 24, 25, 29 and 30, in two battles of at most seven stacks.
    const at = [undefined, 13, 14, 54, 55, 114, 115, 149, 150];
    const totals = (exps: (number | undefined)[]) => {
      const { state, b, own } = fight([undefined, ...exps].map((exp) => ({ creature: "militia", count: 5, ...(exp && { exp }) })));
      // The banner of a hero (battle-banner.md) is not measured here.
      b.sides[0].banner = null;
      const [plain, ...others] = own.map((u) => stats(state, b, u));
      return others.map((values) => values.map((v, i) => v - plain[i]));
    };
    expect([...totals(at.slice(0, 5)), ...totals(at.slice(5))]).toEqual([
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 0, 0],
      [1, 1, 0, 0],
      [2, 2, 0, 0],
      [2, 2, 0, 0],
      [3, 3, 0, 0],
      [3, 3, 0, 0],
      [3, 3, 0, 1],
    ]);
  });

  it("the bonuses name the level of the last increase as their source, for good", () => {
    const { state, b, own } = fight([{ creature: "militia", count: 5, exp: 150 }]);
    const grown = unitBonuses(state, b, own[0].id).filter((x) => x.source.kind === "level");
    expect(grown).toEqual([
      { type: "attack", value: 3, mode: "add", source: { kind: "level", id: "30" }, duration: { kind: "permanent" } },
      { type: "defense", value: 3, mode: "add", source: { kind: "level", id: "30" }, duration: { kind: "permanent" } },
      { type: "morale", value: 1, mode: "add", source: { kind: "level", id: "30" }, duration: { kind: "permanent" } },
    ]);
  });

  it("the undead and the fearless have no morale at any level", () => {
    for (const creature of ["boneWarrior", "sentinel"]) {
      const { state, b, own } = fight([{ creature, count: 5, exp: 150 }]);
      expect(moraleOf(state, b, own[0]), creature).toBe(0);
    }
  });

  it("a level moves no stack forward in the order of turns", () => {
    const veterans = fight([{ creature: "militia", count: 1 }, { creature: "militia", count: 2, exp: 149 }, { creature: "militia", count: 3, exp: 150 }]);
    const order = ({ b, own }: ReturnType<typeof fight>) => [b.activeId, ...b.queue].filter((id) => own.some((u) => u.id === id));
    expect(order(veterans)).toEqual(veterans.own.map((u) => u.id));
  });

  it("the increases are three of attack and defense and one of morale, within the levels", () => {
    expect(LEVEL_INCREASES.map((x) => [x.level, x.attack ?? 0, x.defense ?? 0, x.morale ?? 0])).toEqual([[5, 1, 1, 0], [15, 1, 1, 0], [25, 1, 1, 0], [30, 0, 0, 1]]);
    expect(expOfLevel(MAX_STACK_LEVEL)).toBe(150);
  });

  it("a wandering stack fights with the least experience of its stage", () => {
    const state = flatWorld(12, 12);
    const hero = addHero(state, { x: 3, y: 3, army: [{ creature: "militia", count: 5 }] });
    const monster = addMonster(state, { x: 4, y: 3, creature: "hurler", count: 20 });
    const b = createBattle(state, versusMonster(hero.id, monster.id));
    const wild = b.units.filter((u) => u.side === 1);
    expect(wild.length).toBeGreaterThan(0);
    expect(wild.map((u) => u.exp)).toEqual(wild.map(() => 30));
    expect(monster).not.toHaveProperty("exp");
  });

  it("a battle changes no experience", () => {
    const { state, b, own } = fight([{ creature: "militia", count: 30, exp: 80 }]);
    for (let i = 0; i < 4 && b.winner === null; i++) applyAction(state, b, { type: "defend" });
    expect(own[0].exp).toBe(80);
  });
});

describe("the path of a stack in battle", () => {
  let remove = () => {};
  beforeEach(() => void (remove = installStageFaction()));
  afterEach(() => remove());
  const [first, second] = DIRECTIONS;
  /** A stack of stage III that took the first direction, then the second, then the first. */
  const walked = (): ArmySlot => ({ creature: stageCreature(1, 3, first), count: 5, exp: 150, path: [stageCreature(1, 1, first), stageCreature(1, 2, second)] });

  it("the unit has it, and its traits act beside those of the creature", () => {
    const { own } = fight([walked(), { creature: stageCreature(1), count: 5 }]);
    expect(own.map((u) => u.path)).toEqual([walked().path, undefined]);
    expect(own[1]).not.toHaveProperty("path");
    const ids = stackAbilities(own[0].creature, own[0].path).map((a) => a.id);
    expect(ids).toEqual([stageTrait(3, first).id, stageTrait(1, first).id, stageTrait(2, second).id]);
    // The characteristics are those of the present creature alone.
    expect(CREATURES[own[0].creature].attack).toBe(CREATURES[stageCreature(1)].attack + 3);
  });

  it("a strike of a stack is not answered for a trait of its path, and is for a stack without it", () => {
    for (const path of [[stageCreature(1, 1, first)], [stageCreature(1, 1, second)]]) {
      // Stage II of the second direction has no trait of its own that stops an answer.
      const { state, b, own } = fight([{ creature: stageCreature(1, 2, second), count: 50, exp: 80, path }]);
      const [mine] = own;
      const foe = b.units.find((u) => u.side === 1)!;
      for (const u of b.units) if (u.side === 1 && u !== foe) u.count = 0;
      Object.assign(foe, { x: mine.x + 1, y: mine.y, count: 500 });
      b.activeId = mine.id;
      const strikes = applyAction(state, b, { type: "attack", targetId: foe.id, from: { x: mine.x, y: mine.y } }).filter((e) => e.type === "strike");
      expect(strikes.length).toBeGreaterThan(0);
      expect(strikes.some((e) => e.type === "strike" && e.retaliation), path[0]).toBe(path[0] === stageCreature(1, 1, second));
    }
  });
});
