// Battle setup: deploys the hero's army and the neutral stack on the field.
import { tileAt, type BattleState, type GameState, type Side } from "../core";
import { CREATURES } from "../content";
import { total, unitBonuses } from "../bonus";
import { BATTLE_HEIGHT, BATTLE_WIDTH, MAX_NEUTRAL_STACKS, NEUTRAL_SPLIT } from "../config";
import { hexIndex } from "./hex";
import { nextTurn, random, startRound } from "./rules";

/** Rows for n stacks spread over the field height. */
function deployRows(n: number, height: number): number[] {
  return Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * height) / n - 0.5));
}

/** Splits a neutral stack into several battle stacks. */
export function splitStack(count: number): number[] {
  const n = Math.max(1, Math.min(MAX_NEUTRAL_STACKS, Math.ceil(count / NEUTRAL_SPLIT), count));
  const base = Math.floor(count / n);
  return Array.from({ length: n }, (_, i) => base + (i < count % n ? 1 : 0));
}

export function createBattle(state: GameState, heroId: number, monsterId: number): BattleState {
  const hero = state.heroes.find((h) => h.id === heroId);
  const monster = state.objects.find((o) => o.id === monsterId);
  if (!hero || !monster || monster.kind !== "monster") throw new Error("Invalid battle");

  const b: BattleState = {
    heroId,
    monsterId,
    terrain: tileAt(state.map, hero.x, hero.y).terrain,
    width: BATTLE_WIDTH,
    height: BATTLE_HEIGHT,
    units: [],
    obstacles: [],
    round: 0,
    queue: [],
    waitQueue: [],
    activeId: -1,
    rngState: (Math.imul(state.seed, 2654435761) ^ Math.imul(state.day + 1, 40503) ^ Math.imul(monsterId, 97)) >>> 0,
    winner: null,
  };

  const addUnit = (side: Side, creature: string, count: number, x: number, y: number, slot: number) => {
    b.units.push({
      id: b.units.length + 1,
      side,
      creature,
      count,
      initialCount: count,
      hp: 0, // set below, once the unit's bonuses can be collected
      x,
      y,
      shots: CREATURES[creature].shots,
      retaliations: 1,
      defending: false,
      waited: false,
      slot,
      effects: [],
    });
  };

  const army = hero.army.map((s, slot) => ({ ...s, slot })).filter((s) => s.count > 0 && CREATURES[s.creature]);
  deployRows(army.length, b.height).forEach((y, i) => addUnit(0, army[i].creature, army[i].count, 0, y, army[i].slot));
  const parts = splitStack(monster.count);
  deployRows(parts.length, b.height).forEach((y, i) => addUnit(1, monster.creature, parts[i], b.width - 1, y, -1));
  // The top creature of every stack starts with full hit points.
  for (const u of b.units) u.hp = total(unitBonuses(state, b, u.id), "hp");

  // A few obstacles in the middle of the field.
  const taken = new Set(b.units.map((u) => hexIndex(b, u.x, u.y)));
  const wanted = 3 + Math.floor(random(b) * 4);
  for (let tries = 0; b.obstacles.length < wanted && tries < 100; tries++) {
    const x = 3 + Math.floor(random(b) * (b.width - 6));
    const y = Math.floor(random(b) * b.height);
    const i = hexIndex(b, x, y);
    if (!taken.has(i)) {
      taken.add(i);
      b.obstacles.push(i);
    }
  }

  startRound(state, b, []);
  nextTurn(state, b, []);
  return b;
}
