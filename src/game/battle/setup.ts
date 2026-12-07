// Battle setup: deploys the hero's army and the neutral stack on the field.
import { tileAt, type BattleState, type GameState, type Side } from "../core";
import { CREATURES, abilityParam } from "../content";
import { total, unitBonuses } from "../bonus";
import { BATTLE_HEIGHT, BATTLE_WIDTH, MAX_NEUTRAL_STACKS, NEUTRAL_SPLIT } from "../config";
import { hexIndex, occupiedHexes } from "./hex";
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

/** Casts per battle of a spellcaster creature (its `casts` parameter; "unlimited" as the largest safe integer), 0 for others. */
export function castsOf(creature: string): number {
  const def = CREATURES[creature];
  const casts = def ? abilityParam(def, "spellcaster", "casts") : undefined;
  if (typeof casts === "number") return casts;
  return casts === "unlimited" ? Number.MAX_SAFE_INTEGER : 0;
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

  // Each side deploys in its edge column; a two-hex unit puts its head one
  // column inward so that its tail stands on the edge (docs/mechanics/two-hex-creatures.md#formula).
  const addUnit = (side: Side, creature: string, count: number, y: number, slot: number) => {
    const def = CREATURES[creature];
    const edge = side === 0 ? 0 : b.width - 1;
    b.units.push({
      id: b.units.length + 1,
      side,
      creature,
      count,
      initialCount: count,
      hp: 0, // set below, once the unit's bonuses can be collected
      x: def.size === 2 ? edge + (side === 0 ? 1 : -1) : edge,
      y,
      size: def.size,
      facing: side === 0 ? 1 : 0,
      shots: def.shots,
      retaliationsLeft: 1,
      castsLeft: castsOf(creature),
      machine: null,
      summoned: false,
      goodMoraleUsed: false,
      defending: false,
      waited: false,
      slot,
      effects: [],
    });
  };

  const army = hero.army.map((s, slot) => ({ ...s, slot })).filter((s) => s.count > 0 && CREATURES[s.creature]);
  deployRows(army.length, b.height).forEach((y, i) => addUnit(0, army[i].creature, army[i].count, y, army[i].slot));
  const parts = splitStack(monster.count);
  deployRows(parts.length, b.height).forEach((y, i) => addUnit(1, monster.creature, parts[i], y, -1));
  // The top creature of every stack starts with full hit points.
  for (const u of b.units) u.hp = total(unitBonuses(state, b, u.id), "hp");

  // A few obstacles in the middle of the field.
  const taken = new Set(b.units.flatMap((u) => occupiedHexes(u).map((h) => hexIndex(b, h.x, h.y))));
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
