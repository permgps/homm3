// Balance conditions of docs/mechanics/creature-balance.md over every creature,
// and the config's balance numbers recomputed from the reference rows.
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, type CreatureDef } from ".";
import { ABILITY_IDS, STRONG_ABILITIES, hasAbility } from "./abilities";
import {
  COST_PER_AI_VALUE,
  COST_TOLERANCE,
  CREATURE_CORRIDORS,
  FACTION_STRENGTH_AVERAGE,
  PURE_FIGHTER_MEDIANS,
  STAT_TOLERANCE,
  TIER_GROWTH,
} from "../config";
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
const STATS = ["attack", "defense", "hp", "minDamage", "maxDamage", "speed"] as const;
const corridorOf = (def: CreatureDef) => CREATURE_CORRIDORS[def.tier][def.upgraded ? "upgraded" : "base"];
/** The ability ids a creature has, read through hasAbility (the value method weighs flying, shooter and noRetaliation). */
const abilitiesOf = (def: CreatureDef): string[] => ABILITY_IDS.filter((id) => hasAbility(def, id));

/** The creatures of the factions and the neutral stacks: every creature but the summon-only ones (37). */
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

describe("R91", () => {
  it.each(creatures)("%s: aiValue and fightValue inside the tier corridor and equal to the method (±1)", (id, def) => {
    const c = corridorOf(def);
    const v = weightedValue(def, abilitiesOf(def));
    expect(Math.abs(def.aiValue - v.aiValue), `${id}: aiValue ${def.aiValue}, method ${v.aiValue}`).toBeLessThanOrEqual(1);
    expect(Math.abs(def.fightValue - v.fightValue), `${id}: fightValue ${def.fightValue}, method ${v.fightValue}`).toBeLessThanOrEqual(1);
    for (const key of ["aiValue", "fightValue"] as const) {
      const { min, max } = c[key];
      expect(def[key] >= min && def[key] <= max, `${id}: ${key} ${def[key]} outside [${min}, ${max}] of tier ${def.tier}`).toBe(true);
    }
  });
});

describe("R92", () => {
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

describe("R93", () => {
  it.each(creatures)("%s: gold per AI value within the tolerance of the tier ratio", (id, def) => {
    const ratio = def.cost.gold / def.aiValue;
    const want = COST_PER_AI_VALUE[def.tier];
    expect(Math.abs(ratio - want) <= want * COST_TOLERANCE, `${id}: cost ${def.cost.gold} / aiValue ${def.aiValue} = ${ratio.toFixed(4)}, tier ${def.tier} ratio ${want}`).toBe(true);
  });
});

describe("R94", () => {
  it.each(creatures)("%s: growth equals the tier growth", (id, def) => {
    expect(def.growth, `${id}: growth ${def.growth}, tier ${def.tier} growth ${TIER_GROWTH[def.tier]}`).toBe(TIER_GROWTH[def.tier]);
  });
});

it("R94 anchor", () => {
  // brief: docs/mechanics/creature-balance.md#tier-growth
  expect(TIER_GROWTH[7]).toBe(1);
  for (const [id, def] of creatures) if (def.tier === 7) expect(def.growth, `${id}: tier-7 growth`).toBe(1);
});

describe("R95", () => {
  it.each(creatures)("%s: a flier, shooter or no-retaliation creature pays in hp or attack below the pure-fighter median", (id, def) => {
    if (!hasAbility(def, "flying") && !hasAbility(def, "shooter") && !hasAbility(def, "noRetaliation")) return;
    const m = PURE_FIGHTER_MEDIANS[def.tier];
    expect(def.hp < m.hp || def.attack < m.attack, `${id}: hp ${def.hp} (median ${m.hp}), attack ${def.attack} (median ${m.attack})`).toBe(true);
  });
});

describe("R96", () => {
  // brief: docs/mechanics/creature-balance.md#faction-strength — the average of towns 1–8
  const AVERAGE = { base: 16024, upgraded: 21956.375 };
  // brief: docs/mechanics/creature-balance.md#what-we-change-and-why — FACTION_STRENGTH_TOLERANCE 0.10, fixed by the user (CL-482)
  const TOLERANCE = 0.1;
  it.each(Object.keys(FACTIONS))("R96 faction strength within tolerance: %s", (faction) => {
    const rows = Object.values(CREATURES).filter((d) => d.faction === faction);
    expect(rows, `${faction}: 7 basic and 7 upgraded creatures`).toHaveLength(14);
    const s = factionStrength(rows);
    for (const group of ["base", "upgraded"] as const) {
      const avg = AVERAGE[group];
      expect(Math.abs(s[group] - avg) <= avg * TOLERANCE, `${faction}: ${group} strength ${s[group]}, average ${avg}`).toBe(true);
    }
  });
});

it("the stat-row check covers the 28 faction creatures and the 9 neutral stacks", () => {
  expect(RECRUITABLE).toHaveLength(37);
});

describe("R97", () => {
  const KEYS = ["attack", "defense", "minDamage", "maxDamage", "hp", "speed", "shots"] as const;
  it.each(RECRUITABLE)("%s: stat row equals no reference row", (id, def) => {
    const same = REFERENCE_CREATURES.filter((r) => KEYS.every((k) => r[k] === def[k]));
    expect(same.map((r) => `${r.town}/${r.tier}/${r.upgraded}/${r.n}`), `${id}: stat row equals a reference row`).toEqual([]);
  });
});
