// Balance conditions of docs/mechanics/creature-balance.md over every creature,
// and the config's balance numbers recomputed from the reference rows.
import { describe, expect, it } from "vitest";
import { CREATURES, DIRECTIONS, FACTIONS, TRAIT_VALUE_PERCENT, linePaths, stackAbilities, stackAiValue, type CreatureDef } from ".";
import { ABILITY_IDS, STRONG_ABILITIES, hasAbility } from "./abilities";
import {
  COST_PER_AI_VALUE,
  COST_TOLERANCE,
  CREATURE_CORRIDORS,
  DIRECTION_VALUE_TOLERANCE,
  FACTION_STRENGTH_AVERAGE,
  PURE_FIGHTER_MEDIANS,
  STAGE_VALUE_RATIOS,
  STAGE_VALUE_TOLERANCE,
  STAT_TOLERANCE,
  TIER_GROWTH,
  VALUE_BY_BATTLES,
} from "../config";
import { stageForms } from "../content";
import {
  REFERENCE_CREATURES,
  REFERENCE_FACTION_TOWNS,
  corridors,
  costPerAiValue,
  factionStrength,
  tierGrowth,
  weightedValue,
} from "../testing";

const creatures = Object.entries(CREATURES);
/** The creatures whose value the battles set and not the method alone. brief: docs/mechanics/creature-balance.md#creatures-valued-by-battles */
const BY_BATTLES = ["bulwarkLion", "eternitySerpent", "fireManeLion", "giantLion", "guardianLion", "moonWerewolf", "skyLion", "stoneManeLion", "unbreakable"];
const STATS = ["attack", "defense", "hp", "minDamage", "maxDamage", "speed"] as const;
/** How many times a creature of the stage is worth one of stage I. brief: docs/mechanics/creature-balance.md#corridors-of-the-stages-ii-and-iii */
const ratioOf = (stage: number): number => [1, 1, 1.25, 1.5][stage];
/** The corridor of the tier and stage: the reference rows' for the base and stage I, that of stage I moved by the ratios for II and III. */
function corridorOf(def: CreatureDef) {
  const reference = CREATURE_CORRIDORS[def.tier][def.stage > 0 ? "upgraded" : "base"];
  if (def.stage < 2) return reference;
  const by = (key: "aiValue" | "fightValue" | (typeof STATS)[number], move: (x: number, top: boolean) => number) => ({ min: move(reference[key].min, false), max: move(reference[key].max, true) });
  const [value, root] = [(x: number) => x * ratioOf(def.stage), (x: number) => Math.round(x * Math.sqrt(ratioOf(def.stage)))];
  return {
    aiValue: by("aiValue", value),
    fightValue: by("fightValue", value),
    attack: by("attack", root),
    defense: by("defense", root),
    hp: by("hp", root),
    minDamage: by("minDamage", root),
    maxDamage: by("maxDamage", root),
    speed: by("speed", (x, top) => (top ? x + def.stage - 1 : x)),
  };
}
/** The ability ids a creature has, read through hasAbility (the value method weighs flying, shooter, noRetaliation, doubleStrike and doubleShot). */
const abilitiesOf = (def: CreatureDef): string[] => ABILITY_IDS.filter((id) => hasAbility(def, id));

/** The creatures of the factions and the neutral stacks: every creature but the summon-only ones (107). */
const RECRUITABLE = creatures.filter(([, def]) => !def.summonOnly);

describe("corridors", () => {
  it("reference rows: 141 rows, 14 per town, 15 neutrals", () => {
    // brief: docs/mechanics/creature-balance.md#tests
    expect(REFERENCE_CREATURES).toHaveLength(141);
    for (let town = 1; town <= 9; town++) expect(REFERENCE_CREATURES.filter((r) => r.town === town)).toHaveLength(14);
    expect(REFERENCE_CREATURES.filter((r) => r.town === 0)).toHaveLength(15);
    expect(REFERENCE_CREATURES.filter((r) => !r.upgraded)).toHaveLength(78);
    expect(REFERENCE_CREATURES.filter((r) => r.upgraded)).toHaveLength(63);
  });

  it("CREATURE_CORRIDORS equals the corridors recomputed from the reference rows", () => {
    expect(CREATURE_CORRIDORS).toEqual(corridors(REFERENCE_CREATURES));
  });

  it("TIER_GROWTH equals the median town growth per tier", () => {
    expect(TIER_GROWTH).toEqual(tierGrowth(REFERENCE_CREATURES));
  });

  it("COST_PER_AI_VALUE equals the median gold per AI value per tier, 4 places", () => {
    expect(COST_PER_AI_VALUE).toEqual(costPerAiValue(REFERENCE_CREATURES));
  });

  it("weightedValue reproduces the brief's worked examples", () => {
    // brief: docs/mechanics/creature-balance.md#tests
    const row = (town: number, tier: number, upgraded: boolean) =>
      REFERENCE_CREATURES.find((r) => r.town === town && r.tier === tier && r.upgraded === upgraded && r.n === 1)!;
    expect(weightedValue(row(1, 1, false))).toEqual({ aiValue: 90, fightValue: 100 });
    expect(weightedValue(row(1, 2, false))).toEqual({ aiValue: 128, fightValue: 112 });
    expect(weightedValue(row(5, 4, false), ["flying", "noRetaliation"])).toEqual({ aiValue: 534, fightValue: 479 });
  });
});

it("faction strength reference", () => {
  const strengths = REFERENCE_FACTION_TOWNS.map((town) => factionStrength(REFERENCE_CREATURES.filter((r) => r.town === town)));
  const average = {
    base: strengths.reduce((s, x) => s + x.base, 0) / strengths.length,
    upgraded: strengths.reduce((s, x) => s + x.upgraded, 0) / strengths.length,
  };
  expect(average).toEqual(FACTION_STRENGTH_AVERAGE);
  // brief: docs/mechanics/creature-balance.md#faction-strength
  expect(FACTION_STRENGTH_AVERAGE).toEqual({ base: 16024, upgraded: 21956.375 });
});

describe("AI value and fight value", () => {
  it("two strikes and two shots have a weight: e^0.2 and e^0.32 times the value", () => {
    // brief: docs/mechanics/creature-balance.md#ability-reference-table
    const row = { attack: 13, defense: 10, minDamage: 6, maxDamage: 10, hp: 38, speed: 6, shots: 0 };
    expect(weightedValue(row)).toEqual({ aiValue: 573, fightValue: 566 });
    expect(weightedValue(row, ["doubleStrike"])).toEqual({ aiValue: 700, fightValue: 691 });
    expect(weightedValue(row, ["doubleShot"])).toEqual({ aiValue: 789, fightValue: 779 });
  });

  it("the creatures whose value the battles set are the named ones, each with its reason and really off the method", () => {
    // brief: docs/mechanics/creature-balance.md#creatures-valued-by-battles
    expect(Object.keys(VALUE_BY_BATTLES).sort()).toEqual(BY_BATTLES);
    for (const [id, { factor, reason }] of Object.entries(VALUE_BY_BATTLES)) {
      expect(reason.length, id).toBeGreaterThan(20);
      const v = weightedValue(CREATURES[id], abilitiesOf(CREATURES[id]));
      expect(Math.abs(CREATURES[id].aiValue - v.aiValue), `${id}: factor ${factor}`).toBeGreaterThan(1);
    }
  });

  it.each(creatures)("%s: aiValue and fightValue inside the tier corridor and equal to the method (±1), times its factor when the battles set it", (id, def) => {
    const c = corridorOf(def);
    const method = weightedValue(def, abilitiesOf(def));
    const factor = VALUE_BY_BATTLES[id]?.factor ?? 1;
    const v = { aiValue: method.aiValue * factor, fightValue: method.fightValue * factor };
    expect(Math.abs(def.aiValue - v.aiValue), `${id}: aiValue ${def.aiValue}, method ${v.aiValue}`).toBeLessThanOrEqual(1);
    expect(Math.abs(def.fightValue - v.fightValue), `${id}: fightValue ${def.fightValue}, method ${v.fightValue}`).toBeLessThanOrEqual(1);
    for (const key of ["aiValue", "fightValue"] as const) {
      const { min, max } = c[key];
      expect(def[key] >= min && def[key] <= max, `${id}: ${key} ${def[key]} outside [${min}, ${max}] of tier ${def.tier}`).toBe(true);
    }
  });
});

describe("stats in the tier corridor", () => {
  it.each(creatures)("%s: stats inside the tier range (one may leave it by the tolerance with a strong ability)", (id, def) => {
    const c = corridorOf(def);
    const outside = STATS.filter((s) => def[s] < c[s].min || def[s] > c[s].max);
    const strong = STRONG_ABILITIES.some((a) => hasAbility(def, a));
    if (outside.length === 0) return;
    expect(outside.length, `${id}: ${outside.join(", ")} outside the tier ${def.tier} corridor`).toBe(1);
    expect(strong, `${id}: ${outside[0]} = ${def[outside[0]]} outside [${c[outside[0]].min}, ${c[outside[0]].max}] without a strong ability`).toBe(true);
    const s = outside[0];
    const lo = c[s].min * (1 - STAT_TOLERANCE);
    const hi = c[s].max * (1 + STAT_TOLERANCE);
    expect(def[s] >= lo && def[s] <= hi, `${id}: ${s} = ${def[s]} beyond [${lo}, ${hi}]`).toBe(true);
  });
});

describe("gold per AI value", () => {
  it.each(creatures)("%s: gold per AI value within the tolerance of the tier ratio", (id, def) => {
    const ratio = def.cost.gold / def.aiValue;
    const want = COST_PER_AI_VALUE[def.tier];
    expect(Math.abs(ratio - want) <= want * COST_TOLERANCE, `${id}: cost ${def.cost.gold} / aiValue ${def.aiValue} = ${ratio.toFixed(4)}, tier ${def.tier} ratio ${want}`).toBe(true);
  });
});

describe("weekly growth of a tier", () => {
  it.each(creatures)("%s: growth equals the tier growth", (id, def) => {
    expect(def.growth, `${id}: growth ${def.growth}, tier ${def.tier} growth ${TIER_GROWTH[def.tier]}`).toBe(TIER_GROWTH[def.tier]);
  });
});

it("tier 7 grows by one a week", () => {
  // brief: docs/mechanics/creature-balance.md#tier-growth
  expect(TIER_GROWTH[7]).toBe(1);
  for (const [id, def] of creatures) if (def.tier === 7) expect(def.growth, `${id}: tier-7 growth`).toBe(1);
});

describe("what a flier, a shooter and a creature without retaliation pay", () => {
  it.each(creatures)("%s: a flier, shooter or no-retaliation creature pays in hp or attack below the pure-fighter median", (id, def) => {
    if (!hasAbility(def, "flying") && !hasAbility(def, "shooter") && !hasAbility(def, "noRetaliation")) return;
    const root = Math.sqrt(ratioOf(def.stage));
    const m = { hp: PURE_FIGHTER_MEDIANS[def.tier].hp * root, attack: PURE_FIGHTER_MEDIANS[def.tier].attack * root };
    expect(def.hp < m.hp || def.attack < m.attack, `${id}: hp ${def.hp} (median ${m.hp}), attack ${def.attack} (median ${m.attack})`).toBe(true);
  });
});

describe("faction strength", () => {
  // brief: docs/mechanics/creature-balance.md#faction-strength — the average of towns 1–8
  const AVERAGE = { base: 16024, upgraded: 21956.375 };
  // brief: docs/mechanics/creature-balance.md#what-we-change-and-why — FACTION_STRENGTH_TOLERANCE 0.10, fixed by the user
  const TOLERANCE = 0.1;
  /** Every way to take one variant of the upgrade per tier: lists of seven creature ids. */
  const combinations = (faction: string): string[][] =>
    Object.values(FACTIONS[faction].creatures).reduce<string[][]>((all, line) => all.flatMap((c) => stageForms(line, 1).map((id) => [...c, id])), [[]]);

  it.each(Object.keys(FACTIONS))("faction strength within tolerance for every combination of variants: %s", (faction) => {
    const base = Object.values(FACTIONS[faction].creatures).map((line) => line.base);
    expect(base, `${faction}: 7 basic creatures`).toHaveLength(7);
    // Two directions on every tier.
    expect(combinations(faction), `${faction}: combinations`).toHaveLength(128);
    expect(new Set(combinations(faction).flat()).size, `${faction}: upgraded creatures`).toBe(14);
    for (const upgraded of combinations(faction)) {
      expect(upgraded).toHaveLength(7);
      const s = factionStrength([...base, ...upgraded].map((id) => ({ ...CREATURES[id], upgraded: CREATURES[id].stage > 0 })));
      for (const group of ["base", "upgraded"] as const) {
        const avg = AVERAGE[group];
        expect(Math.abs(s[group] - avg) <= avg * TOLERANCE, `${faction} with ${upgraded.join(", ")}: ${group} strength ${s[group]}, average ${avg}`).toBe(true);
      }
    }
  });

  it("the price of every further variant is within 10 % of the first one's", () => {
    const further = Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((line) => {
      const [first, ...rest] = stageForms(line, 1);
      return rest.map((id) => ({ id, first }));
    }));
    expect(further).toHaveLength(14);
    for (const { id, first } of further) {
      const [price, was] = [CREATURES[id].cost.gold, CREATURES[first].cost.gold];
      expect(Math.abs(price - was) <= was * 0.1, `${id}: ${price} gold against ${was} of ${first}`).toBe(true);
      expect(Object.keys(CREATURES[id].cost), `${id}: the same resources`).toEqual(Object.keys(CREATURES[first].cost));
    }
  });
});

it("the stat-row check covers the 98 faction creatures and the 9 neutral stacks", () => {
  expect(RECRUITABLE).toHaveLength(107);
});

describe("no stat row of the reference game", () => {
  const KEYS = ["attack", "defense", "minDamage", "maxDamage", "hp", "speed", "shots"] as const;
  it.each(RECRUITABLE)("%s: stat row equals no reference row", (id, def) => {
    const same = REFERENCE_CREATURES.filter((r) => KEYS.every((k) => r[k] === def[k]));
    expect(same.map((r) => `${r.town}/${r.tier}/${r.upgraded}/${r.n}`), `${id}: stat row equals a reference row`).toEqual([]);
  });
});

/** The composition of the task: per line its base, then stages I, II and III of onslaught and of fortitude, each creature with its trait. */
const LINES: Record<string, Record<number, { base: string; onslaught: [string, string][]; fortitude: [string, string][] }>> = {
  order: {
    1: {
      base: "slinger",
      onslaught: [["hurler", "noRangePenalty"], ["accurateHurler", "defenseReduction"], ["fireHurler", "areaShot"]],
      fortitude: [["shieldSlinger", "noMeleePenalty"], ["watchSlinger", "retaliations"], ["slingerForeman", "moraleAura"]],
    },
    2: {
      base: "shieldbearer",
      onslaught: [["spearman", "noRetaliation"], ["halberdier", "frontArcAttack"], ["duellist", "doubleStrike"]],
      fortitude: [["ironclad", "chargeImmunity"], ["lineGuard", "magicResistance"], ["unbreakable", "fearless"]],
    },
    3: {
      base: "wolfhound",
      onslaught: [["warhound", "noRetaliation"], ["dawnHound", "chargeBonus"], ["sunHound", "doubleStrike"]],
      fortitude: [["watchdog", "retaliations"], ["chainDog", "binding"], ["houndLeader", "moraleAura"]],
    },
    4: {
      base: "crossbowman",
      onslaught: [["siegeCrossbowman", "noObstaclePenalty + defenseReduction"], ["masterCrossbowman", "doubleShot"], ["dawnCrossbowman", "noRangePenalty"]],
      fortitude: [["heavyCrossbowman", "noMeleePenalty"], ["paviseBearer", "magicResistance"], ["shooterCaptain", "luckAura"]],
    },
    5: {
      base: "standardBearer",
      onslaught: [["vanguardBearer", "noRetaliation"], ["commander", "frontArcAttack"], ["lineMarshal", "doubleStrike"]],
      fortitude: [["guardCaptain", "luckAura"], ["bannerKeeper", "fearless"], ["dawnVoice", "moraleAura"]],
    },
    6: {
      base: "templar",
      onslaught: [["paladin", "noRetaliation"], ["dawnKnight", "chargeBonus"], ["punishingKnight", "doubleStrike"]],
      fortitude: [["oathkeeper", "magicResistanceAura + retaliations"], ["faithShield", "spellDamageReduction"], ["lightbearer", "reviveAlly"]],
    },
    7: {
      base: "sunLion",
      onslaught: [["giantLion", "moraleAura"], ["fireManeLion", "lineBreath"], ["skyLion", "flying"]],
      fortitude: [["guardianLion", "regeneration"], ["stoneManeLion", "magicResistance"], ["bulwarkLion", "fear"]],
    },
  },
  forest: {
    1: {
      base: "hornetSwarm",
      onslaught: [["poisonSwarm", "noRetaliation"], ["bloodSwarm", "doubleStrike"], ["stormSwarm", "deathBlow"]],
      fortitude: [["royalSwarm", "spellOnHit"], ["denseSwarm", "regeneration"], ["eternalSwarm", "rebirth"]],
    },
    2: {
      base: "falconer",
      onslaught: [["masterFalconer", "noRangePenalty"], ["eagler", "doubleShot"], ["hawkMaster", "defenseReduction"]],
      fortitude: [["forestFalconer", "noMeleePenalty"], ["watchFalconer", "retaliations"], ["birdLord", "luckAura"]],
    },
    3: {
      base: "boar",
      onslaught: [["tusker", "defenseReduction"], ["ironBoar", "chargeBonus"], ["giantBoar", "frontArcAttack"]],
      fortitude: [["bristleback", "damageReflect"], ["seasonedBoar", "retaliations"], ["indomitableBoar", "fearless"]],
    },
    4: {
      base: "brownBear",
      onslaught: [["rogueBear", "doubleStrike"], ["caveBear", "noRetaliation"], ["ancientBear", "fear"]],
      fortitude: [["stoneBear", "retaliations"], ["sleepingMountain", "regeneration"], ["mossBear", "magicResistance"]],
    },
    5: {
      base: "druid",
      onslaught: [["thornDruid", "spellOnHit"], ["thunderDruid", "areaShot"], ["stormDruid", "doubleShot"]],
      fortitude: [["archdruid", "spellcaster"], ["groveKeeper", "spellcaster"], ["forestSpeaker", "reviveAlly"]],
    },
    6: {
      base: "werewolf",
      onslaught: [["packLeader", "noRetaliation"], ["greyHunter", "chargeBonus"], ["werewolfPrince", "doubleStrike"]],
      fortitude: [["moonWerewolf", "lifeDrain"], ["oldWerewolf", "magicResistance"], ["cursedLeader", "rebirth"]],
    },
    7: {
      base: "emeraldSerpent",
      onslaught: [["fangedSerpent", "noRetaliation"], ["stormSerpent", "lineBreath"], ["progenitorSerpent", "lineBreath"]],
      fortitude: [["ancientSerpent", "magicResistance"], ["scalySerpent", "damageReflect"], ["eternitySerpent", "regeneration"]],
    },
  },
};

const lines = Object.entries(FACTIONS).flatMap(([faction, f]) => Object.entries(f.creatures).map(([tier, line]) => ({ faction, tier: Number(tier), line, name: line.base })));
const mean = (def: CreatureDef) => (def.minDamage + def.maxDamage) / 2;

describe("the lines", () => {
  it("98 creatures of the factions, 13 neutral and summoned ones", () => {
    expect(creatures).toHaveLength(111);
    expect(creatures.filter(([, def]) => def.stage === 0 && def.faction !== "neutral")).toHaveLength(14);
    for (const stage of [1, 2, 3]) expect(creatures.filter(([, def]) => def.stage === stage)).toHaveLength(28);
    expect(creatures.filter(([, def]) => def.faction === "neutral")).toHaveLength(13);
  });

  it.each(lines)("$faction $tier: $name goes on by the table, every creature with its trait", ({ faction, tier, line }) => {
    const want = LINES[faction][tier];
    expect(line.base).toBe(want.base);
    for (const direction of DIRECTIONS) {
      expect(line.stages.map((forms) => forms[direction])).toEqual(want[direction].map(([id]) => id));
      for (const [i, [id, trait]] of want[direction].entries()) {
        const def = CREATURES[id];
        expect(def, id).toMatchObject({ faction, tier, line: want.base, stage: i + 1, direction });
        expect(def.trait, `${id}: its trait`).toEqual(trait.split(" + "));
        const own = CREATURES[want.base].abilities.map((a) => a.id);
        expect(def.abilities.map((a) => a.id).filter((a) => !own.includes(a) || def.trait!.includes(a)), `${id}: nothing beside the base and the trait`).toEqual(expect.arrayContaining([...def.trait!]));
      }
    }
  });

  it("the traits that have a strength have the one of the table", () => {
    const params = (id: string, ability: string) => CREATURES[id].abilities.filter((a) => a.id === ability).map((a) => a.params);
    for (const id of ["accurateHurler", "siegeCrossbowman", "hawkMaster"]) expect(params(id, "defenseReduction"), id).toEqual([{ percent: 20 }]);
    expect(params("tusker", "defenseReduction")).toEqual([{ percent: 40 }]);
    for (const [id, def] of creatures) if (def.trait?.includes("retaliations")) expect(params(id, "retaliations"), id).toEqual([{ count: 2 }]);
    expect(params("fireManeLion", "lineBreath")).toMatchObject([{ element: "fire" }]);
    expect(params("stormSerpent", "lineBreath")).toMatchObject([{ element: "acid", length: 4 }]);
    expect(params("progenitorSerpent", "lineBreath")).toMatchObject([{ element: "acid", uses: 3 }]);
    expect(params("lightbearer", "reviveAlly")).toEqual([{ hpPerCreature: 30, casts: 1 }]);
    expect(params("forestSpeaker", "reviveAlly")).toEqual([{ hpPerCreature: 15, casts: 1 }]);
    for (const id of ["guardCaptain", "shooterCaptain", "birdLord"]) expect(params(id, "luckAura"), id).toMatchObject([{ side: "own" }]);
    for (const id of ["houndLeader", "slingerForeman"]) expect(params(id, "moraleAura"), id).toMatchObject([{ side: "own" }]);
    for (const id of ["giantLion", "dawnVoice"]) expect(params(id, "moraleAura").at(-1), id).toMatchObject({ value: -1, side: "enemy" });
  });

  it.each(lines)("$faction $tier: $name grows by 1.25 and 1.2 within a direction, by at most 1 of speed a stage", ({ line }) => {
    for (const direction of DIRECTIONS) {
      const way = [line.base, ...line.stages.map((forms) => forms[direction]!)].map((id) => CREATURES[id]);
      STAGE_VALUE_RATIOS.forEach((ratio, i) => {
        const [before, after] = [way[i + 1], way[i + 2]];
        const got = after.aiValue / before.aiValue;
        expect(Math.abs(got - ratio) <= ratio * STAGE_VALUE_TOLERANCE, `${line.stages[i + 1][direction]}: ${got.toFixed(3)} of the stage before, wanted ${ratio}`).toBe(true);
      });
      // The creatures of stage I that existed before the lines keep their speed.
      for (let i = 1; i < way.length; i++) {
        const id = line.stages[i - 1][direction]!;
        if (!PRESENT.includes(id)) expect(way[i].speed - way[i - 1].speed, `${id}: speed`).toBeLessThanOrEqual(1);
        expect(way[i].speed, `${id}: speed`).toBeGreaterThanOrEqual(way[i - 1].speed);
      }
    }
  });

  it.each(lines)("$faction $tier: $name, onslaught strikes harder, fortitude holds longer, both worth the same", ({ line }) => {
    for (const forms of line.stages) {
      const [on, fort] = [CREATURES[forms.onslaught!], CREATURES[forms.fortitude!]];
      const name = `${forms.onslaught} and ${forms.fortitude}`;
      expect(on.attack, `${name}: attack`).toBeGreaterThan(fort.attack);
      expect(mean(on), `${name}: mean damage`).toBeGreaterThan(mean(fort));
      expect(fort.defense, `${name}: defense`).toBeGreaterThan(on.defense);
      expect(fort.hp, `${name}: health`).toBeGreaterThan(on.hp);
      expect(Math.max(on.aiValue, fort.aiValue) / Math.min(on.aiValue, fort.aiValue), `${name}: value`).toBeLessThanOrEqual(1 + DIRECTION_VALUE_TOLERANCE);
    }
  });
});

/** The creatures of stage I that existed before the lines had two directions. */
const PRESENT = [
  "hurler", "ironclad", "warhound", "siegeCrossbowman", "heavyCrossbowman", "guardCaptain", "paladin", "oathkeeper", "giantLion",
  "royalSwarm", "masterFalconer", "tusker", "rogueBear", "stoneBear", "thornDruid", "archdruid", "packLeader", "ancientSerpent",
];

describe("the 8 paths of a line", () => {
  it.each(lines)("$faction $tier: $name, a stack keeps every trait of its way and is worth more for it", ({ line }) => {
    const ways = linePaths(line, 3);
    expect(new Set(ways.map(({ creature, path }) => [...path, creature].join())).size).toBe(8);
    for (const { creature, path } of ways) {
      expect(path).toHaveLength(2);
      const ids = stackAbilities(creature, path).map((a) => a.id);
      for (const id of [...path, creature]) expect(ids, `${creature} by ${path}`).toEqual(expect.arrayContaining([...CREATURES[id].trait!]));
      expect(new Set(ids.filter((id) => id !== "moraleAura")).size, `${creature} by ${path}: nothing twice`).toBe(ids.filter((id) => id !== "moraleAura").length);
      const [value, own] = [stackAiValue(creature, path), CREATURES[creature].aiValue];
      expect(Number.isInteger(value)).toBe(true);
      expect(value, `${creature} by ${path}`).toBeGreaterThanOrEqual(own);
    }
  });

  it("every creature of the stages I and II tells what its trait is worth, nobody else does", () => {
    expect(Object.keys(TRAIT_VALUE_PERCENT).sort()).toEqual(creatures.filter(([, def]) => def.stage === 1 || def.stage === 2).map(([id]) => id).sort());
  });

  it("a breath of the storm serpent and one of the progenitor join: four hexes, three times", () => {
    const breath = stackAbilities("progenitorSerpent", ["fangedSerpent", "stormSerpent"]).filter((a) => a.id === "lineBreath");
    expect(breath).toMatchObject([{ params: { element: "acid", length: 4, uses: 3 } }]);
  });
});
