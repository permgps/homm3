// Leaving a battle: the surrender price, who may retreat or surrender and when
// (exitCheck), the one-action end of the battle and the hero's fate after
// finishBattle — the pool, the tavern place and the rehire. Oracle:
// docs/mechanics/retreat-surrender.md (Tests); expected numbers are literals
// with `// brief:` comments, the creatures test-defined by their gold cost.
import { afterEach, describe, expect, it } from "vitest";
import { actionRefusal, applyAction, createBattle, exitCheck, surrenderCost } from ".";
import { CREATURES, FACTIONS, HERO_DEF_NAMES, HEROES, type CreatureDef } from "../content";
import { finishBattle } from "../adventure";
import { hireHero } from "../town";
import type { BattleState, GameState, Hero } from "../core";
import { addHero, addMonster, addTown, flatWorld, versusMonster } from "../testing";

const TEST_HERO = "testExitHero";
const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature of the given gold cost: attack and defense 10, damage 10, health 40, speed 5. */
function priced(id: string, gold: number, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 10, maxDamage: 10, hp: 40, speed: 5, shots: 0, size: 1, abilities: [], cost: { gold }, ...stats };
  added.push(id);
  return id;
}

/** A world of a human player 0 and an AI player 1, both without gold, and the test hero definition (faction order). */
function world(): GameState {
  HEROES[TEST_HERO] = { faction: "order", classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
  const state = flatWorld(16, 16);
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  for (const p of state.players) p.resources.gold = 0;
  return state;
}

/** A test hero: primary skills 0, Diplomacy at `diplomacy` (none at 0), the given machines, nothing else. */
function leader(state: GameState, owner: number, army: Hero["army"], diplomacy = 0, machines: string[] = []): Hero {
  const h = addHero(state, { x: owner === 0 ? 2 : 3, y: 2, owner, army, defId: owner === 0 ? TEST_HERO : undefined });
  h.skills = diplomacy > 0 ? [{ id: "diplomacy", level: diplomacy as 1 | 2 | 3 }] : [];
  h.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
  h.artifacts = { equipped: Object.fromEntries(machines.map((m) => [m, m])), locked: [], backpack: [] };
  h.effects = [];
  return h;
}

/** Hero `a` attacks hero `d`; the battle is the world's, with side 0's first creature stack active. */
function duel(state: GameState, a: Hero, d: Hero): BattleState {
  const b = createBattle(state, { attacker: { heroId: a.id }, defender: { kind: "hero", heroId: d.id } });
  b.activeId = b.units.find((u) => u.side === 0 && u.machine === null)!.id;
  state.battle = b;
  return b;
}

/** Army A of the brief: 20 creatures of cost 60, 5 of cost 300. */
const armyA = (): Hero["army"] => [
  { creature: priced("t60", 60), count: 20 },
  { creature: priced("t300", 300), count: 5 },
];

describe("retreat and surrender", () => {
  it("surrender-price", () => {
    // brief: docs/mechanics/retreat-surrender.md#tests — prices at Diplomacy none / basic / advanced / expert
    const armies: [string, () => Hero["army"], number[]][] = [
      ["A", armyA, [1350, 1080, 810, 540]],
      [
        "B",
        () => [
          { creature: priced("t85", 85), count: 13 },
          { creature: priced("t1203", 1203), count: 2 },
        ],
        [1755, 1404, 1053, 702],
      ],
      [
        "C",
        () => [
          { creature: priced("t60", 60), count: 10 },
          { creature: priced("t300", 300), count: 5 },
        ],
        [1050, 840, 630, 420],
      ],
    ];
    for (const [name, army, prices] of armies) {
      for (const level of [0, 1, 2, 3]) {
        const state = world();
        const b = duel(state, leader(state, 0, army(), level), leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]));
        expect(surrenderCost(state, b, 0), `army ${name}, diplomacy ${level}`).toBe(prices[level]);
      }
    }
    // brief: docs/mechanics/retreat-surrender.md#tests — a wounded top creature counts whole; a summoned stack and a war machine add 0
    const state = world();
    const b = duel(state, leader(state, 0, armyA(), 0, ["ballista"]), leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]));
    b.units.find((u) => u.side === 0 && u.machine === null)!.hp = 20;
    b.units.push({ ...structuredClone(b.units[0]), id: 99, summoned: true, slot: -1 });
    expect(b.units.some((u) => u.machine === "ballista")).toBe(true);
    expect(surrenderCost(state, b, 0)).toBe(1350);
  });

  it("no-surrender-vs-neutral", () => {
    const state = world();
    state.players[0].resources.gold = 100_000;
    const hero = leader(state, 0, armyA());
    const monster = addMonster(state, { x: 3, y: 2, creature: priced("tFoe", 100), count: 5 });
    const b = createBattle(state, versusMonster(hero.id, monster.id));
    b.activeId = b.units.find((u) => u.side === 0)!.id;
    state.battle = b;
    // brief: docs/mechanics/retreat-surrender.md#tests — against a wandering stack: surrender `neutralEnemy`, retreat allowed
    const before = JSON.stringify(state);
    expect(actionRefusal(state, b, { type: "surrender" })).toBe("illegal");
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: false, reason: "neutralEnemy" });
    expect(JSON.stringify(state)).toBe(before);
    expect(exitCheck(state, b, 0, "retreat")).toEqual({ ok: true, cost: 0 });
    // A neutral town's defenders are neutral as well.
    const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall"], { x: 3, y: 3, owner: null });
    const t = createBattle(state, {
      attacker: { heroId: hero.id },
      defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: priced("tFoe", 100), count: 5 }], fortLevel: 0, defenderBonuses: [] },
    });
    t.activeId = t.units.find((u) => u.side === 0)!.id;
    expect(exitCheck(state, t, 0, "surrender")).toEqual({ ok: false, reason: "neutralEnemy" });
    expect(actionRefusal(state, t, { type: "surrender" })).toBe("illegal");
  });

  it("no-surrender-without-gold", () => {
    // brief: docs/mechanics/retreat-surrender.md#tests — 1079 gold, basic Diplomacy, army A: refused `gold`, the state unchanged
    const state = world();
    state.players[0].resources.gold = 1079;
    const b = duel(state, leader(state, 0, armyA(), 1), leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]));
    const before = JSON.stringify(state);
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: false, reason: "gold" });
    expect(actionRefusal(state, b, { type: "surrender" })).toBe("illegal");
    expect(JSON.stringify(state)).toBe(before);
    // brief: docs/mechanics/retreat-surrender.md#tests — with 1080 it succeeds: 0 gold left, the enemy player 1080 more
    state.players[0].resources.gold = 1080;
    state.players[1].resources.gold = 500;
    expect(actionRefusal(state, b, { type: "surrender" })).toBeNull();
    applyAction(state, b, { type: "surrender" });
    finishBattle(state, b);
    expect(state.players.map((p) => p.resources.gold)).toEqual([0, 1580]);
  });

  it("surrender-one-action", () => {
    const state = world();
    state.players[0].resources.gold = 5000;
    const a = leader(state, 0, armyA(), 1);
    const d = leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]);
    const b = duel(state, a, d);
    const cost = surrenderCost(state, b, 0);
    // brief: docs/mechanics/retreat-surrender.md#tests — army A at basic Diplomacy: 1080
    expect(cost).toBe(1080);
    const events = applyAction(state, b, { type: "surrender" });
    // The battle ends in this one action: no unit of the other side acted, nothing waits for its answer.
    expect(events).toEqual([
      { type: "heroSurrendered", side: 0, heroId: a.id, cost: 1080 },
      { type: "battleEnded", winner: 1 },
    ]);
    expect(b.sides[0].exit).toEqual({ kind: "surrender", cost: 1080 });
    expect(b.winner).toBe(1);
    finishBattle(state, b);
    expect(state.battle).toBeNull();
    expect(state.players[0].resources.gold).toBe(5000 - 1080);
    expect(JSON.stringify(state)).not.toMatch(/surrender/i);
    // brief: docs/mechanics/retreat-surrender.md#tests — the surrendered hero is in tavern place 1 with its surviving stacks, at full health
    const entry = state.heroPool.find((e) => e.defId === TEST_HERO);
    expect(entry?.saved?.army).toEqual(armyA());
    expect(state.players[0].tavern[0]).toBe(TEST_HERO);
    expect(state.heroes.some((h) => h.id === a.id)).toBe(false);
  });

  it("retreat-to-pool", () => {
    const state = world();
    const a = leader(state, 0, armyA(), 2, ["ballista"]);
    a.level = 7;
    a.exp = 9000;
    a.spells = ["magicArrow"];
    a.mana = 13;
    a.artifacts.equipped.spellbook = "spellbook";
    const d = leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]);
    const dExp = d.exp;
    const b = duel(state, a, d);
    // One of the retreating hero's creatures died before the retreat: the winner gets its points, not the hero bonus.
    const mine = b.units.find((u) => u.side === 0 && u.machine === null)!;
    mine.count -= 1;
    const aExp = a.exp;
    expect(applyAction(state, b, { type: "retreat" })).toEqual([
      { type: "heroRetreated", side: 0, heroId: a.id },
      { type: "battleEnded", winner: 1 },
    ]);
    expect(b.sides[0].exit).toEqual({ kind: "retreat" });
    finishBattle(state, b);
    // brief: docs/mechanics/retreat-surrender.md#tests — off the map; level, skills, artifacts, book, spells and mana unchanged; 0 experience
    expect(state.heroes.some((h) => h.id === a.id)).toBe(false);
    const saved = state.heroPool.find((e) => e.defId === TEST_HERO)?.saved;
    expect(saved).toMatchObject({ level: 7, exp: 9000, skills: [{ id: "diplomacy", level: 2 }], spells: ["magicArrow"], mana: 13 });
    expect(saved?.artifacts.equipped).toEqual({ ballista: "ballista", spellbook: "spellbook" });
    // The army is lost: the hero comes back with 1 creature of its first default stack (RETREAT_ARMY_COUNT).
    expect(saved?.army).toEqual([{ creature: FACTIONS.order.creatures[1].base, count: 1 }]);
    // brief: docs/mechanics/retreat-surrender.md#tests — the winner gained the killed creatures' points and not 500
    expect(d.exp - dExp).toBeGreaterThan(0);
    expect(d.exp - dExp).toBeLessThan(500);
    expect(saved?.exp).toBe(aExp);
  });

  it("tavern-rehire", () => {
    const state = world();
    const faction = Object.keys(FACTIONS)[0];
    const home = addTown(state, faction, [...FACTIONS[faction].startingBuildings, "tavern"], { x: 10, y: 10, owner: 0 });
    state.players[0].tavern = ["someHero", "otherHero"];
    state.players[0].tavernRefill = [true, true];
    const a = leader(state, 0, armyA(), 3);
    a.level = 5;
    const b = duel(state, a, leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]));
    applyAction(state, b, { type: "retreat" });
    finishBattle(state, b);
    // brief: docs/mechanics/retreat-surrender.md#tests — the hero takes its player's tavern place 1 (index 0)
    expect(state.players[0].tavern[0]).toBe(TEST_HERO);
    expect(state.players[0].tavernRefill[0]).toBe(false);
    // hireHero re-creates it from the pool entry with its level and skills, and its one creature.
    state.players[0].resources.gold = 10_000;
    expect(hireHero(state, { townId: home.id, slot: 0 }).ok).toBe(true);
    const back = state.heroes.find((h) => h.defId === TEST_HERO)!;
    expect(back).toMatchObject({ level: 5, skills: [{ id: "diplomacy", level: 3 }], army: [{ creature: FACTIONS.order.creatures[1].base, count: 1 }] });
    expect(state.heroPool.some((e) => e.defId === TEST_HERO)).toBe(false);
  });

  it("exit-reasons", () => {
    const state = world();
    state.players[0].resources.gold = 100_000;
    const a = leader(state, 0, armyA(), 0, ["ballista", "ammoCart"]);
    const monster = addMonster(state, { x: 3, y: 2, creature: priced("tFoe", 100), count: 5 });
    const m = createBattle(state, versusMonster(a.id, monster.id));
    state.battle = m;
    const ownUnit = (b: BattleState) => b.units.find((u) => u.side === 0 && u.machine === null)!.id;
    const foeUnit = (b: BattleState) => b.units.find((u) => u.side === 1 && u.machine === null)!.id;
    // brief: docs/mechanics/retreat-surrender.md#tests — the wandering stack's side: both `noHero`
    m.activeId = foeUnit(m);
    expect(exitCheck(state, m, 1, "retreat")).toEqual({ ok: false, reason: "noHero" });
    expect(exitCheck(state, m, 1, "surrender")).toEqual({ ok: false, reason: "noHero" });
    // brief: docs/mechanics/retreat-surrender.md#tests — on the enemy's turn: `notNow`; the first failing reason wins (surrender: `neutralEnemy`)
    expect(exitCheck(state, m, 0, "retreat")).toEqual({ ok: false, reason: "notNow" });
    expect(exitCheck(state, m, 0, "surrender")).toEqual({ ok: false, reason: "neutralEnemy" });

    const d = leader(state, 1, [{ creature: priced("tFoe", 100), count: 5 }]);
    const b = duel(state, a, d);
    // `gold` before `notNow`: on the enemy's turn without the price the reason is `gold`.
    state.players[0].resources.gold = 0;
    b.activeId = foeUnit(b);
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: false, reason: "gold" });
    state.players[0].resources.gold = 100_000;
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: false, reason: "notNow" });
    // brief: docs/mechanics/retreat-surrender.md#tests — during the tactics phase: both `notNow`
    b.activeId = ownUnit(b);
    b.phase = "tactics";
    expect(exitCheck(state, b, 0, "retreat")).toEqual({ ok: false, reason: "notNow" });
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: false, reason: "notNow" });
    b.phase = "fight";
    // On its own creature's turn: allowed, `cost` the surrender price.
    expect(exitCheck(state, b, 0, "surrender")).toEqual({ ok: true, cost: surrenderCost(state, b, 0) });
    expect(exitCheck(state, b, 0, "retreat")).toEqual({ ok: true, cost: 0 });
    // brief: docs/mechanics/retreat-surrender.md#tests — on the side's ballista turn: allowed
    b.activeId = b.units.find((u) => u.machine === "ballista" && u.side === 0)!.id;
    expect(exitCheck(state, b, 0, "retreat")).toEqual({ ok: true, cost: 0 });

    // brief: docs/mechanics/retreat-surrender.md#tests — a visiting hero defending its town: both `notNow`; the attacker may retreat
    const town = addTown(state, Object.keys(FACTIONS)[0], ["villageHall"], { x: 3, y: 4, owner: 1 });
    const t = createBattle(state, {
      attacker: { heroId: a.id },
      defender: { kind: "town", townId: town.id, heroId: d.id, army: [], fortLevel: 0, defenderBonuses: [] },
    });
    t.activeId = foeUnit(t);
    expect(exitCheck(state, t, 1, "retreat")).toEqual({ ok: false, reason: "notNow" });
    state.players[1].resources.gold = 100_000;
    expect(exitCheck(state, t, 1, "surrender")).toEqual({ ok: false, reason: "notNow" });
    t.activeId = ownUnit(t);
    expect(exitCheck(state, t, 0, "retreat")).toEqual({ ok: true, cost: 0 });
  });
});
