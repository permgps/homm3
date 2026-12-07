// Battle setup: the two sides and their stacks on the field. adventure/battles.ts
// builds the whole BattleSetup (who attacks whom, a town's defenders); this
// file deploys it and never reads the town module (F-12).
import { tileAt, type ArmySlot, type BattleSideState, type BattleState, type BonusSpec, type GameState, type Side } from "../core";
import { CREATURES } from "../content";
import { total, unitBonuses } from "../bonus";
import { BATTLE_HEIGHT, BATTLE_WIDTH, MAX_NEUTRAL_STACKS, NEUTRAL_SPLIT, TACTICS_COLUMNS_BY_LEVEL } from "../config";
import type { BattleEvent } from "./events";
import { hexIndex, occupiedHexes } from "./hex";
import { castsOf, retaliationsOf } from "./abilities";
import { random } from "./rng";
import { nextTurn, startRound, tacticsSide } from "./rules";

/**
 * Everything a battle is built from. The attacker is a hero; the defender is a
 * wandering stack, an enemy hero, or a town: its owner from the town, `heroId`
 * the defending hero (its stacks come from the hero itself, never through
 * `army`), `army` the garrison stacks fighting beside it (a dense list in
 * garrison order: a garrison unit's slot indexes both), `fortLevel` 0–3 (read
 * by the siege, task 26) and `defenderBonuses` the town buildings' bonuses for
 * the defending side.
 */
export type BattleSetup = {
  attacker: { heroId: number };
  defender:
    | { kind: "monster"; monsterId: number }
    | { kind: "hero"; heroId: number }
    | {
        kind: "town";
        townId: number;
        heroId: number | null;
        army: ArmySlot[];
        fortLevel: 0 | 1 | 2 | 3;
        defenderBonuses: { building: string; bonus: BonusSpec }[];
      };
};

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

/** A side with nobody's flag yet: no hero, no stack, no town, nothing cast, no tactics, no bonus, no exit. */
function emptySide(): BattleSideState {
  return { owner: null, heroId: null, monsterId: null, townId: null, castThisRound: false, spellsCast: [], tacticsColumns: 0, bonuses: [], exit: null };
}

/** A side's Tactics level 0…3: its hero's skill level, 0 without a hero (docs/mechanics/battle-heroes.md#formula). */
function tacticsLevel(state: GameState, side: BattleSideState): number {
  if (side.heroId === null) return 0;
  const hero = state.heroes.find((h) => h.id === side.heroId);
  return hero?.skills.find((s) => s.id === "tactics")?.level ?? 0;
}

/** One stack to deploy: what it is, how many, where it came from. */
type Deploy = { creature: string; count: number; slot: number; ownerHeroId: number | null };

/** A hero's army as stacks to deploy (slot = army index, owner = the hero); empty stacks and unknown creatures are skipped. */
function heroStacks(army: ArmySlot[], heroId: number): Deploy[] {
  return army
    .map((s, slot) => ({ creature: s.creature, count: s.count, slot, ownerHeroId: heroId }))
    .filter((s) => s.count > 0 && CREATURES[s.creature] !== undefined);
}

/**
 * Builds the battle a setup describes; pure (the state is read, never changed).
 * Side 0 is the attacking hero (its owner, its army); side 1 by the defender's
 * kind — a wandering stack (no owner, split into parts), a hero (its owner and
 * army) or a town (the town's owner, the garrison stacks, then the defending
 * hero's army; the buildings' bonuses in sides[1].bonuses for the whole
 * battle). Each side's tacticsColumns comes from the difference of the two
 * Tactics levels (TACTICS_COLUMNS_BY_LEVEL); when a side has them the battle
 * opens in the tactics phase and round 1 starts only at endTactics, otherwise
 * round 1 starts now. Throws for a setup naming what does not exist.
 * docs/mechanics/battle-heroes.md#what-we-adopt
 */
export function createBattle(state: GameState, setup: BattleSetup): BattleState {
  const hero = state.heroes.find((h) => h.id === setup.attacker.heroId);
  if (!hero) throw new Error("Invalid battle: no attacking hero");
  const d = setup.defender;

  const attacker: BattleSideState = { ...emptySide(), owner: hero.owner, heroId: hero.id };
  const defender = emptySide();
  const left = heroStacks(hero.army, hero.id);
  let right: Deploy[];
  let salt: number;
  if (d.kind === "monster") {
    const monster = state.objects.find((o) => o.id === d.monsterId);
    if (monster?.kind !== "monster") throw new Error("Invalid battle: no wandering stack");
    defender.monsterId = monster.id;
    right = splitStack(monster.count).map((count) => ({ creature: monster.creature, count, slot: -1, ownerHeroId: null }));
    salt = monster.id;
  } else if (d.kind === "hero") {
    const foe = state.heroes.find((h) => h.id === d.heroId);
    if (!foe) throw new Error("Invalid battle: no defending hero");
    defender.owner = foe.owner;
    defender.heroId = foe.id;
    right = heroStacks(foe.army, foe.id);
    salt = foe.id;
  } else {
    const town = state.objects.find((o) => o.id === d.townId);
    if (town?.kind !== "town") throw new Error("Invalid battle: no town");
    defender.owner = town.owner;
    defender.townId = town.id;
    const foe = d.heroId === null ? undefined : state.heroes.find((h) => h.id === d.heroId);
    if (d.heroId !== null && !foe) throw new Error("Invalid battle: no defending hero");
    defender.heroId = foe?.id ?? null;
    const garrison: Deploy[] = d.army
      .map((s, slot) => ({ creature: s.creature, count: s.count, slot, ownerHeroId: null }))
      .filter((s) => s.count > 0 && CREATURES[s.creature] !== undefined);
    right = [...garrison, ...(foe ? heroStacks(foe.army, foe.id) : [])];
    defender.bonuses = d.defenderBonuses.map(({ building, bonus }) => ({
      ...bonus,
      source: { kind: "building", id: building },
      duration: { kind: "untilEndOfBattle" },
    }));
    salt = town.id;
  }

  const b: BattleState = {
    sides: [attacker, defender],
    phase: "fight",
    terrain: tileAt(state.map, hero.x, hero.y).terrain,
    width: BATTLE_WIDTH,
    height: BATTLE_HEIGHT,
    units: [],
    obstacles: [],
    round: 0,
    queue: [],
    waitQueue: [],
    activeId: -1,
    rngState: (Math.imul(state.seed, 2654435761) ^ Math.imul(state.day + 1, 40503) ^ Math.imul(salt, 97)) >>> 0,
    winner: null,
    spellObstacles: [],
  };

  // Each side deploys in its edge column; a two-hex unit puts its head one
  // column inward so that its tail stands on the edge (docs/mechanics/two-hex-creatures.md#formula).
  // More stacks than rows (a town's garrison beside its hero) fill a second line two columns inward.
  const deploy = (side: Side, stacks: Deploy[]) => {
    const lines = stacks.length > b.height ? [stacks.slice(0, Math.ceil(stacks.length / 2)), stacks.slice(Math.ceil(stacks.length / 2))] : [stacks];
    lines.forEach((line, depth) => {
      deployRows(line.length, b.height).forEach((y, i) => {
        const s = line[i];
        const def = CREATURES[s.creature];
        const edge = (side === 0 ? 0 : b.width - 1) + (side === 0 ? 2 : -2) * depth;
        b.units.push({
          id: b.units.length + 1,
          side,
          creature: s.creature,
          count: s.count,
          initialCount: s.count,
          hp: 0, // set below, once the unit's bonuses can be collected
          x: def.size === 2 ? edge + (side === 0 ? 1 : -1) : edge,
          y,
          size: def.size,
          facing: side === 0 ? 1 : 0,
          shots: def.shots,
          retaliationsLeft: retaliationsOf(s.creature),
          castsLeft: castsOf(s.creature),
          machine: null,
          summoned: false,
          goodMoraleUsed: false,
          defending: false,
          waited: false,
          slot: s.slot,
          ownerHeroId: s.ownerHeroId,
          effects: [],
        });
      });
    });
  };
  deploy(0, left);
  deploy(1, right);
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

  // Tactics: the levels cancel level for level; the side ahead gets the strip of the difference.
  const lead = tacticsLevel(state, attacker) - tacticsLevel(state, defender);
  if (lead !== 0) {
    const ahead = lead > 0 ? attacker : defender;
    ahead.tacticsColumns = TACTICS_COLUMNS_BY_LEVEL[Math.min(TACTICS_COLUMNS_BY_LEVEL.length - 1, Math.abs(lead))];
  }
  if (tacticsSide(b) !== null) {
    b.phase = "tactics";
    return b;
  }
  startRound(state, b, []);
  nextTurn(state, b, []);
  return b;
}

/**
 * Who chooses a side's actions: "human" when the side's owner is a human
 * player of the game, "ai" for an AI player and for a neutral side. Pure.
 */
export function sideController(state: GameState, b: BattleState, side: Side): "human" | "ai" {
  const owner = b.sides[side].owner;
  if (owner === null) return "ai";
  return state.players.find((p) => p.id === owner)?.isHuman ? "human" : "ai";
}

/** The events a battle opens with (createBattle returns a state only): the tactics phase start when there is one. Pure. */
export function openingEvents(b: BattleState): BattleEvent[] {
  const side = tacticsSide(b);
  if (b.phase !== "tactics" || side === null) return [];
  return [{ type: "tacticsStarted", side, columns: b.sides[side].tacticsColumns }];
}
