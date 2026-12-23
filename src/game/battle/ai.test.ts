// The battle AI's decisions on typical positions (docs/mechanics/battle-ai.md
// Tests, the user's acceptance CL-148): a damage spell over a weaker buff, the
// no-retaliation attacker, the blocked shooter, leaving a hopeless battle, the
// catapult's aim, the siege rules, the tent and the tactics phase; legality
// and purity over random positions; quick battle plays the same AI. Creatures
// are test-defined; numbers are the brief's examples, expected decisions literals.
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, chooseAction, createBattle, isLegal, type BattleSetup } from ".";
import { finishBattle, quickBattle, startBattle } from "../adventure";
import { CREATURES, FACTIONS, HERO_DEF_NAMES, HEROES, SPELLS, type CreatureDef } from "../content";
import { createRng, type BattleState, type GameState, type Hero, type Side } from "../core";
import { addHero, addMonster, addTown, battleOf, flatWorld, versusMonster } from "../testing";

const TEST_HERO = "testAiHero";
const ORDER = Object.keys(FACTIONS)[0];
const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack and defense 5, damage 10, health 10, speed 5, AI value 100, gold 100, one hex, no shots or abilities; stats overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = {
    ...CREATURES.militia,
    faction: "neutral",
    attack: 5,
    defense: 5,
    minDamage: 10,
    maxDamage: 10,
    hp: 10,
    speed: 5,
    shots: 0,
    size: 1,
    aiValue: 100,
    cost: { gold: 100 },
    abilities: [],
    ...stats,
  };
  added.push(id);
  return id;
}

/** A world of a human player 0 and a computer player 1 (no gold, no towns) and the test hero definition. */
function world(): GameState {
  HEROES[TEST_HERO] = { faction: "order", classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
  const state = flatWorld(16, 16);
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  for (const p of state.players) p.resources.gold = 0;
  return state;
}

/** A test hero of `owner`: primary skills 0 (power as given), no skills, artifacts, effects or spells unless given. */
function leader(state: GameState, owner: number, army: Hero["army"], opts: { power?: number; skills?: Hero["skills"]; spells?: string[]; mana?: number; equipped?: Record<string, string> } = {}): Hero {
  const h = addHero(state, { x: 2 + state.heroes.length, y: 2, owner, army, defId: TEST_HERO });
  h.skills = opts.skills ?? [];
  h.primary = { attack: 0, defense: 0, power: opts.power ?? 1, knowledge: 1 };
  h.artifacts = { equipped: { ...(opts.equipped ?? {}) }, locked: [], backpack: [] };
  h.effects = [];
  h.spells = opts.spells ?? [];
  h.mana = opts.mana ?? 0;
  return h;
}

/** The side's state of a hand-made battle: led by `hero` for its owner. */
function lead(b: BattleState, side: Side, hero: Hero): void {
  b.sides[side].heroId = hero.id;
  b.sides[side].owner = hero.owner;
}

/** The world's battle from `setup`, with `active` (or side 0's first creature stack) acting. */
function battle(state: GameState, setup: BattleSetup, active?: (b: BattleState) => number): BattleState {
  const b = createBattle(state, setup);
  b.phase = "fight";
  b.activeId = active ? active(b) : b.units.find((u) => u.side === 0 && u.machine === null)!.id;
  b.queue = b.units.filter((u) => u.id !== b.activeId && u.count > 0).map((u) => u.id);
  state.battle = b;
  return b;
}

describe("battle AI decisions", () => {
  it("damage-spell-over-buff", () => {
    // brief: docs/mechanics/battle-ai.md#tests — damage 100 (resistance 0); W 10 × health 10, AI value 50 (500);
    // V 4 × health 25, AI value 300 (1200); the buff on the own stack of AI value 2000 for 3 rounds is 600.
    const state = world();
    const own = creature("tOwn", { aiValue: 200 });
    const w = creature("tW", { hp: 10, aiValue: 50 });
    const v = creature("tV", { hp: 25, aiValue: 300 });
    const hero = leader(state, 1, [{ creature: own, count: 10 }], { power: 9, spells: ["bless", "magicArrow"], mana: 50, equipped: { spellbook: "spellbook" } });
    const b = battleOf([
      { side: 0, creature: own, count: 10, x: 1, y: 5 },
      { side: 1, creature: w, count: 10, x: 13, y: 2 },
      { side: 1, creature: v, count: 4, x: 13, y: 8 },
    ]);
    lead(b, 0, hero);
    state.battle = b;
    expect(chooseAction(state, b)).toEqual({ type: "cast", spell: "magicArrow", target: { x: 13, y: 8 } });
    // With the round's cast spent, the next call chooses the stack's own action.
    b.sides[0].castThisRound = true;
    expect(chooseAction(state, b).type).not.toBe("cast");
  });

  it("no-retaliation-strongest", () => {
    // brief: docs/mechanics/battle-ai.md#tests — own 10 × damage 10, health 30, AI value 200; W 10 × health 10,
    // AI value 50 (500); S 5 × health 50, AI value 400, damage 30 (kills 2: 800; 3 survivors kill 3: −600; 200).
    const state = world();
    const w = creature("tW", { hp: 10, aiValue: 50, minDamage: 1, maxDamage: 1 });
    const s = creature("tS", { hp: 50, aiValue: 400, minDamage: 30, maxDamage: 30 });
    const decide = (abilities: CreatureDef["abilities"]) => {
      const own = creature(`tOwn${abilities.length}`, { hp: 30, aiValue: 200, abilities });
      const b = battleOf([
        { side: 0, creature: own, count: 10, x: 5, y: 5 },
        { side: 1, creature: w, count: 10, x: 8, y: 2 },
        { side: 1, creature: s, count: 5, x: 8, y: 8 },
      ]);
      state.battle = b;
      return chooseAction(state, b);
    };
    expect(decide([])).toMatchObject({ type: "attack", targetId: 2 });
    expect(decide([{ id: "noRetaliation" }])).toMatchObject({ type: "attack", targetId: 3 });
  });

  it("surround-target", () => {
    // brief: docs/mechanics/surround.md#tests — of two like targets the one with own stacks beside it. A blow takes
    // 100 of health 10 each: 10 kills; with two stacks beside the target 12. Equal scores go to the lower id (2).
    const state = world();
    const own = creature("tOwn", { hp: 100 });
    const foe = creature("tFoe", { minDamage: 1, maxDamage: 1 });
    const decide = (helpers: [number, number][]) => {
      const b = battleOf([
        { side: 0, creature: own, count: 10, x: 5, y: 5 },
        { side: 1, creature: foe, count: 30, x: 8, y: 2 },
        { side: 1, creature: foe, count: 30, x: 8, y: 8 },
        ...helpers.map(([x, y]) => ({ side: 0 as const, creature: own, count: 1, x, y })),
      ]);
      state.battle = b;
      return chooseAction(state, b);
    };
    expect(decide([])).toMatchObject({ type: "attack", targetId: 2 });
    expect(decide([[9, 8], [8, 9]])).toMatchObject({ type: "attack", targetId: 3 });
  });

  it("strike-hex", () => {
    // brief: docs/mechanics/surround.md#formula — a strike after a walk is rated at the hex it is made from, with the
    // run-up that leads there (5 % per hex for a charging creature). Equal scores go to the lower id, then hex.
    const state = world();
    const rider = creature("tRider", { hp: 100, speed: 8, abilities: [{ id: "chargeBonus" }] });
    const foe = creature("tFoe", { minDamage: 1, maxDamage: 1 });
    const decide = (...targets: [number, number][]) => {
      const b = battleOf([{ side: 0, creature: rider, count: 10, x: 2, y: 5 }, ...targets.map(([x, y]) => ({ side: 1 as const, creature: foe, count: 30, x, y }))]);
      state.battle = b;
      return chooseAction(state, b);
    };
    // The target beside it allows a run-up of 2 hexes at most, the far one of 7 and more.
    expect(decide([3, 5], [9, 5])).toMatchObject({ type: "attack", targetId: 3 });
    // One target at (6, 5): (7, 4), (7, 5) and (7, 6) are 5 hexes away, the hexes on the near side 3 and 4.
    expect(decide([6, 5])).toEqual({ type: "attack", targetId: 2, from: { x: 7, y: 4 } });
  });

  it("blocked-shooter", () => {
    // brief: docs/mechanics/battle-ai.md#tests — a shooter with shots and an enemy next to it strikes that enemy in melee.
    const state = world();
    const shooter = creature("tShooter", { shots: 10, speed: 3, abilities: [{ id: "shooter" }] });
    const near = creature("tNear", { hp: 10, aiValue: 50 });
    const far = creature("tFar", { hp: 10, aiValue: 1000 });
    const b = battleOf([
      { side: 0, creature: shooter, count: 10, x: 5, y: 5 },
      { side: 1, creature: near, count: 5, x: 6, y: 5 },
      { side: 1, creature: far, count: 5, x: 13, y: 5 },
    ]);
    state.battle = b;
    const action = chooseAction(state, b);
    expect(action).toMatchObject({ type: "attack", targetId: 2 });
  });

  /** A computer hero (player 1) of strength `mine` attacks a hero of player 0 of strength 1000; a creature of AI value 100 and gold 600. */
  function hopeless(mine: number, opts: { gold?: number; tavern?: boolean; humanWeak?: boolean } = {}) {
    const state = world();
    const weak = creature("tWeak", { aiValue: 100, cost: { gold: 600 } });
    const strong = creature("tStrong", { aiValue: 100 });
    const weakOwner = opts.humanWeak ? 0 : 1;
    const a = leader(state, weakOwner, [{ creature: weak, count: mine / 100 }]);
    const d = leader(state, 1 - weakOwner, [{ creature: strong, count: 10 }]);
    state.players[weakOwner].resources.gold = opts.gold ?? 10_000;
    if (opts.tavern ?? true) addTown(state, ORDER, ["villageHall", "tavern"], { x: 10, y: 10, owner: weakOwner });
    const b = battle(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
    return { state, b };
  }

  it("hopeless-exit", () => {
    // brief: docs/mechanics/battle-ai.md#tests — strength 100 against 1000 (10 % < 25 %), surrender price 300:
    // gold 10 000 → surrender; gold 400 (300 > 50 % of 400) → retreat.
    const rich = hopeless(100, { gold: 10_000 });
    expect(chooseAction(rich.state, rich.b)).toEqual({ type: "surrender" });
    const poor = hopeless(100, { gold: 400 });
    expect(chooseAction(poor.state, poor.b)).toEqual({ type: "retreat" });
    // brief: docs/mechanics/battle-ai.md#tests — failed siege: only walkers, the catapult destroyed, the gate standing,
    // no segment down, every defender inside → it retreats.
    const state = world();
    addTown(state, ORDER, ["villageHall", "tavern"], { x: 12, y: 12, owner: 1 });
    const walker = creature("tWalker", { aiValue: 500 });
    const hero = leader(state, 1, [{ creature: walker, count: 10 }]);
    const town = addTown(state, ORDER, ["villageHall", "fort"], { x: 3, y: 2, owner: null });
    const garrison = creature("tGuard", { aiValue: 100 });
    const b = battle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: garrison, count: 5 }], fortLevel: 1, defenderBonuses: [] } });
    for (const u of b.units) if (u.machine === "catapult") u.count = 0;
    expect(chooseAction(state, b)).toEqual({ type: "retreat" });
  });

  it("balanced-fight", () => {
    const isExit = (t: string) => t === "retreat" || t === "surrender";
    // brief: docs/mechanics/battle-ai.md#tests — strength 900 against 1000: it fights (an attack or a move).
    const even = hopeless(900);
    expect(["attack", "move", "shoot", "wait", "defend"]).toContain(chooseAction(even.state, even.b).type);
    // brief: docs/mechanics/battle-ai.md#tests — its player without a tavern town fights on.
    const homeless = hopeless(100, { tavern: false });
    expect(isExit(chooseAction(homeless.state, homeless.b).type)).toBe(false);
    // brief: docs/mechanics/battle-ai.md#tests — a human side under auto-battle in the hopeless position fights.
    const human = hopeless(100, { humanWeak: true });
    expect(isExit(chooseAction(human.state, human.b).type)).toBe(false);
    // brief: docs/mechanics/battle-ai.md#tests — a neutral stack in the hopeless position fights.
    const state = world();
    const big = creature("tBig", { aiValue: 1000 });
    const hero = leader(state, 1, [{ creature: big, count: 10 }]);
    const monster = addMonster(state, { x: 3, y: 2, creature: creature("tSmall", { aiValue: 10 }), count: 1 });
    const b = battle(state, versusMonster(hero.id, monster.id), (x) => x.units.find((u) => u.side === 1)!.id);
    expect(isExit(chooseAction(state, b).type)).toBe(false);
  });

  /** A computer hero (Ballistics at `ballistics`) besieging a neutral town of fort level 2 with the catapult acting. */
  function siege(ballistics: 0 | 1) {
    const state = world();
    const hero = leader(state, 1, [{ creature: creature("tAttacker", { aiValue: 500 }), count: 10 }], { skills: ballistics > 0 ? [{ id: "ballistics", level: 1 }] : [] });
    const town = addTown(state, ORDER, ["villageHall", "fort", "citadel"], { x: 3, y: 2, owner: null });
    const b = battle(
      state,
      { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: creature("tGuard"), count: 5 }], fortLevel: 2, defenderBonuses: [] } },
      (x) => x.units.find((u) => u.machine === "catapult")!.id,
    );
    return { state, b, wall: (id: string) => b.siege!.walls.find((w) => w.id === id)! };
  }

  it("catapult-target", () => {
    // brief: docs/mechanics/battle-ai.md#tests — with ballistics: the gate while it stands, then a segment while all stand, then the keep.
    const s = siege(1);
    expect(chooseAction(s.state, s.b)).toEqual({ type: "catapultShot", segment: "gate" });
    s.b.siege!.gate.hp = 0;
    const action = chooseAction(s.state, s.b);
    expect(action.type).toBe("catapultShot");
    expect(s.b.siege!.walls.map((w) => w.id)).toContain(action.type === "catapultShot" ? action.segment : "");
    s.wall("upper").hp = 0;
    expect(chooseAction(s.state, s.b)).toEqual({ type: "catapultShot", segment: "keep" });
    // brief: docs/mechanics/battle-ai.md#tests — without ballistics, segments 2, 1, 2, 2 → upperMiddle.
    const n = siege(0);
    for (const [id, hp] of [["upper", 2], ["upperMiddle", 1], ["lowerMiddle", 2], ["lower", 2]] as const) n.wall(id).hp = hp;
    expect(chooseAction(n.state, n.b)).toEqual({ type: "catapultShot", segment: "upperMiddle" });
  });

  it("siege defender stays inside", () => {
    // brief: docs/mechanics/battle-ai.md#tests — a defending melee stack with no attacker reachable from inside defends.
    const s = siege(0);
    const guard = s.b.units.find((u) => u.side === 1 && u.machine === null)!;
    s.b.activeId = guard.id;
    expect(chooseAction(s.state, s.b)).toEqual({ type: "defend" });
  });

  it("tent heals the most valuable wound", () => {
    // brief: docs/mechanics/battle-ai.md#tests — top creature of health 40 missing 30, AI value 100 (32.5) against
    // health 10 missing 5, AI value 20 (10); an uncontrolled tent (H = 25) heals the first.
    const state = world();
    const big = creature("tBigHp", { hp: 40, aiValue: 100 });
    const small = creature("tSmallHp", { hp: 10, aiValue: 20 });
    const hero = leader(state, 1, [{ creature: big, count: 3 }, { creature: small, count: 3 }], { equipped: { firstAidTent: "firstAidTent" } });
    const monster = addMonster(state, { x: 3, y: 2, creature: creature("tFoe"), count: 1 });
    const b = battle(state, versusMonster(hero.id, monster.id), (x) => x.units.find((u) => u.machine === "firstAidTent")!.id);
    const first = b.units.find((u) => u.creature === big)!;
    const second = b.units.find((u) => u.creature === small)!;
    first.hp = 10;
    second.hp = 5;
    expect(chooseAction(state, b)).toEqual({ type: "heal", targetId: first.id });
  });

  it("tactics phase ends at once", () => {
    // brief: docs/mechanics/battle-ai.md#tests — the AI side holding the tactics strip ends the phase.
    const state = world();
    const hero = leader(state, 1, [{ creature: creature("tAny"), count: 5 }], { skills: [{ id: "tactics", level: 1 }] });
    const monster = addMonster(state, { x: 3, y: 2, creature: creature("tFoe"), count: 1 });
    const b = createBattle(state, versusMonster(hero.id, monster.id));
    expect(b.phase).toBe("tactics");
    expect(chooseAction(state, b)).toEqual({ type: "endTactics" });
  });
});

describe("battle AI over random positions", () => {
  /** Random battles with heroes (spell books, spells, mana, machines, skills), wandering stacks and sieges, played step by step. */
  function positions(each: (state: GameState, b: BattleState) => void): number {
    const rng = createRng(2027);
    const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
    const pool = Object.keys(CREATURES).filter((id) => !CREATURES[id].summonOnly);
    const spells = Object.keys(SPELLS).filter((id) => SPELLS[id as keyof typeof SPELLS].kind === "battle");
    const army = (): Hero["army"] => Array.from({ length: 1 + Math.floor(rng() * 4) }, () => ({ creature: pick(pool), count: 1 + Math.floor(rng() * 30) }));
    const randomHero = (state: GameState, owner: number) => {
      const equipped: Record<string, string> = {};
      for (const m of ["ballista", "firstAidTent", "ammoCart"]) if (rng() < 0.4) equipped[m] = m;
      if (rng() < 0.7) equipped.spellbook = "spellbook";
      const skills: Hero["skills"] = [];
      for (const id of ["artillery", "firstAid", "ballistics", "tactics", "fireMagic", "waterMagic"]) if (rng() < 0.3) skills.push({ id, level: (1 + Math.floor(rng() * 3)) as 1 | 2 | 3 });
      const known = spells.filter(() => rng() < 0.25);
      return leader(state, owner, army(), { power: 1 + Math.floor(rng() * 8), skills, spells: known, mana: Math.floor(rng() * 80), equipped });
    };
    let count = 0;
    for (let n = 0; n < 40; n++) {
      const state = world();
      if (rng() < 0.5) addTown(state, ORDER, ["villageHall", "tavern"], { x: 12, y: 12, owner: 1 });
      state.players[1].resources.gold = Math.floor(rng() * 20_000);
      const attacker = randomHero(state, rng() < 0.5 ? 0 : 1);
      const kind = pick(["monster", "hero", "town"] as const);
      let setup: BattleSetup;
      if (kind === "monster") {
        const m = addMonster(state, { x: 3, y: 2, creature: pick(pool), count: 1 + Math.floor(rng() * 60) });
        setup = versusMonster(attacker.id, m.id);
      } else if (kind === "hero") {
        setup = { attacker: { heroId: attacker.id }, defender: { kind: "hero", heroId: randomHero(state, 1 - attacker.owner).id } };
      } else {
        const fortLevel = (1 + Math.floor(rng() * 3)) as 1 | 2 | 3;
        const town = addTown(state, ORDER, ["villageHall", "fort", "citadel", "castle"].slice(0, 1 + fortLevel), { x: 3, y: 2, owner: null });
        setup = { attacker: { heroId: attacker.id }, defender: { kind: "town", townId: town.id, heroId: null, army: army(), fortLevel, defenderBonuses: [] } };
      }
      const b = createBattle(state, setup);
      state.battle = b;
      for (let step = 0; step < 12 && b.winner === null; step++) {
        each(state, b);
        count++;
        applyAction(state, b, chooseAction(state, b));
      }
    }
    return count;
  }

  it("legal-200", () => {
    const illegal: string[] = [];
    const n = positions((state, b) => {
      const action = chooseAction(state, b);
      if (!isLegal(state, b, action)) illegal.push(JSON.stringify(action));
    });
    expect(n).toBeGreaterThanOrEqual(200);
    expect(illegal).toEqual([]);
  });

  it("pure", () => {
    const changed: number[] = [];
    let i = 0;
    positions((state, b) => {
      const before = [JSON.stringify(state), JSON.stringify(b)];
      chooseAction(state, b);
      if (JSON.stringify(state) !== before[0] || JSON.stringify(b) !== before[1]) changed.push(i);
      i++;
    });
    expect(changed).toEqual([]);
  });
});

describe("quick battle", () => {
  it("quick-equals-stepped", () => {
    // Spec S-5.5: autoResolve and quick battle use the same chooseAction as a battle played step by step.
    const state = world();
    const hero = leader(state, 0, [{ creature: creature("tHeroStack", { speed: 6 }), count: 12 }, { creature: creature("tArcher", { shots: 8, abilities: [{ id: "shooter" }] }), count: 6 }], {
      power: 3,
      spells: ["magicArrow", "bless"],
      mana: 30,
      equipped: { spellbook: "spellbook" },
    });
    const monster = addMonster(state, { x: 3, y: 2, creature: creature("tNeutral", { hp: 15 }), count: 25 });
    const target = { kind: "monster" as const, id: monster.id };
    const a = structuredClone(state);
    const b = structuredClone(state);
    expect(quickBattle(a, hero.id, target).ok).toBe(true);
    expect(startBattle(b, hero.id, target).ok).toBe(true);
    for (let guard = 0; b.battle && b.battle.winner === null && guard < 10_000; guard++) applyAction(b, b.battle, chooseAction(b, b.battle));
    finishBattle(b, b.battle!);
    expect(a.battle).toBeNull();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
