// What the content tables hold in this stage (later stages add their own
// absences here: spells, map objects, offer sampling).
import { describe, expect, it } from "vitest";
import { FACTIONS, SKILLS } from ".";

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

  it("navigation is never offered on a level-up while there are no boats", () => {
    expect(SKILLS.navigation.offeredOnLevelUp).toBe(false);
  });
});
