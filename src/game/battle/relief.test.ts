// Relief of the battlefield. Oracle: docs/mechanics/battle-relief.md (Tests). A stack of the test creature deals 200
// on plain ground; every expected number is a literal of the brief. Neighbours of (7, 5): (8, 5), (8, 4), (7, 4),
// (6, 5), (7, 6), (8, 6).
import { afterEach, describe, expect, it } from "vitest";
import { LONG_SHOT_DISTANCE } from "../config";
import { applyAction, createBattle, damageRange, hexDistance, hexNeighbors, occupiedHexes, reachable, strikeTerms, type BattleEvent, type BattleSetup } from ".";
import { BATTLE_RELIEF, BATTLE_RELIEF_KINDS, CREATURES, FACTIONS, TERRAIN_IDS, type AbilitySpec, type CreatureDef } from "../content";
import type { BattleState, BattleUnit, GameState, Side, TerrainId } from "../core";
import { addHero, addMonster, addTown, battleOf, flatWorld } from "../testing";

const creatureTable = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete creatureTable[id];
});

/** A test creature: attack 10, defense 10, damage 20, health 100000 (a blow kills nobody), speed 5, one hex, no shots; overridable. */
function creature(id: string, stats: Partial<CreatureDef> = {}, abilities: AbilitySpec[] = []): string {
  creatureTable[id] = { ...CREATURES.militia, faction: "neutral", attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100_000, speed: 5, shots: 0, size: 1, abilities, ...stats };
  added.push(id);
  return id;
}
const shooter = (id: string, stats: Partial<CreatureDef> = {}, more: AbilitySpec[] = []) => creature(id, { shots: 20, ...stats }, [{ id: "shooter" }, ...more]);

type Relief = BattleState["relief"];
const on = (kind: string, ...hexes: [number, number][]): Relief => hexes.map(([x, y]) => ({ x, y, kind }));
const world = (): GameState => flatWorld(8, 8);

/** Ten attackers of side 0 at `a` against ten of side 1 at `t`. */
function duel(attacker: string, target: string, a: [number, number], t: [number, number], relief: Relief = []) {
  const b = battleOf([
    { side: 0, creature: attacker, count: 10, x: a[0], y: a[1] },
    { side: 1, creature: target, count: 10, x: t[0], y: t[1] },
  ]);
  b.relief = relief;
  return { state: world(), b, attacker: b.units[0], target: b.units[1] };
}

/** The damage of a strike as it stands, and its terms. */
function strike(d: ReturnType<typeof duel>, ranged: boolean, retaliation = false) {
  const [from, to] = retaliation ? [d.target, d.attacker] : [d.attacker, d.target];
  const [lo, hi] = damageRange(d.state, d.b, from, to, ranged, false, { retaliation });
  expect(hi).toBe(lo);
  return { damage: lo, terms: strikeTerms(d.state, d.b, from, to, ranged, from, { retaliation }) };
}

describe("relief and damage", () => {
  /** The greatest distance of a full shot. */
  const far: [[number, number], [number, number]] = [[9 - LONG_SHOT_DISTANCE, 5], [9, 5]];
  const near: [[number, number], [number, number]] = [[6, 5], [7, 5]];

  it("forest: a shot at a stack in it deals 25 % less, a shot from it and a melee strike are as on plain ground", () => {
    const [s, t] = [shooter("tShot"), creature("tFoe")];
    expect(strike(duel(s, t, ...far), true)).toEqual({ damage: 200, terms: [] });
    expect(strike(duel(s, t, ...far, on("forest", far[1])), true)).toEqual({ damage: 150, terms: [{ kind: "relief", percent: -25, id: "forest" }] });
    expect(strike(duel(s, t, ...far, on("forest", far[0])), true)).toEqual({ damage: 200, terms: [] });
    expect(strike(duel(t, t, ...near, on("forest", ...near)), false)).toEqual({ damage: 200, terms: [] });
  });

  it("hill: a shot from it deals 15 % more, a melee strike and a retaliation at a stack on it 10 % less", () => {
    const [s, t] = [shooter("tShot"), creature("tFoe")];
    expect(strike(duel(s, t, ...far, on("hill", far[0])), true)).toEqual({ damage: 230, terms: [{ kind: "relief", percent: 15, id: "hill" }] });
    expect(strike(duel(s, t, ...far, on("hill", far[1])), true)).toEqual({ damage: 200, terms: [] });
    expect(strike(duel(t, t, ...near, on("hill", near[1])), false)).toEqual({ damage: 180, terms: [{ kind: "relief", percent: -10, id: "hill" }] });
    expect(strike(duel(t, t, ...near, on("hill", near[0])), false)).toEqual({ damage: 200, terms: [] });
    expect(strike(duel(t, t, ...near, on("hill", near[0])), false, true)).toEqual({ damage: 180, terms: [{ kind: "relief", percent: -10, id: "hill" }] });
  });

  it("swamp: neither shots nor strikes change", () => {
    const [s, t] = [shooter("tShot"), creature("tFoe")];
    expect(strike(duel(s, t, ...far, on("swamp", ...far)), true)).toEqual({ damage: 200, terms: [] });
    expect(strike(duel(t, t, ...near, on("swamp", ...near)), false)).toEqual({ damage: 200, terms: [] });
  });

  it("multiplies with the wall and the range factor and is rounded down once; each hex names its own percent", () => {
    const [s, t] = [shooter("tShot"), creature("tFoe")];
    const both = duel(s, t, ...far, [...on("hill", far[0]), ...on("forest", far[1])]);
    expect(strike(both, true)).toEqual({ damage: 172, terms: [{ kind: "relief", percent: 15, id: "hill" }, { kind: "relief", percent: -25, id: "forest" }] });
    // A long shot: 200 × 0.5 × 1.15 × 0.75 = 86.25.
    expect(strike(duel(s, t, [2, 5], [13, 5], [...on("hill", [2, 5]), ...on("forest", [13, 5])]), true).damage).toBe(86);

    // A standing wall between them, on a siege laid out by hand: the same factor of a half.
    const state = world();
    const hero = addHero(state, { x: 2, y: 2, army: [{ creature: s, count: 10 }] });
    const town = addTown(state, "order", [], { x: 4, y: 4, owner: null });
    const siege = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: null, army: [{ creature: t, count: 10 }], fortLevel: 1, defenderBonuses: [] } });
    const wall = siege.siege!.walls[0].hexes[0];
    const row = Math.floor(wall / siege.width);
    const [a, d] = [siege.units.find((u) => u.side === 0 && u.machine === null)!, siege.units.find((u) => u.side === 1)!];
    Object.assign(a, { x: (wall % siege.width) + 2 - LONG_SHOT_DISTANCE, y: row });
    Object.assign(d, { x: (wall % siege.width) + 2, y: row });
    // The hero's own skills and banner are out of it: the shot over the wall without relief is the measure.
    hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    hero.skills = [];
    siege.sides[0].banner = null;
    expect(damageRange(state, siege, a, d, true)).toEqual([100, 100]);
    siege.relief = [...on("hill", [a.x, a.y]), ...on("forest", [d.x, d.y])];
    expect(damageRange(state, siege, a, d, true)).toEqual([86, 86]);
  });

  it("reads the hex the strike is made from, and the head of a large creature", () => {
    const [s, t, big] = [shooter("tShot"), creature("tFoe"), creature("tBig", { size: 2 })];
    const d = duel(s, t, ...far, on("hill", [8, 4]));
    expect(damageRange(d.state, d.b, d.attacker, d.target, true, false, { from: { x: 8, y: 4 } })).toEqual([230, 230]);
    expect(strikeTerms(d.state, d.b, d.attacker, d.target, true, { x: 8, y: 4 })).toEqual([{ kind: "relief", percent: 15, id: "hill" }]);
    // Side 1 looks left: the head at (9, 5), the tail at (10, 5).
    expect(strike(duel(s, big, ...far, on("forest", [9, 5])), true).damage).toBe(150);
    expect(strike(duel(s, big, ...far, on("forest", [10, 5])), true).damage).toBe(200);
  });

  it("counts in the fight itself: the blow at a stack on a hill and the retaliation at one on plain ground", () => {
    const t = creature("tFoe");
    const d = duel(t, t, ...near, on("hill", near[1]));
    const events = applyAction(d.state, d.b, { type: "attack", targetId: d.target.id, from: { x: 6, y: 5 } });
    expect(events.filter((e): e is Extract<BattleEvent, { type: "strike" }> => e.type === "strike").map((e) => e.damage)).toEqual([180, 200]);
  });

  it("each target of an area shot counts its own hex", () => {
    const [s, t] = [shooter("tArea", {}, [{ id: "areaShot", params: { radius: 1 } }]), creature("tFoe")];
    // The farther target too is within the distance of a full shot.
    const d = duel(s, t, [10 - LONG_SHOT_DISTANCE, 5], [9, 5], on("forest", [10, 5]));
    d.b.units.push({ ...d.target, id: 3, x: 10, y: 5, effects: [] });
    const events = applyAction(d.state, d.b, { type: "shoot", targetId: d.target.id });
    expect(events.filter((e): e is Extract<BattleEvent, { type: "strike" }> => e.type === "strike").map((e) => [e.targetId, e.damage])).toEqual([[2, 200], [3, 150]]);
  });
});

describe("relief and spells", () => {
  /** A caster of side 0 against ten creatures of health 100000 at (9, 5). */
  function spellField(spell: string, relief: Relief, level: 0 | 1 | 2 | 3 = 0) {
    const t = creature("tFoe");
    const d = duel(t, t, [3, 5], [9, 5], relief);
    const hero = addHero(d.state, { x: 2, y: 2, spells: [spell], book: true });
    Object.assign(hero, { mana: 100, primary: { attack: 0, defense: 0, power: 5, knowledge: 5 }, skills: level ? [{ id: "earthMagic", level }] : [] });
    Object.assign(d.b.sides[0], { heroId: hero.id, owner: hero.owner });
    d.state.battle = d.b;
    return d;
  }

  it("a damage spell deals the same on every kind", () => {
    const dealt = (kind: string | null) => {
      const d = spellField("magicArrow", kind ? on(kind, [9, 5]) : []);
      const before = d.target.count * 100_000;
      applyAction(d.state, d.b, { type: "cast", spell: "magicArrow", target: { x: 9, y: 5 } });
      return before - ((d.target.count - 1) * 100_000 + d.target.hp);
    };
    expect(dealt(null)).toBeGreaterThan(0);
    for (const kind of Object.keys(BATTLE_RELIEF)) expect(dealt(kind)).toBe(dealt(null));
  });

  it("the spell that removes obstacles takes the obstacle and leaves the relief, and does not aim at relief", () => {
    const d = spellField("removeObstacle", on("forest", [7, 5], [7, 6]));
    d.b.obstacles = [6 * d.b.width + 5];
    expect(applyAction(d.state, d.b, { type: "cast", spell: "removeObstacle", target: { x: 7, y: 5 } })).toEqual([]);
    expect(applyAction(d.state, d.b, { type: "cast", spell: "removeObstacle", target: { x: 5, y: 6 } }).length).toBeGreaterThan(0);
    expect(d.b.obstacles).toEqual([]);
    expect(d.b.relief).toEqual(on("forest", [7, 5], [7, 6]));
  });

  it("a wall of fire stands on relief", () => {
    const d = spellField("fireWall", on("hill", [7, 5], [7, 4]));
    expect(applyAction(d.state, d.b, { type: "cast", spell: "fireWall", target: { x: 7, y: 5 } }).length).toBeGreaterThan(0);
    expect(d.b.spellObstacles.map((o) => o.hex)).toContain(5 * d.b.width + 7);
    expect(d.b.relief).toHaveLength(2);
  });
});

describe("relief and movement", () => {
  /** One stack at (1, 5) of a field without enemies near; the hexes of row 5 it reaches. */
  function walker(id: string, stats: Partial<CreatureDef>, relief: Relief, abilities: AbilitySpec[] = []) {
    const c = creature(id, stats, abilities);
    const d = duel(c, creature("tFar"), [1, 5], [14, 0], relief);
    // Nobody is at home on sand: no speed for the ground of the field.
    d.b.terrain = "sand";
    const reach = reachable(d.state, d.b, d.attacker);
    return { ...d, reach, at: (x: number, y: number) => reach.has(y * d.b.width + x) };
  }
  /** Swamp over whole columns 2…9, so that there is no way around. */
  const bog = on("swamp", ...Array.from({ length: 88 }, (_, i): [number, number] => [2 + (i % 8), Math.floor(i / 8)]));
  const row = (w: { at: (x: number, y: number) => boolean }) => Array.from({ length: 14 }, (_, x) => x).filter((x) => x !== 1 && w.at(x, 5));

  it("a swamp hex costs two points, every other kind one", () => {
    expect(row(walker("tWalk", {}, []))).toEqual([0, 2, 3, 4, 5]);
    expect(row(walker("tWalk", {}, bog))).toEqual([0, 2, 3]);
    // Of four points a swamp hex takes two, two plain ones the rest.
    expect(row(walker("tWalk", {}, bog.filter((r) => r.x < 3)))).toEqual([0, 2, 3, 4]);
    for (const kind of ["forest", "hill"]) expect(row(walker("tWalk", {}, bog.map((r) => ({ ...r, kind }))))).toEqual([0, 2, 3, 4, 5]);
  });

  it("flyers and creatures at home on a swamp pay one, on any field", () => {
    const native = Object.keys(FACTIONS).find((f) => FACTIONS[f].nativeTerrain === "swamp")!;
    expect(row(walker("tFly", {}, bog, [{ id: "flying" }]))).toEqual([0, 2, 3, 4, 5]);
    expect(row(walker("tNative", { faction: native }, bog))).toEqual([0, 2, 3, 4, 5]);
    const stranger = Object.keys(FACTIONS).find((f) => FACTIONS[f].nativeTerrain !== "swamp")!;
    expect(row(walker("tStranger", { faction: stranger }, bog))).toEqual([0, 2, 3]);
  });

  it("with a point too few a stack still makes one step into the swamp beside it, as its whole move", () => {
    expect(row(walker("tSlow", { speed: 1 }, bog))).toEqual([0, 2]);
    expect(row(walker("tSlow3", { speed: 3 }, bog))).toEqual([0, 2]);
    const w = walker("tSlow0", { speed: 0 }, bog);
    expect(w.reach.size).toBe(0);
    // Not as the rest of a longer walk: one plain hex, then a swamp would be three points.
    expect(row(walker("tSlow2", { speed: 2 }, bog.filter((r) => r.x > 2)))).toEqual([0, 2]);
  });

  it("walks the cheapest way, not the one of the fewest steps", () => {
    // From (1, 5) to (4, 5): straight over two swamps 2 + 2 + 1 = 5; around by row 4 four plain steps.
    const w = walker("tWalk", {}, on("swamp", [2, 5], [3, 5]));
    const events = applyAction(w.state, w.b, { type: "move", to: { x: 4, y: 5 } });
    const path = events.flatMap((e) => (e.type === "unitMoved" ? e.path : []));
    expect(path).toHaveLength(4);
    expect(path.filter((h) => w.b.relief.some((r) => r.x === h.x && r.y === h.y))).toEqual([]);
    expect(path.at(-1)).toEqual({ x: 4, y: 5 });
  });

  it("a large creature pays for the hex its head enters", () => {
    // The head at (1, 5), the tail at (0, 5): the tail follows over (2, 5) without a price.
    const head = walker("tBig", { size: 2, speed: 3 }, on("swamp", ...Array.from({ length: 11 }, (_, y): [number, number] => [2, y])));
    expect(row(head)).toEqual([2, 3]);
  });
});

// ---------------------------------------------------------------------------
// Placement

const KINDS: Record<TerrainId, string[]> = {
  grass: ["forest", "hill"],
  dirt: ["forest", "hill"],
  snow: ["forest", "hill"],
  sand: ["hill"],
  rough: ["hill"],
  lava: ["hill"],
  subterranean: ["hill"],
  swamp: ["forest", "swamp"],
  water: [],
};

describe("relief placement", () => {
  /** A battle against a wandering stack on a field of `terrain`; `army` stacks of the hero. */
  function fieldBattle(seed: number, terrain: TerrainId, army = 3): BattleState {
    const state = flatWorld(4, 4);
    state.seed = seed;
    for (const t of state.map.tiles) t.terrain = terrain;
    const foot = Object.keys(CREATURES)[0];
    const hero = addHero(state, { x: 1, y: 1, army: Array.from({ length: army }, () => ({ creature: foot, count: 10 })) });
    hero.skills = [];
    const monster = addMonster(state, { x: 2, y: 1, creature: foot, count: 40 });
    return createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: monster.id } });
  }

  /** The patches: groups of joined hexes. */
  function patches(b: BattleState): Relief[] {
    const left = [...b.relief];
    const out: Relief[] = [];
    while (left.length > 0) {
      const patch = [left.shift()!];
      for (const h of patch) for (let i = left.length - 1; i >= 0; i--) if (hexDistance(h, left[i]) === 1) patch.push(...left.splice(i, 1));
      out.push(patch);
    }
    return out;
  }

  /** Can a one-hex walker go from the left edge to the right one, the units aside? */
  function wayAcross(b: BattleState): boolean {
    const seen = new Set<number>();
    const queue = Array.from({ length: b.height }, (_, y) => ({ x: 0, y }));
    for (const h of queue) {
      if (h.x === b.width - 1) return true;
      for (const n of hexNeighbors(b, h)) {
        const i = n.y * b.width + n.x;
        if (seen.has(i) || b.obstacles.includes(i)) continue;
        seen.add(i);
        queue.push(n);
      }
    }
    return false;
  }

  it("the terrain table", () => {
    expect(Object.fromEntries(Object.entries(BATTLE_RELIEF_KINDS).map(([t, kinds]) => [t, [...kinds].sort()]))).toEqual(KINDS);
    expect(Object.keys(BATTLE_RELIEF).sort()).toEqual(["forest", "hill", "swamp"]);
  });

  it("keeps every limit on 1000 seeds of every terrain", { timeout: 120_000 }, () => {
    const broken: string[] = [];
    for (const terrain of TERRAIN_IDS) {
      const counts = new Set<number>();
      const sizes = new Set<number>();
      const kinds = new Set<string>();
      for (let seed = 1; seed <= 1000; seed++) {
        const b = fieldBattle(seed, terrain);
        const say = (what: string) => broken.push(`${terrain} ${seed}: ${what}`);
        if (KINDS[terrain].length === 0) {
          if (b.relief.length > 0) say("relief without a kind");
          continue;
        }
        const groups = patches(b);
        counts.add(groups.length);
        if (groups.length < 2 || groups.length > 3) say(`${groups.length} patches`);
        for (const g of groups) {
          sizes.add(g.length);
          kinds.add(g[0].kind);
          if (g.length < 2 || g.length > 4) say(`a patch of ${g.length}`);
          if (g.some((h) => h.kind !== g[0].kind)) say("two kinds touch");
          if (!KINDS[terrain].includes(g[0].kind)) say(`kind ${g[0].kind}`);
        }
        if (new Set(b.relief.map((h) => h.y * b.width + h.x)).size !== b.relief.length) say("a hex twice");
        if (b.relief.some((h) => h.x < 3 || h.x > 11 || h.y < 0 || h.y > 10)) say("an outer column");
        if (b.relief.some((h) => b.obstacles.includes(h.y * b.width + h.x))) say("on an obstacle");
        if (b.units.some((u) => occupiedHexes(u).some((h) => b.relief.some((r) => r.x === h.x && r.y === h.y)))) say("under a stack");
        for (const kind of KINDS[terrain]) {
          const of = b.relief.filter((h) => h.kind === kind);
          if (Math.abs(of.filter((h) => h.x < 7).length - of.filter((h) => h.x > 7).length) > 1) say(`${kind} is unfair`);
        }
        if (!wayAcross(b)) say("no way across");
      }
      if (KINDS[terrain].length > 0) expect([terrain, [...counts].sort(), [...sizes].sort(), [...kinds].sort()]).toEqual([terrain, [2, 3], [2, 3, 4], KINDS[terrain]]);
    }
    expect(broken).toEqual([]);
  });

  it("the obstacles of a seed stay where they are, and one seed gives one field", () => {
    const none = (terrain: TerrainId, seed: number) => {
      const table = BATTLE_RELIEF_KINDS as Record<TerrainId, readonly string[]>;
      const own = table[terrain];
      table[terrain] = [];
      try {
        return fieldBattle(seed, terrain);
      } finally {
        table[terrain] = own;
      }
    };
    for (let seed = 1; seed <= 50; seed++) {
      const [b, plain] = [fieldBattle(seed, "grass"), none("grass", seed)];
      expect(b.relief.length).toBeGreaterThan(0);
      expect(plain.relief).toEqual([]);
      expect(b.obstacles).toEqual(plain.obstacles);
      expect(fieldBattle(seed, "grass")).toEqual(b);
    }
  });

  it("keeps clear of the second line of a crowded town", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { b } = townBattle(seed, 0, 9);
      expect(b.relief.length).toBeGreaterThan(0);
      const taken = b.units.flatMap((u: BattleUnit) => occupiedHexes(u));
      expect(b.relief.filter((r) => taken.some((h) => h.x === r.x && h.y === r.y))).toEqual([]);
    }
  });

  /** A battle for a town: `extra` garrison stacks beside the seven of its hero. */
  function townBattle(seed: number, fortLevel: 0 | 1 | 2 | 3, extra: number) {
    const state = flatWorld(8, 8);
    state.seed = seed;
    const large = Object.keys(CREATURES).find((id) => CREATURES[id].size === 2)!;
    const army = (n: number, side: Side) => Array.from({ length: n }, () => ({ creature: side === 0 ? Object.keys(CREATURES)[0] : large, count: 5 }));
    const hero = addHero(state, { x: 1, y: 1, army: army(3, 0) });
    const lord = addHero(state, { x: 3, y: 3, army: army(7, 1), owner: 1 });
    for (const h of [hero, lord]) h.skills = [];
    const town = addTown(state, "order", [], { x: 3, y: 3, owner: 1 });
    const setup: BattleSetup = { attacker: { heroId: hero.id }, defender: { kind: "town", townId: town.id, heroId: lord.id, army: army(extra, 1), fortLevel, defenderBonuses: [] } };
    return { state, b: createBattle(state, setup) };
  }

  it("the setup may name the terrain of the field; without it the field is the attacker's tile", () => {
    const state = flatWorld(8, 8);
    const hero = addHero(state, { x: 1, y: 1 });
    const monster = addMonster(state, { x: 2, y: 1, creature: "bandit", count: 10 });
    state.map.tiles[state.map.width + 1].terrain = "snow";
    const setup: BattleSetup = { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: monster.id } };
    expect(createBattle(state, setup).terrain).toBe("snow");
    const swamp = createBattle(state, { ...setup, terrain: "swamp" });
    expect(swamp.terrain).toBe("swamp");
    state.map.tiles[state.map.width + 1].terrain = "swamp";
    expect(createBattle(state, setup)).toEqual(swamp);
  });

  it("a siege has none and draws nothing for it; a town without fortifications has relief", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const level of [1, 2, 3] as const) expect(townBattle(seed, level, 2).b.relief).toEqual([]);
      expect(townBattle(seed, 0, 2).b.relief.length).toBeGreaterThanOrEqual(4);
    }
  });
});
