// Cross-references between the faction, class, hero and skill tables. Each
// stage adds its part (creature trees, spell weights, the full hero roster).
import { describe, expect, it } from "vitest";
import { CREATURES, FACTION_SPELL_WEIGHTS, FACTIONS, HERO_CLASSES, HERO_DEF_NAMES, HEROES, TOWN_BUILDINGS, isBuildingId, isSkillId, isSpellId } from ".";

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

  it("every faction has 7 tiers of its own creatures, basic and upgraded", () => {
    for (const [id, faction] of Object.entries(FACTIONS)) {
      for (const tier of [1, 2, 3, 4, 5, 6, 7] as const) {
        const { base, upgraded } = faction.creatures[tier];
        expect(CREATURES[base], `${id} tier ${tier}`).toMatchObject({ faction: id, tier, upgraded: false });
        expect(CREATURES[upgraded], `${id} tier ${tier} upgraded`).toMatchObject({ faction: id, tier, upgraded: true, upgradeOf: base });
      }
    }
    const own = Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((c) => [c.base, c.upgraded]));
    expect(new Set(own).size).toBe(28);
    expect(Object.values(CREATURES).filter((c) => c.faction !== "neutral")).toHaveLength(28);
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

  it("no class is ever offered the raising-the-dead skill", () => {
    for (const [id, cls] of Object.entries(HERO_CLASSES)) expect(cls.skillWeights.necromancy, `class ${id}`).toBe(0);
  });
});
