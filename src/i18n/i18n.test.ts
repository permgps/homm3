// Every content id has its Russian text. The tests iterate the tables, so an
// id added later to a covered table is checked without editing this file.
import { describe, expect, it } from "vitest";
import { ABILITIES, ARTIFACTS, CREATURES, ERRANDS, FACTIONS, HERO_CLASSES, MAP_OBJECTS, RANK_TITLES, TOWN_BUILDINGS, HERO_DEF_NAMES, HEROES, SKILLS, SLOT_IDS, SPELLS, WAR_MACHINES, isVisitableType, stageForms, type AbilityId, type ErrandDef, type RankTitleDef, type SkillId, type WarMachineId } from "../game";
import { ru, type ErrandText } from "./ru";
import { buildingDescription, buildingName, errandText } from ".";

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
        expect(buildingName(faction, id), `building ${faction} ${id}`).toMatch(/^[А-ЯЁ]/);
        expect(buildingDescription(faction, id), `building ${faction} ${id}`).toBeTruthy();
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

  it("every one of the 111 creatures has a name and a description of its own", () => {
    const ids = Object.keys(CREATURES);
    expect(ids).toHaveLength(111);
    for (const table of [ru.creatures, ru.creatureNotes]) {
      expect(Object.keys(table).sort()).toEqual([...ids].sort());
      for (const id of ids) expect(table[id], id).toMatch(/^[А-ЯЁ].*[а-яё.]$/);
      expect(new Set(Object.values(table)).size).toBe(ids.length);
    }
  });

  it("the three creatures renamed with the lines", () => {
    expect([ru.creatures.warhound, ru.creatures.giantLion, ru.creatures.rogueBear]).toEqual(["Боевой пёс", "Гигантский лев", "Шатун"]);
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
    expect(own).toHaveLength(49);
    for (const [id] of own) expect(ru.creatures[id], `creature ${id}`).toBeTruthy();
    expect(new Set(own.map(([id]) => ru.creatures[id])).size).toBe(49);
  });

  it("every form of a stage is told in one line of up to 120 characters", () => {
    const variants = Object.values(FACTIONS[faction].creatures).flatMap((line) => [0, 1, 2, 3].flatMap((stage) => stageForms(line, stage)));
    expect(variants).toHaveLength(49);
    for (const id of variants) {
      expect(ru.creatureNotes[id], `note ${id}`).toBeTruthy();
      expect(ru.creatureNotes[id].length, `note ${id}`).toBeLessThanOrEqual(120);
    }
  });

  it("every building of the faction's tree has a name and a description", () => {
    for (const id of Object.keys(TOWN_BUILDINGS[faction])) {
      expect(buildingName(faction, id), `building ${id}`).toMatch(/^[А-ЯЁ]/);
      expect(buildingDescription(faction, id), `building ${id}`).toBeTruthy();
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

describe("errand texts", () => {
  const table = ERRANDS as Record<string, ErrandDef>;
  const texts = ru.errands.entries as Record<string, ErrandText>;
  /** The names of the brief (docs/mechanics/errands.md#content-tables). */
  const NAMES: Record<string, string[]> = {
    escortCaravan: ["Проводить обоз"],
    drillRecruits: ["Обучить ополчение"],
    clearRoad: ["Расчистить тракт"],
    tendVillage: ["Помочь больной деревне"],
    trackBeast: ["Выследить зверя"],
    oldArchive: ["Разобрать старый архив"],
    borderTalks: ["Договориться на границе"],
    sunkenShrine: ["Затонувшее святилище"],
    veteransOath: ["Клятва старых бойцов"],
    wanderingSword: ["Странник с мечом"],
    darkLighthouse: ["Погасший маяк", "Следы на берегу", "Смотритель", "Зажечь огонь"],
    crownDebtor: ["Должник короны", "Расписка", "Свидетель", "Суд"],
  };

  it("the errands and the steps of the chains bear their names", () => {
    expect(Object.keys(texts)).toEqual(Object.keys(NAMES));
    expect(Object.keys(table)).toEqual(Object.keys(NAMES));
    for (const [id, [name, ...steps]] of Object.entries(NAMES)) {
      expect(texts[id].name).toBe(name);
      expect(texts[id].steps.map((s) => s.name), id).toEqual(steps.length > 0 ? steps : [name]);
    }
  });

  it("every errand and every step has its own description, success, nothing and wound in Russian", () => {
    const all: string[] = [];
    expect(Object.keys(table)).toHaveLength(12);
    for (const [id, def] of Object.entries(table)) {
      expect(texts[id]?.steps, id).toHaveLength(def.steps.length);
      for (const s of texts[id].steps) for (const text of [s.description, s.success, s.nothing, s.wound]) {
        expect(text, `${id}: ${s.name}`).toMatch(/[а-яё]/i);
        expect(text, `${id}: ${s.name}`).not.toMatch(/[a-z]/i);
        all.push(text);
      }
    }
    // 10 errands and 6 steps, four texts each, none used twice.
    expect(all).toHaveLength(64);
    expect(new Set(all).size).toBe(64);
  });

  it("a description has one or two sentences, a line about the outcome up to 120 characters", () => {
    for (const { steps } of Object.values(texts)) {
      for (const s of steps) {
        const sentences = s.description.match(/[.!?…]+(\s|$)/g) ?? [];
        expect(sentences.length >= 1 && sentences.length <= 2, s.description).toBe(true);
        expect(s.description.length, s.description).toBeLessThanOrEqual(160);
        for (const line of [s.success, s.nothing, s.wound]) expect(line.length, line).toBeLessThanOrEqual(120);
      }
    }
  });

  it("errandText finds the texts of an errand and of a chain's step, with its title", () => {
    expect(errandText("trackBeast", null)?.title).toBe("Выследить зверя");
    expect(errandText("darkLighthouse", 1)).toMatchObject({ title: "Погасший маяк: смотритель", name: "Смотритель" });
    expect([errandText("nobody", null), errandText("darkLighthouse", 3)]).toEqual([undefined, undefined]);
  });
});

describe("title texts", () => {
  /** The names of the brief (docs/mechanics/rank-titles.md#content-tables). */
  const NAMES: Record<string, string> = {
    wallCommander: "Командир стены",
    breachCommander: "Командир прорыва",
    warlord: "Полководец",
    quartermaster: "Квартирмейстер",
    protector: "Заступник",
    bookman: "Книжник",
    abbot: "Настоятель",
    luminary: "Светоч",
    pathguide: "Проводник",
    archerSergeant: "Стрелковый старшина",
    houndmaster: "Ловчий",
    thicketMaster: "Хозяин чащи",
    herbalist: "Травник",
    stormcaller: "Заклинатель бурь",
    diviner: "Прорицатель",
    circleKeeper: "Хранитель круга",
  };

  it("the sixteen titles bear their names, each its own", () => {
    expect(Object.keys(RANK_TITLES)).toEqual(Object.keys(NAMES));
    expect(ru.ranks.names).toEqual(NAMES);
    expect(new Set(Object.values(NAMES)).size).toBe(16);
  });

  it("no title is called like a class, a skill, a creature, a hero, an artifact, a building or an errand", () => {
    const others = new Set(
      [
        ...Object.values(ru.heroClasses),
        ...Object.values(ru.skills).map((s) => s.name),
        ...Object.values(ru.creatures),
        ...Object.values(HERO_DEF_NAMES),
        ...Object.values(ru.artifacts).map((a) => a.name),
        ...Object.values(ru.buildings).flatMap((tree) => Object.values(tree ?? {}).map((b) => b.name)),
        ...Object.values(ru.errands.entries).flatMap((e) => [e.name, ...e.steps.map((s) => s.name)]),
      ].flatMap((name) => (typeof name === "string" ? name : Object.values(name as object))).map((name) => String(name).toLowerCase()),
    );
    expect(others.size).toBeGreaterThan(100);
    expect(Object.values(NAMES).filter((name) => others.has(name.toLowerCase()))).toEqual([]);
  });

  it("every bonus of the table has its line with the number in it, short enough for a card", () => {
    for (const [id, def] of Object.entries(RANK_TITLES as Record<string, RankTitleDef>)) {
      for (const b of def.bonuses) {
        const line = ru.ranks.bonuses[b.type]?.(b.value);
        expect(line, `${id}: ${b.type}`).toMatch(/[а-яё]/i);
        expect(line, `${id}: ${b.type}`).toContain(String(b.value));
        expect(line!.length, `${id}: ${b.type}`).toBeLessThanOrEqual(60);
      }
    }
  });
});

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
