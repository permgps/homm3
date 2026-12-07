// Modifier and adventure abilities: one describe block per `modifier` or
// `adventure` ability id, asserting the bonus total the collection of
// bonus/collect.ts yields (and, for an adventure id, the adventure rule that
// reads it). Oracle: docs/mechanics/creature-abilities.md (Bonuses, Tests).
// Test creatures are added to CREATURES and removed after each case.
import { afterEach, describe, expect, it } from "vitest";
import { heroBonuses, total, unitBonuses } from ".";
import { luckOf, moraleOf } from "../battle";
import { endTurn, penaltyFreeTerrains, stepCost, weeklyIncome } from "../adventure";
import { ABILITIES, ABILITY_IDS, CREATURES, type AbilityId, type AbilitySpec, type CreatureDef } from "../content";
import { DAYS_PER_WEEK } from "../config";
import type { Bonus, GameState, Hero, Side } from "../core";
import { addHero, battleOf, flatWorld } from "../testing";

/** Modifier and adventure ids whose rule needs a later stage (placement P-13); each is a coverage row with Needs 4 or 5. */
const DEFERRED_ABILITIES: AbilityId[] = [
  "magicResistance", // stage 4 — spells; spec P-13
  "magicResistanceAura", // stage 4 — spells; spec P-13
  "spellCostModifier", // stage 4 — spells (the enemy form needs an enemy hero, stage 5); spec P-13
];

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
    b.heroId = hero.id;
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
    endTurn(state);
    expect(player.resources.crystal).toBe(before);
    endTurn(state);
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
// Meta

describe("meta", () => {
  it("every modifier/adventure id covered", () => {
    const ids = ABILITY_IDS.filter((id) => ABILITIES[id].effect !== "battle");
    expect(DEFERRED_ABILITIES.every((id) => ids.includes(id))).toBe(true);
    expect(new Set(DEFERRED_ABILITIES).size).toBe(DEFERRED_ABILITIES.length);
    expect([...covered].sort()).toEqual(ids.filter((id) => !DEFERRED_ABILITIES.includes(id)).sort());
  });
});
