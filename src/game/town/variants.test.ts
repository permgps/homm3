// Lines with two directions, and the specialist of a creature, who strengthens the whole line.
// brief: docs/mechanics/upgrade-variants.md#tests, docs/mechanics/creature-growth-paths.md
import { describe, expect, it } from "vitest";
import { specialtyBonuses, total, unitBonuses } from "../bonus";
import { CREATURES, DIRECTIONS, FACTIONS, HEROES, STAGES, stageForms } from "../content";
import type { Tier } from "../core";
import { battleOf, captivityWorld, installStageFaction, placeHero, stageCreature } from "../testing";

/** Every tier whose upgrade has several variants: faction, tier, basic creature, variants. */
const BRANCHES = Object.entries(FACTIONS).flatMap(([faction, def]) =>
  ([1, 2, 3, 4, 5, 6, 7] as Tier[]).flatMap((tier) => {
    const { base } = def.creatures[tier];
    const upgraded = stageForms(def.creatures[tier], 1);
    return upgraded.length > 1 ? [{ faction, tier, base, upgraded }] : [];
  }),
);

describe("lines with several directions", () => {
  it("every tier has two directions", () => {
    expect(BRANCHES).toHaveLength(14);
    expect(BRANCHES.map((b) => [b.faction, b.tier, b.base, ...b.upgraded])).toEqual(expect.arrayContaining([
      ["order", 4, "crossbowman", "siegeCrossbowman", "heavyCrossbowman"],
      ["order", 6, "templar", "paladin", "oathkeeper"],
      ["forest", 4, "brownBear", "rogueBear", "stoneBear"],
      ["forest", 5, "druid", "thornDruid", "archdruid"],
    ]));
  });

  it("the specialist strengthens the base creature and those it advances into alike", () => {
    const specialists = Object.entries(HEROES).flatMap(([defId, def]) => {
      const branch = def.specialty.kind === "creature" ? BRANCHES.find((b) => b.base === (def.specialty as { creature: string }).creature) : undefined;
      return branch ? [{ defId, branch }] : [];
    });
    expect(specialists.map((s) => s.branch.base)).toEqual(["templar", "shieldbearer", "crossbowman", "boar", "falconer", "werewolf"]);
    for (const { defId, branch } of specialists) {
      const { state } = captivityWorld();
      const hero = placeHero(state, { defId, owner: 0, x: 10, y: 10, level: 12 });
      const { base, stages } = FACTIONS[branch.faction].creatures[branch.tier];
      const forms = [base, ...stages.flatMap((_, i) => stageForms(FACTIONS[branch.faction].creatures[branch.tier], i + 1))];
      const named = new Set(specialtyBonuses(state, hero).flatMap((b) => b.limiter?.creature ?? []));
      expect([...named].sort()).toEqual([...forms].sort());
      const b = battleOf(forms.map((creature, i) => ({ side: 0 as const, creature, count: 1, x: 1 + 5 * (i % 2), y: 2 * Math.floor(i / 2) })));
      const speeds = () => b.units.map((u) => total(unitBonuses(state, b, u.id), "speed"));
      const attacks = () => b.units.map((u) => total(unitBonuses(state, b, u.id), "attack"));
      const plain = { speed: speeds(), attack: attacks() };
      b.sides[0].heroId = hero.id;
      expect(speeds().map((v, i) => v - plain.speed[i])).toEqual(forms.map(() => 1));
      const primary = hero.primary.attack;
      const steps = Math.floor(12 / branch.tier);
      expect(attacks().map((v, i) => v - plain.attack[i] - primary)).toEqual(forms.map((id) => Math.ceil((CREATURES[id].attack * 5 * steps) / 100)));
    }
  });

  it("the specialist strengthens every stage and direction of the line, and no other line", () => {
    const cleanup = installStageFaction();
    const specialist = Object.keys(HEROES)[0];
    const { specialty } = HEROES[specialist];
    HEROES[specialist].specialty = { kind: "creature", creature: stageCreature(2) };
    try {
      const forms = [stageCreature(2), ...STAGES.slice(1).flatMap((_, i) => DIRECTIONS.map((d) => stageCreature(2, i + 1, d)))];
      expect(forms).toHaveLength(1 + 3 * 2);
      const { state } = captivityWorld();
      const hero = placeHero(state, { defId: specialist, owner: 0, x: 10, y: 10, level: 12 });
      const named = new Set(specialtyBonuses(state, hero).flatMap((b) => b.limiter?.creature ?? []));
      expect([...named].sort()).toEqual([...forms].sort());
      for (const creature of [...forms, stageCreature(3, 2, DIRECTIONS[0])]) {
        const b = battleOf([{ side: 0, creature, count: 1, x: 1, y: 2 }]);
        const speed = () => total(unitBonuses(state, b, b.units[0].id), "speed");
        const plain = speed();
        b.sides[0].heroId = hero.id;
        expect(speed() - plain, creature).toBe(forms.includes(creature) ? 1 : 0);
      }
    } finally {
      HEROES[specialist].specialty = specialty;
      cleanup();
    }
  });
});
