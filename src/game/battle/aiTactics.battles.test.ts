// Whole small battles with every pair of tactics, drawn from a seed: all come to an end, and no stack goes to and fro;
// also at the walls of a town, after the stacks were led about by hand, and with tactics chosen anew in mid-battle.
// Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { afterAll, describe, expect, it } from "vitest";
import { actingSide, applyAction, buildSiege, chooseAction, chooseTurn, isLegal, reachable, type BattleAction, type GuardWatch } from ".";
import { CREATURES, SIEGE_LAYOUTS, type CreatureDef } from "../content";
import { BATTLE_TACTICS, createRng, type BattleState, type BattleTactic, type GameState, type Side } from "../core";
import { MAX_BATTLE_ROUNDS } from "../config";
import { battleOf, flatWorld } from "../testing";

const table = CREATURES as Record<string, CreatureDef>;
const KINDS: Record<string, Partial<CreatureDef>> = {
  bArcher: { shots: 12, abilities: [{ id: "shooter" }], hp: 40, aiValue: 120 },
  bSlow: { speed: 3, hp: 120, aiValue: 150 },
  bWalker: { speed: 5 },
  bFast: { speed: 9, hp: 60 },
  bFlyer: { speed: 9, hp: 60, abilities: [{ id: "flying" }] },
  bWide: { speed: 7, size: 2, hp: 150, aiValue: 180 },
};
for (const [id, stats] of Object.entries(KINDS)) table[id] = { ...CREATURES.militia, faction: "neutral", attack: 5, defense: 5, minDamage: 8, maxDamage: 12, hp: 80, speed: 5, shots: 0, size: 1, aiValue: 100, abilities: [], ...stats };
afterAll(() => {
  for (const id of Object.keys(KINDS)) delete table[id];
});

/** Two armies of two to five stacks at their edges; the shooters among them drawn like the rest, obstacles between. */
function drawn(seed: number): { state: GameState; b: BattleState } {
  const rng = createRng(seed);
  const int = (from: number, to: number) => from + Math.floor(rng() * (to - from + 1));
  const ids = Object.keys(KINDS);
  const army = (side: Side) => {
    const rows = Array.from({ length: 11 }, (_, y) => y).sort(() => rng() - 0.5);
    return Array.from({ length: int(2, 5) }, (_, k) => ({ side, creature: k === 0 && int(1, 4) > 1 ? "bArcher" : ids[int(0, ids.length - 1)], count: int(3, 20), x: side === 0 ? 1 : 13, y: rows[k] }));
  };
  const obstacles = [...new Set(Array.from({ length: int(0, 8) }, () => int(0, 10) * 15 + int(4, 10)))];
  const state = flatWorld(8, 8);
  const b = battleOf([...army(0), ...army(1)], { rngState: seed, obstacles });
  b.terrain = "sand";
  state.battle = b;
  return { state, b };
}

const PAIRS = BATTLE_TACTICS.flatMap((p) => BATTLE_TACTICS.map((q): [BattleTactic, BattleTactic] => [p, q]));
/** The first ones, and those in which a slow stack was called to and fro or stacks changed places without end while the rules were made. */
const SEEDS = [...Array.from({ length: 20 }, (_, i) => i + 1), 54, 79, 104, 153, 228, 247, 284];

/** What happens to a drawn battle besides: a siege, rounds in which both sides are led by hand, and the rounds in which each side chooses a tactic anew. */
interface Events {
  siege?: boolean;
  byHand?: number;
  anew?: Partial<Record<Side, { round: number; tactic: BattleTactic }>>;
}

/** Plays a drawn battle; what went wrong in it, if anything did. */
function fight(seed: number, pair: readonly BattleTactic[], events: Events = {}): { turns: number; rounds: number; swings: string[] } {
  const { state, b } = drawn(seed);
  if (events.siege) {
    const layout = Object.values(SIEGE_LAYOUTS)[0];
    b.siege = buildSiege(layout, ((seed % 3) + 1) as 1 | 2 | 3);
    b.obstacles = [...layout.fixed!];
  }
  const rng = createRng(seed + 1000);
  const tactics = [...pair];
  const watches: (GuardWatch | null)[] = [null, null];
  const swings: string[] = [];
  const trail = new Map<number, string[]>();
  const stood = new Map<number, string[]>();
  let turns = 0;
  for (; b.winner === null; turns++) {
    if (turns > 5000) expect.fail(`seed ${seed}: no end in ${turns} actions, round ${b.round}`);
    const unit = b.units.find((u) => u.id === b.activeId)!;
    const side = actingSide(b);
    const anew = events.anew?.[side];
    if (anew && b.round >= anew.round) {
      delete events.anew![side];
      tactics[side] = anew.tactic;
      watches[side] = null;
      trail.clear();
      stood.clear();
    }
    const byHand = b.round <= (events.byHand ?? 0);
    let action: BattleAction;
    if (byHand) {
      // Somewhere ahead, as a player would lead it.
      const ahead = [...reachable(state, b, unit).keys()].map((i) => ({ x: i % b.width, y: Math.floor(i / b.width) })).filter((to) => isLegal(state, b, { type: "move", to }));
      ahead.sort((p, q) => (side === 0 ? q.x - p.x : p.x - q.x) || p.y - q.y);
      action = ahead.length > 0 ? { type: "move", to: ahead[Math.floor(rng() * Math.min(6, ahead.length))] } : { type: "defend" };
    } else {
      const turn = chooseTurn(state, b, tactics[side], watches[side]);
      watches[side] = turn.watch;
      action = turn.action;
    }
    if (!isLegal(state, b, action)) expect.fail(`seed ${seed}: ${JSON.stringify(action)} is not legal`);
    const way = trail.get(unit.id) ?? trail.set(unit.id, [`${unit.x},${unit.y}`]).get(unit.id)!;
    // How the enemies stood at each of its moves.
    const seen = stood.get(unit.id) ?? stood.set(unit.id, []).get(unit.id)!;
    if (action.type === "move" && !byHand) {
      way.push(`${action.to.x},${action.to.y}`);
      seen.push(b.units.filter((u) => u.side !== unit.side && u.count > 0).map((u) => `${u.id}:${u.x},${u.y}`).join(" "));
    } else if (action.type !== "wait") way.length = seen.length = 0;
    const [d, c, p, q] = way.slice(-4);
    // Out, back and out again to the same two hexes, nobody struck in between, though no enemy has moved; or three times
    // over whatever the enemies do. A step of the play without a tactic is not the tactic's: a shooter steps back from
    // whoever stands beside it.
    const again = way.length >= 4 && d === p && c === q && (seen.at(-1) === seen.at(-3) || (way.length >= 6 && new Set(way.slice(-6)).size === 2));
    const swing = action.type === "move" && !byHand && again && JSON.stringify(action) !== JSON.stringify(chooseAction(state, b, "rush"));
    applyAction(state, b, action);
    if (way.length === 0) way.push(`${unit.x},${unit.y}`);
    if (swing) swings.push(`seed ${seed}, round ${b.round}: ${unit.creature} ${unit.id} of side ${unit.side} ${way.slice(-6).join(" ")}`);
  }
  return { turns, rounds: b.round, swings };
}

/** Plays the battles of the seeds and expects of them what the name of the suite says. */
function allEnd(seeds: number[], pair: BattleTactic[], events: (seed: number) => Events = () => ({})): void {
  const fights = seeds.map((seed) => fight(seed, pair, events(seed)));
  expect(fights.reduce((n, f) => n + f.turns, 0)).toBeGreaterThan(seeds.length * 10);
  expect(Math.max(...fights.map((f) => f.rounds))).toBeLessThan(MAX_BATTLE_ROUNDS);
  expect(fights.flatMap((f) => f.swings)).toEqual([]);
}

describe("every battle ends and no stack goes to and fro", () => {
  it.each(PAIRS)("%s against %s", (...pair) => allEnd(SEEDS, pair), 240_000);
});

const FEW = Array.from({ length: 8 }, (_, i) => i + 1);

describe("so does every siege", () => {
  it.each(PAIRS)("%s against %s", (...pair) => allEnd(FEW, pair, () => ({ siege: true })), 240_000);
});

describe("so does every battle whose stacks were led out by hand first", () => {
  it.each(PAIRS)("%s against %s", (...pair) => allEnd(FEW, pair, (seed) => ({ siege: seed % 4 === 0, byHand: 1 + (seed % 3) })), 240_000);
});

describe("so does every battle in which both sides choose a tactic anew", () => {
  it.each(PAIRS)("%s, then %s", (first, then) =>
    allEnd(FEW, [first, then], (seed) => ({ siege: seed % 4 === 0, byHand: seed % 2, anew: { 0: { round: 2 + (seed % 5), tactic: then }, 1: { round: 3 + (seed % 4), tactic: first } } })), 240_000);
});
