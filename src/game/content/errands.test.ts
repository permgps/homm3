// The table of errands against the brief: ten single errands and two chains of three steps, with their difficulty,
// days, who fits and the reward. The texts are checked in src/i18n/i18n.test.ts. brief: docs/mechanics/errands.md#content-tables
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, ERRANDS, FACTIONS, HERO_CLASSES, RESOURCE_IDS, SKILLS, errandDef, errandStep, randomArtifacts, type ErrandDef, type ErrandReward } from ".";

const table = ERRANDS as Record<string, ErrandDef>;
const RARE = ["crystal", "gems", "sulfur", "mercury"];

/** A reward as the brief writes it. */
function words(r: ErrandReward): string {
  switch (r.kind) {
    case "gold":
      return `${r.amount} gold`;
    case "resource":
      return `${r.amount} ${r.pool.join("|")}`;
    case "creatures":
      return `${r.weeks} week of tier ${r.tiers.join("|")}`;
    case "artifact":
      return `${r.class} artifact`;
    case "primary":
      return `+${r.amount} ${r.options.join("|")}`;
    case "hero":
      return "a hero";
  }
}

/** The single errands as the brief lists them: difficulty, days, classes, skills, reward. */
const SINGLES: Record<string, [string, number, string[], string[], string]> = {
  escortCaravan: ["easy", 2, [], ["logistics", "pathfinding"], "1000 gold"],
  drillRecruits: ["easy", 2, ["marshal"], ["leadership"], "1 week of tier 1|2"],
  clearRoad: ["easy", 2, [], ["scouting", "offense"], "5 wood|ore"],
  tendVillage: ["easy", 2, ["chaplain"], ["firstAid"], "1000 gold"],
  trackBeast: ["medium", 3, ["hunter"], ["archery"], "1 week of tier 3"],
  oldArchive: ["medium", 3, ["seer"], ["scholar", "wisdom"], "treasure artifact"],
  borderTalks: ["medium", 4, [], ["diplomacy", "estates"], `4 ${RARE.join("|")}`],
  sunkenShrine: ["hard", 5, [], ["waterMagic", "mysticism"], "+1 power|knowledge"],
  veteransOath: ["hard", 5, ["marshal", "hunter"], ["tactics"], "1 week of tier 4|5"],
  wanderingSword: ["hard", 5, [], ["leadership", "diplomacy"], "a hero"],
};
/** The chains: who fits and the result added to the last step. */
const CHAINS: Record<string, [string[], string[]]> = {
  darkLighthouse: [["airMagic", "scouting"], ["minor artifact", "+1 knowledge"]],
  crownDebtor: [["estates", "diplomacy"], ["5000 gold", ...RARE.map((r) => `6 ${r}`)]],
};

describe("errand table", () => {
  it("holds the ten errands and the two chains of the brief", () => {
    expect(Object.keys(table)).toEqual([...Object.keys(SINGLES), ...Object.keys(CHAINS)]);
    expect(Object.keys(table).filter((id) => table[id].chain)).toEqual(Object.keys(CHAINS));
  });

  it("every single errand has its difficulty, days, who fits and its reward", () => {
    for (const [id, [difficulty, days, classes, skills, reward]] of Object.entries(SINGLES)) {
      expect(table[id], id).toBeDefined();
      expect(table[id].steps.map((s) => [s.difficulty, s.days, s.reward.map(words)]), id).toEqual([[difficulty, days, [reward]]]);
      expect(table[id].fits, id).toEqual({ classes, skills });
    }
  });

  it("every chain has an easy, a medium and a hard step with their gold, and its result at the end", () => {
    for (const [id, [skills, result]] of Object.entries(CHAINS)) {
      expect(table[id], id).toBeDefined();
      expect(table[id].fits, id).toEqual({ classes: [], skills });
      expect(table[id].steps.map((s) => [s.difficulty, s.days, s.reward.map(words)]), id).toEqual([
        ["easy", 2, ["1000 gold"]],
        ["medium", 3, ["2000 gold"]],
        ["hard", 5, ["3500 gold", ...result]],
      ]);
    }
  });

  it("every reference exists: classes, skills, resources, creatures of both factions, artifacts of the class", () => {
    expect(Object.keys(table).length).toBeGreaterThan(0);
    for (const [id, def] of Object.entries(table)) {
      for (const c of def.fits.classes) expect(Object.keys(HERO_CLASSES), `${id}: ${c}`).toContain(c);
      for (const s of def.fits.skills) expect(Object.keys(SKILLS), `${id}: ${s}`).toContain(s);
      expect(def.fits.classes.length + def.fits.skills.length, id).toBeGreaterThan(0);
      for (const step of def.steps) {
        expect(step.days >= 2 && step.days <= 5, id).toBe(true);
        expect(step.reward.length, id).toBeGreaterThan(0);
        for (const r of step.reward) {
          if (r.kind === "resource") for (const res of r.pool) expect(RESOURCE_IDS, `${id}: ${res}`).toContain(res);
          if (r.kind === "artifact") expect(randomArtifacts(r.class).length, id).toBeGreaterThan(0);
          if (r.kind === "creatures")
            for (const faction of ["order", "forest"])
              for (const tier of r.tiers) {
                // Paid in gold when there is no room for them: the price is gold alone.
                const creature = CREATURES[FACTIONS[faction].creatures[tier].base];
                expect(creature.growth, `${id}: ${faction} ${tier}`).toBeGreaterThan(0);
                expect(Object.keys(creature.cost), `${id}: ${faction} ${tier}`).toEqual(["gold"]);
              }
        }
      }
    }
  });

  it("errandDef and errandStep find an errand and a step of a chain, and nothing else", () => {
    expect(errandStep("trackBeast", null)?.days).toBe(3);
    expect(errandStep("darkLighthouse", 2)?.days).toBe(5);
    expect([errandStep("trackBeast", 0), errandStep("darkLighthouse", null), errandStep("darkLighthouse", 3), errandStep("nobody", null), errandDef("toString")]).toEqual(new Array(5).fill(undefined));
  });

  it("an artifact by chance is never the spell book or a combination", () => {
    expect(randomArtifacts("treasure")).toHaveLength(12);
    expect(randomArtifacts("treasure")).not.toContain("spellbook");
    const combined = Object.entries(ARTIFACTS).filter(([, def]) => "parts" in def).map(([id]) => id);
    for (const cls of ["treasure", "minor", "major", "relic"]) for (const id of combined) expect(randomArtifacts(cls)).not.toContain(id);
  });
});
