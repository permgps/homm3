// The specialty line of the hero screen and the new-game hero picker: a spell
// specialty names its spell by the Russian name from ru.ts, never by its id.
import { describe, expect, it } from "vitest";
import { FACTIONS, HEROES, SPELLS } from "../../game";
import { t } from "../../i18n";
import { specialtyText } from "./heroText";

const SPELL_IDS = Object.keys(SPELLS);
const HERO_IDS = Object.keys(HEROES);
const spellSpecialists = HERO_IDS.filter((id) => HEROES[id].specialty.kind === "spell");

describe("specialtyText", () => {
  it("covers a spell specialist of every faction", () => {
    for (const faction of Object.keys(FACTIONS)) {
      expect(spellSpecialists.some((id) => HEROES[id].faction === faction), faction).toBe(true);
    }
  });

  it("names each spell specialty's spell by its Russian name", () => {
    for (const id of spellSpecialists) {
      const spec = HEROES[id].specialty;
      if (spec.kind !== "spell") continue;
      const name = t.spells[spec.spell as keyof typeof t.spells]?.name;
      expect(name, `${id}: ru.ts names ${spec.spell}`).toBeTruthy();
      expect(specialtyText(spec), id).toContain(name);
    }
  });

  it("puts no spell id into the text of any hero definition", () => {
    for (const id of HERO_IDS) {
      const text = specialtyText(HEROES[id].specialty);
      expect(SPELL_IDS.filter((spell) => text.includes(spell)), `${id}: "${text}"`).toEqual([]);
    }
  });
});
