// Creature table rules that are not balance: the summoned creatures of the
// summon spells are their own kind, outside the factions, the neutrals and the
// heroes' armies. Oracle: docs/mechanics/battle-spells.md#summon and the four
// school files (the summoned creature of each school).
import { describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, HEROES, NEUTRAL_CREATURES, SPELLS, type SpellDef } from ".";

const SPIRITS = ["airSpirit", "earthSpirit", "fireSpirit", "waterSpirit"];

describe("summoned", () => {
  it("every summon effect names a summon-only creature, and the four spirits are those", () => {
    const named = new Set<string>();
    for (const def of Object.values(SPELLS as Record<string, SpellDef>)) {
      for (const row of def.effects) for (const e of row) if (e.kind === "summon") named.add(e.creature);
    }
    for (const id of named) expect(CREATURES[id]?.summonOnly, id).toBe(true);
    expect([...named].sort()).toEqual(SPIRITS);
    expect(Object.keys(CREATURES).filter((id) => CREATURES[id].summonOnly).sort()).toEqual(SPIRITS);
  });

  it("the spirits belong to no faction of the game", () => {
    for (const id of SPIRITS) expect(CREATURES[id].faction, id).toBe("neutral");
  });

  it("no faction line-up, neutral list or hero starting army names a summon-only creature", () => {
    const summonOnly = (id: string) => CREATURES[id]?.summonOnly === true;
    const lineUps = Object.values(FACTIONS).flatMap((f) => Object.values(f.creatures).flatMap((t) => [t.base, ...t.stages.flatMap((forms) => Object.values(forms))]));
    expect(lineUps.filter(summonOnly)).toEqual([]);
    expect(NEUTRAL_CREATURES.filter(summonOnly)).toEqual([]);
    const armies = Object.values(HEROES).flatMap((h) => h.startingArmy.map((s) => s.creature));
    expect(armies.filter(summonOnly)).toEqual([]);
  });
});
