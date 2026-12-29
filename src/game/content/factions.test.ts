// Cross-references between the faction, class, hero and skill tables
// (creature trees, spell weights, the full hero roster), and the two factions'
// line-ups and special buildings.
import { describe, expect, it } from "vitest";
import type { GameState, Tier } from "../core";
import { quickBattle, startBattle } from "../adventure";
import { luckOf, moraleOf } from "../battle";
import { heroBonuses, total, unitBonuses } from "../bonus";
import { applyVisitBonuses, townIncome, weeklyGrowth } from "../town";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import {
  stageForms,
  ABILITIES,
  CREATURES,
  FACTION_SPELL_WEIGHTS,
  FACTIONS,
  HERO_CLASSES,
  HERO_DEF_NAMES,
  HEROES,
  TOWN_BUILDINGS,
  hasAbility,
  isAbilityId,
  isBuildingId,
  isSkillId,
  isSpellId,
  type AbilitySpec,
  type ParamKind,
  type DirectionId,
} from ".";

describe("references", () => {
  it("classes and heroes belong to existing factions", () => {
    for (const [id, cls] of Object.entries(HERO_CLASSES)) expect(FACTIONS, `class ${id}`).toHaveProperty([cls.faction]);
    for (const [id, hero] of Object.entries(HEROES)) expect(FACTIONS, `hero ${id}`).toHaveProperty([hero.faction]);
  });

  it("every hero's class exists and is of the hero's faction", () => {
    for (const [id, hero] of Object.entries(HEROES)) {
      expect(HERO_CLASSES, `hero ${id}`).toHaveProperty([hero.classId]);
      expect(HERO_CLASSES[hero.classId].faction, `hero ${id}`).toBe(hero.faction);
    }
  });

  it("every faction names a might class and a magic class of its own", () => {
    for (const [id, faction] of Object.entries(FACTIONS)) {
      for (const kind of ["might", "magic"] as const) {
        const cls = HERO_CLASSES[faction.heroClasses[kind]];
        expect(cls, `${id} ${kind}`).toBeDefined();
        expect(cls.faction, `${id} ${kind}`).toBe(id);
        expect(cls.kind, `${id} ${kind}`).toBe(kind);
      }
    }
  });

  it("creatures of a faction name an existing faction; there is no neutral faction", () => {
    for (const [id, def] of Object.entries(CREATURES)) {
      if (def.faction !== "neutral") expect(FACTIONS, `creature ${id}`).toHaveProperty([def.faction]);
    }
    expect(Object.keys(FACTIONS)).not.toContain("neutral");
  });

  it("every hero has a name and starting skills it may hold", () => {
    for (const [id, hero] of Object.entries(HEROES)) {
      expect(HERO_DEF_NAMES[id], `hero ${id}`).toBeTruthy();
      for (const skill of hero.startingSkills) {
        expect(isSkillId(skill.id), `hero ${id} skill ${skill.id}`).toBe(true);
        expect(["necromancy", "navigation"], `hero ${id}`).not.toContain(skill.id);
      }
    }
  });

  it("every building tree belongs to a faction and every faction has a tree", () => {
    expect(Object.keys(TOWN_BUILDINGS).sort()).toEqual(Object.keys(FACTIONS).sort());
    for (const [id, faction] of Object.entries(FACTIONS)) {
      expect(faction.buildings.sort(), `${id} buildings`).toEqual(Object.keys(TOWN_BUILDINGS[id]).sort());
      for (const b of faction.startingBuildings) expect(isBuildingId(id, b), `${id} starts with ${b}`).toBe(true);
      for (const [b, row] of Object.entries(TOWN_BUILDINGS[id])) {
        for (const r of [...row.requires, ...(row.replaces ? [row.replaces] : [])]) expect(isBuildingId(id, r), `${id} ${b} → ${r}`).toBe(true);
      }
    }
    expect(isBuildingId("order", "noSuchBuilding")).toBe(false);
    expect(isBuildingId("noSuchFaction", "villageHall")).toBe(false);
  });

  it("every faction has a guild spell-weight row naming only spells; every row is a faction's", () => {
    for (const faction of Object.keys(FACTIONS)) expect(FACTION_SPELL_WEIGHTS[faction], `weights of ${faction}`).toBeDefined();
    for (const [faction, row] of Object.entries(FACTION_SPELL_WEIGHTS)) {
      expect(Object.keys(FACTIONS), `weights row ${faction}`).toContain(faction);
      for (const [spell, weight] of Object.entries(row)) {
        expect(isSpellId(spell), `${faction}: ${spell}`).toBe(true);
        expect(weight, `${faction}: ${spell}`).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("every hero's starting spells are spells", () => {
    for (const [id, def] of Object.entries(HEROES)) for (const spell of def.startingSpells ?? []) expect(isSpellId(spell), `${id}: ${spell}`).toBe(true);
  });

  it("every faction has 7 tiers of its own creatures, basic and with every variant of the upgrade", () => {
    for (const [id, faction] of Object.entries(FACTIONS)) {
      for (const tier of [1, 2, 3, 4, 5, 6, 7] as const) {
        const { base } = faction.creatures[tier];
        const upgraded = stageForms(faction.creatures[tier], 1);
        expect(CREATURES[base], `${id} tier ${tier}`).toMatchObject({ faction: id, tier, line: base, stage: 0, direction: null, trait: [] });
        expect(upgraded.length, `${id} tier ${tier} variants`).toBeGreaterThan(0);
        for (const variant of upgraded) expect(CREATURES[variant], `${id} tier ${tier} ${variant}`).toMatchObject({ faction: id, tier, line: base, stage: 1 });
      }
    }
    const own = Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((c) => [c.base, ...stageForms(c, 1)]));
    expect(own).toHaveLength(42);
    expect(new Set(own).size).toBe(42);
    expect(Object.values(CREATURES).filter((c) => c.faction !== "neutral")).toHaveLength(98);
  });

  it("a growth building adds half its tier's basic growth, rounded up", () => {
    // brief: docs/mechanics/creature-growth.md#what-we-adopt (growth buildings)
    for (const [id, tree] of Object.entries(TOWN_BUILDINGS)) {
      for (const [b, row] of Object.entries(tree)) {
        for (const e of row.effects) {
          if (e.kind !== "growthFlat") continue;
          const growth = CREATURES[FACTIONS[id].creatures[e.tier].base].growth;
          expect(e.amount, `${id} ${b}`).toBe(Math.ceil(growth / 2));
        }
      }
    }
  });

  it("every faction has 8 heroes, 4 of its might class and 4 of its magic class", () => {
    for (const [id, faction] of Object.entries(FACTIONS)) {
      const heroes = Object.values(HEROES).filter((h) => h.faction === id);
      expect(heroes, `${id} heroes`).toHaveLength(8);
      expect(heroes.filter((h) => h.classId === faction.heroClasses.might), `${id} might heroes`).toHaveLength(4);
      expect(heroes.filter((h) => h.classId === faction.heroClasses.magic), `${id} magic heroes`).toHaveLength(4);
    }
  });

  it("no class is ever offered the raising-the-dead skill", () => {
    for (const [id, cls] of Object.entries(HERO_CLASSES)) expect(cls.skillWeights.necromancy, `class ${id}`).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// The two factions' line-ups and special buildings.

/** Whether a parameter value has the schema kind. */
function paramOk(kind: ParamKind, v: unknown): boolean {
  switch (kind) {
    case "number":
      return typeof v === "number" && Number.isFinite(v);
    case "count":
      return v === "unlimited" || (typeof v === "number" && Number.isInteger(v) && v > 0);
    case "string":
      return typeof v === "string" && v.length > 0;
    case "string[]":
      return Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string" && x.length > 0);
    case "boolean":
      return typeof v === "boolean";
  }
}

describe("library", () => {
  it("every ability of every faction and neutral creature is a library ability with a valid parameter set", () => {
    for (const [id, def] of Object.entries(CREATURES)) {
      for (const a of def.abilities as AbilitySpec[]) {
        expect(isAbilityId(a.id), `${id}: ${a.id}`).toBe(true);
        const schema = ABILITIES[a.id];
        const params = a.params ?? {};
        for (const [key, value] of Object.entries(params)) {
          expect(Object.keys(schema.params), `${id}: ${a.id}.${key} is a parameter of the library`).toContain(key);
          expect(paramOk(schema.params[key], value), `${id}: ${a.id}.${key} = ${JSON.stringify(value)} is a ${schema.params[key]}`).toBe(true);
        }
        for (const key of Object.keys(schema.params)) {
          if (!(schema.optional ?? []).includes(key)) expect(params, `${id}: ${a.id} needs ${key}`).toHaveProperty([key]);
        }
      }
    }
  });

  it("a creature has shots exactly when it is a shooter", () => {
    for (const [id, def] of Object.entries(CREATURES)) expect(def.shots > 0, `${id}: shots ${def.shots}`).toBe(hasAbility(def, "shooter"));
  });
});

type Row = { tier: Tier; base: string; upgraded: string; size: 1 | 2; baseAbilities: AbilitySpec[]; upgradedAbilities: AbilitySpec[]; second?: { id: string; abilities: AbilitySpec[] } };

/** The creatures of stage I of every line with the direction and the trait of each, as the approved table of the lines has them; the later stages are in balance.test.ts. */
const STAGE_ONE: Record<string, Partial<Record<DirectionId, [string, ...string[]]>>> = {
  slinger: { onslaught: ["hurler", "noRangePenalty"], fortitude: ["shieldSlinger", "noMeleePenalty"] },
  shieldbearer: { onslaught: ["spearman", "noRetaliation"], fortitude: ["ironclad", "chargeImmunity"] },
  wolfhound: { onslaught: ["warhound", "noRetaliation"], fortitude: ["watchdog", "retaliations"] },
  crossbowman: { onslaught: ["siegeCrossbowman", "noObstaclePenalty", "defenseReduction"], fortitude: ["heavyCrossbowman", "noMeleePenalty"] },
  standardBearer: { onslaught: ["vanguardBearer", "noRetaliation"], fortitude: ["guardCaptain", "luckAura"] },
  templar: { onslaught: ["paladin", "noRetaliation"], fortitude: ["oathkeeper", "magicResistanceAura", "retaliations"] },
  sunLion: { onslaught: ["giantLion", "moraleAura"], fortitude: ["guardianLion", "regeneration"] },
  hornetSwarm: { onslaught: ["poisonSwarm", "noRetaliation"], fortitude: ["royalSwarm", "spellOnHit"] },
  falconer: { onslaught: ["masterFalconer", "noRangePenalty"], fortitude: ["forestFalconer", "noMeleePenalty"] },
  boar: { onslaught: ["tusker", "defenseReduction"], fortitude: ["bristleback", "damageReflect"] },
  brownBear: { onslaught: ["rogueBear", "doubleStrike"], fortitude: ["stoneBear", "retaliations"] },
  druid: { onslaught: ["thornDruid", "spellOnHit"], fortitude: ["archdruid", "spellcaster"] },
  werewolf: { onslaught: ["packLeader", "noRetaliation"], fortitude: ["moonWerewolf", "lifeDrain"] },
  emeraldSerpent: { onslaught: ["fangedSerpent", "noRetaliation"], fortitude: ["ancientSerpent", "magicResistance"] },
};
const stageOne = (base: string) => Object.fromEntries(Object.entries(STAGE_ONE[base]).map(([direction, [id]]) => [direction, id]));

/** The approved line-up of a faction before its lines had two directions everywhere, row by row: base id, upgraded id, size, abilities of each; `second`: the other variant of the upgrade. */
function lineUp(faction: string, rows: Row[]): void {
  it("the first 16 ids, tiers, upgrades, sizes and abilities equal the approved line-up, among 49", () => {
    const own = Object.entries(CREATURES).filter(([, d]) => d.faction === faction).map(([id]) => id);
    expect(own).toHaveLength(49);
    expect(own).toEqual(expect.arrayContaining(rows.flatMap((r) => [r.base, r.upgraded, ...(r.second ? [r.second.id] : [])])));
    for (const r of rows) {
      expect(FACTIONS[faction].creatures[r.tier], `${faction} tier ${r.tier}`).toMatchObject({ base: r.base, stages: [stageOne(r.base), {}, {}] });
      const base = CREATURES[r.base];
      expect(base, r.base).toMatchObject({ faction, tier: r.tier, line: r.base, stage: 0, direction: null, trait: [], size: r.size });
      expect(base.summonOnly, r.base).toBeUndefined();
      expect(base.abilities, `${r.base} abilities`).toEqual(r.baseAbilities);
      for (const variant of [{ id: r.upgraded, abilities: r.upgradedAbilities }, ...(r.second ? [r.second] : [])]) {
        const up = CREATURES[variant.id];
        expect(up, variant.id).toMatchObject({ faction, tier: r.tier, line: r.base, stage: 1, size: r.size });
        expect(up.summonOnly, variant.id).toBeUndefined();
        expect(up.abilities, `${variant.id} abilities`).toEqual(variant.abilities);
        const [direction, [, ...trait]] = Object.entries(STAGE_ONE[r.base]).find(([, [id]]) => id === variant.id)!;
        expect([up.direction, up.trait], `${variant.id} direction and trait`).toEqual([direction, trait]);
        // An upgraded creature keeps its base abilities; a parameter may grow (tusker).
        for (const a of base.abilities) expect(hasAbility(up, a.id), `${variant.id} keeps ${a.id}`).toBe(true);
      }
    }
  });
}

const id = (x: AbilitySpec["id"], params?: Record<string, unknown>): AbilitySpec => (params ? { id: x, params } : { id: x });

describe("order", () => {
  lineUp("order", [
    { tier: 1, base: "slinger", upgraded: "hurler", size: 1, baseAbilities: [id("shooter")], upgradedAbilities: [id("shooter"), id("noRangePenalty")] },
    { tier: 2, base: "shieldbearer", upgraded: "ironclad", size: 1, baseAbilities: [id("retaliations", { count: 2 })], upgradedAbilities: [id("retaliations", { count: 2 }), id("chargeImmunity")] },
    { tier: 3, base: "wolfhound", upgraded: "warhound", size: 1, baseAbilities: [id("strikeAndReturn")], upgradedAbilities: [id("strikeAndReturn"), id("noRetaliation")] },
    { tier: 4, base: "crossbowman", upgraded: "heavyCrossbowman", size: 1, baseAbilities: [id("shooter")], upgradedAbilities: [id("shooter"), id("noMeleePenalty")], second: { id: "siegeCrossbowman", abilities: [id("shooter"), id("noObstaclePenalty"), id("defenseReduction", { percent: 20 })] } },
    {
      tier: 5,
      base: "standardBearer",
      upgraded: "guardCaptain",
      size: 1,
      baseAbilities: [id("moraleAura", { value: 1, side: "own" })],
      upgradedAbilities: [id("moraleAura", { value: 1, side: "own" }), id("luckAura", { value: 1, side: "own" })],
    },
    { tier: 6, base: "templar", upgraded: "paladin", size: 1, baseAbilities: [id("mindImmunity")], upgradedAbilities: [id("mindImmunity"), id("noRetaliation")], second: { id: "oathkeeper", abilities: [id("mindImmunity"), id("magicResistanceAura", { percent: 20 }), id("retaliations", { count: 2 })] } },
    {
      tier: 7,
      base: "sunLion",
      upgraded: "giantLion",
      size: 2,
      baseAbilities: [id("attackAllAdjacent")],
      upgradedAbilities: [id("attackAllAdjacent"), id("moraleAura", { value: -1, side: "enemy" })],
    },
  ]);

  it("the upgraded slinger has more shots and speed; the upgraded wolfhound more speed", () => {
    expect(CREATURES.hurler.shots).toBeGreaterThan(CREATURES.slinger.shots);
    expect(CREATURES.hurler.speed).toBeGreaterThan(CREATURES.slinger.speed);
    expect(CREATURES.warhound.speed).toBeGreaterThan(CREATURES.wolfhound.speed);
  });

  it("native grass, classes marshal and chaplain, guild up to level 4", () => {
    expect(FACTIONS.order.nativeTerrain).toBe("grass");
    expect(FACTIONS.order.heroClasses).toEqual({ might: "marshal", magic: "chaplain" });
    expect(FACTIONS.order.mageGuildMax).toBe(4);
  });
});

// brief: docs/mechanics/line-breath.md#content-tables
const ACID = id("lineBreath", { element: "acid", length: 3, percent: 75, uses: 2 });

describe("forest", () => {
  lineUp("forest", [
    {
      tier: 1,
      base: "hornetSwarm",
      upgraded: "royalSwarm",
      size: 1,
      baseAbilities: [id("flying")],
      // brief: docs/mechanics/creature-abilities.md#coverage — the reference weakness on a hit is school level 2, power 3; 20 % the reference single on-hit chance
      upgradedAbilities: [id("flying"), id("spellOnHit", { spell: ["weakness"], chance: 20, schoolLevel: 2, power: 3 })],
    },
    { tier: 2, base: "falconer", upgraded: "masterFalconer", size: 1, baseAbilities: [id("shooter")], upgradedAbilities: [id("shooter"), id("noRangePenalty")] },
    { tier: 3, base: "boar", upgraded: "tusker", size: 2, baseAbilities: [id("defenseReduction", { percent: 20 })], upgradedAbilities: [id("defenseReduction", { percent: 40 })] },
    { tier: 4, base: "brownBear", upgraded: "rogueBear", size: 2, baseAbilities: [id("fearless")], upgradedAbilities: [id("fearless"), id("doubleStrike")], second: { id: "stoneBear", abilities: [id("fearless"), id("retaliations", { count: 2 })] } },
    {
      tier: 5,
      base: "druid",
      upgraded: "archdruid",
      size: 1,
      baseAbilities: [id("shooter")],
      // brief: docs/mechanics/creature-abilities.md#coverage — fixed-spell ally casters cast at school level 2, power 6
      upgradedAbilities: [id("shooter"), id("spellcaster", { spells: ["bless"], casts: 2, schoolLevel: 2, power: 6, target: "ally", choice: "fixed" })],
      second: { id: "thornDruid", abilities: [id("shooter"), id("spellOnHit", { spell: ["weakness"], chance: 20, schoolLevel: 2, power: 3 })] },
    },
    { tier: 6, base: "werewolf", upgraded: "packLeader", size: 1, baseAbilities: [id("regeneration")], upgradedAbilities: [id("regeneration"), id("noRetaliation")] },
    {
      tier: 7,
      base: "emeraldSerpent",
      upgraded: "ancientSerpent",
      size: 2,
      baseAbilities: [id("breath"), ACID],
      upgradedAbilities: [id("breath"), ACID, id("magicResistance", { percent: 20 })],
    },
  ]);

  it("native swamp, classes hunter and seer, guild up to level 5", () => {
    expect(FACTIONS.forest.nativeTerrain).toBe("swamp");
    expect(FACTIONS.forest.heroClasses).toEqual({ might: "hunter", magic: "seer" });
    expect(FACTIONS.forest.mageGuildMax).toBe(5);
  });
});

/** The generic skeleton of a tree whose guild stops at `guildMax` (docs/mechanics/town-buildings.md#generic-rows-the-same-in-both-trees). */
function skeleton(guildMax: number): string[] {
  return [
    "villageHall",
    "townHall",
    "cityHall",
    "capitol",
    "fort",
    "citadel",
    "castle",
    "tavern",
    "marketplace",
    "resourceSilo",
    "blacksmith",
    ...Array.from({ length: guildMax }, (_, i) => `mageGuild${i + 1}`),
    ...[1, 2, 3, 4, 5, 6, 7].flatMap((t) => [`dwelling${t}`, `dwelling${t}Upgrade1`, `dwelling${t}Upgrade2`, `dwelling${t}Upgrade3`]),
  ];
}

/**
 * Player 0's human hero next to player 1's town of `faction` with `extra`
 * buildings and a garrison of ten tier-1 basic creatures; with `defender`, a
 * hero of player 1 stands in the town as its visiting hero. The siege battle
 * is started through adventure.startBattle and kept in the state.
 */
function siege(faction: string, extra: string[], defender = false): { state: GameState; unit: () => ReturnType<typeof firstDefender> } {
  const state = flatWorld(12, 12);
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  const tier1 = FACTIONS[faction].creatures[1].base;
  const hero = addHero(state, { x: 4, y: 5, owner: 0, army: [{ creature: tier1, count: 10 }] });
  const town = addTown(state, faction, ["villageHall", "fort", "tavern", "dwelling1", ...extra], { x: 5, y: 5, owner: 1 });
  town.garrison = [{ creature: tier1, count: 10 }];
  if (defender) {
    const guard = addHero(state, { x: 5, y: 5, owner: 1, army: [{ creature: tier1, count: 5 }] });
    town.visitingHeroId = guard.id;
  }
  const result = startBattle(state, hero.id, { kind: "town", id: town.id });
  expect(result.ok).toBe(true);
  expect(state.battle?.sides[1].townId).toBe(town.id);
  return { state, unit: () => firstDefender(state) };
}

function firstDefender(state: GameState) {
  const unit = state.battle!.units.find((u) => u.side === 1 && u.machine === null);
  expect(unit).toBeDefined();
  return unit!;
}

/** An owned town of `faction` with `built` and an own hero standing at its gate (not inside). */
function ownTown(faction: string, built: string[]) {
  const state = flatWorld(12, 12);
  state.players[0].isHuman = true;
  const town = addTown(state, faction, built, { x: 5, y: 5, owner: 0 });
  const hero = addHero(state, { x: 5, y: 5, owner: 0 });
  return { state, town, hero };
}

describe("order buildings", () => {
  it("the tree is the skeleton with the guild to level 4, the drill yard, the ore-and-wood silo and the knights' court", () => {
    expect(Object.keys(TOWN_BUILDINGS.order).sort()).toEqual([...skeleton(4), "drillYard", "knightsCourt"].sort());
    expect(TOWN_BUILDINGS.order.knightsCourt.kind).toBe("special");
    expect(TOWN_BUILDINGS.order.drillYard).toMatchObject({ kind: "growth", tier: 2, requires: ["dwelling2"] });
    // brief: docs/mechanics/town-buildings.md#what-we-adopt (special buildings cost rule) — 500 gold and 5 wood, needs the tavern
    expect(TOWN_BUILDINGS.order.knightsCourt).toMatchObject({ cost: { gold: 500, wood: 5 }, requires: ["tavern"] });
  });

  it("the knights' court gives the town's defenders +1 morale in a siege", () => {
    const without = siege("order", []);
    const withCourt = siege("order", ["knightsCourt"]);
    expect(moraleOf(withCourt.state, withCourt.state.battle!, withCourt.unit())).toBe(moraleOf(without.state, without.state.battle!, without.unit()) + 1);
  });

  it("the knights' court gives nothing in a field battle of the owner's hero", () => {
    const { state, hero } = ownTown("order", ["villageHall", "fort", "tavern", "dwelling1", "knightsCourt"]);
    hero.x = 2;
    hero.y = 2;
    const monster = addMonster(state, { x: 3, y: 2, creature: "slinger", count: 1 });
    expect(startBattle(state, hero.id, { kind: "monster", id: monster.id }).ok).toBe(true);
    const b = state.battle!;
    for (const u of b.units.filter((x) => x.side === 0)) {
      expect(unitBonuses(state, b, u.id).filter((x) => x.source.kind === "building"), `unit ${u.id}`).toEqual([]);
    }
  });

  it("a hero visiting the knights' court gains +1 attack once; a second visit gives nothing", () => {
    const { state, town, hero } = ownTown("order", ["villageHall", "fort", "tavern", "dwelling1", "knightsCourt"]);
    const before = total(heroBonuses(state, hero.id), "attack");
    applyVisitBonuses(state, town.id, hero.id);
    expect(total(heroBonuses(state, hero.id), "attack")).toBe(before + 1);
    applyVisitBonuses(state, town.id, hero.id);
    expect(total(heroBonuses(state, hero.id), "attack")).toBe(before + 1);
  });

  it("the silo adds 1 ore and 1 wood a day", () => {
    // brief: docs/mechanics/marketplace.md#what-we-adopt — Order silo 1 ore and 1 wood
    const plain = ownTown("order", ["villageHall", "marketplace"]);
    const silo = ownTown("order", ["villageHall", "marketplace", "resourceSilo"]);
    const a = townIncome(plain.state, plain.town.id);
    const b = townIncome(silo.state, silo.town.id);
    expect({ ore: b.ore - a.ore, wood: b.wood - a.wood, gold: b.gold - a.gold, gems: b.gems - a.gems }).toEqual({ ore: 1, wood: 1, gold: 0, gems: 0 });
  });

  it("the drill yard adds 4 to tier-2 weekly growth only with the tier-2 dwelling", () => {
    // brief: docs/mechanics/creature-growth.md#what-we-adopt — drillYard +4 at a basic growth of 8
    const base = ["villageHall", "fort", "dwelling1"];
    const plain = ownTown("order", [...base, "dwelling2"]);
    const yard = ownTown("order", [...base, "dwelling2", "drillYard"]);
    const alone = ownTown("order", [...base, "drillYard"]);
    expect(weeklyGrowth(yard.state, yard.town.id, 2)).toBe(weeklyGrowth(plain.state, plain.town.id, 2) + 4);
    expect(weeklyGrowth(alone.state, alone.town.id, 2)).toBe(0);
    expect(weeklyGrowth(yard.state, yard.town.id, 1)).toBe(weeklyGrowth(plain.state, plain.town.id, 1));
  });
});

describe("forest buildings", () => {
  it("the tree is the skeleton with the guild to level 5, the sanctuary of growth, the gem silo and the spring of luck", () => {
    expect(Object.keys(TOWN_BUILDINGS.forest).sort()).toEqual([...skeleton(5), "sanctuaryOfGrowth", "springOfLuck"].sort());
    expect(TOWN_BUILDINGS.forest.springOfLuck.kind).toBe("special");
    // brief: docs/mechanics/town-buildings.md#what-we-adopt (special buildings cost rule) — 1500 gold and 10 crystal; needs the village hall (#what-we-change-and-why)
    expect(TOWN_BUILDINGS.forest.springOfLuck).toMatchObject({ cost: { gold: 1500, crystal: 10 }, requires: ["villageHall"] });
  });

  it("the sanctuary of growth adds 7 to tier-1 weekly growth", () => {
    // brief: docs/mechanics/creature-growth.md#what-we-adopt — sanctuaryOfGrowth +7 at a basic growth of 14
    const plain = ownTown("forest", ["villageHall", "fort", "dwelling1"]);
    const sanctuary = ownTown("forest", ["villageHall", "fort", "dwelling1", "sanctuaryOfGrowth"]);
    expect(weeklyGrowth(sanctuary.state, sanctuary.town.id, 1)).toBe(weeklyGrowth(plain.state, plain.town.id, 1) + 7);
  });

  it("the spring of luck gives the town's defenders +1 luck in a siege", () => {
    // Creatures fighting without a hero have no luck (docs/mechanics/morale-luck.md#edge-cases): the town has a defending hero.
    const without = siege("forest", [], true);
    const withSpring = siege("forest", ["springOfLuck"], true);
    expect(luckOf(withSpring.state, withSpring.state.battle!, withSpring.unit())).toBe(luckOf(without.state, without.state.battle!, without.unit()) + 1);
  });

  it("a hero visiting the spring of luck has +1 luck until its next battle", () => {
    const { state, town, hero } = ownTown("forest", ["villageHall", "fort", "tavern", "dwelling1", "springOfLuck"]);
    hero.army = [{ creature: "hornetSwarm", count: 20 }];
    const before = total(heroBonuses(state, hero.id), "luck");
    applyVisitBonuses(state, town.id, hero.id);
    expect(total(heroBonuses(state, hero.id), "luck")).toBe(before + 1);
    hero.x = 2;
    hero.y = 2;
    const monster = addMonster(state, { x: 3, y: 2, creature: "hornetSwarm", count: 1 });
    expect(quickBattle(state, hero.id, { kind: "monster", id: monster.id }).ok).toBe(true);
    expect(state.objects.some((o) => o.id === monster.id), "the hero won").toBe(false);
    expect(total(heroBonuses(state, hero.id), "luck")).toBe(before);
  });

  it("the silo adds 1 gem a day", () => {
    // brief: docs/mechanics/marketplace.md#what-we-adopt — Forest silo 1 gem
    const plain = ownTown("forest", ["villageHall", "marketplace"]);
    const silo = ownTown("forest", ["villageHall", "marketplace", "resourceSilo"]);
    const a = townIncome(plain.state, plain.town.id);
    const b = townIncome(silo.state, silo.town.id);
    expect({ gems: b.gems - a.gems, crystal: b.crystal - a.crystal, ore: b.ore - a.ore, wood: b.wood - a.wood }).toEqual({ gems: 1, crystal: 0, ore: 0, wood: 0 });
  });
});
