// The lines of a building card («Что даёт»): every building says each thing once.
import { describe, expect, it } from "vitest";
import { TOWN_BUILDINGS, createBattle, type ArmySlot } from "../game";
import { t } from "../i18n";
import { armyStackDialog, unitCardModel } from "./battle/unitInfo";
import { buildingCard, creatureCard, effectLines, traitNames } from "./describe";
import { ORDER_HEROES, captivityWorld, placeHero } from "./testWorld";

const buildings = Object.entries(TOWN_BUILDINGS).flatMap(([faction, defs]) => Object.keys(defs).map((building) => [faction, building] as const));

describe("building card lines", () => {
  it.each(buildings)("%s %s says each thing once", (faction, building) => {
    const lines = effectLines(faction, building);
    expect(lines.length).toBeGreaterThan(0);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it.each(Object.keys(TOWN_BUILDINGS))("%s: the fort chain names its walls and its fortification level once", (faction) => {
    ["fort", "citadel", "castle"].forEach((building, i) => {
      const { lines } = buildingCard(faction, building);
      expect(lines?.filter((l) => l === t.town.effect.walls(i + 1))).toHaveLength(1);
      expect(lines?.filter((l) => l === t.town.grid.fortLevel(i + 1))).toHaveLength(1);
    });
  });
});

describe("the traits on the card of a creature", () => {
  /** A stack of stage III that went «Натиск», «Стойкость», «Натиск», and the base stack of its line. */
  const grown: ArmySlot = { creature: "fireHurler", count: 5, exp: 150, path: ["hurler", "watchSlinger"] };
  const base: ArmySlot = { creature: "slinger", count: 5 };

  it("a stack has its own and those of every stage it went through; a base stack its own", () => {
    expect(creatureCard(grown.creature, grown).traits).toEqual(["Стрельба", "Взрывной выстрел", "Зоркий глаз", "Ответные удары"]);
    expect(creatureCard(base.creature, base).traits).toEqual(["Стрельба"]);
  });

  it("a creature for hire has its own, one shown in advancement those of the way that leads to it", () => {
    expect(creatureCard("slinger").traits).toEqual(["Стрельба"]);
    expect(creatureCard("fireHurler", undefined, grown.path)).toMatchObject({ traits: traitNames("fireHurler", grown.path), line: { creature: "fireHurler", path: grown.path }, lines: undefined });
  });

  it("stand in the window of a stack of the hero panel and of the kingdom overview", () => {
    for (const stack of [grown, base]) {
      const line = armyStackDialog(stack).text.split("\n").find((l) => l.startsWith(`${t.battle.card.abilities}: `));
      expect(line?.slice(t.battle.card.abilities.length + 2).split("\u00a0· ")).toEqual(traitNames(stack.creature, stack.path));
    }
  });

  it("are the words of the battle card", () => {
    const { state } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 5, army: [grown, base] });
    state.objects.push({ id: 901, kind: "monster", x: 6, y: 5, creature: "militia", count: 12 } as never);
    const battle = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: 901 } });
    for (const stack of [grown, base]) {
      const unit = battle.units.find((u) => u.side === 0 && u.creature === stack.creature)!;
      const { abilities } = unitCardModel(state, battle, unit);
      expect(abilities.length).toBeGreaterThan(0);
      expect(traitNames(stack.creature, stack.path)).toEqual(abilities);
    }
  });
});
