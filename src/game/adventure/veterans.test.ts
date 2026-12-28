// The experience a won battle gives to the stacks, and the merges of the adventure map.
// Expected values come from the brief. brief: docs/mechanics/stack-experience.md
import { beforeEach, describe, expect, it } from "vitest";
import type { ArmySlot, BattleState, BattleTarget, BattleUnit, GameState, Hero, MonsterObject, TownObject } from "../core";
import { applyAction, createBattle } from "../battle";
import { FOREST_HEROES, ORDER_HEROES, addMonster, captivityWorld, decideBattle, placeHero } from "../testing";
import { acceptJoin, battleSetup, finishBattle, packExperience, recruitAtDwelling, visibleArmy, type FinishEvent } from ".";

const militia = (count: number, exp?: number): ArmySlot => ({ creature: "militia", count, ...(exp === undefined ? {} : { exp }) });
const archers = (count: number, exp?: number): ArmySlot => ({ ...militia(count, exp), creature: "archer" });

let state: GameState;
let towns: [TownObject, TownObject, TownObject];
beforeEach(() => {
  ({ state, towns } = captivityWorld());
});

/** A hero whose attack, defense and skills add nothing to its army's strength: 85 for each militia, 135 for each archer. */
function plainHero(defId: string, owner: number, army: ArmySlot[], at = { x: 10, y: 10 }): Hero {
  const hero = placeHero(state, { defId, owner, ...at, army });
  hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
  hero.skills = [];
  return hero;
}
const mine = (army: ArmySlot[]): Hero => plainHero(ORDER_HEROES[0], 0, army);
const foe = (army: ArmySlot[]): Hero => plainHero(FOREST_HEROES[0], 1, army, { x: 11, y: 10 });
const wandering = (count: number, creature = "militia"): MonsterObject => addMonster(state, { x: 11, y: 10, creature, count });
const at = (kind: BattleTarget["kind"], o: { id: number }): BattleTarget => ({ kind, id: o.id }) as BattleTarget;
const ranked = (events: readonly FinishEvent[]) => events.filter((e) => e.type === "stacksRanked");
/** What `count` wandering militia give to an army beaten by none of them. */
const gainFrom = (army: ArmySlot[], count: number): (number | undefined)[] => {
  const hero = mine(army);
  decideBattle(state, hero, at("monster", wandering(count)), 0);
  return hero.army.map((s) => s.exp);
};

describe("the answer before the battle", () => {
  it("a stack of a quarter of the own strength brings experience, a weaker one does not; nothing changes", () => {
    // 12 militia are 1020: 3 are 255, exactly a quarter, 2 are 170.
    const hero = mine([militia(12)]);
    const [enough, few] = [wandering(3), addMonster(state, { x: 15, y: 10, creature: "militia", count: 2 })];
    const before = JSON.stringify(state);
    expect(packExperience(state, hero.id, enough.id)).toBe(true);
    expect(packExperience(state, hero.id, few.id)).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("the own strength counts with the ranks and the hero, as after the battle", () => {
    // 10 militia of two stars are 935: 3 are 255 of the 233.75 it takes; an army of 13 with them is 1215 and more.
    const hero = mine([militia(10, 80)]);
    const pack = wandering(3);
    expect(packExperience(state, hero.id, pack.id)).toBe(true);
    hero.army = [militia(13, 80)];
    expect(packExperience(state, hero.id, pack.id)).toBe(false);
  });

  it("no for what is no wandering stack and for a hero that is not there", () => {
    const hero = mine([militia(1)]);
    expect(packExperience(state, hero.id, towns[0].id)).toBe(false);
    expect(packExperience(state, 9999, wandering(3).id)).toBe(false);
  });
});

describe("the gain of a won battle", () => {
  it("10 points for every living stack; an army of 950 against 765", () => {
    expect(gainFrom([militia(8), archers(2, 25)], 9)).toEqual([10, 35]);
  });

  it("20 against an enemy at least as strong", () => {
    expect(gainFrom([militia(10)], 10)).toEqual([20]);
    ({ state, towns } = captivityWorld());
    expect(gainFrom([militia(10, 20)], 40)).toEqual([40]);
  });

  it("nothing below a quarter of the own strength, 10 from a quarter on; no field appears", () => {
    // 12 militia are 1020: 3 are 255, exactly a quarter, 2 are 170.
    expect(gainFrom([militia(12)], 3)).toEqual([10]);
    ({ state, towns } = captivityWorld());
    const hero = mine([militia(12)]);
    decideBattle(state, hero, at("monster", wandering(2)), 0);
    expect(hero.army).toStrictEqual([militia(12)]);
  });

  it("the hero's own attack and defense count in the strength of its army", () => {
    // sqrt(1.5 × 1) × 850 = 1041: 12 militia (1020) are weaker now, 13 (1105) are not.
    for (const [count, exp] of [[12, 10], [13, 20]] as const) {
      ({ state, towns } = captivityWorld());
      const hero = mine([militia(10)]);
      hero.primary.attack = 10;
      decideBattle(state, hero, at("monster", wandering(count)), 0);
      expect(hero.army, `${count}`).toStrictEqual([militia(10, exp)]);
    }
  });

  it("the ranks of the stacks count too: 10 militia of three stars are 977, not 850", () => {
    for (const [count, exp] of [[11, 160], [12, 170]] as const) {
      ({ state, towns } = captivityWorld());
      expect(gainFrom([militia(10, 150)], count), `${count}`).toEqual([exp]);
    }
  });

  it("the strength is that of the start: losses, summoned stacks and copies change nothing", () => {
    const hero = mine([militia(10), archers(4, 70)]);
    const b = createBattle(state, battleSetup(state, hero.id, at("monster", wandering(10))));
    const [first, second] = b.units.filter((u) => u.side === 0);
    b.units.push({ ...second, id: 90, count: 50, initialCount: 50, summoned: true, slot: -1 }, { ...first, id: 91, cloneOf: first.id, slot: -1 });
    b.units.push({ ...b.units.find((u) => u.side === 1)!, id: 92, count: 0, initialCount: 500, summoned: true });
    for (const u of b.units) if (u.side === 1) u.count = 0;
    first.count = 1;
    second.count = 3;
    b.winner = 0;
    finishBattle(state, b);
    // 850 + 540 against 850.
    expect(hero.army).toStrictEqual([militia(1, 10), archers(3, 80)]);
  });

  it("a stack that fell gets nothing and leaves the army; the loser's stacks get nothing", () => {
    const hero = mine([militia(10, 50), archers(4)]);
    const enemy = foe([militia(10, 50)]);
    const b = createBattle(state, battleSetup(state, hero.id, at("hero", enemy)));
    for (const u of b.units) if (u.side === 1 || u.creature === "militia") u.count = 0;
    b.winner = 0;
    finishBattle(state, b);
    expect(hero.army).toStrictEqual([archers(4, 10)]);
  });

  it("a defender that won gets it too: a hero, and a garrison beside nobody", () => {
    const enemy = foe([militia(10)]);
    decideBattle(state, mine([militia(10)]), at("hero", enemy), 1);
    expect(enemy.army).toStrictEqual([militia(10, 20)]);

    towns[1].garrison = [militia(20, 25), archers(1)];
    decideBattle(state, plainHero(ORDER_HEROES[1], 0, [militia(10)]), at("town", towns[1]), 1);
    expect(towns[1].garrison).toStrictEqual([militia(20, 35), archers(1, 10)]);
  });

  it("a garrison and the hero before the walls: both, judged as one army", () => {
    const enemy = plainHero(FOREST_HEROES[0], 1, [militia(6)], { x: towns[1].x, y: towns[1].y });
    towns[1].visitingHeroId = enemy.id;
    towns[1].garrison = [archers(6, 30)];
    // 510 of the hero and 850 of the garrison (810 and one star) against 850: 20 for either alone against it, 10 for the two.
    decideBattle(state, mine([militia(10)]), at("town", towns[1]), 1);
    expect(enemy.army).toStrictEqual([militia(6, 10)]);
    expect(towns[1].garrison).toStrictEqual([archers(6, 40)]);
  });

  it("neutrals get nothing: a wandering stack, a guard, the garrison of a town of nobody", () => {
    const monster = wandering(20);
    decideBattle(state, mine([militia(10)]), at("monster", monster), 1);
    expect(monster).not.toHaveProperty("exp");

    towns[2].owner = null;
    towns[2].garrison = [militia(30)];
    decideBattle(state, plainHero(ORDER_HEROES[1], 0, [militia(10)]), at("town", towns[2]), 1);
    expect(towns[2].garrison).toStrictEqual([militia(30)]);
  });

  it("an enemy that left the battle is beaten; a surrendered army keeps what it had", () => {
    const enemy = foe([militia(10, 77)]);
    const hero = mine([militia(10)]);
    decideBattle(state, hero, at("hero", enemy), 0, { exit: { kind: "surrender", cost: 100 } });
    // 77 points are one star: 10 militia of 892 against 850.
    expect(hero.army).toStrictEqual([militia(10, 20)]);
    expect(state.heroPool.find((e) => e.saved?.id === enemy.id)?.saved?.army).toStrictEqual([militia(10, 77)]);
  });

  it("a hero that retreated comes back with recruits", () => {
    const enemy = foe([militia(10, 77)]);
    const hero = mine([militia(10, 60)]);
    decideBattle(state, hero, at("hero", enemy), 0, { exit: { kind: "retreat" } });
    expect(hero.army).toStrictEqual([militia(10, 80)]);
    for (const s of state.heroPool.find((e) => e.saved?.id === enemy.id)!.saved!.army) expect(s).not.toHaveProperty("exp");
  });
});

describe("a subjugated stack", () => {
  /** Subjugation as the spell leaves it: the stack fights for the other side, the effect keeps its home side. */
  function subjugate(u: BattleUnit): void {
    u.effects.push({ type: "control", subtype: "hypnotize", value: u.side, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 3 } });
    u.side = u.side === 0 ? 1 : 0;
  }
  /** Player 0's hero with `own` against player 1's with `theirs`; the stack of player 0's militia is the one to act. */
  function duel(own: ArmySlot[], theirs: ArmySlot[]): { hero: Hero; enemy: Hero; b: BattleState; actor: BattleUnit } {
    const [hero, enemy] = [mine(own), foe(theirs)];
    const b = createBattle(state, battleSetup(state, hero.id, at("hero", enemy)));
    const actor = b.units.find((u) => u.side === 0 && u.creature === "militia")!;
    b.phase = "fight";
    b.activeId = actor.id;
    return { hero, enemy, b, actor };
  }

  it("gains with its home side: a stack of the winner's army that the enemy subjugated", () => {
    const { hero, b, actor } = duel([militia(10), archers(4, 70)], [militia(10)]);
    subjugate(b.units.find((u) => u.side === 0 && u.creature === "archer")!);
    // The militia strike down the last enemy: one creature of the ten is left beside them.
    const last = b.units.find((u) => u.side === 1 && u.creature === "militia")!;
    Object.assign(last, { count: 1, hp: 1, x: actor.x + 1, y: actor.y });
    applyAction(state, b, { type: "attack", targetId: last.id, from: { x: actor.x, y: actor.y } });
    expect(b.winner).toBe(0);
    finishBattle(state, b);
    // 850 and 621 (four archers of one star) against 850: a battle of 10 points, for both stacks.
    expect(hero.army).toStrictEqual([militia(10, 10), archers(4, 80)]);
  });

  it("a stack of the loser's army that fought for the winner gains nothing", () => {
    const { hero, enemy, b } = duel([militia(10)], [militia(10), archers(4, 70)]);
    subjugate(b.units.find((u) => u.side === 1 && u.creature === "archer")!);
    b.activeId = b.units.find((u) => u.side === 1 && u.creature === "militia")!.id;
    applyAction(state, b, { type: "surrender" });
    expect(b.winner).toBe(0);
    finishBattle(state, b);
    expect(hero.army).toStrictEqual([militia(10, 20)]);
    expect(state.heroPool.find((e) => e.saved?.id === enemy.id)?.saved?.army).toStrictEqual([militia(10), archers(4, 70)]);
  });
});

describe("experience has no upper limit", () => {
  it("a stack of three stars goes on gaining, battle after battle, and so bears more recruits", () => {
    const hero = mine([militia(10, 5000)]);
    for (const exp of [5020, 5040, 5060]) {
      decideBattle(state, hero, at("monster", wandering(20)), 0);
      expect(hero.army).toStrictEqual([militia(10, exp)]);
    }
    // 10 × 5060 over 330: still three stars, where 10 of 150 points would be left with 4.
    const monster = wandering(320);
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expect(acceptJoin(state, hero.id, monster.id, false)).toMatchObject({ ok: true });
    expect(hero.army).toStrictEqual([militia(330, 153)]);
  });
});

describe("stacksRanked", () => {
  it("names the stacks that got a rank, with the one before, the one reached and the one kept", () => {
    const hero = mine([militia(10, 25), archers(1, 70), { creature: "swordsman", count: 1, exp: 100 }]);
    const events = decideBattle(state, hero, at("monster", wandering(40)), 0);
    expect(ranked(events)).toEqual([
      {
        type: "stacksRanked",
        owner: 0,
        stacks: [
          { creature: "militia", before: 0, gained: 1, now: 1 },
          { creature: "archer", before: 1, gained: 2, now: 2 },
        ],
      },
    ]);
  });

  it("is not there when no stack got one", () => {
    expect(ranked(decideBattle(state, mine([militia(10, 30)]), at("monster", wandering(9)), 0))).toEqual([]);
  });

  it("the gain comes first, then the raised dead join and may take the rank away", () => {
    const hero = mine([militia(10), { creature: "boneWarrior", count: 10, exp: 75 }]);
    hero.skills = [{ id: "necromancy", level: 3 }];
    const events = decideBattle(state, hero, at("monster", wandering(40)), 0);
    const raised = events.find((e) => e.type === "creaturesRaised")!;
    expect(raised.count).toBeGreaterThan(0);
    const exp = Math.floor((10 * 95) / (10 + raised.count));
    expect(hero.army[1]).toStrictEqual({ creature: "boneWarrior", count: 10 + raised.count, exp });
    expect(ranked(events)).toMatchObject([{ stacks: [{ creature: "boneWarrior", before: 1, gained: 2, now: exp >= 80 ? 2 : 1 }] }]);
    const types = events.map((e) => e.type);
    expect(types.indexOf("creaturesRaised")).toBeLessThan(types.indexOf("stacksRanked"));
    expect(types.indexOf("stacksRanked")).toBeLessThan(types.indexOf("expGained"));
  });
});

describe("merges of the adventure map", () => {
  it("a stack that joins has no experience: 10 of 80 and 10 newcomers are 20 of 40", () => {
    const hero = mine([militia(10, 80)]);
    const monster = wandering(10);
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: { kind: "join" } };
    expect(acceptJoin(state, hero.id, monster.id, false)).toMatchObject({ ok: true });
    expect(hero.army).toStrictEqual([militia(20, 40)]);
  });

  it("a hire at a map dwelling joins its stack the same way", () => {
    const hero = mine([militia(10, 80)]);
    state.objects.push({ id: 900, kind: "dwelling", x: hero.x, y: hero.y, creature: "militia", owner: 0, available: 10 });
    expect(recruitAtDwelling(state, hero.id, 900, 10)).toMatchObject({ ok: true });
    expect(hero.army).toStrictEqual([militia(20, 40)]);
  });

  it("the army others see has its ranks, a disguised one has none", () => {
    const enemy = foe([militia(10, 80), archers(2)]);
    const seen = () => visibleArmy(state, 0, { kind: "hero", heroId: enemy.id });
    expect(seen()).toStrictEqual([
      { ...militia(10, 80), exact: true },
      { ...archers(2), exact: true },
    ]);
    enemy.effects = [{ type: "disguised", value: 1, mode: "add", duration: { kind: "untilEndOfDay" }, source: { kind: "spell", id: "disguise" } }];
    expect(seen()).toStrictEqual([
      { ...archers(10), exact: true },
      { ...archers(2), exact: true },
    ]);
  });
});
