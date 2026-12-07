// What the content tables hold in this stage (later stages add their own
// absences here: map objects, offer sampling).
import { describe, expect, it } from "vitest";
import { FACTIONS, SKILLS, SPELLS } from ".";

describe("scope", () => {
  it("FACTIONS holds the two factions of the game and no neutral one", () => {
    expect(Object.keys(FACTIONS)).toEqual(["order", "forest"]);
    expect("neutral" in FACTIONS).toBe(false);
  });

  it("SKILLS holds exactly the 28 secondary skills", () => {
    expect(Object.keys(SKILLS).sort()).toEqual(
      [
        "pathfinding", "archery", "logistics", "scouting", "diplomacy", "navigation", "leadership",
        "wisdom", "mysticism", "luck", "ballistics", "eagleEye", "necromancy", "estates",
        "fireMagic", "airMagic", "waterMagic", "earthMagic", "scholar", "tactics", "artillery",
        "learning", "offense", "armorer", "intelligence", "sorcery", "resistance", "firstAid",
      ].sort(),
    );
  });

  it("SPELLS holds 59 battle and 8 adventure spells, no boat spell and no creature-only spell", () => {
    const ids = Object.keys(SPELLS) as (keyof typeof SPELLS)[];
    expect(ids.length).toBe(67);
    expect(ids.filter((id) => SPELLS[id].kind === "battle").length).toBe(59);
    expect(ids.filter((id) => SPELLS[id].kind === "adventure").sort()).toEqual(
      ["visions", "disguise", "viewAir", "viewEarth", "fly", "waterWalk", "dimensionDoor", "townPortal"].sort(),
    );
    for (const id of ["summonBoat", "scuttleBoat", "petrify", "poison", "paralyze", "aging", "disease", "acidBreath", "lightningStrike", "dispelBeneficial"]) {
      expect(ids, id).not.toContain(id);
    }
  });

  it("no creature-only spell is a SPELLS key", () => {
    // brief: docs/mechanics/battle-spells.md#creature-only-spells
    const CREATURE_ONLY_SPELLS = ["petrify", "poison", "paralyze", "aging", "disease", "acidBreath", "lightningStrike", "dispelBeneficial"];
    expect(CREATURE_ONLY_SPELLS.filter((id) => id in SPELLS)).toEqual([]);
  });

  it("navigation is never offered on a level-up while there are no boats", () => {
    expect(SKILLS.navigation.offeredOnLevelUp).toBe(false);
  });
});
