// Siege: the walls, gate and towers of a besieged town, the catapult, the
// towers' volley, the wall's effect on movement, the capture, the layout model,
// the town's defender bonuses and the generator's fortified neutral town.
// Oracle: docs/mechanics/siege.md (Tests), read only; expected numbers are
// literals with `// brief:` comments. A roll is forced with rngStateFor (one
// predicate per battle draw, in draw order).
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  buildSiege,
  catapultHitChance,
  chooseAction,
  createBattle,
  reachable,
  townStructures,
  towerVolley,
  type BattleEvent,
} from ".";
import { CREATURES, FACTIONS, HERO_DEF_NAMES, HEROES, SIEGE_LAYOUTS, type CreatureDef, type SiegeLayoutDef } from "../content";
import { total, unitBonuses } from "../bonus";
import { battleSetup, finishBattle, startBattle } from "../adventure";
import { generateGame } from "../mapgen";
import type { BattleState, BattleUnit, BonusSpec, GameState, Hero, TownObject } from "../core";
import { addHero, addTown, flatWorld, gameOptions, rngStateFor } from "../testing";

const TEST_HERO = "testSiegeHero";
const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
  delete HEROES[TEST_HERO];
  delete HERO_DEF_NAMES[TEST_HERO];
});

/** A test creature: attack 10, defense 10, damage 10, health 100, speed 5, one hex, no shots; stats overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 10, maxDamage: 10, hp: 100, speed: 5, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

const at = (x: number, y: number) => y * 15 + x;
const ORDER = Object.keys(FACTIONS)[0];

type Siege = { state: GameState; b: BattleState; hero: Hero; town: TownObject; catapult: BattleUnit };

/**
 * A human player 0's test hero (skills as given, attack 0) besieging player 1's
 * town of `built` with a garrison of one test stack, at fort level `fortLevel`
 * (or the given layout's siege put into the battle); the battle is the world's.
 */
function besiege(opts: { fortLevel?: 1 | 2 | 3; ballistics?: 0 | 1 | 2 | 3; built?: string[]; layout?: SiegeLayoutDef; garrison?: string; army?: string } = {}): Siege {
  HEROES[TEST_HERO] = { faction: "order", classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
  HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
  const state = flatWorld(16, 16);
  state.players[0].isHuman = true;
  state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: false });
  const level = opts.ballistics ?? 0;
  const hero = addHero(state, { x: 2, y: 2, owner: 0, army: [{ creature: opts.army ?? creature("tAttacker", { speed: 9 }), count: 5 }], defId: TEST_HERO });
  hero.skills = level > 0 ? [{ id: "ballistics", level: level as 1 | 2 | 3 }] : [];
  hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  hero.effects = [];
  const fortLevel = opts.fortLevel ?? 1;
  const town = addTown(state, ORDER, opts.built ?? ["villageHall", "fort"], { x: 3, y: 2, owner: 1 });
  town.garrison = [{ creature: opts.garrison ?? creature("tDefender", { speed: 4 }), count: 5 }];
  const b = createBattle(state, {
    attacker: { heroId: hero.id },
    defender: { kind: "town", townId: town.id, heroId: null, army: structuredClone(town.garrison), fortLevel, defenderBonuses: [] },
  });
  if (opts.layout) {
    b.siege = buildSiege(opts.layout, fortLevel);
    b.obstacles = [...(opts.layout.fixed ?? [])];
  }
  state.battle = b;
  return { state, b, hero, town, catapult: b.units.find((u) => u.machine === "catapult")! };
}

const fired = (events: BattleEvent[]) => events.filter((e) => e.type === "catapultFired");
const wall = (b: BattleState, id: string) => b.siege!.walls.find((w) => w.id === id)!;

/** The catapult's shot at `segment` with the given draws forced. */
function shoot(s: Siege, segment: string, ...draws: ((r: number) => boolean)[]): BattleEvent[] {
  s.b.activeId = s.catapult.id;
  s.b.rngState = rngStateFor(...draws);
  return applyAction(s.state, s.b, { type: "catapultShot", segment });
}
const any = () => true;

/** Every unit defends until the round after the current one starts (or the battle ends); returns the events. */
function playRound(s: Siege): BattleEvent[] {
  const events: BattleEvent[] = [];
  const round = s.b.round;
  for (let i = 0; i < 60 && s.b.winner === null && s.b.round === round; i++) events.push(...applyAction(s.state, s.b, { type: "defend" }));
  return events;
}

describe("siege", () => {
  it("segment-destroyed-after-hits", () => {
    // brief: docs/mechanics/siege.md#tests — fort 1: segments 2, gate 2, no keep; fort 2: the same and keep 2; fort 3: segments 3
    const one = buildSiege(SIEGE_LAYOUTS.standard, 1);
    expect([one.walls.map((w) => w.hp), one.gate.hp, one.towers]).toEqual([[2, 2, 2, 2], 2, []]);
    const two = buildSiege(SIEGE_LAYOUTS.standard, 2);
    expect([two.walls.map((w) => w.hp), two.gate.hp, two.towers]).toEqual([[2, 2, 2, 2], 2, [{ id: "keep", hp: 2, alive: true }]]);
    const three = buildSiege(SIEGE_LAYOUTS.standard, 3);
    expect([three.walls.map((w) => w.hp), three.gate.hp, three.towers.map((t) => t.hp)]).toEqual([[3, 3, 3, 3], 2, [2]]);

    // brief: docs/mechanics/siege.md#tests — expert ballistics, every shot a hit (2 points): 2 hits at fort level 3
    const hit = (r: number) => r < 0.75;
    const s3 = besiege({ fortLevel: 3, ballistics: 3 });
    const shots3 = fired(shoot(s3, "upper", hit, any, hit, any));
    expect(shots3).toEqual([
      { type: "catapultFired", segment: "upper", hit: true, struck: "upper", damage: 2 },
      { type: "catapultFired", segment: "upper", hit: true, struck: "upper", damage: 2 },
    ]);
    expect(wall(s3.b, "upper").hp).toBe(0);
    // brief: docs/mechanics/siege.md#tests — 1 hit at fort level 1; the second shot goes to `upperMiddle` (ring order)
    const s1 = besiege({ fortLevel: 1, ballistics: 3 });
    const shots1 = fired(shoot(s1, "upper", hit, any, hit, any));
    expect(shots1.map((e) => e.type === "catapultFired" && [e.segment, e.struck, e.damage])).toEqual([
      ["upper", "upper", 2],
      ["upperMiddle", "upperMiddle", 2],
    ]);
    expect([wall(s1.b, "upper").hp, wall(s1.b, "upperMiddle").hp]).toEqual([0, 0]);
    // brief: docs/mechanics/siege.md#tests — the gate falls to 1 expert hit
    const g = besiege({ fortLevel: 1, ballistics: 3 });
    shoot(g, "gate", (r) => r < 0.4, any, (r) => r > 0.99, any);
    expect(g.b.siege!.gate.hp).toBe(0);
  });

  it("gate-blocks-attackers", () => {
    const s = besiege();
    const walker = s.b.units.find((u) => u.side === 0 && u.machine === null)!;
    walker.x = 8;
    walker.y = 5;
    const reach = reachable(s.state, s.b, walker);
    // brief: docs/mechanics/siege.md#tests — an attacker's path through the gate (9, 5) is refused while it stands
    expect(reach.has(at(9, 5))).toBe(false);
    expect(reach.has(at(10, 5))).toBe(false);
    // No hex beyond the wall is reached: segments and the indestructible pieces (row 2's (10, 2)) close it.
    for (const i of reach.keys()) expect(i % 15, `hex ${i}`).toBeLessThan(12);
    expect(reach.has(at(10, 2))).toBe(false);
    expect(reach.has(at(11, 2))).toBe(false);
    s.b.activeId = walker.id;
    const before = JSON.stringify(s.state);
    expect(applyAction(s.state, s.b, { type: "move", to: { x: 10, y: 5 } })).toEqual([]);
    expect(JSON.stringify(s.state)).toBe(before);
  });

  it("gate-passes-defenders", () => {
    const s = besiege();
    const defender = s.b.units.find((u) => u.side === 1 && u.machine === null)!;
    defender.x = 10;
    defender.y = 5;
    // brief: docs/mechanics/siege.md#tests — a defender stack walks through the gate hex (9, 5) from (10, 5) to (8, 5)
    expect(reachable(s.state, s.b, defender).has(at(8, 5))).toBe(true);
    s.b.activeId = defender.id;
    const events = applyAction(s.state, s.b, { type: "move", to: { x: 8, y: 5 } });
    expect(events.find((e) => e.type === "unitMoved")).toMatchObject({ unitId: defender.id, path: expect.arrayContaining([{ x: 9, y: 5 }]) });
    expect([defender.x, defender.y]).toEqual([8, 5]);
  });

  it("destroyed-gate-open", () => {
    const s = besiege();
    const walker = s.b.units.find((u) => u.side === 0 && u.machine === null)!;
    walker.x = 8;
    walker.y = 5;
    s.b.siege!.gate.hp = 0;
    // brief: docs/mechanics/siege.md#tests — after the gate is destroyed the attacker's path through (9, 5) is found
    expect(reachable(s.state, s.b, walker).has(at(10, 5))).toBe(true);
    // A destroyed segment opens its hex too; the indestructible piece never does.
    wall(s.b, "upperMiddle").hp = 0;
    walker.x = 8;
    walker.y = 3;
    const reach = reachable(s.state, s.b, walker);
    expect(reach.has(at(9, 3))).toBe(true);
    expect(reach.has(at(10, 2))).toBe(false);
  });

  it("tower-damage", () => {
    const built = ["villageHall", "fort", "citadel", "tavern", "blacksmith", "dwelling1", "upgradedDwelling1", "dwelling2", "mageGuild1", "mageGuild2"];
    const s = besiege({ fortLevel: 2, built, army: creature("tTarget", { defense: 20, hp: 1000, speed: 9 }) });
    // brief: docs/mechanics/siege.md#tests — structures 6 (hall, tavern, blacksmith, tier 1, tier 2, guild)
    expect(townStructures(s.state, s.town.id)).toBe(6);
    const target = s.b.units.find((u) => u.side === 0 && u.machine === null)!;
    // brief: docs/mechanics/siege.md#tests — rolls 15 and 3 → 33 (10 + … : 15 + 6 × 3), applied to defense 20 with no reduction
    s.b.rngState = rngStateFor(
      (r) => 10 + Math.floor(r * 11) === 15,
      (r) => 2 + Math.floor(r * 3) === 3,
    );
    const events = towerVolley(s.state, s.b);
    expect(events).toEqual([{ type: "towerShot", tower: "keep", targetId: target.id, damage: 33, killed: 0 }]);
    expect(target.hp).toBe(1000 - 33);
    // brief: docs/mechanics/siege.md#tests — a town with only `fort` has no tower shot
    const fort = besiege({ fortLevel: 1 });
    expect(towerVolley(fort.state, fort.b)).toEqual([]);
    // The volley comes once per round, right before the turn of the round's first defender unit:
    // round 1's was fired above, so round 2 is played.
    playRound(s);
    const round = playRound(s);
    const volleys = round.filter((e) => e.type === "towerShot");
    expect(volleys).toHaveLength(1);
    const shot = round.findIndex((e) => e.type === "towerShot");
    const next = round.slice(shot + 1).find((e) => e.type === "turnStarted");
    const unit = s.b.units.find((u) => next?.type === "turnStarted" && u.id === next.unitId);
    expect(unit?.side).toBe(1);
    // The damage of every shot lies in 22–44 (10 + 6 × 2 … 20 + 6 × 4).
    for (const v of volleys) expect(v.type === "towerShot" && v.damage >= 22 && v.damage <= 44).toBe(true);
  });

  it("tower-round-1-defender-opens", () => {
    // No tactics phase; the garrison's stack (speed 12) outruns the attacker (speed 3), so a defender opens round 1:
    // the keep shoots right before that stack's turn, and startBattle returns the volley after battleStarted.
    const built = ["villageHall", "fort", "citadel"];
    const s = besiege({ built, fortLevel: 2, garrison: creature("tFastDefender", { speed: 12 }), army: creature("tSlowAttacker", { speed: 3, hp: 1000 }) });
    s.state.battle = null;
    const out = startBattle(s.state, s.hero.id, { kind: "town", id: s.town.id });
    if (!out.ok) throw new Error(out.reason);
    const b = s.state.battle!;
    const garrison = b.units.find((u) => u.side === 1 && u.machine === null)!;
    expect([b.phase, b.round, b.activeId]).toEqual(["fight", 1, garrison.id]);
    // Every event of round 1's start, in order: the round, the keep's shot, then the garrison's turn.
    expect(out.events.map((e) => e.type)).toEqual(["battleStarted", "roundStarted", "towerShot", "turnStarted"]);
    expect(out.events[2]).toMatchObject({ type: "towerShot", tower: "keep" });
    expect(out.events[3]).toEqual({ type: "turnStarted", unitId: garrison.id });
    // Once a round: the rest of round 1 has no volley; round 2's comes right before the garrison's turn.
    const played = playRound({ ...s, b });
    const round2 = played.findIndex((e) => e.type === "roundStarted");
    expect(played[round2]).toEqual({ type: "roundStarted", round: 2 });
    expect(played.slice(0, round2).filter((e) => e.type === "towerShot")).toEqual([]);
    const shot = played.findIndex((e) => e.type === "towerShot");
    expect(shot).toBeGreaterThan(round2);
    expect(played.slice(shot + 1).find((e) => e.type === "turnStarted")).toMatchObject({ unitId: garrison.id });
  });

  /**
   * Player 0's test hero (no skills, no tactics) with one creature of `attacker`
   * attacks player 1's town with fort + citadel (the keep shoots), garrison 5 of
   * `defender`, through startBattle; `humans` says which players are human. The
   * ids are pinned (hero 291, town 292: the town's id salts the battle's random
   * state), so a seed names one battle whatever this file's fixture template numbered.
   */
  function siegeStarted(opts: { attacker: Partial<CreatureDef>; defender: Partial<CreatureDef>; humans: [boolean, boolean]; seed?: number; morale?: number }) {
    HEROES[TEST_HERO] = { faction: "order", classId: "marshal", specialty: { kind: "resource", resource: "gold", perDay: 0 }, startingSkills: [], startingArmy: [], portrait: "unitBlueKing" };
    HERO_DEF_NAMES[TEST_HERO] = TEST_HERO;
    const state = flatWorld(16, 16);
    if (opts.seed !== undefined) state.seed = opts.seed;
    state.players[0].isHuman = opts.humans[0];
    state.players.push({ ...structuredClone(state.players[0]), id: 1, isHuman: opts.humans[1] });
    state.nextId = 291;
    const hero = addHero(state, { x: 2, y: 2, owner: 0, army: [{ creature: creature("tOpener", { hp: 1000, ...opts.attacker }), count: 1 }], defId: TEST_HERO });
    hero.skills = [];
    hero.primary = { attack: 0, defense: 0, power: 1, knowledge: 1 };
    hero.artifacts = { equipped: {}, locked: [], backpack: [] };
    hero.effects =
      opts.morale === undefined ? [] : [{ type: "morale", value: opts.morale, mode: "add", source: { kind: "spell", id: "test" }, duration: { kind: "permanent" } } as Hero["effects"][number]];
    const town = addTown(state, ORDER, ["villageHall", "fort", "citadel"], { x: 3, y: 2, owner: 1 });
    town.garrison = [{ creature: creature("tGarrison", opts.defender), count: 5 }];
    const out = startBattle(state, hero.id, { kind: "town", id: town.id });
    if (!out.ok) throw new Error(out.reason);
    return { state, hero, events: out.events as { type: string }[] };
  }

  it.each([
    ["human attacker, human town", [true, true]],
    ["AI attacker, human town", [false, true]],
    ["human attacker, AI town", [true, false]],
  ] as const)("tower-round-1-volley-ends-battle: a volley that kills every attacker ends the battle with its result (%s)", (_name, humans) => {
    // The attacker's one creature (health 1, speed 2) is slower than the garrison (speed 12): the keep fires before the
    // garrison's first turn and kills it. A defender win removes the attacker through finishBattle (U14), in startBattle itself.
    const s = siegeStarted({ attacker: { hp: 1, speed: 2 }, defender: { speed: 12 }, humans: [...humans] });
    const types = s.events.map((e) => e.type);
    expect(types.slice(0, 3)).toEqual(["battleStarted", "roundStarted", "towerShot"]);
    expect(s.events.find((e) => e.type === "battleEnded")).toEqual({ type: "battleEnded", winner: 1 });
    expect(types).toContain("battleFinished");
    expect(types).toContain("heroDefeated");
    expect(s.state.battle).toBeNull();
    expect(s.state.heroes.some((h) => h.id === s.hero.id)).toBe(false);
  });

  it.each([14, 18, 22])("tower-round-1-attacker-loses-turn: seed %i, the attacker opening round 1 freezes, the volley is returned", (seed) => {
    // The attacker (speed 12, morale −3) opens round 1 and, at these seeds, loses its turn to bad morale; the garrison
    // (speed 5) is next, so the keep shoots right before its turn — and startBattle returns all of it.
    const s = siegeStarted({ attacker: { speed: 12 }, defender: { speed: 5 }, humans: [true, true], seed, morale: -3 });
    const b = s.state.battle!;
    const opener = b.units.find((u) => u.side === 0 && u.machine === null)!;
    const garrison = b.units.find((u) => u.side === 1 && u.machine === null)!;
    expect([b.round, b.activeId]).toEqual([1, garrison.id]);
    expect(s.events.map((e) => e.type)).toEqual(["battleStarted", "roundStarted", "moraleTriggered", "towerShot", "turnStarted"]);
    expect(s.events[2]).toEqual({ type: "moraleTriggered", unitId: opener.id, good: false });
    expect(s.events[3]).toMatchObject({ type: "towerShot", tower: "keep", targetId: opener.id });
    expect(s.events[4]).toEqual({ type: "turnStarted", unitId: garrison.id });
  });

  it.each([14, 18, 22])("tower-round-1-attacker-loses-turn: seed %i, an attacker of health 1 dies to that volley and the battle is finished", (seed) => {
    const s = siegeStarted({ attacker: { hp: 1, speed: 12 }, defender: { speed: 5 }, humans: [true, true], seed, morale: -3 });
    const types = s.events.map((e) => e.type);
    expect(types.slice(0, 4)).toEqual(["battleStarted", "roundStarted", "moraleTriggered", "towerShot"]);
    expect(types).toContain("unitDied");
    expect(s.events.find((e) => e.type === "battleEnded")).toEqual({ type: "battleEnded", winner: 1 });
    expect(types).toContain("battleFinished");
    expect(s.state.battle).toBeNull();
    expect(s.state.heroes.some((h) => h.id === s.hero.id)).toBe(false);
  });

  it("tower-destroyed-silent", () => {
    const s = besiege({ fortLevel: 2, ballistics: 3 });
    // An expert hit on the keep (10 %) takes its 2 points: it dies and stops shooting.
    shoot(s, "keep", (r) => r < 0.1, any, (r) => r < 0.1, any);
    expect(s.b.siege!.towers).toEqual([{ id: "keep", hp: 0, alive: false }]);
    expect(towerVolley(s.state, s.b)).toEqual([]);
    expect(playRound(s).filter((e) => e.type === "towerShot")).toEqual([]);
  });

  it("catapult-chance", () => {
    // brief: docs/mechanics/siege.md#tests — segment 0.5, 0.6, 0.6, 0.75; gate 0.25, 0.3, 0.3, 0.4; keep 0.05, 0.07, 0.07, 0.1
    const want = { upper: [0.5, 0.6, 0.6, 0.75], gate: [0.25, 0.3, 0.3, 0.4], keep: [0.05, 0.07, 0.07, 0.1] };
    for (const level of [0, 1, 2, 3] as const) {
      const s = besiege({ fortLevel: 2, ballistics: level });
      for (const [id, chances] of Object.entries(want)) expect(catapultHitChance(s.state, s.b, 0, id), `${id} at ${level}`).toBeCloseTo(chances[level], 9);
      // Refused ids and a destroyed target: 0; the defender has no catapult: 0.
      expect(catapultHitChance(s.state, s.b, 0, "noSuchPart")).toBe(0);
      expect(catapultHitChance(s.state, s.b, 1, "upper")).toBe(0);
      // brief: docs/mechanics/siege.md#tests — all four segments down: the keep 1
      for (const w of s.b.siege!.walls) w.hp = 0;
      expect(catapultHitChance(s.state, s.b, 0, "upper")).toBe(0);
      expect(catapultHitChance(s.state, s.b, 0, "keep")).toBe(1);
    }
    // The shot resolves with that chance: basic, 0.6 on `upper` — a draw just below hits, just above misses to `upperMiddle`.
    const below = besiege({ ballistics: 1 });
    expect(fired(shoot(below, "upper", (r) => r < 0.6 && r > 0.59, any))[0]).toMatchObject({ hit: true, struck: "upper" });
    const above = besiege({ ballistics: 1 });
    expect(fired(shoot(above, "upper", (r) => r >= 0.6 && r < 0.61, any))[0]).toMatchObject({ hit: false, struck: "upperMiddle" });
    // brief: docs/mechanics/siege.md#tests — aimed at `keep`, missed → `lower`
    const keep = besiege({ fortLevel: 2, ballistics: 1 });
    expect(fired(shoot(keep, "keep", (r) => r > 0.5, (r) => r > 0.5))[0]).toMatchObject({ segment: "keep", hit: false, struck: "lower", damage: 2 });
    expect(wall(keep.b, "lower").hp).toBe(0);
  });

  it("town-captured", () => {
    const s = besiege();
    const before = s.hero.exp;
    for (const u of s.b.units) if (u.side === 1) u.count = 0;
    s.b.winner = 0;
    const events = finishBattle(s.state, s.b);
    // brief: docs/mechanics/siege.md#tests — attackers win: the town is the attacker's player's, its garrison empty, +500 capture bonus
    expect([s.town.owner, s.town.garrison]).toEqual([0, []]);
    expect(events).toContainEqual(expect.objectContaining({ type: "townCaptured", objectId: s.town.id }));
    const won = events.find((e) => e.type === "battleWon");
    expect(s.hero.exp - before).toBe((won?.type === "battleWon" ? won.exp : NaN) + 500);
    // brief: docs/mechanics/siege.md#tests — defenders win: owner and surviving garrison unchanged
    const d = besiege();
    for (const u of d.b.units) if (u.side === 0 && u.machine === null) u.count = 0;
    d.b.units.find((u) => u.side === 1 && u.machine === null)!.count = 3;
    d.b.winner = 1;
    finishBattle(d.state, d.b);
    expect(d.town.owner).toBe(1);
    expect(d.town.garrison.map((x) => x.count)).toEqual([3]);
  });

  it("fortified-neutral-town: the generator's fortified neutral town has walls, a tower and a garrison", () => {
    for (const seed of [1, 7]) {
      const state = generateGame(gameOptions(seed));
      const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === null)!;
      expect(town, `seed ${seed}`).toBeDefined();
      // brief: docs/mechanics/siege.md#tests — `fort` and `citadel` built; tiers 1, 2, 3 basic creatures, each its growth × 1
      expect(town.built).toEqual(expect.arrayContaining(["fort", "citadel"]));
      const lineup = FACTIONS[town.faction].creatures;
      expect(town.garrison).toEqual(
        ([1, 2, 3] as const).map((tier) => ({ creature: lineup[tier].base, count: CREATURES[lineup[tier].base].growth * 1 })),
      );
      // A hero entering it fights a siege with walls, gate and the keep.
      const b = createBattle(state, battleSetup(state, state.heroes[0].id, { kind: "town", id: town.id }));
      expect(b.siege).toMatchObject({ gate: { hp: 2 }, towers: [{ id: "keep", alive: true }] });
      expect(b.siege!.walls).toHaveLength(4);
    }
  });
});

describe("layout", () => {
  it("standard-layout", () => {
    const standard = SIEGE_LAYOUTS.standard;
    // brief: docs/mechanics/siege.md#content-tables — four segments, one gate, one tower (the keep), no moat
    expect(standard.walls.map((w) => w.id)).toEqual(["upper", "upperMiddle", "lowerMiddle", "lower"]);
    expect(standard.gate).toEqual([at(9, 5)]);
    expect(standard.towers.map((t) => t.id)).toEqual(["keep"]);
    expect(standard.moat).toEqual([]);
    // One id space: no wall is called "gate" or a tower's id.
    const ids = [...standard.walls.map((w) => w.id), "gate", ...standard.towers.map((t) => t.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("custom-layout-valid", () => {
    // A layout of the test's own: the standard wall with a second tower and moat hexes before it.
    const custom: SiegeLayoutDef = {
      ...SIEGE_LAYOUTS.standard,
      towers: [...SIEGE_LAYOUTS.standard.towers, { id: "upperTower", hex: at(14, 0) }],
      moat: [at(8, 1), at(8, 9)],
    };
    const s = besiege({ fortLevel: 2, layout: custom });
    expect(s.b.siege!.towers.map((t) => t.id)).toEqual(["keep", "upperTower"]);
    expect(s.b.siege!.moat).toEqual([at(8, 1), at(8, 9)]);
    // Walls block as the rules say; a moat hex has no rule of its own and stays walkable.
    const walker = s.b.units.find((u) => u.side === 0 && u.machine === null)!;
    walker.x = 7;
    walker.y = 1;
    const reach = reachable(s.state, s.b, walker);
    expect(reach.has(at(8, 1))).toBe(true);
    expect(reach.has(at(10, 1))).toBe(false);
    expect(reach.has(at(9, 5))).toBe(false);
    // Both towers shoot once in a round.
    const shots = playRound(s).filter((e) => e.type === "towerShot");
    expect(shots.map((e) => e.type === "towerShot" && e.tower)).toEqual(["keep", "upperTower"]);
  });
});

describe("defender bonuses", () => {
  /** A town battle whose setup carries the test building `testBastion`'s morale +1 for the defenders (or nothing). */
  function bastion(withBonus: boolean): { state: GameState; b: BattleState } {
    const s = besiege();
    const morale: BonusSpec = { type: "morale", value: 1, mode: "add", duration: { kind: "permanent" } };
    const b = createBattle(s.state, {
      attacker: { heroId: s.hero.id },
      defender: {
        kind: "town",
        townId: s.town.id,
        heroId: null,
        army: structuredClone(s.town.garrison),
        fortLevel: 1,
        defenderBonuses: withBonus ? [{ building: "testBastion", bonus: morale }] : [],
      },
    });
    s.state.battle = b;
    return { state: s.state, b };
  }
  const moraleOf = (state: GameState, b: BattleState, side: 0 | 1) =>
    b.units.filter((u) => u.side === side && u.machine === null).map((u) => total(unitBonuses(state, b, u.id), "morale"));

  it("bonus-stored", () => {
    const { b } = bastion(true);
    expect(b.sides[1].bonuses).toEqual([
      { type: "morale", value: 1, mode: "add", source: { kind: "building", id: "testBastion" }, duration: { kind: "untilEndOfBattle" } },
    ]);
    expect(b.sides[0].bonuses).toEqual([]);
  });

  it("defenders-total-raised", () => {
    const plain = bastion(false);
    const raised = bastion(true);
    expect(moraleOf(raised.state, raised.b, 1)).toEqual(moraleOf(plain.state, plain.b, 1).map((m) => m + 1));
  });

  it("attackers-unchanged", () => {
    const plain = bastion(false);
    const raised = bastion(true);
    expect(moraleOf(raised.state, raised.b, 0)).toEqual(moraleOf(plain.state, plain.b, 0));
  });

  it("json-round-trip", () => {
    const { state, b } = bastion(true);
    const copyState: GameState = JSON.parse(JSON.stringify(state));
    expect(copyState).toEqual(state);
    const copy = copyState.battle!;
    const action = chooseAction(state, b);
    expect(applyAction(copyState, copy, action)).toEqual(applyAction(state, b, action));
    expect(JSON.stringify(copyState)).toBe(JSON.stringify(state));
  });
});
