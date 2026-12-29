// The words of the dwellings: one name through all stages, one line under it, what an upgrade allows, and no «ярус» about
// creatures. Expected texts are the owner's own. docs/mechanics/town-buildings.md#what-we-change-and-why
import { afterEach, describe, expect, it } from "vitest";
import { CREATURES, STAGES, TOWN_BUILDINGS, type StageDef } from "../game";
import * as i18n from ".";
import { ru } from "./ru";

const NAMES: Record<string, string[]> = {
  order: ["Стрельбище", "Казарма", "Псарня", "Стрелковая башня", "Знамённый зал", "Храм", "Солнечный двор"],
  forest: ["Улей", "Птичья вышка", "Лёжка", "Берлога", "Каменный круг", "Лунное урочище", "Тихая заводь"],
};
const undo: (() => void)[] = [];
afterEach(() => {
  while (undo.length > 0) undo.pop()!();
});

/** Every text of the tree, a template called with numbers for all it asks. */
function texts(value: unknown, path: string, out: [string, string][] = []): [string, string][] {
  if (typeof value === "string") out.push([path, value]);
  else if (typeof value === "function") {
    try {
      texts(value(1, 2, 3, 4), path, out);
    } catch {
      out.push([path, String(value)]);
    }
  } else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) texts(inner, `${path}.${key}`, out);
  return out;
}

describe("the names of the dwellings", () => {
  it("one name for all stages, the stage after it", () => {
    for (const [faction, names] of Object.entries(NAMES))
      names.forEach((name, i) => {
        expect(i18n.buildingName(faction, `dwelling${i + 1}`)).toBe(name);
        expect([1, 2, 3].map((s) => i18n.buildingName(faction, `dwelling${i + 1}Upgrade${s}`))).toEqual([`${name} · улучшение I`, `${name} · улучшение II`, `${name} · улучшение III`]);
      });
  });

  it("no name and no description of a dwelling names a creature of its line", () => {
    for (const faction of Object.keys(NAMES))
      for (let tier = 1; tier <= 7; tier++) {
        const text = ru.buildings[faction][`dwelling${tier}`];
        const line = Object.keys(CREATURES).filter((id) => CREATURES[id].faction === faction && CREATURES[id].tier === tier);
        for (const id of line) expect(text.name.toLowerCase(), `${faction} ${tier}`).not.toContain(ru.creatures[id].toLowerCase());
        expect(text.description.length, `${faction} ${tier}`).toBeGreaterThan(20);
        expect(Object.keys(ru.buildings[faction]).filter((id) => id.startsWith(`dwelling${tier}`)), "one description").toEqual([`dwelling${tier}`]);
        for (const s of [1, 2, 3]) expect(i18n.buildingDescription(faction, `dwelling${tier}Upgrade${s}`)).toBe(text.description);
      }
  });

  it("other buildings keep their names and have no line under them", () => {
    expect(i18n.buildingName("order", "tavern")).toBe("Таверна");
    expect([i18n.buildingLine("order", "tavern"), i18n.buildingLine("forest", "mageGuild2")]).toEqual([null, null]);
    expect(i18n.buildingName("order", "noSuchBuilding")).toBe("noSuchBuilding");
  });
});

describe("one wording under every dwelling", () => {
  it("says the level of the creatures and what stands there", () => {
    for (const faction of ["order", "forest"])
      for (let tier = 1; tier <= 7; tier++)
        expect(["", "Upgrade1", "Upgrade2", "Upgrade3"].map((s) => i18n.buildingLine(faction, `dwelling${tier}${s}`))).toEqual([
          `Существа ${tier} уровня · жилище`,
          `Существа ${tier} уровня · улучшение I`,
          `Существа ${tier} уровня · улучшение II`,
          `Существа ${tier} уровня · улучшение III`,
        ]);
    expect(i18n.buildingInline("order", "dwelling2Upgrade1")).toBe("Казарма · улучшение I (Существа 2 уровня · улучшение I)");
    expect(i18n.buildingInline("order", "fort")).toBe("Форт");
  });

  it("no text about creatures says «ярус»; those of the mage guild do as before", () => {
    const found = texts(ru, "ru").filter(([, text]) => /ярус/i.test(text));
    expect([...new Set(found.map(([path]) => path))].sort()).toEqual(
      ["order", "forest"].flatMap((f) => [1, 2, 3, 4].map((n) => `ru.buildings.${f}.mageGuild${n}.description`)).sort(),
    );
  });
});

describe("what an upgrade allows", () => {
  it("tells the level to advance at and the one to grow to, the last stage the experience for replenishing", () => {
    expect([1, 2, 3].map((stage) => ru.town.effect.advancement(STAGES[stage].level, STAGES[stage].levelLimit))).toEqual([
      "Отряды этой линии могут развиться на 10 уровне и расти до 20",
      "Отряды этой линии могут развиться на 20 уровне и расти до 30",
      "Отряды этой линии могут развиться на 30 уровне и копить опыт для пополнения",
    ]);
  });

  it("a fifth stage is named by its sign alone", () => {
    const stages = STAGES as StageDef[];
    stages.push({ ...stages[3], dwellingCostPercent: 300 });
    ru.stages.signs.push("IV");
    TOWN_BUILDINGS.order.dwelling1Upgrade4 = { kind: "dwelling", tier: 1, cost: {}, requires: ["dwelling1Upgrade3"], effects: [{ kind: "advancement", tier: 1, stage: 4 }] };
    undo.push(() => void (stages.pop(), ru.stages.signs.pop(), delete TOWN_BUILDINGS.order.dwelling1Upgrade4));
    expect([i18n.buildingName("order", "dwelling1Upgrade4"), i18n.buildingLine("order", "dwelling1Upgrade4")]).toEqual(["Стрельбище · улучшение IV", "Существа 1 уровня · улучшение IV"]);
  });
});
