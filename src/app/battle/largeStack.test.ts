// A large stack struck from in front and from behind: what is foretold (the window of the forecast, the damage range)
// against the damage dealt, on relief under its head, its tail and both; whole battles of the computer player against
// itself with every melee blow held against the range foretold for it; the card of a large stack.
// Oracle: docs/mechanics/battle-relief.md. Expected numbers are literals: a strike of the test creature deals 200 on
// plain ground and 180 at a stack on a hill.
import { afterEach, describe, expect, it } from "vitest";
import {
  BATTLE_RELIEF_KINDS,
  CREATURES,
  applyAction,
  battleSetup,
  chooseAction,
  createBattle,
  createRng,
  damageRange,
  occupiedHexes,
  reliefAt,
  total,
  unitBonuses,
  type BattleEvent,
  type BattleState,
  type BattleUnit,
  type CreatureDef,
  type GameState,
  type Hex,
  type TerrainId,
} from "../../game";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testWorld";
import { forecastLines, strikeForecast } from "./forecast";
import { unitCardModel } from "./unitInfo";

const table = CREATURES as Record<string, CreatureDef>;
const originals = { ...table };
afterEach(() => {
  for (const id of Object.keys(table)) delete table[id];
  Object.assign(table, originals);
});

type Strike = Extract<BattleEvent, { type: "strike" }>;
const isStrike = (e: BattleEvent): e is Strike => e.type === "strike";
const on = (kind: string, ...hexes: Hex[]): BattleState["relief"] => hexes.map(({ x, y }) => ({ x, y, kind }));

/** A battle of two heroes without skills, items or war machines on a ground: these armies, nothing else. */
function meeting(armies: [Army, Army], terrain: TerrainId, seed = 1): { state: GameState; b: BattleState } {
  const { state } = captivityWorld();
  state.seed = seed;
  const heroes = [ORDER_HEROES[0], FOREST_HEROES[0]].map((defId, owner) => placeHero(state, { defId, owner, x: 10 + owner, y: 10, army: armies[owner] }));
  for (const hero of heroes) Object.assign(hero, { skills: [], primary: { attack: 0, defense: 0, power: 0, knowledge: 0 } });
  state.map.tiles[10 * state.map.width + 10].terrain = terrain;
  const b = createBattle(state, battleSetup(state, heroes[0].id, { kind: "hero", id: heroes[1].id }));
  b.units = b.units.filter((u) => u.machine === null);
  for (const side of b.sides) side.bonuses = [];
  return { state, b };
}
type Army = { creature: string; count: number }[];

// ---------------------------------------------------------------------------
// One strike

const HEAD = { x: 9, y: 5 };
const TAIL = { x: 10, y: 5 };
/** Of a stack that looks left: the hexes beside its head and beside its tail. */
const FRONT = { x: 8, y: 5 };
const BEHIND = { x: 11, y: 5 };

/** Ten small stacks' creatures strike a large stack with its head on HEAD and its tail on TAIL from the hex `from`. */
function duel(from: Hex, relief: BattleState["relief"], start: Hex = from) {
  const plain = { ...CREATURES.militia, faction: "neutral" as const, attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100_000, speed: 5, shots: 0, abilities: [] };
  table.tSmall = { ...plain, size: 1 };
  table.tLarge = { ...plain, size: 2 };
  const { state, b } = meeting([[{ creature: "tSmall", count: 10 }], [{ creature: "tLarge", count: 10 }]], "sand");
  const [me, foe] = [b.units.find((u) => u.side === 0)!, b.units.find((u) => u.side === 1)!];
  Object.assign(b, { obstacles: [], relief, phase: "fight", activeId: me.id, queue: [foe.id], waitQueue: [] });
  Object.assign(me, start);
  Object.assign(foe, { ...HEAD, facing: 0 });
  expect(occupiedHexes(foe)).toEqual([HEAD, TAIL]);
  const forecast = strikeForecast(state, b, me, { type: "melee", targetId: foe.id, place: { from } })!;
  const events = applyAction(state, b, { type: "attack", targetId: foe.id, from });
  const [blow, answer] = events.filter(isStrike);
  return { range: forecast.damage, lines: forecastLines(forecast), dealt: blow.damage, answer: answer.damage, foe };
}

const HILL_LINE = "цель на холме −10%";

describe("a strike at a large stack", () => {
  it("a large stack struck from behind is foretold with the relief its head stands on when the blow falls", () => {
    // It turns: the hex of its tail becomes the hex of its head.
    const tail = duel(BEHIND, on("hill", TAIL));
    expect({ x: tail.foe.x, y: tail.foe.y, facing: tail.foe.facing }).toEqual({ ...TAIL, facing: 1 });
    expect([tail.range, tail.dealt]).toEqual([[180, 180], 180]);
    const head = duel(BEHIND, on("hill", HEAD));
    expect([head.range, head.dealt]).toEqual([[200, 200], 200]);
    // The same after a walk of the attacker to the hex it strikes from.
    const walked = duel(BEHIND, on("hill", TAIL), { x: 13, y: 5 });
    expect([walked.range, walked.dealt]).toEqual([[180, 180], 180]);
    // Above and below the tail are behind it too.
    for (const y of [4, 6]) expect(duel({ x: 11, y }, on("hill", TAIL)).range).toEqual([180, 180]);
  });

  it("the forecast names the hill exactly when the strike applies it", () => {
    const cases: [string, Hex, BattleState["relief"], number][] = [
      ["in front, plain", FRONT, [], 200],
      ["in front, under the head", FRONT, on("hill", HEAD), 180],
      ["in front, under the tail", FRONT, on("hill", TAIL), 200],
      ["in front, under both", FRONT, on("hill", HEAD, TAIL), 180],
      ["behind, plain", BEHIND, [], 200],
      ["behind, under the head", BEHIND, on("hill", HEAD), 200],
      ["behind, under the tail", BEHIND, on("hill", TAIL), 180],
      ["behind, under both", BEHIND, on("hill", HEAD, TAIL), 180],
      ["behind, two kinds", BEHIND, [...on("forest", TAIL), ...on("hill", HEAD)], 200],
    ];
    const seen = cases.map(([name, from, relief]) => {
      const { lines, range, dealt } = duel(from, relief);
      return [name, lines, range, dealt];
    });
    expect(seen).toEqual(cases.map(([name, , , damage]) => [name, damage === 180 ? [HILL_LINE] : [], [damage, damage], damage]));
  });
});

// ---------------------------------------------------------------------------
// Whole battles

/** What a battle told: every melee blow outside its range, and how often a case came up. */
interface Tally {
  blows: number;
  outside: string[];
  /** Main blows at a large stack that turned, with a hill counted on another hex than before the turn. */
  turned: number;
  lucky: number;
  answers: number;
  extras: number;
  /** Blows after something this test does not follow; they are not compared. */
  unknown: number;
}

/**
 * Plays the battle out and foretells every melee blow just before it: on a copy of the field in which nobody has
 * walked or turned, only the losses of the blows before are entered. Luck is told by its event and taken into the
 * range; a spell of a creature's blow is entered with its effect.
 */
function follow(state: GameState, b: BattleState, name: string, tally: Tally): void {
  for (let guard = 0; b.winner === null && guard < 5000; guard++) {
    const action = chooseAction(state, b);
    if (action.type !== "attack") {
      applyAction(state, b, action);
      continue;
    }
    const field = structuredClone(b);
    const unit = (id: number): BattleUnit => field.units.find((u) => u.id === id)!;
    const [me, foe] = [unit(b.activeId), unit(action.targetId)];
    // The forecast of a double strike adds both blows (src/game/battle/strikes.test.ts); here its first one is followed alone.
    const twice = CREATURES[me.creature]?.abilities.some((a) => a.id === "doubleStrike");
    const told = twice ? damageRange(state, field, me, foe, false, false, { from: action.from }) : strikeForecast(state, field, me, { type: "melee", targetId: foe.id, place: { from: action.from! } })!.damage;
    const hillBefore = reliefAt(field, foe) === "hill";
    let [first, lucky, known] = [true, false, true];
    for (const e of applyAction(state, b, action)) {
      if (e.type === "turnStarted" || e.type === "roundStarted" || e.type === "moraleTriggered") break;
      if (e.type === "luckTriggered") lucky = true;
      else if (e.type === "effectApplied") unit(e.unitId).effects = structuredClone(b.units.find((u) => u.id === e.unitId)!.effects);
      else if (e.type === "unitHealed") known = false;
      else if (e.type === "abilityTriggered" && e.ability !== "spellOnHit") known = false;
      if (!isStrike(e)) continue;
      const target = unit(e.targetId);
      const extra = !e.retaliation && e.targetId !== foe.id;
      const range = e.retaliation
        ? damageRange(state, field, foe, { ...me, ...action.from }, false, lucky, { retaliation: true })
        : first && !lucky
          ? told
          : damageRange(state, field, me, target, false, lucky, { from: action.from, secondary: extra });
      tally.blows++;
      if (lucky) tally.lucky++;
      if (e.retaliation) tally.answers++;
      if (extra) tally.extras++;
      if (first) {
        const now = b.units.find((u) => u.id === foe.id)!;
        if (now.facing !== foe.facing && foe.size === 2 && hillBefore !== (reliefAt(b, now) === "hill")) tally.turned++;
      }
      if (!known) tally.unknown++;
      else if (e.damage < range[0] || e.damage > range[1]) tally.outside.push(`${name} round ${field.round}: ${me.creature} at ${foe.creature}${e.retaliation ? ", the answer" : extra ? ", an extra target" : ""}: told ${range.join("–")}, dealt ${e.damage}`);
      // The losses of this blow.
      const hp = total(unitBonuses(state, field, target.id), "hp");
      const left = Math.max(0, (target.count - 1) * hp + target.hp - e.damage);
      target.count = Math.ceil(left / hp);
      target.hp = target.count > 0 ? left - (target.count - 1) * hp : 0;
      first = false;
      lucky = false;
    }
  }
  expect(b.winner, name).not.toBeNull();
}

describe("whole battles", () => {
  it("in whole battles every melee blow lies inside the range foretold for it", { timeout: 120_000 }, () => {
    const large = Object.keys(CREATURES).filter((id) => CREATURES[id].size === 2);
    const small = Object.keys(CREATURES).filter((id) => CREATURES[id].size === 1 && CREATURES[id].shots === 0);
    const tally: Tally = { blows: 0, outside: [], turned: 0, lucky: 0, answers: 0, extras: 0, unknown: 0 };
    const grounds = (Object.keys(BATTLE_RELIEF_KINDS) as TerrainId[]).filter((t) => t !== "water");
    // Once with the creatures as they are and once with one number for their damage: there a blow is told exactly.
    for (const exact of [false, true]) {
      if (exact) for (const id of Object.keys(originals)) table[id] = { ...originals[id], minDamage: originals[id].maxDamage };
      for (const ground of grounds)
        for (let seed = 1; seed <= 6; seed++) {
          const rng = createRng(seed * 31 + grounds.indexOf(ground));
          const pick = (from: string[]) => from[Math.floor(rng() * from.length)];
          const army = (): Army => [pick(large), pick(large), pick(large), pick(small), pick(small)].map((creature) => ({ creature, count: Math.max(1, Math.round(9000 / CREATURES[creature].aiValue)) }));
          const { state, b } = meeting([army(), army()], ground, seed);
          follow(state, b, `${ground} ${seed}${exact ? " exact" : ""}`, tally);
        }
    }
    expect(tally.outside).toEqual([]);
    // The battles hold what they are played for.
    expect(tally.blows).toBeGreaterThan(3000);
    for (const n of [tally.turned, tally.answers, tally.extras]) expect(n).toBeGreaterThan(10);
  });
});

// ---------------------------------------------------------------------------
// The card

describe("the card", () => {
  it("the card of a large stack names the relief under its head only", () => {
    const { state, b } = meeting([[{ creature: "waterSpirit", count: 10 }], [{ creature: "waterSpirit", count: 10 }]], "sand");
    const foe = b.units.find((u) => u.side === 1)!;
    Object.assign(foe, { ...HEAD, facing: 0 });
    const lines = (relief: BattleState["relief"]) => unitCardModel(state, Object.assign(b, { relief }), foe).relief;
    const FOREST_LINE = "Стоит в лесу: выстрелы по нему на 25% слабее";
    expect(lines(on("forest", HEAD))).toEqual([FOREST_LINE]);
    expect(lines(on("forest", TAIL))).toEqual([]);
    expect(lines([...on("forest", HEAD), ...on("hill", TAIL)])).toEqual([FOREST_LINE]);
    expect(lines(on("forest", HEAD, TAIL))).toEqual([FOREST_LINE]);
    // Turned around it stands with its head on the other hex.
    Object.assign(foe, { ...TAIL, facing: 1 });
    expect(lines(on("forest", TAIL))).toEqual([FOREST_LINE]);
    expect(lines(on("forest", HEAD))).toEqual([]);
  });
});
