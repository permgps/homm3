// Morale and luck in battle: chances, sources and exceptions.
// Oracle: docs/mechanics/morale-luck.md. Rolls are forced with rngStateFor.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, armyMorale, luckOf, moraleOf } from ".";
import { CREATURES, type CreatureDef } from "../content";
import type { BattleState, Bonus, BonusType, GameState, Hero, Side } from "../core";
import { addHero, battleOf, flatWorld, rngStateFor } from "../testing";

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
function inject(id: string, def: Partial<CreatureDef>): string {
  creatureTable[id] = { ...CREATURES.militia, ...def };
  added.push(id);
  return id;
}
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
});

/** A timed bonus of one type on a unit, as a battle spell would leave it. */
const effect = (type: BonusType, value: number): Bonus => ({
  type,
  value,
  mode: "add",
  source: { kind: "spell", id: `test-${type}` },
  duration: { kind: "permanent" },
});

/** A hero with no skills, artifacts or effects: only what a test gives it counts. */
function bareHero(state: GameState, army: Hero["army"] = [{ creature: "militia", count: 10 }]): Hero {
  const hero = addHero(state, { x: 1, y: 1, army });
  hero.skills = [];
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  hero.effects = [];
  return hero;
}

type UnitSpec = { side: Side; creature: string; count: number; x: number; y: number };
function battle(units: UnitSpec[], rngState = 1, heroId: number | null = null): BattleState {
  const b = battleOf(units, { rngState });
  b.sides[0].heroId = heroId;
  return b;
}

// brief: docs/mechanics/morale-luck.md#config-ts-keys — chance of the extra action / frozen turn by morale
const MORALE: Record<number, number> = { 1: 1 / 24, 2: 1 / 12, 3: 1 / 8, [-1]: 1 / 12, [-2]: 1 / 6, [-3]: 1 / 4 };
// brief: docs/mechanics/morale-luck.md#config-ts-keys — chance of a lucky strike by luck
const LUCK: Record<number, number> = { 1: 1 / 24, 2: 1 / 12, 3: 1 / 8 };
const under = (c: number) => (r: number) => r < c && r >= c - 0.01;
const over = (c: number) => (r: number) => r >= c && r < c + 0.01;

describe("chances", () => {
  for (const v of [1, 2, 3]) {
    it(`morale +${v} extra action`, () => {
      const state = flatWorld(8, 8);
      const units: UnitSpec[] = [
        { side: 0, creature: "militia", count: 10, x: 2, y: 5 },
        { side: 1, creature: "militia", count: 10, x: 12, y: 5 },
      ];
      const lucky = battle(units, rngStateFor(under(MORALE[v])));
      lucky.units[0].effects.push(effect("morale", v));
      const events = applyAction(state, lucky, { type: "move", to: { x: 3, y: 5 } });
      expect(lucky.activeId).toBe(1);
      expect(events.at(-1)).toEqual({ type: "turnStarted", unitId: 1 });
      // A second success in the same round gives nothing more.
      applyAction(state, lucky, { type: "move", to: { x: 4, y: 5 } });
      expect(lucky.activeId).toBe(2);

      const plain = battle(units, rngStateFor(over(MORALE[v])));
      plain.units[0].effects.push(effect("morale", v));
      applyAction(state, plain, { type: "move", to: { x: 3, y: 5 } });
      expect(plain.activeId).toBe(2);
    });
  }

  for (const v of [-1, -2, -3]) {
    it(`morale ${v} skips the turn`, () => {
      const state = flatWorld(8, 8);
      const units: UnitSpec[] = [
        { side: 0, creature: "militia", count: 10, x: 2, y: 5 },
        { side: 1, creature: "militia", count: 10, x: 12, y: 5 },
        { side: 0, creature: "militia", count: 10, x: 2, y: 7 },
      ];
      const frozen = battle(units, rngStateFor(under(MORALE[v])));
      frozen.units[1].effects.push(effect("morale", v));
      applyAction(state, frozen, { type: "defend" });
      expect(frozen.activeId).toBe(3);

      const acts = battle(units, rngStateFor(over(MORALE[v])));
      acts.units[1].effects.push(effect("morale", v));
      applyAction(state, acts, { type: "defend" });
      expect(acts.activeId).toBe(2);
    });
  }

  /** The damage of the first strike of 10 hammers (damage 3–3, attack = defense) on a large stack, with the first draw forced. */
  function strikeDamage(luck: number, first: (r: number) => boolean): number {
    const state = flatWorld(8, 8);
    const hammer = inject("testHammer", { attack: 5, defense: 5, minDamage: 3, maxDamage: 3 });
    const hero = bareHero(state, [{ creature: hammer, count: 10 }]);
    const b = battle(
      [
        { side: 0, creature: hammer, count: 10, x: 5, y: 5 },
        { side: 1, creature: hammer, count: 100, x: 6, y: 5 },
      ],
      rngStateFor(first),
      hero.id,
    );
    b.units[0].effects.push(effect("luck", luck));
    const events = applyAction(state, b, { type: "attack", targetId: 2, from: { x: 5, y: 5 } });
    const hit = events.find((e) => e.type === "strike" && e.attackerId === 1);
    return hit && hit.type === "strike" ? hit.damage : -1;
  }

  for (const v of [1, 2, 3]) {
    it(`luck +${v} doubles the base damage`, () => {
      // brief: docs/mechanics/morale-luck.md#formula — a lucky strike adds +100 % of the base damage: 10 × 3 × 2.
      expect(strikeDamage(v, under(LUCK[v]))).toBe(60);
      expect(strikeDamage(v, over(LUCK[v]))).toBe(30);
    });
  }

  it("bad luck reduces nothing", () => {
    // brief: docs/mechanics/morale-luck.md#reference-edition-vs-later-edition — the reference edition has no bad luck.
    for (const v of [-1, -2, -3]) expect(strikeDamage(v, (r) => r < 0.01)).toBe(30);
  });
});

describe("sources", () => {
  it("faction mix", () => {
    const a = inject("testFactionA", { faction: "testA" });
    const b = inject("testFactionB", { faction: "testB" });
    const c = inject("testFactionC", { faction: "testC" });
    // brief: docs/mechanics/morale-luck.md#formula — one faction +1, two 0, three −1.
    const cases: [string[], number][] = [
      [[a, a], 1],
      [[a, b], 0],
      [[a, b, c], -1],
    ];
    for (const [ids, want] of cases) {
      const state = flatWorld(8, 8);
      const army = ids.map((creature) => ({ creature, count: 10 }));
      const hero = bareHero(state, army);
      const sources = armyMorale(state, army, hero.id);
      expect(sources, `${ids.join("+")}`).toEqual(want === 0 ? [] : [{ kind: "factionMix", value: want }]);
      const fight = battle(
        [...ids.map((creature, i) => ({ side: 0 as Side, creature, count: 10, x: 1, y: 2 * i + 1 })), { side: 1, creature: "militia", count: 5, x: 13, y: 5 }],
        1,
        hero.id,
      );
      expect(moraleOf(state, fight, fight.units[0]), `${ids.join("+")}`).toBe(want);
    }
    // Without a hero the army's make-up gives nothing.
    expect(armyMorale(flatWorld(4, 4), [{ creature: a, count: 1 }], null)).toEqual([]);
  });

  it("leadership and luck skills", () => {
    const a = inject("testFactionA", { faction: "testA" });
    const b = inject("testFactionB", { faction: "testB" });
    // brief: docs/mechanics/morale-luck.md#formula — the two skills give +1, +2, +3 at basic, advanced, expert.
    for (const level of [1, 2, 3] as const) {
      const state = flatWorld(8, 8);
      // Two factions: the army's make-up adds 0.
      const hero = bareHero(state, [
        { creature: a, count: 5 },
        { creature: b, count: 5 },
      ]);
      const fight = battle(
        [
          { side: 0, creature: a, count: 5, x: 1, y: 3 },
          { side: 0, creature: b, count: 5, x: 1, y: 5 },
          { side: 1, creature: "militia", count: 5, x: 13, y: 5 },
        ],
        1,
        hero.id,
      );
      hero.skills = [{ id: "leadership", level }];
      expect(moraleOf(state, fight, fight.units[0]), `leadership ${level}`).toBe(level);
      expect(luckOf(state, fight, fight.units[0]), `leadership ${level}`).toBe(0);
      hero.skills = [{ id: "luck", level }];
      expect(luckOf(state, fight, fight.units[0]), `luck ${level}`).toBe(level);
      expect(moraleOf(state, fight, fight.units[0]), `luck ${level}`).toBe(0);
    }
  });

  it("own-side aura", () => {
    const banner = inject("testBanner", { abilities: [{ id: "moraleAura", params: { value: 1, side: "own" } }] });
    const state = flatWorld(8, 8);
    const fight = battle([
      { side: 0, creature: banner, count: 5, x: 1, y: 2 },
      { side: 0, creature: banner, count: 5, x: 1, y: 4 },
      { side: 0, creature: "militia", count: 5, x: 1, y: 6 },
      { side: 1, creature: "militia", count: 5, x: 13, y: 5 },
    ]);
    const [carrier, second, ally, enemy] = fight.units;
    // brief: docs/mechanics/creature-abilities.md#coverage — +1 to every own unit, once however many carrier stacks.
    expect(moraleOf(state, fight, carrier)).toBe(1);
    expect(moraleOf(state, fight, second)).toBe(1);
    expect(moraleOf(state, fight, ally)).toBe(1);
    expect(moraleOf(state, fight, enemy)).toBe(0);
    // A dead carrier gives nothing.
    carrier.count = 0;
    second.count = 0;
    expect(moraleOf(state, fight, ally)).toBe(0);
  });

  it("clamped", () => {
    const state = flatWorld(8, 8);
    const hero = bareHero(state);
    const fight = battle(
      [
        { side: 0, creature: "militia", count: 5, x: 1, y: 3 },
        { side: 0, creature: "militia", count: 5, x: 1, y: 5 },
        { side: 1, creature: "militia", count: 5, x: 13, y: 5 },
      ],
      1,
      hero.id,
    );
    // brief: docs/mechanics/morale-luck.md#config-ts-keys — morale and luck stay within −3…+3.
    fight.units[0].effects.push(effect("morale", 5), effect("luck", 6));
    fight.units[1].effects.push(effect("morale", -7), effect("luck", -5));
    expect(moraleOf(state, fight, fight.units[0])).toBe(3);
    expect(luckOf(state, fight, fight.units[0])).toBe(3);
    expect(moraleOf(state, fight, fight.units[1])).toBe(-3);
    expect(luckOf(state, fight, fight.units[1])).toBe(-3);
  });
});

describe("exceptions", () => {
  it("no morale for undead, fearless, machine", () => {
    const fearless = inject("testFearless", { abilities: [{ id: "fearless" }] });
    const kinds: { name: string; creature: string; machine: string | null }[] = [
      { name: "undead", creature: "boneWarrior", machine: null },
      { name: "fearless", creature: fearless, machine: null },
      { name: "machine", creature: "militia", machine: "ballista" },
    ];
    for (const kind of kinds) {
      const state = flatWorld(8, 8);
      // Good morale: +3 and a roll that every positive chance would pass.
      const good = battle(
        [
          { side: 0, creature: kind.creature, count: 10, x: 2, y: 5 },
          { side: 1, creature: "militia", count: 10, x: 12, y: 5 },
          { side: 0, creature: "militia", count: 1, x: 0, y: 0 },
        ],
        rngStateFor((r) => r < 0.005),
      );
      good.units[0].machine = kind.machine;
      good.units[0].effects.push(effect("morale", 3));
      expect(moraleOf(state, good, good.units[0]), kind.name).toBe(0);
      // A war machine never moves (war-machines.md): it defends, which a good morale would follow just the same.
      applyAction(state, good, kind.machine === null ? { type: "move", to: { x: 3, y: 5 } } : { type: "defend" });
      expect(good.activeId, kind.name).toBe(2);

      // Bad morale: −3 and a roll that every negative chance would pass.
      const bad = battle(
        [
          { side: 1, creature: "militia", count: 10, x: 12, y: 5 },
          { side: 0, creature: kind.creature, count: 10, x: 2, y: 5 },
          // War machines do not fight on alone (war-machines.md): a creature stays on their side.
          { side: 0, creature: "militia", count: 1, x: 0, y: 0 },
        ],
        rngStateFor((r) => r < 0.005),
      );
      bad.units[1].machine = kind.machine;
      bad.units[1].effects.push(effect("morale", -3));
      const events = applyAction(state, bad, { type: "defend" });
      expect(events, kind.name).toContainEqual({ type: "turnStarted", unitId: 2 });
      expect(events.some((e) => e.type === "moraleTriggered"), kind.name).toBe(false);
    }
  });

  it("luck exceptions", () => {
    const state = flatWorld(8, 8);
    // brief: docs/mechanics/morale-luck.md#edge-cases — creatures fighting without a hero have no luck.
    const neutral = battle([
      { side: 0, creature: "militia", count: 10, x: 5, y: 5 },
      { side: 1, creature: "militia", count: 10, x: 6, y: 5 },
    ]);
    neutral.units[1].effects.push(effect("luck", 3));
    expect(luckOf(state, neutral, neutral.units[1])).toBe(0);

    // An undead unit led by a hero keeps its luck: the brief lists no undead luck exception.
    const hero = bareHero(state, [{ creature: "boneWarrior", count: 10 }]);
    const led = battle(
      [
        { side: 0, creature: "boneWarrior", count: 10, x: 5, y: 5 },
        { side: 1, creature: "militia", count: 10, x: 6, y: 5 },
      ],
      1,
      hero.id,
    );
    led.units[0].effects.push(effect("luck", 2));
    expect(luckOf(state, led, led.units[0])).toBe(2);
    expect(moraleOf(state, led, led.units[0])).toBe(0);
  });
});
