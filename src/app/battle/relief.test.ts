// What the player sees of the relief: the lines of the forecast, the window of a hex by the right button and by a long
// press, the line of a stack's card and the texts. Oracle: docs/mechanics/battle-relief.md. Expected texts and numbers
// are literals.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BATTLE_RELIEF, CREATURES, LONG_SHOT_DISTANCE, battleSetup, createBattle, type BattleState, type CreatureDef, type GameState, type Hex } from "../../game";
import { ru } from "../../i18n/ru";
import type { BattleScene } from "../../render/BattleScene";
import { BATTLE_RELIEF_FRAMES } from "../../render/sprites";
import { useUI } from "../store";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";
import { battleUI, useBattleUI } from "./battleUI";
import { forecastLines, strikeForecast } from "./forecast";
import { reliefInfo } from "./relief";
import { BattleSession } from "./session";
import { unitCardModel } from "./unitInfo";

const table = CREATURES as Record<string, CreatureDef>;
beforeEach(() => {
  table.tShooter = { ...CREATURES.archer, attack: 10, defense: 10, minDamage: 20, maxDamage: 40, speed: 6, size: 1, abilities: [{ id: "shooter" }] };
  battleUI.reset();
});
afterEach(() => {
  delete table.tShooter;
});

/** The hex of the target: the greatest distance of a full shot from (2, 5). */
const FOE_X = 2 + LONG_SHOT_DISTANCE;

/** Ten shooters at (2, 5) against ten at (FOE_X, 5), with this relief. */
function field(relief: BattleState["relief"], foeX = FOE_X): { state: GameState; b: BattleState } {
  const { state } = captivityWorld();
  const army = [{ creature: "tShooter", count: 10 }];
  const [own, foe] = [ORDER_HEROES[0], FOREST_HEROES[0]].map((defId, owner) => placeHero(state, { defId, owner, x: 10 + owner, y: 10, army }));
  for (const hero of [own, foe]) Object.assign(hero, { skills: [], primary: { attack: 0, defense: 0, power: 0, knowledge: 0 } });
  const b = createBattle(state, battleSetup(state, own.id, { kind: "hero", id: foe.id }));
  // Hand-made places and ground; no bonus of a hero counts.
  Object.assign(b, { obstacles: [], relief, terrain: "swamp" });
  for (const side of b.sides) side.bonuses = [];
  b.units = b.units.filter((u) => u.machine === null);
  b.units.forEach((u) => Object.assign(u, { x: u.side === 0 ? 2 : foeX, y: 5 }));
  useUI.setState({ game: state });
  return { state, b };
}

const lines = (relief: BattleState["relief"], ranged: boolean, foeX = FOE_X) => {
  const { state, b } = field(relief, foeX);
  const forecast = strikeForecast(state, b, b.units[0], { type: ranged ? "shoot" : "melee", targetId: b.units[1].id, place: { from: { x: 2, y: 5 } } })!;
  return { lines: forecastLines(forecast), damage: forecast.damage };
};

describe("the forecast names the relief", () => {
  const OWN = { x: 2, y: 5 };
  const FOE = { x: FOE_X, y: 5 };

  it("a shot at a stack in a forest", () => {
    expect(lines([{ ...FOE, kind: "forest" }], true)).toEqual({ lines: ["цель в лесу −25%"], damage: [150, 300] });
  });
  it("a shot from a hill", () => {
    expect(lines([{ ...OWN, kind: "hill" }], true)).toEqual({ lines: ["с холма +15%"], damage: [230, 460] });
  });
  it("a shot from a hill at a stack in a forest: a line for each", () => {
    expect(lines([{ ...OWN, kind: "hill" }, { ...FOE, kind: "forest" }], true).lines).toEqual(["с холма +15%", "цель в лесу −25%"]);
  });
  it("a strike at a stack on a hill, not at one in a forest", () => {
    expect(lines([{ x: 3, y: 5, kind: "hill" }], false, 3).lines).toEqual(["цель на холме −10%"]);
    expect(lines([{ x: 3, y: 5, kind: "forest" }], false, 3).lines).toEqual([]);
  });
  it("plain ground and a swamp: no line", () => {
    expect(lines([], true)).toEqual({ lines: [], damage: [200, 400] });
    expect(lines([{ ...FOE, kind: "swamp" }], true).lines).toEqual([]);
  });
});

describe("the window of a hex", () => {
  const session = (b: BattleState) =>
    new BattleSession(b, new Proxy({} as BattleScene, { get: (_t, name) => (name === "heroSide" ? () => null : () => Promise.resolve()), set: () => true }), {
      act: () => null,
      setCursor: () => {},
      changed: () => {},
      pace: () => 1000, tactic: () => "guard" as const,
    });
  const hit = (x: number, y: number): { hex: Hex; byPointer: Hex[] } => ({ hex: { x, y }, byPointer: [] });

  it("the right button and a long press on an empty hex with relief open its window", () => {
    const { b } = field([{ x: 5, y: 5, kind: "hill" }]);
    const s = session(b);
    s.onClick(hit(5, 5), 2);
    expect(useBattleUI.getState().card).toEqual({ kind: "relief", hex: { x: 5, y: 5 } });
    battleUI.closeCard();
    s.onLongPress(hit(5, 5));
    expect(useBattleUI.getState().card).toEqual({ kind: "relief", hex: { x: 5, y: 5 } });
    expect(battleUI.modalOpen()).toBe(true);
  });

  it("on a hex with a stack they open the stack's card, on plain ground nothing", () => {
    const { b } = field([{ x: FOE_X, y: 5, kind: "hill" }]);
    const s = session(b);
    s.onLongPress(hit(5, 5));
    expect(useBattleUI.getState().card).toBeNull();
    s.onLongPress(hit(FOE_X, 5));
    expect(useBattleUI.getState().card).toEqual({ kind: "unit", unitId: b.units[1].id });
  });

  it("says what the relief does, with the table's numbers", () => {
    const { b } = field([
      { x: 4, y: 1, kind: "forest" },
      { x: 5, y: 1, kind: "hill" },
      { x: 6, y: 1, kind: "swamp" },
    ]);
    const info = [4, 5, 6].map((x) => reliefInfo(b, { x, y: 1 })!);
    expect(info.map((i) => i.name)).toEqual(["Лес", "Холм", "Болото"]);
    expect(info[0].effect).toBe("Выстрел по отряду в лесу наносит на 25% меньше урона.");
    expect(info[1].effect).toBe("Выстрел с холма наносит на 15% больше урона, а удар вблизи по отряду на холме — на 10% меньше.");
    expect(info[2].effect).toMatch(/2/);
    expect(reliefInfo(b, { x: 7, y: 1 })).toBeNull();
  });
});

describe("the card of a stack", () => {
  it("has one more line on relief and none on plain ground", () => {
    const { state, b } = field([{ x: FOE_X, y: 5, kind: "forest" }]);
    expect(unitCardModel(state, b, b.units[1]).relief).toEqual(["Стоит в лесу: выстрелы по нему на 25% слабее"]);
    expect(unitCardModel(state, b, b.units[0]).relief).toEqual([]);
  });
});

it("every kind of relief has its texts and its pictures", () => {
  const numbers = { shotFrom: 15, shotAt: 25, meleeAt: 10, cost: 2 };
  expect(Object.keys(ru.battle.relief).sort()).toEqual(Object.keys(BATTLE_RELIEF).sort());
  for (const kind of Object.keys(BATTLE_RELIEF)) {
    const text = ru.battle.relief[kind];
    expect(text.name, kind).toMatch(/^[А-ЯЁ][а-яё]+$/);
    for (const line of [text.effect(numbers, "Дом"), text.under(numbers, "Дом")]) {
      expect(line, kind).toMatch(/[а-яё]/);
      expect(line, kind).not.toMatch(/[a-z]|undefined|NaN/i);
      expect(line.length, line).toBeLessThanOrEqual(140);
    }
    expect(BATTLE_RELIEF_FRAMES[kind]?.frames.length, kind).toBeGreaterThan(0);
  }
});
