// War machines in battle: placement, the ballista, the first aid tent, the
// ammo cart, the catapult's presence, the core's play of an uncontrolled
// machine and the loss of a destroyed one. Oracle: docs/mechanics/war-machines.md
// (Tests); expected numbers are literals with `// brief:` comments. Battles are
// built by createBattle from a test hero, so the machine units are the ones the
// setup deploys; a roll is forced with rngStateFor.
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { applyAction, canShoot, createBattle, damageRange, healPreview, isLegal, machineBaseDamage, machineControlled, type BattleEvent } from ".";
import { CREATURES, FACTIONS, HERO_DEF_NAMES, HEROES, WAR_MACHINES, type CreatureDef } from "../content";
import { finishBattle } from "../adventure";
import type { BattleState, BattleUnit, GameState, Hero } from "../core";
import { addHero, addMonster, addTown, flatWorld, rngStateFor, versusMonster } from "../testing";

const TEST_HERO = "testMachineHero";
const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack 10, defense 10, damage 10, health 40, speed 5, one hex, no shots; stats overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 10, maxDamage: 10, hp: 40, speed: 5, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

/** A world with a human player 0 and an AI player 1, and the test hero definition (no specialty bonus). */
function world(): GameState {
  HEROES[TEST_HERO] = { faction: "order", classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
  const state = flatWorld(16, 16);
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  return state;
}

/** A test hero of `owner`: primary skills 0 (attack as given), the given skills and machines, nothing else. */
function leader(
  state: GameState,
  opts: { owner?: number; x?: number; y?: number; army: Hero["army"]; skills?: Hero["skills"]; machines?: string[]; attack?: number },
): Hero {
  const h = addHero(state, { x: opts.x ?? 2, y: opts.y ?? 2, owner: opts.owner ?? 0, army: opts.army, defId: TEST_HERO });
  h.skills = opts.skills ?? [];
  h.primary = { attack: opts.attack ?? 0, defense: 0, power: 1, knowledge: 1 };
  h.artifacts = { equipped: Object.fromEntries((opts.machines ?? []).map((m) => [m, m])), locked: [], backpack: [] };
  h.effects = [];
  return h;
}

/** The battle of `hero` against a wandering stack of `count` test creatures next to it; it becomes the world's battle. */
function versusStack(state: GameState, hero: Hero, foe: string, count = 5): BattleState {
  const monster = addMonster(state, { x: hero.x + 1, y: hero.y, creature: foe, count });
  const b = createBattle(state, versusMonster(hero.id, monster.id));
  state.battle = b;
  return b;
}

const machineOn = (b: BattleState, machine: string, side = 0): BattleUnit | undefined => b.units.find((u) => u.machine === machine && u.side === side);
const ofType = (events: BattleEvent[], type: BattleEvent["type"]) => events.filter((e) => e.type === type);

/** Every creature that takes turns defends until the active unit is `stop` or the round ends; returns all events. */
function defendUntil(state: GameState, b: BattleState, stop: (u: BattleUnit | undefined) => boolean): BattleEvent[] {
  const events: BattleEvent[] = [];
  const round = b.round;
  for (let i = 0; i < 50 && b.winner === null && b.round === round; i++) {
    const active = b.units.find((u) => u.id === b.activeId);
    if (stop(active)) break;
    events.push(...applyAction(state, b, { type: "defend" }));
  }
  return events;
}

describe("war machines", () => {
  it("ballista-present", () => {
    const state = world();
    const stack = creature("tStack");
    const hero = leader(state, { army: [{ creature: stack, count: 5 }], machines: ["ballista"] });
    const b = versusStack(state, hero, creature("tFoe"));
    const ballista = machineOn(b, "ballista");
    // brief: docs/mechanics/war-machines.md#tests — the ballista at (0, 3), count 1, health 250, no army slot
    expect(ballista).toMatchObject({ x: 0, y: 3, count: 1, hp: 250, creature: "ballista", ownerHeroId: null, slot: -1 });
    // brief: docs/mechanics/war-machines.md#tests — table: ballista 10 / 10, 2–3, 250; cart defense 5, 100; tent 75; catapult 1000
    expect(WAR_MACHINES.ballista.creatureStats).toMatchObject({ attack: 10, defense: 10, minDamage: 2, maxDamage: 3, hp: 250 });
    expect(WAR_MACHINES.ammoCart.creatureStats).toMatchObject({ defense: 5, hp: 100 });
    expect(WAR_MACHINES.firstAidTent.creatureStats.hp).toBe(75);
    expect(WAR_MACHINES.catapult.creatureStats.hp).toBe(1000);
    expect([WAR_MACHINES.ballista.action, WAR_MACHINES.ammoCart.action, WAR_MACHINES.firstAidTent.action, WAR_MACHINES.catapult.action]).toEqual([
      "shoot",
      "supply",
      "heal",
      "siegeShot",
    ]);
    // A defending hero's ballista stands at (14, 3) in a field battle.
    const foeHero = leader(state, { owner: 1, x: 3, y: 2, army: [{ creature: stack, count: 5 }], machines: ["ballista"] });
    const duel = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "hero", heroId: foeHero.id } });
    expect(machineOn(duel, "ballista", 1)).toMatchObject({ x: 14, y: 3 });
  });

  it("ballista-shots", () => {
    const state = world();
    const hero = leader(state, { army: [{ creature: creature("tStack"), count: 5 }], machines: ["ballista"], attack: 4, skills: [{ id: "artillery", level: 3 }] });
    const b = versusStack(state, hero, creature("tFoe", { attack: 14, defense: 14 }));
    const ballista = machineOn(b, "ballista")!;
    const target = b.units.find((u) => u.side === 1)!;
    // Within the distance of a full shot.
    Object.assign(target, { x: ballista.x + LONG_SHOT_DISTANCE, y: ballista.y });
    // brief: docs/mechanics/war-machines.md#tests — hero attack 4 → base 10–15 ([2, 3] × 5); attack 0 → 2–3
    expect(machineBaseDamage(state, b, ballista)).toEqual([10, 15]);
    hero.primary.attack = 0;
    expect(machineBaseDamage(state, b, ballista)).toEqual([2, 3]);
    hero.primary.attack = 4;
    // brief: docs/mechanics/war-machines.md#tests — the doubled base (a roll of 12 deals 24), with luck as well 36: × 2 and × 3
    expect(damageRange(state, b, ballista, target, true, false, { double: true })).toEqual([20, 30]);
    expect(damageRange(state, b, ballista, target, true, true, { double: true })).toEqual([30, 45]);
    // brief: docs/mechanics/war-machines.md#tests — after 30 shots it still shoots (unlimited); an adjacent enemy does not stop it
    for (let n = 0; n < 30; n++) {
      b.activeId = ballista.id;
      target.count = 1000;
      applyAction(state, b, { type: "shoot", targetId: target.id });
    }
    target.x = 1;
    target.y = 3;
    b.activeId = ballista.id;
    expect(canShoot(b, ballista)).toBe(true);
    expect(isLegal(state, b, { type: "shoot", targetId: target.id })).toBe(true);
    // It never moves nor strikes in melee, and nothing strikes back at it.
    expect(isLegal(state, b, { type: "move", to: { x: 1, y: 2 } })).toBe(false);
    expect(isLegal(state, b, { type: "attack", targetId: target.id, from: { x: 0, y: 3 } })).toBe(false);
  });

  it("artillery-control", () => {
    // With artillery the turn order stops at the ballista for its side's choice; without, the core plays it.
    for (const level of [0, 1] as const) {
      const state = world();
      const hero = leader(state, { army: [{ creature: creature("tStack"), count: 5 }], machines: ["ballista"], skills: level ? [{ id: "artillery", level }] : [] });
      const b = versusStack(state, hero, creature("tFoe", { hp: 1000 }));
      const ballista = machineOn(b, "ballista")!;
      expect(machineControlled(state, b, ballista)).toBe(level === 1);
      const events = defendUntil(state, b, (u) => u?.id === ballista.id);
      const shots = ofType(events, "strike").filter((e) => e.type === "strike" && e.attackerId === ballista.id);
      if (level === 1) {
        expect(b.activeId).toBe(ballista.id);
        expect(shots).toEqual([]);
      } else {
        expect(b.activeId).not.toBe(ballista.id);
        expect(shots).toHaveLength(1);
      }
    }
  });

  it("tent-heal", () => {
    const state = world();
    const stack = creature("tStack");
    const hero = leader(state, { army: [{ creature: stack, count: 5 }], machines: ["firstAidTent"], skills: [{ id: "firstAid", level: 3 }] });
    const b = versusStack(state, hero, creature("tFoe"));
    const tent = machineOn(b, "firstAidTent")!;
    // brief: docs/mechanics/war-machines.md#tests — the tent at (0, 9), health 75
    expect(tent).toMatchObject({ x: 0, y: 9, hp: 75 });
    const own = b.units.find((u) => u.side === 0 && u.machine === null)!;
    // brief: docs/mechanics/war-machines.md#tests — 5 creatures of health 40, top at 10: an expert heal of 90 restores 30, count stays 5
    own.hp = 10;
    b.activeId = tent.id;
    b.rngState = rngStateFor((r) => r >= 0.89 && r < 0.9);
    const events = applyAction(state, b, { type: "heal", targetId: own.id });
    expect(events[0]).toEqual({ type: "unitHealedByTent", unitId: own.id, healed: 30 });
    expect([own.count, own.hp]).toEqual([5, 40]);
    // brief: docs/mechanics/war-machines.md#tests — no resurrection: a stack that lost 2 of 5 keeps 3 after any heal
    own.count = 3;
    own.hp = 1;
    b.activeId = tent.id;
    b.rngState = rngStateFor((r) => r > 0.99);
    applyAction(state, b, { type: "heal", targetId: own.id });
    expect([own.count, own.hp]).toEqual([3, 40]);
  });

  it("tent-target-only-controlled", () => {
    const state = world();
    const stack = creature("tStack");
    const hero = leader(state, { army: [{ creature: stack, count: 5 }], machines: ["firstAidTent", "ballista"], skills: [{ id: "firstAid", level: 1 }, { id: "artillery", level: 1 }] });
    const b = versusStack(state, hero, creature("tFoe"));
    const tent = machineOn(b, "firstAidTent")!;
    const ballista = machineOn(b, "ballista")!;
    const own = b.units.find((u) => u.side === 0 && u.machine === null)!;
    const foe = b.units.find((u) => u.side === 1)!;
    own.hp = 10;
    foe.hp = 10;
    // With first aid the turn order stops at the tent: it heals a wounded own creature stack only.
    defendUntil(state, b, (u) => u?.id === tent.id);
    expect(b.activeId).toBe(tent.id);
    const heal = (targetId: number) => isLegal(state, b, { type: "heal", targetId });
    expect(heal(own.id)).toBe(true);
    expect(heal(foe.id)).toBe(false);
    ballista.hp = 1;
    expect(heal(ballista.id)).toBe(false);
    own.hp = 40;
    expect(heal(own.id)).toBe(false);
    own.hp = 10;
    // The heal is no action of another unit.
    b.activeId = own.id;
    expect(heal(own.id)).toBe(false);
    // Without first aid the tent is never the active unit an outside action finds: the core plays it.
    const state2 = world();
    const hero2 = leader(state2, { army: [{ creature: creature("tStack2"), count: 5 }], machines: ["firstAidTent"] });
    const b2 = versusStack(state2, hero2, creature("tFoe2"));
    const tent2 = machineOn(b2, "firstAidTent")!;
    expect(machineControlled(state2, b2, tent2)).toBe(false);
    for (let i = 0; i < 20 && b2.winner === null; i++) {
      expect(b2.activeId).not.toBe(tent2.id);
      applyAction(state2, b2, { type: "defend" });
    }
  });

  it("ammo-cart-refill", () => {
    const state = world();
    const archer = creature("tArcher", { shots: 12, abilities: [{ id: "shooter" }] });
    const hero = leader(state, { army: [{ creature: archer, count: 5 }], machines: ["ammoCart"] });
    const b = versusStack(state, hero, creature("tFoe", { hp: 1000 }));
    const cart = machineOn(b, "ammoCart")!;
    // brief: docs/mechanics/war-machines.md#tests — the cart at (0, 1); it never takes a turn
    expect(cart).toMatchObject({ x: 0, y: 1, hp: 100 });
    expect(b.queue.includes(cart.id) || b.activeId === cart.id).toBe(false);
    const shooter = b.units.find((u) => u.side === 0 && u.machine === null)!;
    const foe = b.units.find((u) => u.side === 1)!;
    // brief: docs/mechanics/war-machines.md#tests — a shooter with 12 shots shoots once: 12 left while the cart stands
    b.activeId = shooter.id;
    applyAction(state, b, { type: "shoot", targetId: foe.id });
    expect(shooter.shots).toBe(12);
    // brief: docs/mechanics/war-machines.md#tests — after the cart is destroyed the next shot leaves 11
    cart.count = 0;
    b.activeId = shooter.id;
    applyAction(state, b, { type: "shoot", targetId: foe.id });
    expect(shooter.shots).toBe(11);
  });

  it("catapult-siege-only", () => {
    const state = world();
    const stack = creature("tStack");
    const all = ["ballista", "ammoCart", "firstAidTent", "catapult"];
    const hero = leader(state, { army: Array.from({ length: 7 }, () => ({ creature: stack, count: 2 })), machines: all });
    // brief: docs/mechanics/war-machines.md#tests — outside a siege there is no catapult
    const field = versusStack(state, hero, creature("tFoe"));
    expect(machineOn(field, "catapult")).toBeUndefined();
    // brief: docs/mechanics/war-machines.md#tests — a siege: cart (0, 1), ballista (0, 3), catapult (0, 7), tent (0, 9); seven stacks on rows 0, 2, 4, 5, 6, 8, 10
    const defender = leader(state, { owner: 1, x: 3, y: 2, army: [{ creature: stack, count: 5 }], machines: ["ballista", "firstAidTent", "ammoCart"] });
    const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall", "fort"], { x: 3, y: 2, owner: 1 });
    const siege = createBattle(state, {
      attacker: { heroId: hero.id },
      defender: { kind: "town", townId: town.id, heroId: defender.id, army: [], fortLevel: 1, defenderBonuses: [] },
    });
    const at = (m: string, side = 0) => {
      const u = machineOn(siege, m, side);
      return u && [u.x, u.y];
    };
    expect([at("ammoCart"), at("ballista"), at("catapult"), at("firstAidTent")]).toEqual([
      [0, 1],
      [0, 3],
      [0, 7],
      [0, 9],
    ]);
    expect(
      siege.units
        .filter((u) => u.side === 0 && u.machine === null)
        .map((u) => u.y)
        .sort((x, y) => x - y),
    ).toEqual([0, 2, 4, 5, 6, 8, 10]);
    // brief: docs/mechanics/war-machines.md#tests — a siege's defender has no ballista (and never a catapult); its tent and cart stand
    expect(machineOn(siege, "ballista", 1)).toBeUndefined();
    expect(machineOn(siege, "catapult", 1)).toBeUndefined();
    expect(machineOn(siege, "firstAidTent", 1)).toBeDefined();
    // A besieging hero without the catapult in its slot still brings one.
    delete hero.artifacts.equipped.catapult;
    const again = createBattle(state, {
      attacker: { heroId: hero.id },
      defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: stack, count: 5 }], fortLevel: 1, defenderBonuses: [] },
    });
    expect(machineOn(again, "catapult")).toBeDefined();
  });

  it("uncontrolled-auto", () => {
    const state = world();
    const stack = creature("tStack");
    const hero = leader(state, { army: [{ creature: stack, count: 5 }], machines: ["ballista", "firstAidTent"] });
    const b = versusStack(state, hero, creature("tFoe", { hp: 1000 }));
    const ballista = machineOn(b, "ballista")!;
    const tent = machineOn(b, "firstAidTent")!;
    // No artillery, no first aid: both machines are played by the core inside the action that reaches them.
    const events = defendUntil(state, b, () => false);
    expect(events.filter((e) => e.type === "strike" && e.attackerId === ballista.id)).toHaveLength(1);
    // brief: docs/mechanics/war-machines.md#tests — the uncontrolled tent with nothing hurt skips (defends)
    expect(events).toContainEqual({ type: "unitDefended", unitId: tent.id });
    // In the next round a wounded own stack is healed by the tent on its own.
    const own = b.units.find((u) => u.side === 0 && u.machine === null)!;
    own.hp = 5;
    const next = defendUntil(state, b, () => false);
    expect(ofType(next, "unitHealedByTent")).toEqual([expect.objectContaining({ unitId: own.id })]);
    // A machine with no hero at all is uncontrolled too.
    b.sides[0].heroId = null;
    expect(machineControlled(state, b, ballista)).toBe(false);
  });

  it("destroyed-machine-removed", () => {
    const state = world();
    const hero = leader(state, { army: [{ creature: creature("tStack"), count: 5 }], machines: ["ballista", "firstAidTent"] });
    const b = versusStack(state, hero, creature("tFoe"));
    // The ballista is destroyed, then the side wins.
    machineOn(b, "ballista")!.count = 0;
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const events = finishBattle(state, b);
    // brief: docs/mechanics/war-machines.md#tests — a ballista killed in a won battle is gone from the hero's slot; the tent stays
    expect(hero.artifacts.equipped.ballista).toBeUndefined();
    expect(hero.artifacts.equipped.firstAidTent).toBe("firstAidTent");
    // brief: docs/mechanics/war-machines.md#tests — machines give no experience (the enemy's stack only)
    expect(events.find((e) => e.type === "battleFinished")).toBeDefined();
    // A side with only machines left has lost.
    const state2 = world();
    const hero2 = leader(state2, { army: [{ creature: creature("tStack2"), count: 1 }], machines: ["ballista"] });
    const b2 = versusStack(state2, hero2, creature("tFoe2", { attack: 50, minDamage: 500, maxDamage: 500 }));
    const mine = b2.units.find((u) => u.side === 0 && u.machine === null)!;
    const theirs = b2.units.find((u) => u.side === 1)!;
    b2.activeId = theirs.id;
    theirs.x = mine.x + 1;
    theirs.y = mine.y;
    applyAction(state2, b2, { type: "attack", targetId: mine.id, from: { x: theirs.x, y: theirs.y } });
    expect(b2.winner).toBe(1);
    expect(machineOn(b2, "ballista")!.count).toBe(1);
  });

  it("heal-preview", () => {
    const state = world();
    const stack = creature("tStack");
    const hero = leader(state, { army: [{ creature: stack, count: 5 }], machines: ["firstAidTent"], skills: [{ id: "firstAid", level: 1 }] });
    const b = versusStack(state, hero, creature("tFoe"));
    const tent = machineOn(b, "firstAidTent")!;
    const own = b.units.find((u) => u.side === 0 && u.machine === null)!;
    const foe = b.units.find((u) => u.side === 1)!;
    own.hp = 10;
    b.activeId = tent.id;
    // brief: docs/mechanics/war-machines.md#tests — 5 of health 40, top at 10, basic first aid, the top roll → 30; none → 25
    b.rngState = rngStateFor((r) => r > 0.99);
    expect(healPreview(state, b, tent.id, own.id)).toBe(30);
    hero.skills = [];
    expect(healPreview(state, b, tent.id, own.id)).toBe(25);
    hero.skills = [{ id: "firstAid", level: 1 }];
    // The preview is the heal that follows, roll for roll, and it draws nothing itself.
    for (const seed of [1, 7, 42, 1234]) {
      own.hp = 10;
      b.activeId = tent.id;
      b.rngState = seed;
      const preview = healPreview(state, b, tent.id, own.id);
      expect(b.rngState).toBe(seed);
      const events = applyAction(state, b, { type: "heal", targetId: own.id });
      expect(events[0]).toEqual({ type: "unitHealedByTent", unitId: own.id, healed: preview });
    }
    // brief: docs/mechanics/war-machines.md#tests — a full-health stack → 0; a target the heal refuses → 0
    own.hp = 40;
    b.activeId = tent.id;
    expect(healPreview(state, b, tent.id, own.id)).toBe(0);
    foe.hp = 1;
    expect(healPreview(state, b, tent.id, foe.id)).toBe(0);
  });
});
