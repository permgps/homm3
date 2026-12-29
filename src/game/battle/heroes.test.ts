// Heroes in battle: the battle skills of a hero at every level ("skills") and
// battles between two heroes ("hero vs hero": own bonuses, experience, the
// defeated hero, AI-versus-AI battles, survivors' return, the tactics phase).
// Oracle: docs/mechanics/battle-heroes.md; every expected number is a literal
// copied from its Tests section. Test creatures, artifacts and a test hero
// definition are added to the content tables and removed after each case.
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { actionRefusal, applyAction, catapultHitChance, createBattle, damageRange, machineControlled, type BattleEvent } from ".";
import { ARTIFACTS, CREATURES, FACTIONS, HERO_DEF_NAMES, HEROES, type ArtifactDef, type CreatureDef } from "../content";
import { total, unitBonuses } from "../bonus";
import { resistChance } from "../magic";
import { finishBattle, startBattle } from "../adventure";
import type { BattleState, GameState, Hero } from "../core";
import { addHero, addTown, battleOf, flatWorld, rngStateFor, versusMonster } from "../testing";

type Level = 0 | 1 | 2 | 3;
const LEVELS: Level[] = [0, 1, 2, 3];
const LEVEL_NAMES = ["none", "basic", "advanced", "expert"] as const;
type Four<T> = [T, T, T, T];

// ---------------------------------------------------------------------------
// Test content

const creatureTable = CREATURES as Record<string, CreatureDef>;
const artifactTable = ARTIFACTS as Record<string, ArtifactDef>;
const added: string[] = [];
const addedArtifacts: string[] = [];
const TEST_HERO = "testBattleHero";

afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  for (const id of addedArtifacts.splice(0)) delete artifactTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack 5, defense 5, damage 100, 1000 health, speed 5, tier 1, one hex, no shots; stats overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = {
    ...CREATURES.militia,
    faction: "neutral",
    tier: 1,
    attack: 5,
    defense: 5,
    minDamage: 100,
    maxDamage: 100,
    hp: 1000,
    speed: 5,
    shots: 0,
    size: 1,
    abilities: [],
    ...stats,
  };
  added.push(id);
  return id;
}

/** A test artifact of a slot kind with no bonus. */
function artifact(id: string, slot: ArtifactDef["slot"]): string {
  artifactTable[id] = { slot, class: "treasure", value: 100, bonuses: [] };
  addedArtifacts.push(id);
  return id;
}

/** The test hero definition: faction "order", no specialty bonus, no starting skills. */
function defineHero(): void {
  HEROES[TEST_HERO] = {
    faction: "order",
    classId: "marshal",
    specialty: { kind: "resource", resource: "gold", perDay: 0 },
    startingSkills: [],
    startingArmy: [],
    portrait: "unitBlueKing",
  };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
}

/**
 * A 16×16 world of two players (0 human, 1 AI; `aiOnly`: both AI) with no
 * hero; heroes come from `hero`.
 */
function twoPlayers(aiOnly = false): GameState {
  defineHero();
  const state = flatWorld(16, 16);
  state.players[0].isHuman = !aiOnly;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  return state;
}

/** A test hero of `owner` at (x, y): primary skills 0, only the given secondary skills, no artifacts (or the book). */
function hero(
  state: GameState,
  opts: { owner: number; x: number; y: number; army: Hero["army"]; skills?: Hero["skills"]; book?: boolean; attack?: number; defense?: number },
): Hero {
  const h = addHero(state, { x: opts.x, y: opts.y, owner: opts.owner, army: opts.army, defId: TEST_HERO });
  h.skills = opts.skills ?? [];
  h.primary = { attack: opts.attack ?? 0, defense: opts.defense ?? 0, power: 1, knowledge: 1 };
  h.artifacts = { equipped: opts.book ? { spellbook: "spellbook" } : {}, locked: [], backpack: [] };
  h.effects = [];
  h.spells = [];
  return h;
}

/** A skill list of one skill at `level` (none at 0). */
const skill = (id: string, level: Level): Hero["skills"] => (level > 0 ? [{ id, level: level as 1 | 2 | 3 }] : []);

/** A hand-made battle of hero A (side 0) against hero B (side 1), one unit each at (ax, 5) and (bx, 5). */
function duel(state: GameState, a: Hero | null, b: Hero | null, own: string, foe: string, ax = 4, bx = 7): BattleState {
  const battle = battleOf([
    { side: 0, creature: own, count: 1, x: ax, y: 5 },
    { side: 1, creature: foe, count: 1, x: bx, y: 5 },
  ]);
  battle.sides[0].heroId = a?.id ?? null;
  battle.sides[0].owner = a?.owner ?? null;
  battle.sides[1].heroId = b?.id ?? null;
  battle.sides[1].owner = b?.owner ?? null;
  state.battle = battle;
  return battle;
}

/** Runs `run` once per skill level with the expected value of that level. */
function levelCases<T>(name: string, expected: Four<T>, run: (level: Level, want: T) => void): void {
  for (const level of LEVELS) it(`${name}: ${LEVEL_NAMES[level]}`, () => run(level, expected[level]));
}

// ---------------------------------------------------------------------------

describe("skills", () => {
  describe("offense", () => {
    // brief: docs/mechanics/battle-heroes.md#tests — melee, base 100, attack = defense: 100, 110, 120, 130
    levelCases("melee damage", [100, 110, 120, 130], (level, want) => {
      const state = twoPlayers();
      const a = hero(state, { owner: 0, x: 1, y: 1, army: [], skills: skill("offense", level) });
      const b = duel(state, a, null, creature("tHit"), creature("tTarget"), 4, 5);
      expect(damageRange(state, b, b.units[0], b.units[1], false)).toEqual([want, want]);
    });
  });

  describe("archery", () => {
    // brief: docs/mechanics/battle-heroes.md#tests — ranged, base 100, attack = defense: 100, 110, 125, 150
    levelCases("ranged damage", [100, 110, 125, 150], (level, want) => {
      const state = twoPlayers();
      const a = hero(state, { owner: 0, x: 1, y: 1, army: [], skills: skill("archery", level) });
      const b = duel(state, a, null, creature("tShooter", { shots: 10 }), creature("tTarget"));
      expect(damageRange(state, b, b.units[0], b.units[1], true)).toEqual([want, want]);
      // The melee blow of the same hero is not raised by archery.
      expect(damageRange(state, b, b.units[0], b.units[1], false)[0]).toBeLessThanOrEqual(100);
    });
  });

  describe("armorer", () => {
    // brief: docs/mechanics/battle-heroes.md#tests — physical 100, attack = defense: 100, 95, 90, 85
    levelCases("damage taken", [100, 95, 90, 85], (level, want) => {
      const state = twoPlayers();
      const a = hero(state, { owner: 0, x: 1, y: 1, army: [] });
      const d = hero(state, { owner: 1, x: 3, y: 1, army: [], skills: skill("armorer", level) });
      const b = duel(state, a, d, creature("tHit"), creature("tTarget"), 4, 5);
      expect(damageRange(state, b, b.units[0], b.units[1], false)).toEqual([want, want]);
      // The armorer's own blows are not reduced.
      expect(damageRange(state, b, b.units[1], b.units[0], false)).toEqual([100, 100]);
    });
  });

  describe("resistance", () => {
    // brief: docs/mechanics/battle-heroes.md#tests — a unit's magicResistance total 0, 5, 10, 20
    levelCases("magic resistance", [0, 5, 10, 20], (level, want) => {
      const state = twoPlayers();
      const a = hero(state, { owner: 0, x: 1, y: 1, army: [] });
      const d = hero(state, { owner: 1, x: 3, y: 1, army: [], skills: skill("resistance", level) });
      const b = duel(state, a, d, creature("tHit"), creature("tTarget"));
      expect(total(unitBonuses(state, b, b.units[1].id), "magicResistance")).toBe(want);
      expect(resistChance(state, b, b.units[1], "magicArrow")).toBeCloseTo(want / 100, 9);
      // Only the hero's own side resists.
      expect(resistChance(state, b, b.units[0], "magicArrow")).toBe(0);
    });
  });

  describe("tactics", () => {
    /** The battle of an attacker with tactics `own` against a defender hero with tactics `enemy`. */
    function tacticsBattle(own: Level, enemy: Level): { state: GameState; b: BattleState } {
      const state = twoPlayers();
      const c = creature("tStack");
      const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 5 }], skills: skill("tactics", own) });
      const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 5 }], skills: skill("tactics", enemy) });
      return { state, b: createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } }) };
    }

    // brief: docs/mechanics/battle-heroes.md#tests — own level vs enemy 0: 0, 3, 5, 7 columns; the enemy 0
    levelCases("columns against no tactics", [0, 3, 5, 7], (level, want) => {
      const { b } = tacticsBattle(level, 0);
      expect(b.sides.map((s) => s.tacticsColumns)).toEqual([want, 0]);
      expect(b.phase).toBe(level > 0 ? "tactics" : "fight");
    });

    it("the levels cancel level for level", () => {
      // brief: docs/mechanics/battle-heroes.md#tests — 3 vs 1 → 5, 0; 3 vs 2 → 3; 2 vs 1 → 3; 2 vs 2 → 0, 0 (no tactics phase)
      expect(tacticsBattle(3, 1).b.sides.map((s) => s.tacticsColumns)).toEqual([5, 0]);
      expect(tacticsBattle(3, 2).b.sides.map((s) => s.tacticsColumns)).toEqual([3, 0]);
      expect(tacticsBattle(2, 1).b.sides.map((s) => s.tacticsColumns)).toEqual([3, 0]);
      const even = tacticsBattle(2, 2).b;
      expect(even.sides.map((s) => s.tacticsColumns)).toEqual([0, 0]);
      expect(even.phase).toBe("fight");
      // The defender ahead gets the strip instead.
      expect(tacticsBattle(0, 2).b.sides.map((s) => s.tacticsColumns)).toEqual([0, 5]);
    });

    it("basic tactics against a wandering stack gives 3 columns", () => {
      const state = twoPlayers();
      const c = creature("tStack");
      const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 5 }], skills: skill("tactics", 1) });
      state.objects.push({ id: 99000, kind: "monster", x: 3, y: 2, creature: c, count: 5, disposition: "aggressive", pendingReaction: null });
      const b = createBattle(state, versusMonster(a.id, 99000));
      // brief: docs/mechanics/battle-heroes.md#tests — basic against a wandering stack → 3
      expect(b.sides.map((s) => s.tacticsColumns)).toEqual([3, 0]);
      expect(b.phase).toBe("tactics");
    });

    it("3 columns: the attacker places at x = 2, not x = 3; the defender at x = 12, not x = 11", () => {
      const { state, b } = tacticsBattle(1, 0);
      const unit = b.units.find((u) => u.side === 0)!;
      const row = unit.y;
      // brief: docs/mechanics/battle-heroes.md#tests — with 3 columns the attacker may move a stack to x = 2 and not to x = 3
      b.obstacles = [];
      expect(actionRefusal(state, b, { type: "tacticsMove", unitId: unit.id, to: { x: 3, y: row } })).toBe("illegal");
      expect(actionRefusal(state, b, { type: "tacticsMove", unitId: unit.id, to: { x: 2, y: row } })).toBeNull();

      const other = tacticsBattle(0, 1);
      const foe = other.b.units.find((u) => u.side === 1)!;
      other.b.obstacles = [];
      // brief: docs/mechanics/battle-heroes.md#tests — the defender with 3 columns to x = 12 and not x = 11
      expect(actionRefusal(other.state, other.b, { type: "tacticsMove", unitId: foe.id, to: { x: 11, y: foe.y } })).toBe("illegal");
      expect(actionRefusal(other.state, other.b, { type: "tacticsMove", unitId: foe.id, to: { x: 12, y: foe.y } })).toBeNull();
    });
  });

  describe("eagle eye", () => {
    /**
     * Hero A (side 0, eagle eye at `level`, a book unless `book` is false)
     * beats hero B (side 1), who cast `spells` in the battle; the game RNG's
     * first draw is `roll`. Returns A's spells after finishBattle.
     */
    function learned(level: Level, spells: string[], roll: (r: number) => boolean, opts: { book?: boolean; known?: string[]; ownCast?: string[]; won?: boolean } = {}): string[] {
      const state = twoPlayers();
      const c = creature("tStack", { hp: 1 });
      const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 1 }], skills: skill("eagleEye", level), book: opts.book ?? true });
      a.spells = [...(opts.known ?? [])];
      const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 1 }], book: true });
      const b = duel(state, a, d, c, c);
      b.sides[1].spellsCast = [...spells];
      b.sides[0].spellsCast = [...(opts.ownCast ?? [])];
      const won = opts.won ?? true;
      b.units[won ? 1 : 0].count = 0;
      b.winner = won ? 0 : 1;
      state.rngState = rngStateFor(roll);
      finishBattle(state, b);
      return state.heroes.find((h) => h.id === a.id)?.spells ?? [];
    }

    // brief: docs/mechanics/battle-heroes.md#tests — chance 0, 40, 50, 60 %: a level-2 spell under the chance is learned, over it is not
    levelCases("chance", [0, 40, 50, 60], (level, chance) => {
      // Without the skill even the lowest roll learns nothing.
      expect(learned(level, ["lightningBolt"], (r) => r < Math.max(1, chance - 1) / 100)).toEqual(level > 0 ? ["lightningBolt"] : []);
      expect(learned(level, ["lightningBolt"], (r) => r > (chance + 1) / 100)).toEqual([]);
    });

    it("learns within its spell level, its book and what it does not know", () => {
      // brief: docs/mechanics/battle-heroes.md#tests — a level-3 spell with basic → never learned
      expect(learned(1, ["fireball"], (r) => r < 0.01)).toEqual([]);
      // brief: docs/mechanics/battle-heroes.md#tests — a spell above the Wisdom limit (level 3 without wisdom, expert eagle eye) → nothing
      expect(learned(3, ["fireball"], (r) => r < 0.01)).toEqual([]);
      // brief: docs/mechanics/battle-heroes.md#tests — no spell book → nothing
      expect(learned(3, ["lightningBolt"], (r) => r < 0.01, { book: false })).toEqual([]);
      // brief: docs/mechanics/battle-heroes.md#tests — a known spell → nothing new
      expect(learned(3, ["lightningBolt"], (r) => r < 0.01, { known: ["lightningBolt"] })).toEqual(["lightningBolt"]);
      // brief: docs/mechanics/battle-heroes.md#tests — a battle lost → nothing
      expect(learned(3, ["lightningBolt"], (r) => r < 0.01, { won: false })).toEqual([]);
    });
  });

  // War-machine skills: each case builds the battle with createBattle, so the machine unit must exist.

  /** A battle of hero `a` (side 0) against hero `d` (side 1), each with one test stack of 1000 health per creature. */
  function machineBattle(level: Level, skillId: string, machine: string): { state: GameState; b: BattleState; unit: BattleState["units"][number] | undefined } {
    const state = twoPlayers();
    const stack = creature("tStack", { defense: 10 });
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: stack, count: 5 }], skills: skill(skillId, level) });
    a.artifacts.equipped[machine as "ballista"] = machine;
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: stack, count: 5 }] });
    const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
    state.battle = b;
    return { state, b, unit: b.units.find((u) => u.machine === machine) };
  }

  describe("firstAid", () => {
    // brief: docs/mechanics/war-machines.md#tests — tent heal ranges none 1–25, basic 1–50, advanced 1–75, expert 1–100; controlled with first aid
    const top: Four<number> = [25, 50, 75, 100];
    for (const level of LEVELS) {
      it(`firstAid@${LEVEL_NAMES[level]}`, () => {
        const { state, b, unit: tent } = machineBattle(level, "firstAid", "firstAidTent");
        expect(tent, "the tent stands on the field").toBeDefined();
        expect(machineControlled(state, b, tent!)).toBe(level > 0);
        // A stack whose top creature has 1 of 1000 health left; the heal's roll forced to its top.
        const hurt = b.units.find((u) => u.side === 0 && u.machine === null)!;
        hurt.hp = 1;
        b.activeId = tent!.id;
        b.rngState = rngStateFor((r) => r > 0.999);
        const events: BattleEvent[] = applyAction(state, b, { type: "heal", targetId: hurt.id });
        expect(events[0]).toEqual({ type: "unitHealedByTent", unitId: hurt.id, healed: top[level] });
        expect(hurt.hp).toBe(1 + top[level]);
      });
    }
  });

  describe("artillery", () => {
    // brief: docs/mechanics/war-machines.md#tests — shots per turn 1, 1, 2, 2; double chance 0, 50, 75, 100 %; controlled with artillery
    const shots: Four<number> = [1, 1, 2, 2];
    for (const level of LEVELS) {
      it(`artillery@${LEVEL_NAMES[level]}`, () => {
        const { state, b, unit: ballista } = machineBattle(level, "artillery", "ballista");
        expect(ballista, "the ballista stands on the field").toBeDefined();
        expect(machineControlled(state, b, ballista!)).toBe(level > 0);
        // Hero attack 0: base 2–3; the ballista's attack 10 against defense 10. The target in range (no long-shot halving).
        const target = b.units.find((u) => u.side === 1 && u.machine === null)!;
        Object.assign(target, { x: ballista!.x + LONG_SHOT_DISTANCE, y: ballista!.y });
        // The banner of a hero (battle-banner.md) is not measured here.
        b.sides[1].banner = null;
        b.activeId = ballista!.id;
        // Each shot: the double's draw (from basic on) below 0.5 — a double at 50 % and more — then the damage draw.
        const draws = level === 0 ? [() => true] : Array.from({ length: shots[level] }, () => [(r: number) => r < 0.5, () => true]).flat();
        b.rngState = rngStateFor(...draws);
        const hits = applyAction(state, b, { type: "shoot", targetId: target.id }).filter((e) => e.type === "strike" && e.attackerId === ballista!.id);
        expect(hits).toHaveLength(shots[level]);
        // Without artillery a shot deals 2–3; a doubled base 4–6 (brief: base × 2 like a lucky strike).
        for (const h of hits) {
          const damage = h.type === "strike" ? h.damage : 0;
          if (level === 0) expect(damage).toBeLessThanOrEqual(3);
          else expect(damage).toBeGreaterThanOrEqual(4);
        }
        // Shots never run out.
        expect(ballista!.shots).toBeGreaterThan(1000);
      });
    }
  });

  describe("ballistics", () => {
    // brief: docs/mechanics/siege.md#tests — hit chance on a segment 0.5, 0.6, 0.6, 0.75; shots 1, 1, 2, 2; controlled with ballistics
    const chance: Four<number> = [0.5, 0.6, 0.6, 0.75];
    const shots: Four<number> = [1, 1, 2, 2];
    for (const level of LEVELS) {
      it(`ballistics@${LEVEL_NAMES[level]}`, () => {
        const state = twoPlayers();
        const stack = creature("tStack");
        const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: stack, count: 5 }], skills: skill("ballistics", level) });
        const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall", "fort", "citadel", "castle"], { x: 3, y: 2, owner: null });
        const b = createBattle(state, {
          attacker: { heroId: a.id },
          defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: stack, count: 5 }], fortLevel: 3, defenderBonuses: [] },
        });
        state.battle = b;
        const catapult = b.units.find((u) => u.machine === "catapult");
        expect(catapult, "every besieging hero brings a catapult").toBeDefined();
        expect(machineControlled(state, b, catapult!)).toBe(level > 0);
        expect(catapultHitChance(state, b, 0, "upper")).toBeCloseTo(chance[level], 9);
        // Fort level 3: segments of 3 points, so no shot of one action brings one down.
        b.activeId = catapult!.id;
        const fired = applyAction(state, b, { type: "catapultShot", segment: "upper" }).filter((e) => e.type === "catapultFired");
        expect(fired).toHaveLength(shots[level]);
      });
    }
  });
});

// ---------------------------------------------------------------------------

describe("hero vs hero", () => {
  it("own-bonuses-only: each hero's bonuses reach only its own side's units", () => {
    const state = twoPlayers();
    const c = creature("tEqual", { attack: 5, defense: 5, minDamage: 10, maxDamage: 10, hp: 100 });
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [], attack: 7, defense: 1 });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [], attack: 3, defense: 2 });
    const b = duel(state, a, d, c, c);
    // own-bonuses-only: side 0 carries A's attack 7 and defense 1, side 1 B's attack 3 and defense 2.
    expect(total(unitBonuses(state, b, b.units[0].id), "attack")).toBe(5 + 7);
    expect(total(unitBonuses(state, b, b.units[0].id), "defense")).toBe(5 + 1);
    expect(total(unitBonuses(state, b, b.units[1].id), "attack")).toBe(5 + 3);
    expect(total(unitBonuses(state, b, b.units[1].id), "defense")).toBe(5 + 2);

    // brief: docs/mechanics/battle-heroes.md#tests — attack 5, defense 5, damage 10, health 100: no hero → 10; attacker's hero attack 4 → 12; defender's hero defense 4 → 9
    const plain = duel(state, null, null, c, c, 4, 5);
    expect(damageRange(state, plain, plain.units[0], plain.units[1], false)).toEqual([10, 10]);
    const strong = hero(state, { owner: 0, x: 4, y: 4, army: [], attack: 4 });
    const withAttack = duel(state, strong, null, c, c, 4, 5);
    expect(damageRange(state, withAttack, withAttack.units[0], withAttack.units[1], false)).toEqual([12, 12]);
    const guard = hero(state, { owner: 1, x: 5, y: 4, army: [], defense: 4 });
    const withDefense = duel(state, null, guard, c, c, 4, 5);
    expect(damageRange(state, withDefense, withDefense.units[0], withDefense.units[1], false)).toEqual([9, 9]);
  });

  /** Hero A (side 0) and hero B (side 1) with their armies, in a battle started by startBattle (A human, B AI). */
  function heroBattle(aArmy: Hero["army"], dArmy: Hero["army"]): { state: GameState; a: Hero; d: Hero; b: BattleState } {
    const state = twoPlayers();
    const a = hero(state, { owner: 0, x: 2, y: 2, army: aArmy });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: dArmy });
    const r = startBattle(state, a.id, { kind: "hero", id: d.id });
    expect(r.ok).toBe(true);
    return { state, a, d, b: state.battle! };
  }

  it("winner-experience: killed hit points plus the defeated hero's value", () => {
    const small = creature("tTen", { hp: 10 });
    const big = creature("tQuarter", { hp: 25 });
    const { state, a, d, b } = heroBattle([{ creature: small, count: 30 }], [
      { creature: small, count: 20 },
      { creature: big, count: 4 },
    ]);
    // The enemy's ballista dies too: war machines give no experience.
    b.units.push({ ...b.units.find((u) => u.side === 1)!, id: 99, machine: "ballista", count: 0, initialCount: 1, x: 14, y: 0, slot: -1, ownerHeroId: d.id });
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const before = a.exp;
    const loserBefore = d.exp;
    const events = finishBattle(state, b);
    // brief: docs/mechanics/battle-heroes.md#tests — 20 × 10 + 4 × 25 = 300, plus 500 for the defeated hero = 800
    expect(a.exp - before).toBe(800);
    expect(events.find((e) => e.type === "battleWon")).toMatchObject({ heroId: a.id, exp: 800 });
    // brief: docs/mechanics/battle-heroes.md#tests — the loser gains 0
    expect(d.exp).toBe(loserBefore);

    // brief: docs/mechanics/battle-heroes.md#tests — the same kills when the enemy retreated → 300
    const again = heroBattle([{ creature: small, count: 30 }], [
      { creature: small, count: 20 },
      { creature: big, count: 4 },
    ]);
    for (const u of again.b.units) if (u.side === 1) u.count = 0;
    again.b.sides[1].exit = { kind: "retreat" };
    again.b.winner = 0;
    const start = again.a.exp;
    finishBattle(again.state, again.b);
    expect(again.a.exp - start).toBe(300);
  });

  it("defeated-hero-outcome: artifacts to the winning hero, machines lost, the hero back in the pool", () => {
    const helm = artifact("tHelm", "head");
    const hood = artifact("tHood", "head");
    const cap = artifact("tCap", "head");
    const c = creature("tStack");
    const { state, a, d, b } = heroBattle([{ creature: c, count: 5 }], [{ creature: c, count: 5 }]);
    a.artifacts.equipped.head = cap;
    d.artifacts.equipped.head = helm;
    d.artifacts.backpack = [hood];
    d.artifacts.equipped.spellbook = "spellbook";
    d.artifacts.equipped.ballista = "ballista";
    d.artifacts.equipped.catapult = "catapult";
    d.spells = ["magicArrow"];
    d.skills = [{ id: "wisdom", level: 2 }];
    d.level = 4;
    d.exp = 3000;
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const events = finishBattle(state, b);

    // defeated-hero-outcome: the winner's head slot is taken, so both land in its backpack; the book stays.
    // brief: docs/mechanics/battle-heroes.md#tests — both arrive in the winner's backpack and the loser's spell book stays with it
    expect(a.artifacts.equipped.head).toBe(cap);
    expect(a.artifacts.backpack).toEqual([helm, hood]);
    expect(events.some((e) => e.type === "heroDefeated" && e.heroId === d.id && e.owner === 1)).toBe(true);
    // brief: docs/mechanics/battle-heroes.md#tests — the loser is no longer on the map; heroPool keeps level, experience, skills and spells
    expect(state.heroes.some((h) => h.id === d.id)).toBe(false);
    const entry = state.heroPool.find((e) => e.defId === TEST_HERO);
    expect(entry?.saved).toBeDefined();
    const saved = entry!.saved!;
    expect([saved.level, saved.exp, saved.skills, saved.spells]).toEqual([4, 3000, [{ id: "wisdom", level: 2 }], ["magicArrow"]]);
    expect(saved.artifacts.equipped.spellbook).toBe("spellbook");
    expect(saved.artifacts.equipped.head).toBeUndefined();
    expect(saved.artifacts.backpack).toEqual([]);
    // brief: docs/mechanics/battle-heroes.md#tests — its war machines are gone and its catapult remains
    expect(saved.artifacts.equipped.ballista).toBeUndefined();
    expect(saved.artifacts.equipped.catapult).toBe("catapult");
    // brief: docs/mechanics/battle-heroes.md#tests — RETREAT_ARMY_COUNT 1 creature on hire (the faction's tier-1 basic creature)
    expect(saved.army).toEqual([{ creature: FACTIONS.order.creatures[1].base, count: 1 }]);

    // brief: docs/mechanics/battle-heroes.md#tests — with the winner's head slot empty, the first lands there
    const second = heroBattle([{ creature: c, count: 5 }], [{ creature: c, count: 5 }]);
    second.d.artifacts.equipped.head = helm;
    second.d.artifacts.backpack = [hood];
    for (const u of second.b.units) if (u.side === 1) u.count = 0;
    second.b.winner = 0;
    finishBattle(second.state, second.b);
    expect(second.a.artifacts.equipped.head).toBe(helm);
    expect(second.a.artifacts.backpack).toEqual([hood]);

    // brief: docs/mechanics/battle-heroes.md#tests — against a wandering stack the loser keeps both
    const state3 = twoPlayers();
    const lone = hero(state3, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 1 }] });
    lone.artifacts.equipped.head = helm;
    lone.artifacts.backpack = [hood];
    state3.objects.push({ id: 99000, kind: "monster", x: 3, y: 2, creature: c, count: 50, disposition: "aggressive", pendingReaction: null });
    expect(startBattle(state3, lone.id, { kind: "monster", id: 99000 }).ok).toBe(true);
    const b3 = state3.battle!;
    for (const u of b3.units) if (u.side === 0) u.count = 0;
    b3.winner = 1;
    finishBattle(state3, b3);
    const kept = state3.heroPool.find((e) => e.defId === TEST_HERO)?.saved;
    expect(kept?.artifacts.equipped.head).toBe(helm);
    expect(kept?.artifacts.backpack).toEqual([hood]);
  });

  it("ai-vs-ai-resolved: a battle between two AI sides is fought out inside startBattle", () => {
    const state = twoPlayers(true);
    const c = creature("tStack", { hp: 30, minDamage: 5, maxDamage: 5 });
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 20 }] });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 3 }] });
    const r = startBattle(state, a.id, { kind: "hero", id: d.id });
    expect(r.ok).toBe(true);
    // ai-vs-ai-resolved: nothing waits in state.battle and the result is among the command's events.
    expect(state.battle).toBeNull();
    expect(r.ok && r.events.some((e) => e.type === "battleFinished")).toBe(true);
    expect(state.heroes.some((h) => h.id === d.id)).toBe(false);
  });

  it("a human side keeps the battle in the state for its turns", () => {
    const c = creature("tStack");
    const { state } = heroBattle([{ creature: c, count: 5 }], [{ creature: c, count: 5 }]);
    expect(state.battle).not.toBeNull();
    expect(state.battle!.sides.map((s) => [s.owner, s.heroId !== null])).toEqual([
      [0, true],
      [1, true],
    ]);
  });

  it("eagle eye learns only from the enemy side's spells", () => {
    const state = twoPlayers();
    const c = creature("tStack", { hp: 1 });
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 1 }], skills: skill("eagleEye", 3), book: true });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 1 }], book: true });
    const b = duel(state, a, d, c, c);
    // The winner's own side cast lightningBolt; the enemy cast haste.
    b.sides[0].spellsCast = ["lightningBolt"];
    b.sides[1].spellsCast = ["haste"];
    b.units[1].count = 0;
    b.winner = 0;
    state.rngState = rngStateFor((r) => r < 0.01, (r) => r < 0.01);
    finishBattle(state, b);
    expect(a.spells).toEqual(["haste"]);
  });

  it("a town defended by a hero and its garrison returns each survivor to the army it came from", () => {
    const state = twoPlayers();
    const c = creature("tStack");
    const c2 = creature("tOther");
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 9 }] });
    const town = addTown(state, "order", [], { x: 5, y: 5, owner: 1 });
    town.garrison = [
      { creature: c, count: 5 },
      { creature: c2, count: 3 },
    ];
    const d = hero(state, { owner: 1, x: 5, y: 5, army: [{ creature: c2, count: 7 }] });
    town.visitingHeroId = d.id;
    const r = startBattle(state, a.id, { kind: "town", id: town.id });
    expect(r.ok).toBe(true);
    const b = state.battle!;
    expect([b.sides[1].townId, b.sides[1].heroId, b.sides[1].owner]).toEqual([town.id, d.id, 1]);
    const garrison0 = b.units.find((u) => u.side === 1 && u.ownerHeroId === null && u.slot === 0)!;
    const garrison1 = b.units.find((u) => u.side === 1 && u.ownerHeroId === null && u.slot === 1)!;
    const own = b.units.find((u) => u.side === 1 && u.ownerHeroId === d.id)!;
    garrison0.count = 2;
    garrison1.count = 0;
    own.count = 4;
    for (const u of b.units) if (u.side === 0) u.count = 0;
    b.winner = 1;
    finishBattle(state, b);
    // brief: docs/mechanics/stack-experience.md#formula — a won battle against a weaker army gives 20 to every living stack.
    expect(town.garrison).toEqual([{ creature: c, count: 2, exp: 20 }]);
    expect(d.army).toEqual([{ creature: c2, count: 4, exp: 20 }]);
    expect(town.owner).toBe(1);
    expect(state.heroes.some((h) => h.id === a.id)).toBe(false);
  });

  it("a battle in the tactics phase survives a JSON round trip and ends alike", () => {
    const state = twoPlayers();
    const c = creature("tStack");
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 5 }], skills: skill("tactics", 2) });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 5 }] });
    expect(startBattle(state, a.id, { kind: "hero", id: d.id }).ok).toBe(true);
    expect(state.battle?.phase).toBe("tactics");
    const unit = state.battle!.units.find((u) => u.side === 0)!;
    state.battle!.obstacles = [];
    applyAction(state, state.battle!, { type: "tacticsMove", unitId: unit.id, to: { x: 4, y: unit.y } });
    const copy: GameState = JSON.parse(JSON.stringify(state));
    expect(copy).toEqual(state);
    const ea = applyAction(state, state.battle!, { type: "endTactics" });
    const eb = applyAction(copy, copy.battle!, { type: "endTactics" });
    expect(eb).toEqual(ea);
    expect(copy).toEqual(state);
    expect(state.battle?.phase).toBe("fight");
    expect(state.battle?.round).toBe(1);
  });

  it("refuses other actions in the tactics phase and placements outside the strip", () => {
    const state = twoPlayers();
    const c = creature("tStack");
    const a = hero(state, { owner: 0, x: 2, y: 2, army: [{ creature: c, count: 5 }], skills: skill("tactics", 1) });
    const d = hero(state, { owner: 1, x: 3, y: 2, army: [{ creature: c, count: 5 }] });
    expect(startBattle(state, a.id, { kind: "hero", id: d.id }).ok).toBe(true);
    const b = state.battle!;
    const mine = b.units.find((u) => u.side === 0)!;
    const theirs = b.units.find((u) => u.side === 1)!;
    const before = JSON.stringify(state);
    const refused = (action: Parameters<typeof actionRefusal>[2]) => actionRefusal(state, b, action);
    // brief: docs/mechanics/battle-heroes.md#tests — in the phase cast, wait, defend, attack and move are refused
    expect(refused({ type: "wait" })).toBe("illegal");
    expect(refused({ type: "defend" })).toBe("illegal");
    expect(refused({ type: "move", to: { x: 1, y: mine.y } })).toBe("illegal");
    expect(refused({ type: "attack", targetId: theirs.id, from: { x: theirs.x - 1, y: theirs.y } })).toBe("illegal");
    expect(refused({ type: "cast", spell: "magicArrow", target: { x: theirs.x, y: theirs.y } })).toBe("illegal");
    // Outside the 3 columns, and the other side's stack.
    expect(refused({ type: "tacticsMove", unitId: mine.id, to: { x: 5, y: mine.y } })).toBe("illegal");
    expect(refused({ type: "tacticsMove", unitId: theirs.id, to: { x: 13, y: theirs.y } })).toBe("illegal");
    expect(JSON.stringify(state)).toBe(before);
    // Outside the phase, its actions are refused.
    applyAction(state, b, { type: "endTactics" });
    expect(actionRefusal(state, b, { type: "endTactics" })).toBe("illegal");
    expect(actionRefusal(state, b, { type: "tacticsMove", unitId: mine.id, to: { x: 1, y: mine.y } })).toBe("illegal");
  });
});
