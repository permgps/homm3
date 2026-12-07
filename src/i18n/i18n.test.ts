// Every content id has its Russian text. The tests iterate the tables, so an
// id added later to a covered table is checked without editing this file.
import { describe, expect, it } from "vitest";
import { ABILITIES, ARTIFACTS, CREATURES, FACTIONS, HERO_CLASSES, MAP_OBJECTS, TOWN_BUILDINGS, HERO_DEF_NAMES, HEROES, SKILLS, SLOT_IDS, SPELLS, WAR_MACHINES, isVisitableType, type AbilityId, type SkillId, type WarMachineId } from "../game";
import { ru } from "./ru";

describe("i18n", () => {
  it("every map object has a Russian name and an effect description", () => {
    for (const id of Object.keys(MAP_OBJECTS)) {
      expect(isVisitableType(id), `map object ${id}`).toBe(true);
      const text = isVisitableType(id) ? ru.mapObjects[id] : undefined;
      expect(text?.name, `map object ${id} name`).toMatch(/[а-яё]/i);
      expect(text?.effect, `map object ${id} effect`).toMatch(/[а-яё]/i);
    }
  });

  it("factions and hero classes have names", () => {
    for (const id of Object.keys(FACTIONS)) expect(ru.factions[id], `faction ${id}`).toBeTruthy();
    for (const id of Object.keys(HERO_CLASSES)) expect(ru.heroClasses[id], `class ${id}`).toBeTruthy();
  });

  it("heroes have names and biographies", () => {
    for (const id of Object.keys(HEROES)) {
      expect(HERO_DEF_NAMES[id], `hero ${id}`).toBeTruthy();
      expect(ru.heroes.bio[id], `hero ${id}`).toBeTruthy();
    }
  });

  it("skills have a name and a description of each level", () => {
    for (const id of Object.keys(SKILLS) as SkillId[]) {
      const text = ru.skills[id];
      expect(text?.name, `skill ${id}`).toBeTruthy();
      expect(text.levels, `skill ${id}`).toHaveLength(3);
      for (const level of text.levels) expect(level, `skill ${id}`).toBeTruthy();
    }
  });

  it("creatures have names", () => {
    for (const id of Object.keys(CREATURES)) expect(ru.creatures[id], `creature ${id}`).toBeTruthy();
  });

  it("every building of every faction's tree has a name and a description", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      for (const id of Object.keys(tree)) {
        expect(ru.buildings[faction]?.[id]?.name, `building ${faction} ${id}`).toBeTruthy();
        expect(ru.buildings[faction]?.[id]?.description, `building ${faction} ${id}`).toBeTruthy();
      }
    }
  });

  it("artifacts have a name and a description", () => {
    for (const id of Object.keys(ARTIFACTS)) {
      expect(ru.artifacts[id]?.name, `artifact ${id}`).toBeTruthy();
      expect(ru.artifacts[id]?.description, `artifact ${id}`).toBeTruthy();
    }
  });

  it("abilities have a name and a description (abilities have no sprite frame)", () => {
    for (const id of Object.keys(ABILITIES) as AbilityId[]) {
      expect(ru.abilities[id]?.name, `ability ${id}`).toBeTruthy();
      expect(ru.abilities[id]?.description, `ability ${id}`).toBeTruthy();
    }
  });

  it("war machines have a name and a description", () => {
    for (const id of Object.keys(WAR_MACHINES) as WarMachineId[]) {
      expect(ru.warMachines[id]?.name, `war machine ${id}`).toBeTruthy();
      expect(ru.warMachines[id]?.description, `war machine ${id}`).toBeTruthy();
    }
  });

  it("every spell has a name and a description", () => {
    const spells = ru.spells as Record<string, { name: string; description: string } | undefined>;
    for (const id of Object.keys(SPELLS)) {
      expect(spells[id]?.name, `spell ${id}`).toBeTruthy();
      expect(spells[id]?.description, `spell ${id}`).toBeTruthy();
    }
  });

  it("every obstacle a spell creates has a name in the battle log", () => {
    const names = ru.battle.obstacles as Record<string, string | undefined>;
    for (const def of Object.values(SPELLS)) {
      for (const row of def.effects) for (const e of row) if (e.kind === "hexObstacle") expect(names[e.obstacle], `obstacle ${e.obstacle}`).toBeTruthy();
    }
  });

  it("every school has a name", () => {
    for (const school of ["air", "earth", "fire", "water"] as const) expect(ru.schools[school], `school ${school}`).toBeTruthy();
  });

  it("every paper-doll slot has a name", () => {
    for (const slot of SLOT_IDS) expect(ru.slots[slot], `slot ${slot}`).toBeTruthy();
  });
});

/** Every creature, building, hero class and the faction itself of `faction` has Russian text. */
function factionTexts(faction: string): void {
  it("the faction has a name and a description", () => {
    expect(ru.factions[faction], faction).toBeTruthy();
    expect(ru.factionDescriptions?.[faction], faction).toBeTruthy();
  });

  it("every creature of the faction has a name", () => {
    const own = Object.entries(CREATURES).filter(([, d]) => d.faction === faction);
    expect(own).toHaveLength(14);
    for (const [id] of own) expect(ru.creatures[id], `creature ${id}`).toBeTruthy();
  });

  it("every building of the faction's tree has a name and a description", () => {
    for (const id of Object.keys(TOWN_BUILDINGS[faction])) {
      expect(ru.buildings[faction]?.[id]?.name, `building ${id}`).toBeTruthy();
      expect(ru.buildings[faction]?.[id]?.description, `building ${id}`).toBeTruthy();
    }
  });

  it("both hero classes of the faction have names", () => {
    const { might, magic } = FACTIONS[faction].heroClasses;
    expect(ru.heroClasses[might], might).toBeTruthy();
    expect(ru.heroClasses[magic], magic).toBeTruthy();
  });
}

describe("order", () => factionTexts("order"));

describe("forest", () => factionTexts("forest"));

describe("hero bios", () => {
  it("every hero has a biography", () => {
    expect(Object.keys(HEROES)).toHaveLength(16);
    for (const id of Object.keys(HEROES)) expect(ru.heroes.bio[id]?.trim(), `hero ${id}`).toBeTruthy();
  });
});

describe("artifact texts", () => {
  it("every artifact has a name and a description", () => {
    expect(Object.keys(ARTIFACTS)).toHaveLength(38);
    for (const id of Object.keys(ARTIFACTS)) {
      expect(ru.artifacts[id]?.name?.trim(), `artifact ${id}`).toBeTruthy();
      expect(ru.artifacts[id]?.description?.trim(), `artifact ${id}`).toBeTruthy();
    }
  });
});
