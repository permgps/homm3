// Modifier and adventure abilities: one describe block per `modifier` or
// `adventure` ability id, asserting the bonus total the collection of
// bonus/collect.ts yields (and, for an adventure id, the adventure rule that
// reads it). Oracle: docs/mechanics/creature-abilities.md (Bonuses, Tests).
// Test creatures are added to CREATURES and removed after each case.
import { afterEach, describe, expect, it } from "vitest";
import { heroBonuses, total, unitBonuses } from ".";
import { castRefusal, castSpell, luckOf, moraleOf } from "../battle";
import { manaCost, resistChance } from "../magic";
import { startNewDay, penaltyFreeTerrains, stepCost, weeklyIncome } from "../adventure";
import { ABILITIES, ABILITY_IDS, CREATURES, type AbilityId, type AbilitySpec, type CreatureDef } from "../content";
import { DAYS_PER_WEEK } from "../config";
import type { Bonus, GameState, Hero, Side } from "../core";
import { addHero, battleOf, flatWorld, rngStateFor } from "../testing";

/** Modifier and adventure ids whose rule needs a later stage (placement P-13); each is a coverage row with Needs 4 or 5. */
const DEFERRED_ABILITIES: AbilityId[] = [];

const covered = new Set<string>();
/** A describe block named by the ability id it covers (recorded for the meta-test). */
function ability(id: AbilityId, body: () => void): void {
  covered.add(id);
  describe(id, body);
}

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
});

function creature(id: string, abilities: AbilitySpec[] = []): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", abilities };
  added.push(id);
  return id;
}

/** A hero with no skills, artifacts or effects: only its army's abilities add bonuses. */
function bareHero(state: GameState, army: Hero["army"]): Hero {
  const hero = addHero(state, { x: 1, y: 1, army });
  hero.skills = [];
  hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  hero.effects = [];
  return hero;
}

const moraleEffect = (value: number): Bonus => ({
  type: "morale",
  value,
  mode: "add",
  source: { kind: "spell", id: "test-morale" },
  duration: { kind: "permanent" },
});

type UnitSpec = { side: Side; creature: string; count: number; x: number; y: number };
const unit = (side: Side, c: string, x: number, y: number): UnitSpec => ({ side, creature: c, count: 5, x, y });

// ---------------------------------------------------------------------------
// Modifier abilities

ability("moraleAura", () => {
  const setup = () => {
    const state = flatWorld(8, 8);
    const banner = creature("testBanner", [{ id: "moraleAura", params: { value: 1, side: "own" } }]);
    const plain = creature("testPlain");
    const golem = creature("testGolem", [{ id: "fearless" }]);
    // Two carrier stacks of the same creature, a plain ally, a fearless ally, an enemy.
    const b = battleOf([unit(0, banner, 2, 1), unit(0, banner, 2, 3), unit(0, plain, 2, 5), unit(0, golem, 2, 7), unit(1, plain, 12, 5)]);
    return { state, b };
  };

  it("raises its own side only", () => {
    const { state, b } = setup();
    const morale = (id: number) => total(unitBonuses(state, b, id), "morale");
    // brief: docs/mechanics/creature-abilities.md#coverage — value = 1, side = "own", base morale 0, two carrier stacks: every own unit +1 (not +2)
    expect([1, 2, 3].map(morale)).toEqual([1, 1, 1]);
    expect(morale(5)).toBe(0);
    expect(moraleOf(state, b, b.units[2])).toBe(1);
  });

  it("a fearless unit stays at 0", () => {
    const { state, b } = setup();
    // brief: docs/mechanics/creature-abilities.md#coverage — the fearless unit stays 0
    expect(moraleOf(state, b, b.units[3])).toBe(0);
  });
});

ability("luckAura", () => {
  it("lowers the luck of every enemy unit", () => {
    const state = flatWorld(8, 8);
    const imp = creature("testImp", [{ id: "luckAura", params: { value: -1, side: "enemy" } }]);
    const plain = creature("testPlain");
    const hero = bareHero(state, [{ creature: plain, count: 5 }]);
    // The carrier fights on side 1 against the hero's army on side 0.
    const b = battleOf([unit(0, plain, 2, 3), unit(0, plain, 2, 7), unit(1, imp, 12, 5), unit(1, plain, 12, 7)]);
    b.sides[0].heroId = hero.id;
    const luck = (id: number) => total(unitBonuses(state, b, id), "luck");
    // brief: docs/mechanics/creature-abilities.md#coverage — value = −1, side = "enemy", enemy luck 0: every enemy unit −1
    expect([1, 2].map(luck)).toEqual([-1, -1]);
    expect(luckOf(state, b, b.units[0])).toBe(-1);
    expect([3, 4].map(luck)).toEqual([0, 0]);
  });
});

ability("minimumMorale", () => {
  it("morale never drops below the floor", () => {
    const state = flatWorld(8, 8);
    const keeper = creature("testKeeper", [{ id: "minimumMorale", params: { value: 1 } }]);
    const b = battleOf([unit(0, keeper, 2, 5), unit(1, creature("testPlain"), 12, 5)]);
    const u = b.units[0];
    // brief: docs/mechanics/creature-abilities.md#coverage — value = 1; morale −2, then +2: 1, then 2
    expect(total(unitBonuses(state, b, u.id), "moraleMinimum")).toBe(1);
    u.effects = [moraleEffect(-2)];
    expect(moraleOf(state, b, u)).toBe(1);
    u.effects = [moraleEffect(2)];
    expect(moraleOf(state, b, u)).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Adventure abilities

ability("resourcePerWeek", () => {
  it("the hero's owner receives the resource at the start of a week", () => {
    const state = flatWorld(8, 8);
    // The brief's amount is Stopped: 1 crystal is an `example`.
    const miner = creature("testMiner", [{ id: "resourcePerWeek", params: { resource: "crystal", amount: 1 } }]);
    const hero = bareHero(state, [{ creature: miner, count: 3 }]);
    const player = state.players[0];
    expect(total(heroBonuses(state, hero.id), "resourcePerWeek", "crystal")).toBe(1);
    expect(weeklyIncome(state, player.id).crystal).toBe(1);
    // The last day of a week ends: the new week brings the crystal; an ordinary day brings none.
    state.day = DAYS_PER_WEEK - 2;
    const before = player.resources.crystal;
    startNewDay(state);
    expect(player.resources.crystal).toBe(before);
    startNewDay(state);
    expect(player.resources.crystal).toBe(before + 1);
  });
});

ability("terrainPenaltyRemoval", () => {
  it("a step off the listed terrain costs as a terrain without penalty", () => {
    const state = flatWorld(8, 8);
    const walker = creature("testDuneWalker", [{ id: "terrainPenaltyRemoval", params: { terrain: "sand" } }]);
    const hero = bareHero(state, [{ creature: walker, count: 3 }]);
    for (const t of state.map.tiles) t.terrain = "sand";
    expect(total(heroBonuses(state, hero.id), "terrainPenaltyRemoval", "sand")).toBe(1);
    const free = penaltyFreeTerrains(state, hero.id);
    expect(free).toEqual(["sand"]);
    // brief: docs/mechanics/creature-abilities.md#coverage — a step on sand costs as a step on terrain without penalty (core-numbers.md: 100; sand 150)
    expect(stepCost(state.map, { x: 1, y: 1 }, { x: 2, y: 1 }, 0, free)).toBe(100);
    expect(stepCost(state.map, { x: 1, y: 1 }, { x: 2, y: 1 })).toBe(150);
    // A hero without the creature keeps the penalty.
    const other = bareHero(state, [{ creature: creature("testPlain"), count: 3 }]);
    expect(penaltyFreeTerrains(state, other.id)).toEqual([]);
  });
});

ability("spying", () => {
  it("its rule is Stopped in the brief: carrying it adds no bonus", () => {
    const state = flatWorld(8, 8);
    const scout = creature("testScout", [{ id: "spying" }]);
    const plain = creature("testPlain");
    const withIt = bareHero(state, [{ creature: scout, count: 3 }]);
    const without = bareHero(state, [{ creature: plain, count: 3 }]);
    const strip = (bs: Bonus[]) => bs.map((x) => ({ type: x.type, value: x.value, subtype: x.subtype }));
    expect(strip(heroBonuses(state, withIt.id))).toEqual(strip(heroBonuses(state, without.id)));
  });
});

// ---------------------------------------------------------------------------
// Spell modifiers (stage 4)

ability("magicResistance", () => {
  it("percent 20: a roll of 0.19 resists a hostile spell, a roll of 0.20 does not", () => {
    const run = (rng: number) => {
      const state = flatWorld(8, 8);
      const hero = bareHero(state, []);
      hero.spells = ["lightningBolt"];
      hero.artifacts.equipped.spellbook = "spellbook";
      hero.mana = 100;
      const resister = creature("testResister", [{ id: "magicResistance", params: { percent: 20 } }]);
      const b = battleOf([unit(0, creature("testPlain"), 2, 5), unit(1, resister, 12, 5)], { rngState: rng });
      b.sides[0].heroId = hero.id;
      state.battle = b;
      // brief: docs/mechanics/creature-abilities.md#coverage — the bonus magicResistance += percent, to the unit itself
      expect(total(unitBonuses(state, b, 2), "magicResistance")).toBe(20);
      const action = { type: "cast" as const, spell: "lightningBolt", target: { x: 12, y: 5 } };
      expect(castRefusal(state, b, action)).toBeNull();
      return castSpell(state, b, action).some((e) => e.type === "spellResisted");
    };
    // brief: docs/mechanics/creature-abilities.md#coverage — percent = 20; roll 0.19, then 0.20: first resisted, second applies
    expect(run(rngStateFor((r) => r >= 0.19 && r < 0.2))).toBe(true);
    expect(run(rngStateFor((r) => r >= 0.2 && r < 0.21))).toBe(false);
  });
});

ability("magicResistanceAura", () => {
  it("the neighbour gets 20, the carrier 0, and two carriers still 20", () => {
    const state = flatWorld(8, 8);
    const bearer = creature("testWardBearer", [{ id: "magicResistanceAura", params: { percent: 20 } }]);
    const plain = creature("testPlain");
    // A carrier at (5, 5) next to the plain unit at (6, 5); the enemy next to the carrier gets nothing.
    const b = battleOf([unit(0, bearer, 5, 5), unit(0, plain, 6, 5), unit(1, plain, 4, 5)]);
    const resist = (id: number) => resistChance(state, b, b.units.find((u) => u.id === id)!, "lightningBolt") * 100;
    // brief: docs/mechanics/creature-abilities.md#coverage — the neighbour has magicResistance 20, the carrier 0
    expect([resist(1), resist(2), resist(3)]).toEqual([0, 20, 0]);
    // brief: docs/mechanics/creature-abilities.md#coverage — with two carriers still 20
    const two = battleOf([unit(0, bearer, 5, 5), unit(0, plain, 6, 5), unit(0, bearer, 7, 5), unit(1, plain, 12, 5)]);
    expect(resistChance(state, two, two.units[1], "lightningBolt") * 100).toBe(20);
  });
});

ability("spellCostModifier", () => {
  it("own −2: cost 10 → 8; enemy +2: cost 10 → 12; both still so after the carriers die", () => {
    const state = flatWorld(8, 8);
    const channeler = creature("testChanneler", [{ id: "spellCostModifier", params: { amount: -2, side: "own" } }]);
    const damper = creature("testDamper", [{ id: "spellCostModifier", params: { amount: 2, side: "enemy" } }]);
    const plain = creature("testPlain");
    const own = bareHero(state, [{ creature: channeler, count: 5 }]);
    const foe = bareHero(state, [{ creature: plain, count: 5 }]);
    // disruptingRay costs 10 with no school (spells.ts row).
    expect(manaCost(state, foe.id, "disruptingRay")).toBe(10);
    // brief: docs/mechanics/creature-abilities.md#coverage — own amount = −2: spell cost 10 → 8
    expect(manaCost(state, own.id, "disruptingRay")).toBe(8);
    // The own hero's battle: its carriers on side 0 die; the cost stays 8 (the army is read at the battle's start).
    const mine = battleOf([unit(0, channeler, 2, 5), unit(1, plain, 12, 5)]);
    mine.sides[0].heroId = own.id;
    state.battle = mine;
    mine.units[0].count = 0;
    // brief: docs/mechanics/creature-abilities.md#coverage — all carriers die mid-battle: still 8
    expect(manaCost(state, own.id, "disruptingRay")).toBe(8);
    const b = battleOf([unit(0, plain, 2, 5), unit(1, damper, 12, 5), unit(1, damper, 12, 7)]);
    b.sides[0].heroId = foe.id;
    state.battle = b;
    // brief: docs/mechanics/creature-abilities.md#coverage — enemy amount = 2: the enemy's cost 10 → 12 (two stacks of one kind count once)
    expect(manaCost(state, foe.id, "disruptingRay")).toBe(12);
    // brief: docs/mechanics/creature-abilities.md#coverage — all carriers die mid-battle: still 12
    for (const u of b.units) if (u.side === 1) u.count = 0;
    expect(manaCost(state, foe.id, "disruptingRay")).toBe(12);
  });
});

// ---------------------------------------------------------------------------
// Meta

describe("meta", () => {
  it("every modifier/adventure id covered", () => {
    const ids = ABILITY_IDS.filter((id) => ABILITIES[id].effect !== "battle");
    expect(DEFERRED_ABILITIES.every((id) => ids.includes(id))).toBe(true);
    expect(new Set(DEFERRED_ABILITIES).size).toBe(DEFERRED_ABILITIES.length);
    expect([...covered].sort()).toEqual(ids.filter((id) => !DEFERRED_ABILITIES.includes(id)).sort());
  });
});
