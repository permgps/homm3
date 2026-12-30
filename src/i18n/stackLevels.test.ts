// The two levels in the player's texts: that of creatures (their place in the town) is «существа N уровня», that of a
// stack (its experience) «отряд, ур. N», so that nobody takes one for the other. docs/mechanics/creature-growth-paths.md#formula
import { describe, expect, it } from "vitest";
import { ru } from "./ru";

/** A number in a text, or its place in the source of a template that could not be called. */
const N = String.raw`(?:\d+|\$\{[^}]*\})`;
/** A word on a level of anything. */
const LEVEL = /уров(?:ень|н)|(?<![а-яё])ур\./i;
/** Words that say themselves whose level they mean: creatures, a hero, a school of magic. */
const OWNED = [new RegExp(`существ[а-яё]* ${N} уровня`, "gi"), /уров[а-яё]+ (?:героя|школы)/gi];
/** The level of a stack: «отряд, ур. 12», «отряд, ур. 9 → 3», «отряды, ур. 10»; a bound of it: «до ур. 20», «с ур. 5». The space before the number is one that breaks no line. */
const STACK = [new RegExp(`(?<![а-яё])отряды?, ур\\.\u00a0${N}(?: → ${N})?`, "gi"), new RegExp(`(?<![а-яё])(?:до|с) ур\\.\u00a0${N}`, "gi")];

/**
 * Two sentences prescribed word for word that keep another form, each by its full wording. Both name the stacks, so
 * nobody takes their level for that of creatures. docs/mechanics/town-screen.md
 */
const PRESCRIBED = [
  // The building screen, under the steps I, II and III of a dwelling.
  new RegExp(`^для отрядов ${N} уровня$`),
  // The card of an upgrade of a dwelling: what it allows; the last stage grows no further.
  new RegExp(`^Отряды этой линии могут развиться на ${N} уровне и (?:расти до ${N}|копить опыт для пополнения)$`),
];

/** The texts on other levels that do not name their owner in the sentence, each with what it is on. */
const OTHERS: Record<string, string> = {
  "abilities.spellImmunity.description": "spells",
  "town.grid.fortLevel": "the fort",
  "town.effect.guildLevel": "spells",
  "town.effect.walls": "walls",
  "town.tavern.level": "a hero",
  "town.tavern.levelLabel": "a hero",
  "town.guild.shelf": "the mage guild",
  "town.guild.notBuilt": "the mage guild",
  "hero.levelUp.title": "a hero",
  "hero.screen.level": "a hero",
  "hero.screen.experienceCard": "a hero",
  "hero.screen.bonusTypes.learnSpellLevel": "spells",
  "hero.screen.bonusTypes.eagleEyeSpellLevel": "spells",
  "hero.screen.bonusTypes.scholarSpellLevel": "spells",
  "mapObjects.treeOfKnowledge.effect": "a hero",
  "mapObjects.witchHut.effect": "a skill",
  "visit.levelUpFree": "a hero",
  "visit.levelUpFee": "a hero",
  "map.heroLevelShort": "a hero",
  "lands.heroLine": "a hero",
  "kingdom.level": "a hero",
  "captivity.townHero": "a hero",
  "captivity.level": "a hero",
  "errands.board.refusal.pendingChoice": "a hero",
  "info.hero": "a hero",
  "battle.retreatConfirm.text": "a hero",
  "battle.heroCard.classLevel": "a hero",
  "ui.side.levelExp": "a hero",
};

/** Numbers for the templates: growing, falling, and none at all, so that every branch of a text is told. */
const SAMPLES = [[12, 9, 3, 5], [3, 9, 12, 5], [0, 0, 0, 0]];

/** Every text of the tree with its path, a template once for each row of SAMPLES. */
function texts(value: unknown, path = "", out: [string, string][] = []): [string, string][] {
  if (typeof value === "string") out.push([path, value]);
  else if (typeof value === "function")
    for (const row of SAMPLES) {
      let told: unknown;
      try {
        told = value(...row);
      } catch {
        told = String(value);
      }
      texts(told, path, out);
    }
  else if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) texts(inner, path ? `${path}.${key}` : key, out);
  return out;
}

const without = (text: string, forms: RegExp[]): string => forms.reduce((rest, form) => rest.replace(form, ""), text);

/** The texts that speak of a level in a form that is neither that of a stack nor known to be on another thing. */
function wrong(tree: unknown): string[] {
  const found = texts(tree).filter(([path, text]) => {
    if (PRESCRIBED.some((sentence) => sentence.test(text))) return false;
    const rest = without(text, [...OWNED, ...STACK]);
    return LEVEL.test(rest) && (!(path in OTHERS) || /отряд/i.test(rest));
  });
  return [...new Set(found.map(([path, text]) => `${path}: ${text}`))];
}

describe("the level of a stack in the texts", () => {
  it("every text of the table says «отряд, ур. N» of a stack and «существа N уровня» of creatures, two prescribed sentences apart", () => {
    expect(wrong(ru)).toEqual([]);
  });

  it("a new text in another form is found, one in the right form is not", () => {
    const bad: Record<string, unknown> = {
      a: (n: number) => `Уровень отряда: ${n}`,
      b: (n: number) => `для отрядов ${n} уровня и выше`,
      b2: (n: number) => `Отряды этой линии могут развиться на ${n} уровне`,
      c: (n: number) => `Пращник: уровень ${n}`,
      d: (n: number) => `Пращник, ур. ${n}`,
      e: (n: number) => `отряд, уровень ${n}`,
      f: (n: number) => `Отряд ур. ${n}`,
      parted: (n: number) => `отряд, ур. ${n}`,
      g: "Новые уровни отрядов",
      h: (n: number) => `Существа, ур. ${n}`,
      i: (stack: { exp: number }) => `Уровень ${stack.exp.toFixed(0).padStart(2).at(9)!.length}`,
      // The name of a hero's text does not cover a stack in it.
      kingdom: { level: (n: number) => `Отряд: уровень ${n}` },
    };
    const found = wrong(bad).map((line) => line.split(":")[0]);
    expect([...new Set(found)].sort()).toEqual(["a", "b", "b2", "c", "d", "e", "f", "g", "h", "i", "kingdom.level", "parted"]);
    expect(
      wrong({
        a: (n: number) => `Отряд, ур.\u00a0${n}`,
        b: (n: number, m: number) => `Пращник: отряд, ур.\u00a0${n} → ${m}`,
        c: (n: number) => `отряды, ур.\u00a0${n}`,
        d: (n: number) => `Отряд, ур.\u00a0${n}, растёт до ур.\u00a020`,
        e: (n: number) => `Существа ${n} уровня`,
        f: (n: number) => `для отрядов ${n} уровня`,
      }),
    ).toEqual([]);
  });

  it("the list of the other levels holds only texts that speak of one", () => {
    const speaking = new Set(texts(ru).filter(([, text]) => LEVEL.test(text)).map(([path]) => path));
    expect(Object.keys(OTHERS).filter((path) => !speaking.has(path))).toEqual([]);
  });

  it("the texts, word for word", () => {
    const { levels: l, town } = ru;
    const stage = l.stage("I", "Натиск");
    expect([
      town.replenished("Метатель", 5, 18),
      town.hall.forLevel(10),
      town.effect.advancement(10, 20),
      town.effect.advancement(30, 30),
      town.replenish.level("Метатель", 25, 20, 17),
      town.replenish.levelNow(20),
      l.level(15, stage, "атака +2, защита +2"),
      l.level(1, "", l.none(5)),
      l.next(0, 2, 4),
      l.reserve(160, 230),
      l.loss("Пращник", 10, 5, true),
      l.loss("Пращник", 5, 2, false),
      l.risen([l.risenStack("Пращник", 10), l.risenStack("Щитоносец", 4)].join("; ")),
      l.askTitle,
    ]).toEqual([
      "Метатель: пополнение 5. Отряд, ур.\u00a018",
      "для отрядов 10 уровня",
      "Отряды этой линии могут развиться на 10 уровне и расти до 20",
      "Отряды этой линии могут развиться на 30 уровне и копить опыт для пополнения",
      "Метатель: станет 25. Отряд, ур.\u00a020 → 17",
      "Отряд, ур.\u00a020",
      "Отряд, ур.\u00a015, ступень I «Натиск»: атака +2, защита +2",
      "Отряд, ур.\u00a01: прибавок нет, первая с ур.\u00a05",
      "Опыт 0, до ур.\u00a02 ещё 4",
      "Опыт 160 из 230, выше отряд не растёт",
      "Пращник: отряд, ур.\u00a010 → 5, к развитию больше не готов",
      "Пращник: отряд, ур.\u00a05 → 2",
      "Выросли: Пращник\u00a0— отряд, ур.\u00a010; Щитоносец\u00a0— отряд, ур.\u00a04.",
      "Отряд потеряет опыт",
    ]);
  });
});
