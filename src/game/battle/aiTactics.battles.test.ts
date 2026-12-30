// Whole small battles with every pair of tactics, drawn from a seed: all come to an end, and no stack goes to and fro.
// Oracle: docs/mechanics/battle-ai.md#tactics-of-auto-battle.
import { afterAll, describe, expect, it } from "vitest";
import { actingSide, applyAction, chooseAction, isLegal } from ".";
import { CREATURES, type CreatureDef } from "../content";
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

describe("every battle ends and no stack goes to and fro", () => {
  it.each(PAIRS)("%s against %s", (...tactics) => {
    const counts = { turns: 0, longest: 0 };
    const swings: string[] = [];
    for (const seed of SEEDS) {
      const { state, b } = drawn(seed);
      const trail = new Map<number, string[]>();
      const stood = new Map<number, string[]>();
      for (let n = 0; b.winner === null; n++) {
        if (n > 5000) expect.fail(`seed ${seed}: no end in ${n} actions, round ${b.round}`);
        const unit = b.units.find((u) => u.id === b.activeId)!;
        const action = chooseAction(state, b, tactics[actingSide(b)]);
        if (!isLegal(state, b, action)) expect.fail(`seed ${seed}: ${JSON.stringify(action)} is not legal`);
        const way = trail.get(unit.id) ?? trail.set(unit.id, [`${unit.x},${unit.y}`]).get(unit.id)!;
        // How the enemies stood at each of its moves.
        const seen = stood.get(unit.id) ?? stood.set(unit.id, []).get(unit.id)!;
        if (action.type === "move") {
          way.push(`${action.to.x},${action.to.y}`);
          seen.push(b.units.filter((u) => u.side !== unit.side && u.count > 0).map((u) => `${u.id}:${u.x},${u.y}`).join(" "));
        } else if (action.type !== "wait") way.length = seen.length = 0;
        counts.turns++;
        const [d, c, p, q] = way.slice(-4);
        // Out, back and out again to the same two hexes, nobody struck in between, though no enemy has moved; or three times
        // over whatever the enemies do. A step of the play without a tactic is not the tactic's: a shooter steps back from
        // whoever stands beside it.
        const again = way.length >= 4 && d === p && c === q && (seen.at(-1) === seen.at(-3) || (way.length >= 6 && new Set(way.slice(-6)).size === 2));
        const swing = action.type === "move" && again && JSON.stringify(action) !== JSON.stringify(chooseAction(state, b, "rush"));
        applyAction(state, b, action);
        if (way.length === 0) way.push(`${unit.x},${unit.y}`);
        if (swing) swings.push(`seed ${seed}, round ${b.round}: ${unit.creature} ${unit.id} of side ${unit.side} ${way.slice(-6).join(" ")}`);
      }
      counts.longest = Math.max(counts.longest, b.round);
    }
    expect(counts.turns).toBeGreaterThan(SEEDS.length * 10);
    expect(counts.longest).toBeLessThan(MAX_BATTLE_ROUNDS);
    expect(swings).toEqual([]);
  }, 240_000);
});
