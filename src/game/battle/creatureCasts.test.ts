// What a creature does instead of a strike: raising the fallen as an action of the player and of the computer, and the
// spells of a creature in the computer's hands. Expected values by hand from docs/mechanics/creature-abilities.md#formula
// and docs/mechanics/battle-ai.md#casts-of-creatures.
import { describe, expect, it } from "vitest";
import { applyAction, chooseAction, isLegal, reviveGain, reviveTargetAt, reviveTargets, revivesLeft, strikeOptions } from ".";
import { bestCreatureCast } from "./aiCast";
import { CREATURES, stackAiValue } from "../content";
import { battleOf, flatWorld } from "../testing";
import type { BattleState, BattleUnit } from "../core";

type Row = { side: 0 | 1; creature: string; count: number; x: number; y: number };
const at = (side: 0 | 1, creature: string, count: number, x: number, y: number): Row => ({ side, creature, count, x, y });
const state = flatWorld(8, 8);
/** The stack lost so many of those it began with; all of them: it fell and left its place. */
function lose(b: BattleState, id: number, dead: number): BattleUnit {
  const unit = b.units.find((u) => u.id === id)!;
  unit.count -= dead;
  if (unit.count === 0) unit.hp = 0;
  return unit;
}

describe("raising the fallen", () => {
  it("is the turn of the creature, once a battle: 30 of health for every lightbearer, up to the number at the start", () => {
    // A templar has 90 of health: 10 lightbearers give 300 back, three templars and 30 of the fourth.
    const b = battleOf([at(0, "lightbearer", 10, 2, 3), at(0, "templar", 20, 3, 7), at(1, "militia", 50, 13, 5)]);
    const templars = lose(b, 2, 15);
    const action = { type: "reviveAlly", targetId: 2 } as const;
    expect(CREATURES.templar.hp).toBe(90);
    expect(reviveGain(state, b, b.units[0], templars)).toEqual({ hp: 300, count: 4 });
    expect(isLegal(state, b, action)).toBe(true);
    const events = applyAction(state, b, action);
    expect(events.slice(0, 2)).toEqual([
      { type: "abilityTriggered", unitId: 1, ability: "reviveAlly", targetId: 2 },
      { type: "unitHealed", unitId: 2, hp: 300, resurrected: 4 },
    ]);
    expect([templars.count, templars.hp]).toEqual([9, 30]);
    expect(b.activeId).toBe(2);
    expect(revivesLeft(b.units[0])).toBe(0);
    b.activeId = 1;
    expect(isLegal(state, b, action)).toBe(false);
  });

  it("a stack that fell whole rises on its place, if that is free; the dead of the enemy, the summoned and the raiser itself do not", () => {
    const rows = [at(0, "lightbearer", 10, 2, 3), at(0, "templar", 20, 3, 7), at(1, "templar", 50, 13, 5), at(0, "slinger", 9, 1, 1)];
    const fallen = () => {
      const b = battleOf(rows);
      lose(b, 2, 20);
      return b;
    };
    const b = fallen();
    expect(reviveTargets(state, b, b.units[0]).map((u) => u.id)).toEqual([2]);
    applyAction(state, b, { type: "reviveAlly", targetId: 2 });
    expect([b.units[1].count, b.units[1].hp, b.units[1].x, b.units[1].y]).toEqual([4, 30, 3, 7]);

    const taken = fallen();
    Object.assign(taken.units[3], { x: 3, y: 7 });
    expect(isLegal(state, taken, { type: "reviveAlly", targetId: 2 })).toBe(false);
    const foe = fallen();
    lose(foe, 3, 10);
    lose(foe, 1, 5);
    for (const targetId of [1, 3, 4, 99]) expect(isLegal(state, foe, { type: "reviveAlly", targetId }), `${targetId}`).toBe(false);
    const summoned = fallen();
    summoned.units[1].summoned = true;
    expect(isLegal(state, summoned, { type: "reviveAlly", targetId: 2 })).toBe(false);
  });

  it("where several lie on one hex the one worth most is meant", () => {
    const b = battleOf([at(0, "lightbearer", 10, 2, 3), at(0, "slinger", 20, 3, 7), at(0, "templar", 20, 3, 7), at(1, "militia", 50, 13, 5)]);
    lose(b, 2, 20);
    lose(b, 3, 20);
    // 20 slingers of 5 health: 100 of 300, 20 × 65 AI value; the templars take all 300: 300 ÷ 90 × 1405.
    expect(reviveTargetAt(state, b, b.units[0], { x: 3, y: 7 })?.id).toBe(3);
    expect(reviveTargetAt(state, b, b.units[0], { x: 9, y: 7 })).toBeNull();
  });

  it("a speaker by a way with spells has both under one type, with a supply of each", () => {
    const b = battleOf([at(0, "forestSpeaker", 10, 2, 3), at(0, "boar", 20, 3, 7), at(1, "militia", 50, 13, 5)]);
    const cast = () => strikeOptions(state, b, b.units[0]).find((o) => o.type === "creatureCast");
    expect(cast()).toMatchObject({ left: 1 });
    const [speaker] = b.units;
    speaker.path = ["archdruid", "groveKeeper"];
    speaker.castsLeft = 2;
    expect(cast()).toMatchObject({ left: 3, refusal: null });
    speaker.castsLeft = 0;
    expect(cast()!.refusal).not.toBe("noUses");
    speaker.revivesLeft = 0;
    expect(cast()).toMatchObject({ left: 0, refusal: "noUses" });
    speaker.castsLeft = 2;
    expect(cast()).toMatchObject({ left: 2, refusal: null });
  });
});

describe("the computer casts with its creatures", () => {
  it("raises the fallen when they are worth more than any strike, and not when nobody has fallen", () => {
    const b = battleOf([at(0, "lightbearer", 10, 2, 3), at(0, "templar", 20, 3, 7), at(1, "militia", 3, 13, 5)]);
    expect(bestCreatureCast(state, b, b.units[0])).toBeNull();
    lose(b, 2, 20);
    const best = bestCreatureCast(state, b, b.units[0])!;
    expect(best.action).toEqual({ type: "reviveAlly", targetId: 2 });
    expect(best.score).toBeCloseTo((300 / 90) * stackAiValue("templar"));
    expect(chooseAction(state, b)).toEqual(best.action);
  });

  it("blesses a strong friend: 3 % of its value for each of 3 rounds, no friend that is blessed already", () => {
    const b = battleOf([at(0, "archdruid", 2, 1, 3), at(0, "templar", 40, 3, 7), at(1, "militia", 3, 13, 5)]);
    const best = bestCreatureCast(state, b, b.units[0])!;
    expect(best.action).toEqual({ type: "creatureCast", spell: "bless", target: { x: 3, y: 7 } });
    expect(best.score).toBeCloseTo(40 * CREATURES.templar.aiValue * 0.03 * 3);
    expect(chooseAction(state, b)).toEqual(best.action);
    const { castsLeft } = b.units[0];
    applyAction(state, b, best.action);
    expect(b.units[0].castsLeft).toBe(castsLeft - 1);
    const next = bestCreatureCast(state, { ...b, activeId: 1 }, b.units[0]);
    expect(next?.action).not.toEqual(best.action);
  });

  it("shoots when the shot is worth more than the spell", () => {
    const b = battleOf([at(0, "archdruid", 60, 1, 3), at(1, "militia", 200, 13, 5)]);
    expect(chooseAction(state, b)).toMatchObject({ type: "shoot" });
    b.units[0].castsLeft = 0;
    expect(bestCreatureCast(state, b, b.units[0])).toBeNull();
  });
});

describe("the breath of the fire-maned lion", () => {
  it("is fire, and a lion that goes on from it keeps it", () => {
    const b = battleOf([at(0, "fireManeLion", 5, 5, 5), at(1, "militia", 200, 7, 5)]);
    const burnt = applyAction(state, b, { type: "breathe", direction: 0 }).filter((e) => e.type === "breathed" || e.type === "breathHit");
    expect(burnt).toMatchObject([{ type: "breathed", element: "fire" }, { type: "breathHit", element: "fire", targetId: 2 }]);
    const after = battleOf([at(0, "skyLion", 5, 5, 5), at(1, "militia", 200, 7, 5)]);
    const has = () => strikeOptions(state, after, after.units[0]).find((o) => o.type === "lineBreath");
    expect(has()).toBeUndefined();
    after.units[0].path = ["giantLion", "fireManeLion"];
    expect(has()).toMatchObject({ left: 2, refusal: null });
  });
});
