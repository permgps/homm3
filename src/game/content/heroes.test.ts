// The hero roster (T-62): 16 heroes, 8 per faction and 4 per class, with the
// specialty kinds, starting skills and armies of the user's roster rules.
import { describe, expect, it } from "vitest";
import { CREATURES, FACTION_SPELL_WEIGHTS, FACTIONS, HERO_CLASSES, HERO_DEF_NAMES, HEROES, isSkillId, spellDef } from ".";

const heroes = Object.entries(HEROES);

describe("heroes", () => {
  it("16 heroes, 8 per faction, 4 per class", () => {
    expect(heroes).toHaveLength(16);
    for (const [faction, def] of Object.entries(FACTIONS)) {
      const own = heroes.filter(([, h]) => h.faction === faction);
      expect(own, faction).toHaveLength(8);
      expect(own.filter(([, h]) => h.classId === def.heroClasses.might), `${faction} might`).toHaveLength(4);
      expect(own.filter(([, h]) => h.classId === def.heroClasses.magic), `${faction} magic`).toHaveLength(4);
    }
  });

  it("per faction 3 creature, 2 skill, 1 resource and 2 spell specialties", () => {
    for (const faction of Object.keys(FACTIONS)) {
      const kinds = heroes.filter(([, h]) => h.faction === faction).map(([, h]) => h.specialty.kind);
      const count = (k: string) => kinds.filter((x) => x === k).length;
      expect({ creature: count("creature"), skill: count("skill"), resource: count("resource"), spell: count("spell"), other: kinds.length - 8 }, faction).toEqual({
        creature: 3,
        skill: 2,
        resource: 1,
        spell: 2,
        other: 0,
      });
    }
  });

  it("each creature specialty names a creature of the hero's faction, three different ones per faction", () => {
    for (const faction of Object.keys(FACTIONS)) {
      const named: string[] = [];
      for (const [id, h] of heroes) {
        if (h.faction !== faction || h.specialty.kind !== "creature") continue;
        const def = CREATURES[h.specialty.creature];
        expect(def, `${id}: ${h.specialty.creature}`).toBeDefined();
        expect(def.faction, `${id}: ${h.specialty.creature}`).toBe(faction);
        named.push(h.specialty.creature);
      }
      expect(new Set(named).size, faction).toBe(3);
    }
  });

  it("a spell specialty names a spell the faction's guild can hold; a skill specialist starts with its skill", () => {
    for (const [id, h] of heroes) {
      if (h.specialty.kind === "spell") {
        const spell = spellDef(h.specialty.spell);
        expect(spell, `${id}: ${h.specialty.spell}`).toBeDefined();
        expect(spell!.level, `${id}: ${h.specialty.spell}`).toBeLessThanOrEqual(FACTIONS[h.faction].mageGuildMax);
        expect(FACTION_SPELL_WEIGHTS[h.faction][h.specialty.spell as keyof (typeof FACTION_SPELL_WEIGHTS)[string]] ?? 0, `${id}: ${h.specialty.spell}`).toBeGreaterThan(0);
        expect(h.startingSpells ?? [], `${id} starts with its spell`).toContain(h.specialty.spell);
      }
      if (h.specialty.kind === "skill") expect(h.startingSkills.map((s) => s.id), `${id} starts with its skill`).toContain(h.specialty.skill);
    }
  });

  it("1–2 starting skills, never necromancy or navigation", () => {
    for (const [id, h] of heroes) {
      expect(h.startingSkills.length, id).toBeGreaterThanOrEqual(1);
      expect(h.startingSkills.length, id).toBeLessThanOrEqual(2);
      for (const s of h.startingSkills) {
        expect(isSkillId(s.id), `${id}: ${s.id}`).toBe(true);
        expect(["necromancy", "navigation"], id).not.toContain(s.id);
      }
    }
  });

  it("1–3 starting stacks of tiers 1–3 of the hero's own faction", () => {
    for (const [id, h] of heroes) {
      expect(h.startingArmy.length, id).toBeGreaterThanOrEqual(1);
      expect(h.startingArmy.length, id).toBeLessThanOrEqual(3);
      for (const row of h.startingArmy) {
        const def = CREATURES[row.creature];
        expect(def, `${id}: ${row.creature}`).toBeDefined();
        expect(def.faction, `${id}: ${row.creature}`).toBe(h.faction);
        expect(def.tier, `${id}: ${row.creature}`).toBeLessThanOrEqual(3);
        expect(row.min, `${id}: ${row.creature}`).toBeGreaterThanOrEqual(1);
        expect(row.max, `${id}: ${row.creature}`).toBeGreaterThanOrEqual(row.min);
      }
    }
  });

  it("the default army counts: 10–20 of tier 1, 4–7 of tier 2, 2–3 of tier 3", () => {
    // brief: docs/mechanics/tavern.md#content-tables — HEROES[*].startingArmy rows
    const RANGES: Record<number, [number, number]> = { 1: [10, 20], 2: [4, 7], 3: [2, 3] };
    for (const [id, h] of heroes) {
      for (const row of h.startingArmy) expect([row.min, row.max], `${id}: ${row.creature}`).toEqual(RANGES[CREATURES[row.creature].tier]);
    }
  });

  it("a magic-class hero starts with one or two spells; a might-class hero lists none", () => {
    for (const [id, h] of heroes) {
      const spells = h.startingSpells ?? [];
      if (HERO_CLASSES[h.classId].kind === "magic") {
        expect(spells.length, id).toBeGreaterThanOrEqual(1);
        for (const s of spells) {
          expect(spellDef(s), `${id}: ${s}`).toBeDefined();
          expect(spellDef(s)!.level, `${id}: ${s}`).toBeLessThanOrEqual(3);
        }
      } else expect(spells, id).toEqual([]);
    }
  });

  it("every hero has a name in HERO_DEF_NAMES, all different", () => {
    for (const [id] of heroes) expect(HERO_DEF_NAMES[id], id).toBeTruthy();
    expect(new Set(heroes.map(([id]) => HERO_DEF_NAMES[id])).size).toBe(16);
  });
});
