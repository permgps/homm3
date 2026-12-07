import { describe, expect, it } from "vitest";
import { addEffect } from ".";
import type { BonusSpec } from "../core";
import { expire, heroBonuses, total } from "../bonus";
import { addHero, flatWorld } from "../testing";

const SWIFT: BonusSpec = { type: "movementLand", value: 400, mode: "add", duration: { kind: "untilEndOfDay" } };

describe("effects", () => {
  it("an added effect counts in the hero's totals until it expires", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    const events = addEffect(s, hero.id, SWIFT, { kind: "object", id: "stables" });
    expect(events).toEqual([{ type: "heroEffectAdded", heroId: hero.id, bonusType: "movementLand", duration: { kind: "untilEndOfDay" } }]);
    expect(total(heroBonuses(s, hero.id), "movementLand")).toBe(400);
    expire(hero.effects, "battleEnd");
    expect(total(heroBonuses(s, hero.id), "movementLand")).toBe(400);
    expire(hero.effects, "dayEnd");
    expect(total(heroBonuses(s, hero.id), "movementLand")).toBe(0);
  });

  it("the same source twice keeps one effect; another source stacks", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    addEffect(s, hero.id, SWIFT, { kind: "object", id: "stables" });
    addEffect(s, hero.id, { ...SWIFT, value: 300 }, { kind: "object", id: "stables" });
    expect(hero.effects).toHaveLength(1);
    expect(total(heroBonuses(s, hero.id), "movementLand")).toBe(300);
    addEffect(s, hero.id, { ...SWIFT, value: 100 }, { kind: "spell", id: "haste" });
    expect(hero.effects).toHaveLength(2);
  });

  it("an effect lasting until the next battle ends at the battle", () => {
    const s = flatWorld(4, 4);
    const hero = addHero(s, { x: 1, y: 1 });
    hero.skills = [];
    addEffect(s, hero.id, { type: "morale", value: 1, mode: "add", duration: { kind: "untilNextBattle" } }, { kind: "object", id: "shrine" });
    expect(total(heroBonuses(s, hero.id), "morale")).toBe(1);
    expire(hero.effects, "nextBattle");
    expect(total(heroBonuses(s, hero.id), "morale")).toBe(0);
  });
});
