// Battle setup: the two sides and their stacks on the field. adventure/battles.ts
// builds the whole BattleSetup (who attacks whom, a town's defenders); this
// file deploys it and never reads the town module.
import { tileAt, type ArmySlot, type BattleSideState, type BattleState, type Bonus, type BonusSpec, type GameState, type Hero, type Side, type TerrainId } from "../core";
import { CREATURES, MACHINE_IMMUNE_SPELLS, SIEGE_LAYOUTS, WAR_MACHINES, WAR_MACHINE_IDS, freshStack, type WarMachineId } from "../content";
import { total, unitBonuses } from "../bonus";
import { bondBetween } from "../hero";
import {
  BATTLE_HEIGHT,
  BATTLE_OBSTACLE_MARGIN,
  BATTLE_OBSTACLES_MAX,
  BATTLE_OBSTACLES_MIN,
  BATTLE_WIDTH,
  BOND_RIVAL_LUCK,
  MAX_NEUTRAL_STACKS,
  NEUTRAL_SPLIT,
  TACTICS_COLUMNS_BY_LEVEL,
  WAR_MACHINE_ROWS,
} from "../config";
import type { BattleEvent } from "./events";
import { firstBanner } from "./banner";
import { hexIndex, occupiedHexes } from "./hex";
import { castsOf, retaliationsOf } from "./abilities";
import { supplyOf } from "./lineBreath";
import { placeRelief } from "./relief";
import { random } from "./rng";
import { nextTurn, startRound, tacticsSide } from "./rules";
import { buildSiege } from "./siege";

/**
 * Everything a battle is built from. The attacker is a hero; the defender is a
 * wandering stack, an enemy hero, or a town: its owner from the town, `heroId`
 * the defending hero (its stacks come from the hero itself, never through
 * `army`), `army` the garrison stacks fighting beside it (a dense list in
 * garrison order: a garrison unit's slot indexes both), `fortLevel` 0–3 (read
 * by the siege) and `defenderBonuses` the town buildings' bonuses for
 * the defending side.
 */
export type BattleSetup = {
  attacker: { heroId: number };
  /** The terrain of the field; without it, the one of the attacker's tile. */
  terrain?: TerrainId;
  defender:
    | { kind: "monster"; monsterId: number }
    | { kind: "hero"; heroId: number }
    /** The stack that guards a dwelling or a map artifact (`objectId`): `army` is that guard (a dense list, its index the unit's slot). */
    | { kind: "guard"; objectId: number; army: ArmySlot[] }
    | {
        kind: "town";
        townId: number;
        heroId: number | null;
        army: ArmySlot[];
        fortLevel: 0 | 1 | 2 | 3;
        defenderBonuses: { building: string; bonus: BonusSpec }[];
      };
};

/** Rows for n stacks spread over the field height; with war machines on the edge, over the rows they leave free. */
function deployRows(n: number, height: number, taken: readonly number[] = []): number[] {
  const free = Array.from({ length: height }, (_, y) => y).filter((y) => !taken.includes(y));
  if (taken.length === 0 || n > free.length) return Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * height) / n - 0.5));
  return Array.from({ length: n }, (_, i) => free[Math.round(((i + 0.5) * free.length) / n - 0.5)]);
}

/**
 * The war machines a side's hero brings: those in its machine slots (the
 * slots buyWarMachine fills), the catapult only for the attacker of a siege —
 * every attacking hero has one there, never elsewhere — and no ballista for a
 * siege's defender (the towers stand in for it). docs/mechanics/war-machines.md#what-we-adopt
 */
function sideMachines(state: GameState, heroId: number | null, side: Side, siege: boolean): WarMachineId[] {
  const hero = heroId === null ? undefined : state.heroes.find((h) => h.id === heroId);
  if (!hero) return [];
  return WAR_MACHINE_IDS.filter((m) => {
    if (m === "catapult") return siege && side === 0;
    if (m === "ballista" && siege && side === 1) return false;
    return hero.artifacts.equipped[m] !== undefined;
  });
}

/** Splits a neutral stack into several battle stacks. */
export function splitStack(count: number): number[] {
  const n = Math.max(1, Math.min(MAX_NEUTRAL_STACKS, Math.ceil(count / NEUTRAL_SPLIT), count));
  const base = Math.floor(count / n);
  return Array.from({ length: n }, (_, i) => base + (i < count % n ? 1 : 0));
}

/** A side with nobody's flag yet: no hero, no stack, no town, no guarded object, nothing cast, no tactics, no bonus, no exit, no banner. */
function emptySide(): BattleSideState {
  return { owner: null, heroId: null, monsterId: null, townId: null, castThisRound: false, spellsCast: [], tacticsColumns: 0, bonuses: [], guardObjectId: null, exit: null, banner: null };
}

/** A side's Tactics level 0…3: its hero's skill level, 0 without a hero (docs/mechanics/battle-heroes.md#formula). */
function tacticsLevel(state: GameState, side: BattleSideState): number {
  if (side.heroId === null) return 0;
  const hero = state.heroes.find((h) => h.id === side.heroId);
  return hero?.skills.find((s) => s.id === "tactics")?.level ?? 0;
}

/** One stack to deploy: what it is, how many, with what experience and path, where it came from. A stack of no player has the experience its stage is entered with. */
type Deploy = ArmySlot & { slot: number; ownerHeroId: number | null };

/** A hero's army as stacks to deploy (slot = army index, owner = the hero); empty stacks and unknown creatures are skipped. */
function heroStacks(army: ArmySlot[], heroId: number): Deploy[] {
  return army
    .map((s, slot) => ({ ...s, slot, ownerHeroId: heroId }))
    .filter((s) => s.count > 0 && CREATURES[s.creature] !== undefined);
}

/** Two rivals against each other: each side gets their luck for this battle. docs/mechanics/hero-bonds.md#formula */
function rivalry(state: GameState, attacker: Hero, foeId: number | null): Bonus[] {
  const foe = state.heroes.find((h) => h.id === foeId);
  const bond = foe && bondBetween(attacker.defId, foe.defId);
  if (bond?.kind !== "rivals") return [];
  return [{ type: "luck", value: BOND_RIVAL_LUCK, mode: "add", source: { kind: "bond", id: bond.id }, duration: { kind: "untilEndOfBattle" } }];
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
 * `opening`, when given, receives every event of that start, in order, for
 * the caller to show: round 1's start, then the turn starts up to the first
 * unit that acts — a turn lost to morale, fear or a spell, a siege's round-1
 * tower volley right before the first defender unit's turn (./siege) with the
 * deaths it causes, and battleEnded when that volley ends the battle (the
 * caller then finishes it).
 * docs/mechanics/battle-heroes.md#what-we-adopt
 */
export function createBattle(state: GameState, setup: BattleSetup, opening: BattleEvent[] = []): BattleState {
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
    right = splitStack(monster.count).map((count) => ({ ...freshStack(monster.creature, count, monster.path), slot: -1, ownerHeroId: null }));
    salt = monster.id;
  } else if (d.kind === "guard") {
    // The stack standing guard fights for no player; its survivors are written back to the object (adventure/battles.ts).
    defender.guardObjectId = d.objectId;
    right = d.army
      .map((s, slot) => ({ ...freshStack(s.creature, s.count, s.path), slot, ownerHeroId: null }))
      .filter((s) => s.count > 0 && CREATURES[s.creature] !== undefined);
    salt = d.objectId;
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
      .map((s, slot) => ({ ...s, slot, ownerHeroId: null }))
      .filter((s) => s.count > 0 && CREATURES[s.creature] !== undefined);
    right = [...garrison, ...(foe ? heroStacks(foe.army, foe.id) : [])];
    defender.bonuses = d.defenderBonuses.map(({ building, bonus }) => ({
      ...bonus,
      source: { kind: "building", id: building },
      duration: { kind: "untilEndOfBattle" },
    }));
    salt = town.id;
  }

  for (const side of [attacker, defender]) side.bonuses.push(...rivalry(state, hero, defender.heroId));

  const b: BattleState = {
    sides: [attacker, defender],
    phase: "fight",
    terrain: setup.terrain ?? tileAt(state.map, hero.x, hero.y).terrain,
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
    siege: null,
    relief: [],
  };
  // A town with a fort is besieged on the standard layout; its indestructible wall pieces are the field's obstacles.
  if (d.kind === "town" && d.fortLevel >= 1) {
    const layout = SIEGE_LAYOUTS.standard;
    b.siege = buildSiege(layout, d.fortLevel as 1 | 2 | 3);
    b.obstacles = [...(layout.fixed ?? [])];
  }
  const machines: [WarMachineId[], WarMachineId[]] = [sideMachines(state, attacker.heroId, 0, b.siege !== null), sideMachines(state, defender.heroId, 1, b.siege !== null)];

  // Each side deploys in its edge column; a two-hex unit puts its head one
  // column inward so that its tail stands on the edge (docs/mechanics/two-hex-creatures.md#formula).
  // More stacks than rows (a town's garrison beside its hero) fill a second line two columns inward.
  const deploy = (side: Side, stacks: Deploy[]) => {
    const lines = stacks.length > b.height ? [stacks.slice(0, Math.ceil(stacks.length / 2)), stacks.slice(Math.ceil(stacks.length / 2))] : [stacks];
    const machineRows = machines[side].map((m) => WAR_MACHINE_ROWS[m]);
    lines.forEach((line, depth) => {
      deployRows(line.length, b.height, depth === 0 ? machineRows : []).forEach((y, i) => {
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
          retaliationsLeft: retaliationsOf(s.creature, s.path),
          castsLeft: castsOf(s.creature, s.path),
          ...supplyOf(s.creature, s.path),
          machine: null,
          summoned: false,
          goodMoraleUsed: false,
          defending: false,
          waited: false,
          slot: s.slot,
          ownerHeroId: s.ownerHeroId,
          ...(s.exp !== undefined && { exp: s.exp }),
          ...(s.path && { path: [...s.path] }),
          effects: [],
        });
      });
    });
  };
  deploy(0, left);
  deploy(1, right);
  // Each machine stands in its row of its side's edge column: one hex, count 1, no hero slot of its own in the army.
  machines.forEach((list, side) => {
    for (const m of list) {
      const stats = WAR_MACHINES[m].creatureStats;
      b.units.push({
        id: b.units.length + 1,
        side: side as Side,
        creature: m,
        count: 1,
        initialCount: 1,
        hp: stats.hp,
        x: side === 0 ? 0 : b.width - 1,
        y: WAR_MACHINE_ROWS[m],
        size: 1,
        facing: side === 0 ? 1 : 0,
        shots: stats.shots,
        retaliationsLeft: 0,
        castsLeft: 0,
        machine: m,
        summoned: false,
        goodMoraleUsed: false,
        defending: false,
        waited: false,
        slot: -1,
        ownerHeroId: null,
        // The machine's spell immunities, for the whole battle (dispel removes only spell effects).
        effects: MACHINE_IMMUNE_SPELLS.map((spell) => ({
          type: "immunity" as const,
          subtype: spell,
          value: 1,
          mode: "add" as const,
          duration: { kind: "untilEndOfBattle" as const },
          source: { kind: "creature" as const, id: m },
        })),
      });
    }
  });
  // The top creature of every stack starts with full hit points.
  for (const u of b.units) u.hp = total(unitBonuses(state, b, u.id), "hp");

  for (const side of [0, 1] as const) b.sides[side].banner = firstBanner(state, b, side);

  // A few obstacles in the middle of the field (none in a siege: the wall is its obstacle).
  const taken = new Set(b.units.flatMap((u) => occupiedHexes(u).map((h) => hexIndex(b, h.x, h.y))));
  const wanted = b.siege ? 0 : BATTLE_OBSTACLES_MIN + Math.floor(random(b) * (BATTLE_OBSTACLES_MAX - BATTLE_OBSTACLES_MIN + 1));
  for (let tries = 0; b.obstacles.length < wanted && tries < 100; tries++) {
    const x = BATTLE_OBSTACLE_MARGIN + Math.floor(random(b) * (b.width - 2 * BATTLE_OBSTACLE_MARGIN));
    const y = Math.floor(random(b) * b.height);
    const i = hexIndex(b, x, y);
    if (!taken.has(i)) {
      taken.add(i);
      b.obstacles.push(i);
    }
  }
  // Relief comes after them from the same random numbers, so the obstacles of a seed stay where they are.
  if (!b.siege) placeRelief(b, taken);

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
  // Round 1 starts now, and the order runs to the first unit that acts: every event of it goes to `opening`, whatever
  // opens the round — a siege's volley when the order reaches the first defender unit (./rules volleyBeforeTurn), also
  // after an attacker opening the round lost its turn (morale, fear, a spell); the battle may end there.
  startRound(state, b, opening);
  nextTurn(state, b, opening);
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
