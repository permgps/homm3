// The tavern: the candidate pool, the two places and their weekly redraw, hiring
// with the starting army, the hero limit and the refusals.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, Resources, Tier, TownObject } from "../core";
import { FACTIONS, HERO_CLASSES, HERO_DEF_NAMES, HEROES, type HeroDef } from "../content";
import { startNewDay } from "../adventure";
import { generateGame } from "../mapgen";
import { addHero, addTown, flatWorld, gameOptions } from "../testing";
import { heroesOnMap } from "./garrison";
import { hireHero, refreshTavern, tavernCandidates } from "./tavern";

const RICH: Resources = { gold: 100_000, wood: 100, ore: 100, mercury: 100, sulfur: 100, crystal: 100, gems: 100 };

/** Player 0 (order) with a tavern town at (5, 5); player 1 (forest) with none. No hero on the map. */
function scene(built: string[] = ["villageHall", "tavern"]): { state: GameState; town: TownObject } {
  const state = flatWorld(20, 20);
  state.players[0] = { ...state.players[0], faction: "order", resources: { ...RICH }, tavern: [null, null] };
  state.players.push({ ...state.players[0], id: 1, color: "red", isHuman: false, faction: "forest", resources: { ...RICH }, tavern: [null, null] });
  const town = addTown(state, "order", built, { x: 5, y: 5, owner: 0 });
  return { state, town };
}

/** Adds test heroes to HEROES (and their generated names) for the duration of `run`. */
function withHeroes(defs: Record<string, Partial<HeroDef>>, run: () => void): void {
  const base = HEROES[Object.keys(HEROES)[0]];
  for (const [id, def] of Object.entries(defs)) {
    HEROES[id] = { ...base, specialty: { kind: "speed", value: 1 }, ...def };
    HERO_DEF_NAMES[id] = HERO_DEF_NAMES[Object.keys(HERO_DEF_NAMES)[0]];
  }
  try {
    run();
  } finally {
    for (const id of Object.keys(defs)) {
      delete HEROES[id];
      delete HERO_DEF_NAMES[id];
    }
  }
}

function expectRefused(state: GameState, run: () => { ok: boolean }, reason: string): void {
  const before = JSON.stringify(state);
  expect(run()).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

const factionOf = (defId: string | null) => (defId === null ? null : HEROES[defId].faction);

/** Puts `count` heroes of player 0 on the map (away from the town) and `inGarrison` more into garrisons of other own towns. */
function fill(state: GameState, onMap: number, inGarrison: number): void {
  for (let i = 0; i < onMap; i++) addHero(state, { x: 1 + i, y: 15 });
  for (let i = 0; i < inGarrison; i++) {
    const t = addTown(state, "order", ["villageHall"], { x: 3 + i * 4, y: 11, owner: 0 });
    const h = addHero(state, { x: t.x, y: t.y });
    t.garrisonHeroId = h.id;
  }
}

describe("tavernCandidates", () => {
  it("lists every hero not in the game and not offered elsewhere, each with weight 1", () => {
    // brief: docs/mechanics/tavern.md#tests (pool: weight 1, our value)
    const { state } = scene();
    expect(tavernCandidates(state, 0)).toEqual(Object.keys(HEROES).map((defId) => ({ defId, weight: 1 })));
    const [first, second, third] = Object.keys(HEROES);
    addHero(state, { x: 1, y: 1, defId: first });
    state.players[1].tavern = [second, null];
    state.heroPool = state.heroPool.filter((e) => e.defId !== third);
    state.heroPool.push({ defId: third, saved: { ...addHero(scene().state, { x: 1, y: 1, defId: third, owner: 1 }) } });
    const ids = tavernCandidates(state, 0).map((c) => c.defId);
    expect(ids).not.toContain(first); // on the map
    expect(ids).not.toContain(second); // in another player's tavern
    expect(ids).not.toContain(third); // saved for another player
    expect(tavernCandidates(state, 0).every((c) => c.weight > 0)).toBe(true);
    // The other player still sees its own offered and saved heroes.
    expect(tavernCandidates(state, 1).map((c) => c.defId)).toEqual(expect.arrayContaining([second, third]));
  });

  it("is pure", () => {
    const { state } = scene();
    const before = JSON.stringify(state);
    tavernCandidates(state, 0);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("every hero", () => {
  it("every hero can be offered in some tavern: the candidates over all factions cover HEROES, each with weight > 0", () => {
    const state = flatWorld(10, 10);
    expect(state.heroes).toEqual([]);
    const offered = new Set<string>();
    for (const faction of Object.keys(FACTIONS)) {
      state.players[0].faction = faction;
      for (const c of tavernCandidates(state, state.players[0].id)) {
        expect(c.weight, `${faction}: ${c.defId}`).toBeGreaterThan(0);
        offered.add(c.defId);
      }
    }
    expect([...offered].sort()).toEqual(Object.keys(HEROES).sort());
  });
});

describe("refreshTavern", () => {
  it("draws two different heroes not on the map and not in another player's tavern", () => {
    // brief: docs/mechanics/tavern.md#what-we-adopt (two places per player)
    for (let seed = 1; seed <= 30; seed++) {
      const { state } = scene();
      state.rngState = seed;
      addHero(state, { x: 1, y: 1, defId: Object.keys(HEROES)[0] });
      expect(refreshTavern(state, 1)).toEqual([{ type: "tavernRefreshed", playerId: 1 }]);
      expect(refreshTavern(state, 0)).toEqual([{ type: "tavernRefreshed", playerId: 0 }]);
      const [a, b] = state.players[0].tavern;
      const onMap = state.heroes.map((h) => h.defId);
      for (const id of state.players[0].tavern) {
        if (id === null) continue;
        expect(onMap).not.toContain(id);
        expect(state.players[1].tavern).not.toContain(id);
      }
      if (a !== null && b !== null) expect(a).not.toBe(b);
    }
  });

  it("puts a hero of the player's faction in place 0 while one is available, else another faction's", () => {
    // brief: docs/mechanics/tavern.md#tests (faction place)
    for (let seed = 1; seed <= 20; seed++) {
      const { state } = scene();
      state.rngState = seed;
      refreshTavern(state, 0);
      expect(factionOf(state.players[0].tavern[0])).toBe("order");
    }
    const { state } = scene();
    // Every order hero is on the map: place 0 falls back to all heroes.
    for (const id of Object.keys(HEROES).filter((d) => HEROES[d].faction === "order")) addHero(state, { x: 1, y: 1, defId: id });
    refreshTavern(state, 0);
    expect(factionOf(state.players[0].tavern[0])).toBe("forest");
  });

  it("leaves the second place null when only one hero is eligible", () => {
    // brief: docs/mechanics/tavern.md#edge-cases (empty pool)
    const { state } = scene();
    const ids = Object.keys(HEROES);
    for (const id of ids.slice(1)) addHero(state, { x: 1, y: 1, defId: id });
    refreshTavern(state, 0);
    expect(state.players[0].tavern).toEqual([ids[0], null]);
    addHero(state, { x: 2, y: 1, defId: ids[0] });
    refreshTavern(state, 0);
    expect(state.players[0].tavern).toEqual([null, null]);
  });

  it("redraws every player's places on the first day of each week, and not on the days between", () => {
    // brief: docs/mechanics/tavern.md#tests (weekly refresh, days 8 and 15 = state.day 7 and 14)
    withHeroes(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`testHero${i}`, { faction: i % 2 ? "order" : "forest" }])), () => {
      const run = () => {
        const { state } = scene();
        refreshTavern(state, 0);
        refreshTavern(state, 1);
        const seen: string[] = [];
        for (let day = 1; day <= 14; day++) {
          const before = JSON.stringify(state.players.map((p) => p.tavern));
          const events = startNewDay(state);
          const refreshed = events.filter((e) => e.type === "tavernRefreshed");
          if (state.day % 7 === 0) {
            expect(refreshed, `day ${state.day}`).toEqual([
              { type: "tavernRefreshed", playerId: 0 },
              { type: "tavernRefreshed", playerId: 1 },
            ]);
          } else {
            expect(refreshed, `day ${state.day}`).toEqual([]);
            expect(JSON.stringify(state.players.map((p) => p.tavern)), `day ${state.day}`).toBe(before);
          }
          seen.push(JSON.stringify(state.players.map((p) => p.tavern)));
        }
        return { seen, state };
      };
      const first = run();
      const second = run();
      expect(second.seen).toEqual(first.seen);
      expect(JSON.stringify(second.state)).toBe(JSON.stringify(first.state));
    });
  });
});

describe("hireHero", () => {
  it("creates the offered hero at the entrance as the visiting hero, for 2500 gold, and refills the place at once", () => {
    // brief: docs/mechanics/tavern.md#tests (cost 2500, refill after a hire)
    const { state, town } = scene();
    refreshTavern(state, 0);
    const offered = state.players[0].tavern[0]!;
    const result = hireHero(state, { townId: town.id, slot: 0 });
    const hero = state.heroes.find((h) => h.defId === offered)!;
    expect(result).toEqual({
      ok: true,
      events: [
        { type: "heroHired", townId: town.id, heroId: hero.id },
        { type: "tavernRefreshed", playerId: 0 },
      ],
    });
    expect(state.players[0].resources.gold).toBe(100_000 - 2500);
    expect(hero).toMatchObject({ owner: 0, x: town.x, y: town.y, level: 1, classId: HEROES[offered].classId });
    expect(hero.mp).toBeGreaterThan(0);
    expect(hero.mp).toBe(hero.maxMp);
    expect(town.visitingHeroId).toBe(hero.id);
    expect(state.heroPool.some((e) => e.defId === offered)).toBe(false);
    // The freed place holds another hero; the other place keeps its candidate.
    const [a, b] = state.players[0].tavern;
    expect(a).not.toBeNull();
    expect(a).not.toBe(offered);
    expect(a).not.toBe(b);
  });

  it("restores a saved hero with its level, skills and artifacts", () => {
    // brief: docs/mechanics/tavern.md#what-we-adopt (a hero who left a battle)
    const { state, town } = scene();
    const defId = Object.keys(HEROES)[2];
    const saved: Hero = { ...addHero(scene().state, { x: 0, y: 0, defId, army: [{ creature: "militia", count: 1 }] }), level: 7, exp: 9000 };
    saved.artifacts.backpack.push("spellbook");
    state.heroPool = state.heroPool.filter((e) => e.defId !== defId).concat({ defId, saved });
    state.players[0].tavern = [defId, null];
    expect(hireHero(state, { townId: town.id, slot: 0 }).ok).toBe(true);
    const hero = state.heroes.find((h) => h.defId === defId)!;
    expect(hero).toMatchObject({ id: saved.id, level: 7, exp: 9000, owner: 0, x: town.x, y: town.y, army: [{ creature: "militia", count: 1 }] });
    expect(hero.artifacts.backpack).toEqual(["spellbook"]);
  });

  it("brings the default army: tier 1 always (10–20), tier 2 at 88 % (4–7), tier 3 at 25 % (2–3)", () => {
    // brief: docs/mechanics/tavern.md#tests (starting army, 200 seeded hires, example); docs/mechanics/tavern.md#content-tables
    const present = { 2: 0, 3: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const { state, town } = scene();
      state.rngState = seed;
      refreshTavern(state, 0);
      const defId = state.players[0].tavern[0]!;
      expect(hireHero(state, { townId: town.id, slot: 0 }).ok).toBe(true);
      const hero = state.heroes.find((h) => h.defId === defId)!;
      const line = FACTIONS[HEROES[defId].faction].creatures;
      const ranges: Record<number, [number, number]> = { 1: [10, 20], 2: [4, 7], 3: [2, 3] };
      expect(hero.army[0].creature).toBe(line[1].base);
      hero.army.forEach((stack, i) => {
        const tier = ([1, 2, 3] as Tier[]).find((t) => line[t].base === stack.creature);
        expect(tier, `seed ${seed}: ${stack.creature}`).toBeDefined();
        if (i > 0) expect(tier!).toBeGreaterThan(([1, 2, 3] as Tier[]).find((t) => line[t].base === hero.army[i - 1].creature)!);
        const [min, max] = ranges[tier!];
        expect(stack.count).toBeGreaterThanOrEqual(min);
        expect(stack.count).toBeLessThanOrEqual(max);
        if (tier === 2 || tier === 3) present[tier]++;
      });
    }
    // Both "present" and "absent" occur for the second and third stacks.
    expect(present[2]).toBeGreaterThan(0);
    expect(present[2]).toBeLessThan(200);
    expect(present[3]).toBeGreaterThan(0);
    expect(present[3]).toBeLessThan(200);
  });

  it("refuses a ninth hero on the map; garrison heroes do not count", () => {
    // brief: docs/mechanics/tavern.md#tests (limit of 8; garrison heroes not counted), MAX_HEROES_PER_PLAYER fixed by the user (CL-109)
    withHeroes(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`testHero${i}`, { faction: "order" }])), () => {
      const eight = scene();
      fill(eight.state, 8, 0);
      refreshTavern(eight.state, 0);
      expectRefused(eight.state, () => hireHero(eight.state, { townId: eight.town.id, slot: 0 }), "rule");

      const sevenAndTwo = scene();
      fill(sevenAndTwo.state, 7, 2);
      refreshTavern(sevenAndTwo.state, 0);
      expect(hireHero(sevenAndTwo.state, { townId: sevenAndTwo.town.id, slot: 0 }).ok).toBe(true);
      expect(heroesOnMap(sevenAndTwo.state, 0)).toBe(8);

      const eightAndOne = scene();
      fill(eightAndOne.state, 8, 1);
      refreshTavern(eightAndOne.state, 0);
      expectRefused(eightAndOne.state, () => hireHero(eightAndOne.state, { townId: eightAndOne.town.id, slot: 0 }), "rule");
    });
  });

  it("is refused while a hero stands at the entrance, and allowed when the town's only hero leads the garrison", () => {
    // brief: docs/mechanics/tavern.md#tests (visiting place)
    const { state, town } = scene();
    refreshTavern(state, 0);
    const hero = addHero(state, { x: town.x, y: town.y });
    town.visitingHeroId = hero.id;
    expectRefused(state, () => hireHero(state, { townId: town.id, slot: 1 }), "rule");
    town.visitingHeroId = null;
    expectRefused(state, () => hireHero(state, { townId: town.id, slot: 1 }), "rule"); // still standing on the entrance
    town.garrisonHeroId = hero.id;
    expect(hireHero(state, { townId: town.id, slot: 1 }).ok).toBe(true);
  });

  it("is refused without a tavern, below 2500 gold and for an empty place, with the state unchanged", () => {
    // brief: docs/mechanics/tavern.md#tests (cost: 2499 gold refused; no tavern)
    const bare = scene(["villageHall"]);
    refreshTavern(bare.state, 0);
    expectRefused(bare.state, () => hireHero(bare.state, { townId: bare.town.id, slot: 0 }), "rule");

    const poor = scene();
    refreshTavern(poor.state, 0);
    poor.state.players[0].resources.gold = 2499;
    expectRefused(poor.state, () => hireHero(poor.state, { townId: poor.town.id, slot: 0 }), "resources");

    const empty = scene();
    expectRefused(empty.state, () => hireHero(empty.state, { townId: empty.town.id, slot: 0 }), "rule");
    expectRefused(empty.state, () => hireHero(empty.state, { townId: empty.town.id, slot: 2 as 0 }), "invalid");
    expectRefused(empty.state, () => hireHero(empty.state, { townId: 424242, slot: 0 }), "invalid");
  });

  it("gives a hired hero of an injected class that class", () => {
    HERO_CLASSES.testTavernClass = { ...HERO_CLASSES.marshal };
    try {
      withHeroes({ testTavernHero: { faction: "order", classId: "testTavernClass" } }, () => {
        const { state, town } = scene();
        state.players[0].tavern = ["testTavernHero", null];
        expect(hireHero(state, { townId: town.id, slot: 0 }).ok).toBe(true);
        expect(state.heroes.find((h) => h.defId === "testTavernHero")?.classId).toBe("testTavernClass");
      });
    } finally {
      delete HERO_CLASSES.testTavernClass;
    }
  });
});

describe("army of a hero who refilled a place", () => {
  /** Moves the town's visiting hero off the entrance, so the visiting place is free for another hire. */
  function freeEntrance(state: GameState, town: TownObject): void {
    const hero = state.heroes.find((h) => h.id === town.visitingHeroId)!;
    hero.x = 1;
    hero.y = 1;
    town.visitingHeroId = null;
  }

  /** Hires from `slot` and returns the hired hero. */
  function hire(state: GameState, town: TownObject, slot: 0 | 1): Hero {
    const defId = state.players[0].tavern[slot]!;
    expect(defId).not.toBeNull();
    expect(hireHero(state, { townId: town.id, slot }).ok).toBe(true);
    return state.heroes.find((h) => h.defId === defId)!;
  }

  /** The default army of docs/mechanics/tavern.md#what-we-adopt: stack 1 is the faction's tier-1 basic creature, 10–20. */
  function expectDefaultArmy(hero: Hero, label: string): void {
    const tier1 = FACTIONS[HEROES[hero.defId].faction].creatures[1].base;
    expect(hero.army[0].creature, label).toBe(tier1);
    expect(hero.army[0].count, label).toBeGreaterThanOrEqual(10);
    expect(hero.army[0].count, label).toBeLessThanOrEqual(20);
  }

  it("a hero hired from the place refilled after a hire in the same week brings exactly 1 tier-1 basic creature", () => {
    // brief: docs/mechanics/tavern.md#what-we-adopt (a hero who refilled a place during the week: 1 tier-1 basic creature)
    for (let seed = 1; seed <= 20; seed++) {
      const { state, town } = scene();
      state.rngState = seed;
      refreshTavern(state, 0);
      hire(state, town, 0);
      freeEntrance(state, town);
      const second = hire(state, town, 0);
      const tier1 = FACTIONS[HEROES[second.defId].faction].creatures[1].base;
      expect(second.army, `seed ${seed}`).toEqual([{ creature: tier1, count: 1 }]);
    }
  });

  it("a week-start or new-game candidate still brings the default army, also after a hire from the other place", () => {
    // brief: docs/mechanics/tavern.md#what-we-adopt (the two candidates drawn at a week start come with their default army)
    for (let seed = 1; seed <= 20; seed++) {
      // The other place keeps its week-start candidate after a hire.
      const { state, town } = scene();
      state.rngState = seed;
      refreshTavern(state, 0);
      hire(state, town, 0);
      freeEntrance(state, town);
      expectDefaultArmy(hire(state, town, 1), `seed ${seed}: other place`);

      // A place refilled after a hire and redrawn at the next week start.
      const week = scene();
      week.state.rngState = seed;
      refreshTavern(week.state, 0);
      hire(week.state, week.town, 0);
      freeEntrance(week.state, week.town);
      while (week.state.day % 7 !== 0 || week.state.day === 0) startNewDay(week.state);
      expectDefaultArmy(hire(week.state, week.town, 0), `seed ${seed}: week start`);
    }
    // A new game's candidates (the taverns filled at creation).
    for (const seed of [1, 7, 42]) {
      const state = generateGame(gameOptions(seed));
      const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0)!;
      for (const h of state.heroes) if (h.x === town.x && h.y === town.y) h.x = (h.x + 3) % state.map.width;
      town.visitingHeroId = null;
      state.players[0].resources.gold = 100_000;
      expectDefaultArmy(hire(state, town, 0), `new game seed ${seed}`);
    }
  });
});

describe("taverns at game creation", () => {
  it("fills every player's tavern on day one by the draw rule, the same for the same seed", () => {
    for (const seed of [1, 7, 42, 2024]) {
      const state = generateGame(gameOptions(seed));
      const again = generateGame(gameOptions(seed));
      expect(again.players.map((p) => p.tavern)).toEqual(state.players.map((p) => p.tavern));
      const all = state.players.flatMap((p) => p.tavern.filter((id): id is string => id !== null));
      expect(new Set(all).size, `seed ${seed}: no id twice`).toBe(all.length);
      const onMap = state.heroes.map((h) => h.defId);
      for (const id of all) expect(onMap, `seed ${seed}`).not.toContain(id);
      // A place is null only when the player's candidates offered no further id at its draw.
      for (const player of state.players) {
        player.tavern.forEach((id, slot) => {
          if (id !== null) return;
          const others = player.tavern.filter((o, i) => i !== slot && o !== null);
          const left = tavernCandidates(state, player.id).filter((c) => !others.includes(c.defId));
          expect(left, `seed ${seed} player ${player.id} place ${slot}`).toEqual([]);
        });
      }
    }
  });
});
