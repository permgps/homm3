// The specialty line of the hero screen and the new-game hero picker: a spell
// specialty names its spell by the Russian name from ru.ts, never by its id. The lines of a title.
import { describe, expect, it } from "vitest";
import { FACTIONS, HEROES, SPELLS } from "../../game";
import { t } from "../../i18n";
import { breakable, rankLines, rankName, sourceName, specialtyText } from "./heroText";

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

describe("the lines of a title", () => {
  it("say in numbers what it gives, a line for each bonus", () => {
    expect(rankLines("wallCommander")).toEqual(["Урон по армии −5%"]);
    expect(rankLines("quartermaster")).toEqual(["Движение по суше +10%", "Золото в день +250"]);
    expect(rankLines("houndmaster")).toEqual(["Скорость своих существ +1 (очередь хода; длина — «Ход»)"]);
    expect(rankLines("diviner")).toEqual(["Удача армии +1", "Обзор +2"]);
    expect(rankLines("noSuchTitle")).toEqual([]);
  });

  it("a bonus of a title is named by the title in the breakdown of a value", () => {
    expect(sourceName({ kind: "rank", id: "warlord" })).toBe("Полководец");
    expect(rankName("noSuchTitle")).toBe("noSuchTitle");
  });
});

describe("breakable", () => {
  const shown = (words: string) => breakable(words).replaceAll("\u00ad", "-");

  it("a long word may be broken between its syllables, never next to its edge", () => {
    expect(["Командование", "Следопытство", "Артиллерия", "Дипломатия", "Лекарское дело"].map(shown)).toEqual(["Коман-до-ва-ние", "Сле-до-пыт-ство", "Артил-ле-рия", "Дип-ло-ма-тия", "Лекар-ское дело"]);
  });

  it("changes no letter, and leaves short words whole", () => {
    for (const { name } of Object.values(t.skills)) expect(breakable(name).replaceAll("\u00ad", "")).toBe(name);
    expect(["Удача", "Броня", "Натиск"].map(shown)).toEqual(["Удача", "Броня", "Натиск"]);
  });
});
