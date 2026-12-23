// What a computer player does with errands: when a hero goes, which offer it takes, what brings an idle hero to a town
// and what becomes of a hero that came back into a garrison. brief: docs/mechanics/errands.md#the-computer-player
import { describe, expect, it } from "vitest";
import type { Command, ErrandOffer, GameState, Hero, TownObject } from "../core";
import { errandStep } from "../content";
import { createWorld } from "../world";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, placeHero } from "../testing";
import { aiChooseGoal, aiContext, aiErrandValue, aiHeroGoals, aiMaySend, nextAiCommand } from ".";

const ME = 1;
const [HUNTER, SEER, THIRD, FOURTH] = FOREST_HEROES;
const single = (errand: string): ErrandOffer => ({ errand, step: null });

interface World {
  state: GameState;
  towns: [TownObject, TownObject, TownObject];
  /** The hero at the gates of the computer's town, and another one far from it. */
  hero: Hero;
  other: Hero;
}

/**
 * The captivity world on player 1's turn (a computer) without gold, the rivals' towns too strong to attack, everything
 * explored but the map's last columns, so that exploring is all there is to do: a hero without skills at the gates of its town at (24, 4), another one at (20, 14).
 */
function idleWorld(offers: (ErrandOffer | null)[] = [single("tendVillage")]): World {
  const { state, towns } = captivityWorld();
  state.session.difficulty = 1;
  state.currentPlayer = ME;
  const player = state.players[ME];
  player.resources.gold = 0;
  player.errands = offers;
  player.explored = player.explored.map((_, i) => (i % state.map.width < 28 ? 1 : 0));
  for (const town of towns) town.builtToday = true;
  for (const rival of [towns[0], towns[2]]) rival.garrison = [{ creature: "militia", count: 2000 }];
  const hero = placeHero(state, { defId: HUNTER, owner: ME, x: 24, y: 4, army: [{ creature: "militia", count: 20 }] });
  const other = placeHero(state, { defId: SEER, owner: ME, x: 20, y: 14, army: [{ creature: "militia", count: 20 }] });
  // The other hero has done its day.
  other.mp = 0;
  for (const h of [hero, other]) h.skills = [];
  towns[1].visitingHeroId = hero.id;
  return { state, towns, hero, other };
}

/** The computer's next command, checking that the call changed nothing: not the state, not the game's RNG. */
function decide(state: GameState): Command | null {
  const before = JSON.stringify(state);
  const cmd = nextAiCommand(createWorld(state), ME);
  expect(JSON.stringify(state)).toBe(before);
  return cmd;
}

const sends = (w: World, slot = 0): Command => ({ type: "sendOnErrand", heroId: w.hero.id, townId: w.towns[1].id, slot });
const goalsOf = (state: GameState, hero: Hero) => aiHeroGoals(aiContext(createWorld(state), ME), hero);

describe("errands: when the computer sends a hero", () => {
  it("a hero in an own town with a tavern goes when nothing better than exploring is left for it", () => {
    const w = idleWorld();
    expect(goalsOf(w.state, w.hero).map((g) => g.kind)).toContain("explore");
    expect(decide(w.state)).toEqual(sends(w));
    // With nothing to explore either.
    w.state.players[ME].explored.fill(1);
    expect(goalsOf(w.state, w.hero)).toEqual([]);
    expect(decide(w.state)).toEqual(sends(w));
  });

  it("not when no other hero of the player stays on the map", () => {
    const cases: ((w: World) => void)[] = [
      ({ state, other }) => void (state.heroes = state.heroes.filter((h) => h !== other)),
      // Another hero is away, or inside a garrison, or somebody else's.
      ({ state, towns, other }) => {
        state.heroes = state.heroes.filter((h) => h !== other);
        state.absences = [{ hero: other, owner: ME, errand: "trackBeast", step: null, townId: towns[1].id, returnDay: 9 }];
      },
      ({ towns, other }) => {
        towns[2].owner = ME;
        Object.assign(other, { x: towns[2].x, y: towns[2].y });
        towns[2].garrisonHeroId = other.id;
        // Its own gates are taken, so it cannot step out.
        towns[2].visitingHeroId = null;
      },
      ({ other }) => void (other.owner = 2),
    ];
    for (const change of cases) {
      const w = idleWorld();
      change(w);
      expect(decide(w.state)).not.toEqual(sends(w));
    }
  });

  it("not while any of its towns is threatened", () => {
    const w = idleWorld();
    Object.assign(w.towns[2], { owner: ME, garrison: [] });
    expect(decide(w.state)).toEqual(sends(w));
    // A strong rival one step from the other town, which nobody holds.
    placeHero(w.state, { defId: ORDER_HEROES[0], owner: 0, x: 5, y: 25, army: [{ creature: "militia", count: 300 }] });
    expect(decide(w.state)?.type).not.toBe("sendOnErrand");
  });

  it("not from a town that would be threatened without the hero and its army: a garrison leaves with its hero", () => {
    /** The hero with 300 militia stands inside the town; a rival of 350, too strong to attack, is two tiles from its gates. */
    const world = (change: (w: World) => void = () => {}): World => {
      const w = idleWorld();
      Object.assign(w.towns[1], { visitingHeroId: null, garrisonHeroId: w.hero.id });
      w.hero.army = [{ creature: "militia", count: 300 }];
      placeHero(w.state, { defId: ORDER_HEROES[0], owner: 0, x: 24, y: 6, army: [{ creature: "militia", count: 350 }] });
      change(w);
      return w;
    };
    const pressed = (change?: (w: World) => void) => decide(world(change).state);
    // With the hero inside, the town is safe, and yet the hero stays.
    expect(pressed()?.type).not.toBe("sendOnErrand");
    // Without the rival it goes.
    expect(pressed(({ state }) => void state.heroes.pop())).toMatchObject({ type: "sendOnErrand" });
    // Another town of the player is asked as it stands: the hero's leaving takes nothing from it.
    expect(
      pressed(({ state, towns }) => {
        // The rival is slow: it reaches that town only.
        Object.assign(state.heroes[2], { x: 5, y: 25, mp: 300, maxMp: 300 });
        Object.assign(towns[2], { owner: ME, garrison: [{ creature: "militia", count: 2000 }] });
      }),
    ).toMatchObject({ type: "sendOnErrand" });
    // A hero at the gates leaves the garrison behind, enough to hold the town or not.
    const atGates = (count: number) => world(({ towns, hero }) => Object.assign(towns[1], { visitingHeroId: hero.id, garrisonHeroId: null, garrison: [{ creature: "militia", count }] }));
    expect([2000, 20].map((count) => atGates(count)).map((w) => aiMaySend(aiContext(createWorld(w.state), ME), w.hero))).toEqual([true, false]);
  });

  it("not while the hero has a better goal, however small", () => {
    const w = idleWorld();
    w.state.objects.push({ id: w.state.nextId++, kind: "pile", x: 22, y: 8, resource: "wood", amount: 5 });
    const goals = goalsOf(w.state, w.hero);
    expect(goals.map((g) => g.kind)).toContain("collectPile");
    expect(decide(w.state)).toMatchObject({ type: "planRoute", heroId: w.hero.id, target: { x: 22, y: 8 } });
  });

  it("not when the rule refuses: a wounded hero, a town without a tavern, an empty board", () => {
    const wounded = idleWorld();
    wounded.hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 2 }, source: { kind: "errand", id: "wound" } }];
    expect(decide(wounded.state)?.type).not.toBe("sendOnErrand");
    const dry = idleWorld();
    dry.towns[1].built = ["villageHall"];
    expect(decide(dry.state)?.type).not.toBe("sendOnErrand");
    expect(decide(idleWorld([null, null, null]).state)?.type).not.toBe("sendOnErrand");
    expect(decide(idleWorld([]).state)?.type).not.toBe("sendOnErrand");
  });
});

describe("errands: which offer the computer takes", () => {
  it("the value of a reward in gold: gold as it is, resources, creatures at their price, artifacts by class, a skill point, a hero", () => {
    const ctx = aiContext(createWorld(idleWorld().state), ME);
    const value = (errand: string, step: number | null = null) => aiErrandValue(ctx, errandStep(errand, step)!);
    expect([value("escortCaravan"), value("clearRoad"), value("borderTalks"), value("oldArchive"), value("sunkenShrine"), value("wanderingSword")]).toEqual([1000, 1250, 2000, 2000, 2000, 2500]);
    // Seven boars; the mean of 14 hornet swarms at 45 gold and 8 falconers at 120.
    expect(value("trackBeast")).toBe(7 * 230);
    expect(value("drillRecruits")).toBe((14 * 45 + 8 * 120) / 2);
    // 3500 and 5000 gold and 24 rare resources; 3500 gold, a minor artifact and a point of knowledge.
    expect([value("crownDebtor", 0), value("crownDebtor", 2), value("darkLighthouse", 2)]).toEqual([1000, 20_500, 10_500]);
  });

  it("the highest chance × value ÷ days", () => {
    // 70 % of 1000 over 2 days, 70 % of 1250 over 2 days, 50 % of 2000 over 4 days.
    const plain = idleWorld([single("tendVillage"), single("clearRoad"), single("borderTalks")]);
    expect(decide(plain.state)).toEqual(sends(plain, 1));
    // A skill named turns it: 65 % of 2000 over 3 days against 70 % of 1000 over 2 days; without it 50 %.
    const offers = () => [null, single("oldArchive"), single("tendVillage")];
    const scholar = idleWorld(offers());
    scholar.hero.skills = [{ id: "scholar", level: 1 }];
    expect(decide(scholar.state)).toEqual(sends(scholar, 1));
    const other = idleWorld(offers());
    expect(decide(other.state)).toEqual(sends(other, 2));
    // The last step of a chain is worth its days.
    const chain = idleWorld([single("clearRoad"), single("oldArchive"), { errand: "crownDebtor", step: 2 }]);
    expect(decide(chain.state)).toEqual(sends(chain, 2));
  });

  it("a tie goes by the seeded draw: the same command count gives the same offer, others give the other one", () => {
    const pick = (count: number): number => {
      const w = idleWorld([single("tendVillage"), null, single("escortCaravan")]);
      w.state.commandCount = count;
      const cmd = decide(w.state);
      if (cmd?.type !== "sendOnErrand") throw new Error("nobody is sent");
      return cmd.slot;
    };
    const picks = Array.from({ length: 20 }, (_, i) => pick(i));
    expect(new Set(picks)).toEqual(new Set([0, 2]));
    expect(Array.from({ length: 20 }, (_, i) => pick(i))).toEqual(picks);
  });
});

describe("errands: the goal that brings an idle hero to a town", () => {
  /** The first hero stands two tiles from the town instead of at its gates. */
  function away(offers?: (ErrandOffer | null)[]): World {
    const w = idleWorld(offers);
    w.towns[1].visitingHeroId = null;
    Object.assign(w.hero, { x: 22, y: 6 });
    return w;
  }

  it("takeErrand is worth 25 a day against 20 for exploring", () => {
    const w = away();
    const goals = goalsOf(w.state, w.hero);
    expect(goals.find((g) => g.kind === "takeErrand")).toMatchObject({ tile: { x: 24, y: 4 }, days: 0, score: 25 });
    expect(goals.find((g) => g.kind === "explore")).toMatchObject({ days: 0, score: 20 });
    expect(aiChooseGoal(aiContext(createWorld(w.state), ME), w.hero)?.goal.kind).toBe("takeErrand");
    expect(decide(w.state)).toEqual({ type: "planRoute", heroId: w.hero.id, target: { x: 24, y: 4 } });
  });

  it("only for a hero that has nothing better to do, even when that is worth less than 25", () => {
    const w = away();
    // Three days away: 100 ÷ 4 = 25 for the pile, no more than the errand; still the hero is not idle.
    w.hero.mp = 0;
    w.hero.maxMp = 400;
    w.state.objects.push({ id: w.state.nextId++, kind: "pile", x: 13, y: 6, resource: "wood", amount: 5 });
    const goals = goalsOf(w.state, w.hero);
    const pile = goals.find((g) => g.kind === "collectPile")!;
    expect(pile.score).toBeGreaterThan(goals.find((g) => g.kind === "explore")!.score);
    expect(aiChooseGoal(aiContext(createWorld(w.state), ME), w.hero)?.goal.kind).toBe("collectPile");
  });

  it("not to a town whose gates are taken or without a tavern, nor for a hero that could not be sent from it", () => {
    const has = (w: World) => goalsOf(w.state, w.hero).some((g) => g.kind === "takeErrand");
    expect(has(away())).toBe(true);
    expect(has(away([null, null, null]))).toBe(false);
    const cases: ((w: World) => void)[] = [
      ({ towns }) => void (towns[1].built = ["villageHall"]),
      ({ state, towns }) => void (towns[1].visitingHeroId = placeHero(state, { defId: THIRD, owner: ME, x: 24, y: 4 }).id),
      ({ state, other }) => void (state.heroes = state.heroes.filter((h) => h !== other)),
      ({ hero }) => void (hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 2 }, source: { kind: "errand", id: "wound" } }]),
      ({ state }) => void placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 24, y: 6, army: [{ creature: "militia", count: 300 }] }),
    ];
    for (const change of cases) {
      const w = away();
      change(w);
      expect(has(w), change.toString()).toBe(false);
    }
  });
});

describe("errands: a hero that came back", () => {
  /** The first hero leads the garrison of the town, the gates are free. */
  function inside(offers?: (ErrandOffer | null)[]): World {
    const w = idleWorld(offers);
    w.towns[1].visitingHeroId = null;
    w.towns[1].garrisonHeroId = w.hero.id;
    return w;
  }

  it("goes on the next errand from the garrison", () => {
    const w = inside();
    expect(decide(w.state)).toEqual(sends(w));
  });

  it("steps out of the garrison when it has no errand, unless the gates are taken or the town is threatened", () => {
    const w = inside([null]);
    expect(decide(w.state)).toEqual({ type: "swapTownHeroes", townId: w.towns[1].id });
    const guest = placeHero(w.state, { defId: FOURTH, owner: ME, x: 24, y: 4 });
    guest.mp = 0;
    w.towns[1].visitingHeroId = guest.id;
    expect(decide(w.state)?.type).not.toBe("swapTownHeroes");
    const pressed = inside([null]);
    placeHero(pressed.state, { defId: ORDER_HEROES[0], owner: 0, x: 24, y: 6, army: [{ creature: "militia", count: 300 }] });
    expect(decide(pressed.state)?.type).not.toBe("swapTownHeroes");
  });

  it("the hero of a reward is hired without gold, before one that costs 2500", () => {
    const w = idleWorld([]);
    const player = w.state.players[ME];
    w.towns[1].visitingHeroId = null;
    Object.assign(w.hero, { x: 22, y: 6 });
    player.tavern = [THIRD, FOURTH];
    player.tavernMarks = [null, { day: 0, free: true, turnOver: false }];
    expect(decide(w.state)).toEqual({ type: "hireHero", townId: w.towns[1].id, slot: 1 });
    player.resources.gold = 50_000;
    expect(decide(w.state)).toEqual({ type: "hireHero", townId: w.towns[1].id, slot: 1 });
    player.resources.gold = 0;
    player.tavernMarks = [null, null];
    expect(decide(w.state)?.type).not.toBe("hireHero");
  });

  it("a hero away counts as a hero for the gold the computer keeps", () => {
    const w = idleWorld();
    const reserve = () => aiContext(createWorld(w.state), ME).reserve;
    expect(reserve()).toBe(1000);
    w.state.absences = [{ hero: w.hero, owner: ME, errand: "trackBeast", step: null, townId: w.towns[1].id, returnDay: 9 }];
    w.state.heroes = [];
    expect(reserve()).toBe(1000);
    w.state.absences = [];
    expect(reserve()).toBe(3500);
  });
});
