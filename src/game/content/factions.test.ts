// Cross-references between the faction, class, hero and skill tables. Each
// stage adds its part (creature trees, spell weights, the full hero roster).
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, HERO_CLASSES, HERO_DEF_NAMES, HEROES, isSkillId } from ".";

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

  it("no class is ever offered the raising-the-dead skill", () => {
    for (const [id, cls] of Object.entries(HERO_CLASSES)) expect(cls.skillWeights.necromancy, `class ${id}`).toBe(0);
  });
});
