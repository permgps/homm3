// Zones on the battle screen: which hexes are marked, the way of a move with the stack that stops it, the line of a turn
// that begins in a zone, the reach of the enemy whose card is open, and «Ход» beside «Скорость» in every card.
// Oracle: docs/mechanics/battle-zones.md#showing-zones. Hexes are read off the field by hand: the neighbours of (x, 5),
// an odd row, are (x ± 1, 5), (x, 4), (x + 1, 4), (x, 6), (x + 1, 6).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, HEROES, RANK_TITLES, SPELLS, battleSetup, createBattle, type BattleAction, type BattleState, type BattleUnit, type CreatureDef, type GameEvent, type GameState, type Hex, type Side } from "../../game";
import { t } from "../../i18n";
import { ru } from "../../i18n/ru";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { creatureCard } from "../describe";
import { useUI } from "../store";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";
import { statLines } from "../town/advanceModel";
import { battleUI, useBattleUI } from "./battleUI";
import { BattleSession } from "./session";
import { armyStackDialog, unitCardModel, unitLabel } from "./unitInfo";
import { threatOf, turnZones } from "./zoneView";

const table = CREATURES as Record<string, CreatureDef>;
beforeEach(() => {
  // Speed 9 is five steps.
  table.tWalker = { ...CREATURES.militia, speed: 9, size: 1, shots: 0, abilities: [], faction: "neutral" } as CreatureDef;
  table.tFlyer = { ...table.tWalker, abilities: [{ id: "flying" }] };
  battleUI.reset();
  audio.muted = true;
});
afterEach(() => {
  delete table.tWalker;
  delete table.tFlyer;
});

interface Field {
  state: GameState;
  b: BattleState;
  me: BattleUnit;
  foes: BattleUnit[];
}
function field(me: Hex, foes: Hex[], creature = "tWalker"): Field {
  const { state } = captivityWorld();
  const [own, foe] = [ORDER_HEROES[0], FOREST_HEROES[0]].map((defId, owner) =>
    placeHero(state, { defId, owner, x: 10 + owner, y: 10, army: owner ? foes.map(() => ({ creature: "tWalker", count: 10 })) : [{ creature, count: 10 }] }),
  );
  const b = createBattle(state, battleSetup(state, own.id, { kind: "hero", id: foe.id }));
  for (const side of b.sides) Object.assign(side, { bonuses: [], banner: null });
  b.units = b.units.filter((u) => u.machine === null);
  const [mine, theirs] = [0, 1].map((side) => b.units.filter((u) => u.side === side));
  Object.assign(mine[0], me);
  theirs.forEach((u, i) => Object.assign(u, foes[i]));
  Object.assign(b, { obstacles: [], relief: [], terrain: "sand", phase: "fight", activeId: mine[0].id, queue: theirs.map((u) => u.id), waitQueue: [] });
  state.battle = b;
  useUI.setState({ game: state, status: "" });
  return { state, b, me: mine[0], foes: theirs };
}

type Call = [name: string, ...args: unknown[]];
/** A session on a scene that only records; the actions it sends are kept and refused. */
async function play(f: Field, act: () => GameEvent[] | null = () => null) {
  const calls: Call[] = [];
  const scene = new Proxy({} as BattleScene, {
    get: (_t, name) => {
      if (typeof name !== "string" || name === "then") return undefined;
      return (...args: unknown[]) => {
        calls.push([name, ...args]);
        return name === "heroSide" ? null : Promise.resolve();
      };
    },
    set: () => true,
  });
  const sent: BattleAction[] = [];
  const s = new BattleSession(f.b, scene, { act: (a) => (sent.push(a), act()), setCursor: () => {}, changed: () => {}, pace: () => 100, tactic: () => "guard" as const });
  void s.run([]);
  await new Promise((r) => setTimeout(r, 0));
  const last = (name: string) => calls.filter((c) => c[0] === name).at(-1)?.slice(1);
  return { s, calls, sent, last };
}
const hit = (x: number, y: number) => ({ hex: { x, y }, byPointer: [] });
const status = () => useUI.getState().status;
const at = (hexes: readonly Hex[]) => hexes.map((h) => `${h.x},${h.y}`).sort();

describe("zones on the player's turn", () => {
  it("marks the zone, the stacks inside its outline and the hexes where the move is cut short", async () => {
    const f = field({ x: 3, y: 5 }, [{ x: 7, y: 5 }]);
    const { last } = await play(f);
    const zones = last("showZones")![0] as ReturnType<typeof turnZones>;
    expect(at(zones.zone)).toEqual(["6,5", "7,4", "7,6", "8,4", "8,5", "8,6"]);
    expect(at(zones.held)).toEqual(["7,5"]);
    // Five steps from (3, 5): the hexes behind the enemy are not reached through its zone.
    expect(at(zones.cut)).toEqual(["6,5", "7,4", "7,6"]);
    expect(status()).toBe("");
  });

  it("the way of a move by pointer and by touch, and whose zone stops it", async () => {
    const f = field({ x: 3, y: 5 }, [{ x: 7, y: 5 }]);
    const { s, sent, last } = await play(f);
    s.onHover(hit(5, 5));
    expect(last("showWay")).toEqual([f.me.id, [{ x: 4, y: 5 }, { x: 5, y: 5 }], false, []]);
    expect(status()).toBe(t.battle.moveHere);
    s.onTap(hit(6, 5));
    expect(last("showWay")).toEqual([f.me.id, [{ x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }], false, [f.foes[0].id]]);
    expect(status()).toBe(`Переместиться сюда · остановит враг: ${unitLabel(f.foes[0])}`);
    expect(sent).toEqual([]);
    s.onTap(hit(6, 5));
    await Promise.resolve();
    expect(sent).toEqual([{ type: "move", to: { x: 6, y: 5 } }]);
  });

  it("a flyer's way is its landing hex alone", async () => {
    const f = field({ x: 3, y: 5 }, [{ x: 5, y: 5 }], "tFlyer");
    const { s, last } = await play(f);
    s.onHover(hit(8, 5));
    expect(last("showWay")).toEqual([f.me.id, [{ x: 8, y: 5 }], true, []]);
  });
});

describe("a turn that begins in a zone", () => {
  it.each(["tWalker", "tFlyer"])("%s: the line is said once in the turn and the holders are outlined", async (creature) => {
    const f = field({ x: 6, y: 5 }, [{ x: 7, y: 5 }, { x: 12, y: 5 }], creature);
    const { s, last } = await play(f);
    expect(status()).toBe("Рядом враг: можно отойти только на одну клетку");
    expect(last("showWay")).toEqual([f.me.id, null, false, [f.foes[0].id]]);
    s.onHover(hit(5, 5));
    expect(status()).toBe(t.battle.moveHere);
    expect(last("showWay")![3], "the holder stays outlined").toEqual([f.foes[0].id]);
    // A refused order leaves the same turn: the line is not said again.
    s.onTap(hit(5, 5));
    s.onTap(hit(5, 5));
    s.onHover(null);
    await new Promise((r) => setTimeout(r, 0));
    expect(status()).toBe("");
  });

  it("is said again when the next turn begins in a zone, over a resting pointer until it goes to another hex", async () => {
    const f = field({ x: 2, y: 5 }, [{ x: 7, y: 5 }]);
    const { s } = await play(f, () => {
      // Whatever was sent: the stack ends up beside the enemy and it is its turn again.
      Object.assign(f.me, { x: 6, y: 5 });
      return [{ type: "turnStarted", unitId: f.me.id }];
    });
    expect(status()).toBe("");
    s.onHover(hit(5, 5));
    s.onClick(hit(5, 5), 0);
    await new Promise((r) => setTimeout(r, 20));
    expect(status()).toBe(t.battle.zone.startsInside);
    s.onHover(hit(5, 5));
    expect(status()).toBe(t.battle.zone.startsInside);
    s.onHover(hit(5, 4));
    expect(status()).not.toBe(t.battle.zone.startsInside);
    s.onHover(hit(5, 5));
    expect(status()).toBe(t.battle.moveHere);
  });

  it("a stack that cannot move is not told that it can", () => {
    const f = field({ x: 6, y: 5 }, [{ x: 7, y: 5 }]);
    expect(turnZones(f.b, f.me, []).startsIn).toEqual([]);
    expect(turnZones(f.b, f.me, [{ x: 5, y: 5 }]).startsIn).toEqual([f.foes[0]]);
  });
});

describe("the card of an enemy", () => {
  it("right click and long press open it and draw where it can get; the next touch puts that away", async () => {
    const f = field({ x: 0, y: 5 }, [{ x: 12, y: 5 }]);
    const { s, last } = await play(f);
    const reach = threatOf(f.state, f.b, 0 as Side, f.foes[0].id);
    expect(reach.length).toBeGreaterThan(20);
    s.onClick(hit(12, 5), 2);
    expect(useBattleUI.getState().card).toEqual({ kind: "unit", unitId: f.foes[0].id });
    expect(last("showThreat")).toEqual([reach]);
    battleUI.closeCard();
    expect(last("showThreat"), "it stays after the card is closed").toEqual([reach]);
    s.onTap(hit(1, 5));
    expect(last("showThreat")).toEqual([[]]);
    s.onLongPress(hit(12, 5));
    expect(last("showThreat")).toEqual([reach]);
    battleUI.openUnit(f.me.id);
    expect(last("showThreat"), "an own stack's card draws nothing").toEqual([[]]);
  });
});

describe("«Скорость» and «Ход»", () => {
  const NOTE = "Скорость решает, кто ходит раньше; сколько клеток отряд пройдёт, говорит «Ход».";
  it("both in the battle card, with every bonus, the hire and upgrade tables, the army and creature cards", () => {
    const f = field({ x: 0, y: 5 }, [{ x: 12, y: 5 }]);
    f.me.effects = [{ type: "speed", value: 5, mode: "add", source: { kind: "spell", id: "haste" }, duration: { kind: "rounds", rounds: 2 } }];
    const card = unitCardModel(f.state, f.b, f.me);
    const value = (label: string) => card.stats.find((r) => r.label === label)?.value;
    // Speed 9 is five steps, 14 is seven (the last entry of the table).
    expect([value("Скорость"), value("Ход")]).toEqual([t.battle.card.stat(14, 9), t.battle.card.stat(7, 5)]);
    expect(card.speedNote).toBe(NOTE);
    expect(statLines("tWalker", "tWalker", ["tWalker"]).filter((r) => r.key === "speed" || r.key === "steps").map((r) => [r.label, r.value])).toEqual([["Скорость", "9"], ["Ход", "5"]]);
    expect(creatureCard("tWalker").rows).toEqual(expect.arrayContaining([{ label: "Скорость", value: "9" }, { label: "Ход", value: "5" }]));
    expect(creatureCard("tWalker").note).toBe(NOTE);
    expect(armyStackDialog({ creature: "tWalker", count: 3, exp: 0 }).text).toContain(`Скорость: 9   Ход: 5\n`);
  });

  it("whatever changes speed says that it is the order of turns, not the length of a move", () => {
    const changes = (list: readonly { type?: string }[] | undefined) => (list ?? []).some((x) => x.type === "speed");
    const texts: string[] = [];
    for (const [id, a] of Object.entries(ARTIFACTS)) if (changes(a.bonuses)) texts.push((ru.artifacts as Record<string, { description: string }>)[id].description);
    for (const [id, spell] of Object.entries(SPELLS)) if (JSON.stringify(spell).includes('"type":"speed"')) texts.push((ru.spells as Record<string, { description: string }>)[id].description);
    for (const kind of new Set(Object.values(HEROES).map((h) => h.specialty.kind))) {
      if (kind === "creature") texts.push(ru.specialties.creature("Х"));
      if (kind === "speed") texts.push(ru.specialties.speed(1));
    }
    expect(texts.length).toBeGreaterThanOrEqual(6);
    for (const text of texts) expect(text).toContain(NOTE);
    expect(Object.values(RANK_TITLES).some((r) => changes(r.bonuses))).toBe(true);
    expect(ru.ranks.bonuses.speed!(1)).toMatch(/очередь.*«Ход»/);
  });
});
