// Errands: the chance, the outcome, the experience, the wound and every kind of reward, also one that does not fit.
// Expected values come from the brief, never from the code. brief: docs/mechanics/errands.md#formula
import { describe, expect, it } from "vitest";
import type { ArmySlot, GameState, Hero, TownObject } from "../core";
import { heroMovementPoints } from "../hero";
import { startNewDay } from "../adventure";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, comeBack, misplacedHeroes, placeHero, returnOf, sendAway, type HeroReturned } from "../testing";
import { chanceWithin, errandChance, errandRefusal, hireHero, hireRefusal, isWounded, refreshTavern, returnToTavern, saveToPool, tavernCandidates, type ErrandGain } from ".";

/** A marshal of the order with leadership and offense; a chaplain; a hunter and a seer of the forest. */
const [MARSHAL, CHAPLAIN, O3, O4] = ORDER_HEROES;
const [HUNTER, SEER] = FOREST_HEROES;
const TREASURES = ["oakCudgel", "wickerShield", "scholarCap"];
const RARE = ["crystal", "gems", "sulfur", "mercury"] as const;

/**
 * Three players with a tavern town each and a hero of player 0 without skills at the gates of the first town, 7 militia
 * in its army. The hero's town is a tavern and nothing else: it pays no gold, so all that comes is the errand's.
 */
function atGates(opts: { defId?: string; level?: number; owner?: 0 | 1; army?: ArmySlot[] } = {}): { state: GameState; town: TownObject; hero: Hero } {
  const { state, towns } = captivityWorld();
  const owner = opts.owner ?? 0;
  const town = towns[owner];
  town.built = ["tavern"];
  const hero = placeHero(state, { defId: opts.defId ?? MARSHAL, owner, x: town.x, y: town.y, level: opts.level, army: opts.army ?? [{ creature: "militia", count: 7 }] });
  hero.skills = [];
  town.visitingHeroId = hero.id;
  return { state, town, hero };
}

/** The hero goes and comes back with the outcome: its return and what the player has more of. */
function trip(world: ReturnType<typeof atGates>, errand: string, step: number | null = null, outcome: HeroReturned["outcome"] = "success", fits?: (e: HeroReturned) => boolean): HeroReturned {
  sendAway(world.state, world.hero, world.town, errand, step);
  return returnOf(comeBack(world.state, world.hero.id, outcome, fits), world.hero.id)!;
}

/** Different rewards of one errand over many RNG states, as text. */
function variants(errand: string, make: () => ReturnType<typeof atGates>, of: (gains: ErrandGain[]) => string): string[] {
  const world = make();
  sendAway(world.state, world.hero, world.town, errand);
  const eve = world.state.absences[0].returnDay - 1;
  while (world.state.day < eve) startNewDay(world.state);
  const seen = new Set<string>();
  for (let rng = 1; rng <= 600; rng++) {
    const probe = JSON.parse(JSON.stringify(world.state)) as GameState;
    probe.rngState = rng;
    const back = returnOf(startNewDay(probe), world.hero.id)!;
    if (back.outcome === "success") seen.add(of(back.reward));
  }
  return [...seen].sort();
}

const experience = (amount: number): ErrandGain => ({ kind: "experience", amount });
const without = (gains: ErrandGain[], ...kinds: ErrandGain["kind"][]): ErrandGain[] => gains.filter((g) => !kinds.includes(g.kind));

describe("the chance of an errand", () => {
  it("chanceWithin stays within 10 and 95", () => {
    expect(chanceWithin(0, 1, false)).toBe(10);
    expect(chanceWithin(70, 20, false)).toBe(95);
    expect([chanceWithin(70, 1, false), chanceWithin(50, 1, true), chanceWithin(30, 3, false)]).toEqual([70, 65, 40]);
    expect([chanceWithin(70, 5, false), chanceWithin(70, 6, false), chanceWithin(70, 7, false)]).toEqual([90, 95, 95]);
  });

  it("errandChance: 70, 50 and 30 by difficulty, 5 a level above the first, 15 for a hero that fits", () => {
    const { hero } = atGates({ defId: SEER });
    // A seer without skills fits none of these: easy, medium, hard.
    expect(["escortCaravan", "trackBeast", "veteransOath"].map((id) => errandChance(hero, id, null))).toEqual([70, 50, 30]);
    expect([0, 1, 2].map((step) => errandChance(hero, "darkLighthouse", step))).toEqual([70, 50, 30]);
    hero.level = 4;
    expect(["escortCaravan", "trackBeast", "veteransOath"].map((id) => errandChance(hero, id, null))).toEqual([85, 65, 45]);
    // The archive fits its class.
    expect(errandChance(hero, "oldArchive", null)).toBe(80);
    hero.skills = [{ id: "scouting", level: 1 }];
    expect([0, 1, 2].map((step) => errandChance(hero, "darkLighthouse", step))).toEqual([95, 80, 60]);
    hero.skills = [{ id: "scouting", level: 3 }];
    expect(errandChance(hero, "darkLighthouse", 2)).toBe(60);
    // Class and skill together count once.
    hero.skills = [{ id: "wisdom", level: 1 }];
    expect(errandChance(hero, "oldArchive", null)).toBe(80);
  });

  it("the roll keeps the chance, and a failure is a wound or nothing in equal parts", () => {
    const { state, town, hero } = atGates({ defId: SEER });
    sendAway(state, hero, town, "trackBeast");
    startNewDay(state);
    startNewDay(state);
    const seen = { success: 0, nothing: 0, wound: 0, noTown: 0 };
    const rolls = 4000;
    for (let i = 0; i < rolls; i++) {
      const probe = JSON.parse(JSON.stringify(state)) as GameState;
      probe.rngState = Math.imul(i + 1, 0x9e3779b1) >>> 0;
      seen[returnOf(startNewDay(probe), hero.id)!.outcome]++;
    }
    expect(Math.abs(seen.success / rolls - 0.5)).toBeLessThan(0.03);
    expect(Math.abs(seen.nothing / rolls - 0.25)).toBeLessThan(0.03);
    expect(Math.abs(seen.wound / rolls - 0.25)).toBeLessThan(0.03);
    expect(seen.noTown).toBe(0);
  });
});

describe("a success", () => {
  it("brings 300, 700 or 1500 experience by difficulty, and its levels wait for the player's choice", () => {
    for (const [errand, amount] of [["clearRoad", 300], ["borderTalks", 700], ["sunkenShrine", 1500]] as const) {
      const world = atGates();
      const back = trip(world, errand);
      expect(back.reward[0]).toEqual(experience(amount));
      expect(world.hero.id).toBe(world.state.heroes[0].id);
      expect(world.state.heroes[0].exp).toBe(amount);
    }
    const world = atGates();
    trip(world, "sunkenShrine");
    // 1500 experience: levels 2 (1000 experience) at least.
    expect(world.state.heroes[0].level).toBeGreaterThanOrEqual(2);
    expect(world.state.heroes[0].levelUps.length).toBe(world.state.heroes[0].level - 1);
  });

  it("the reward names the experience really received: the hero's own experience bonus counts", () => {
    const world = atGates();
    world.hero.skills = [{ id: "learning", level: 3 }];
    // 700 raised by 15 %.
    expect(trip(world, "borderTalks").reward[0]).toEqual(experience(805));
    expect(world.state.heroes[0].exp).toBe(805);
  });

  it("gold: 1000 for the easy errands that pay it", () => {
    for (const errand of ["escortCaravan", "tendVillage"]) {
      const world = atGates();
      expect(trip(world, errand).reward).toEqual([experience(300), { kind: "gold", amount: 1000 }]);
      expect(world.state.players[0].resources.gold).toBe(51_000);
    }
  });

  it("a computer player gets the same, whatever the difficulty", () => {
    for (const difficulty of [0, 4] as const) {
      const world = atGates({ owner: 1, defId: HUNTER });
      world.state.session.difficulty = difficulty;
      expect(trip(world, "escortCaravan").reward).toContainEqual({ kind: "gold", amount: 1000 });
      expect(world.state.players[1].resources.gold).toBe(51_000);
    }
  });

  it("resources: 5 wood or ore, 4 of one rare resource, drawn", () => {
    const one = (gains: ErrandGain[]) => without(gains, "experience").map((g) => (g.kind === "resource" ? `${g.amount} ${g.resource}` : g.kind)).join("+");
    expect(variants("clearRoad", atGates, one)).toEqual(["5 ore", "5 wood"]);
    expect(variants("borderTalks", atGates, one)).toEqual(["4 crystal", "4 gems", "4 mercury", "4 sulfur"]);
    const world = atGates();
    const [, gain] = trip(world, "borderTalks").reward;
    expect(gain.kind === "resource" && world.state.players[0].resources[gain.resource]).toBe(54);
  });

  it("creatures: a week's growth of the player's faction, into the hero's army", () => {
    const one = (gains: ErrandGain[]) => without(gains, "experience").map((g) => (g.kind === "creatures" ? `${g.count} ${g.creature} ${g.to}` : g.kind)).join("+");
    expect(variants("drillRecruits", atGates, one)).toEqual(["14 slinger army", "8 shieldbearer army"]);
    expect(variants("trackBeast", atGates, one)).toEqual(["7 wolfhound army"]);
    expect(variants("veteransOath", atGates, one)).toEqual(["3 standardBearer army", "4 crossbowman army"]);
    // The faction is the player's, not the hero's.
    const world = atGates({ owner: 1, defId: O3 });
    trip(world, "drillRecruits", null, "success", (e) => e.reward.some((g) => g.kind === "creatures" && g.count === 14));
    expect(world.state.heroes[0].army).toEqual([{ creature: "militia", count: 7 }, { creature: "hornetSwarm", count: 14 }]);
  });

  it("creatures join their own kind in a full army", () => {
    const army = ["wolfhound", "slinger", "archer", "bandit", "cultist", "militia", "boar"].map((creature) => ({ creature, count: 1 }));
    const world = atGates({ army });
    expect(trip(world, "trackBeast").reward[1]).toEqual({ kind: "creatures", creature: "wolfhound", count: 7, to: "army" });
    expect(world.state.heroes[0].army[0]).toEqual({ creature: "wolfhound", count: 8 });
  });

  it("no room in the army: the garrison of the town of return; none there: gold at the hiring price", () => {
    const seven = ["slinger", "archer", "bandit", "cultist", "militia", "boar", "sentinel"].map((creature) => ({ creature, count: 1 }));
    const world = atGates({ army: seven });
    expect(trip(world, "trackBeast").reward[1]).toEqual({ kind: "creatures", creature: "wolfhound", count: 7, to: "garrison" });
    expect(world.town.garrison).toEqual([{ creature: "wolfhound", count: 7 }]);

    // A garrison hero's army is the garrison.
    const led = atGates({ army: seven });
    const inside = placeHero(led.state, { defId: CHAPLAIN, owner: 0, x: led.town.x, y: led.town.y, army: [{ creature: "wolfhound", count: 2 }] });
    led.town.garrisonHeroId = inside.id;
    expect(trip(led, "trackBeast").reward[1]).toMatchObject({ to: "garrison" });
    expect(inside.army).toBeDefined();
    expect(led.state.heroes.find((h) => h.id === inside.id)!.army).toEqual([{ creature: "wolfhound", count: 9 }]);
    expect(led.town.garrison).toEqual([]);

    // Seven wolfhounds at 200 gold.
    const full = atGates({ army: seven });
    full.town.garrison = seven.map((s) => ({ ...s }));
    expect(trip(full, "trackBeast").reward).toEqual([experience(700), { kind: "gold", amount: 1400 }]);
    expect(full.state.players[0].resources.gold).toBe(51_400);
    expect(full.town.garrison).toEqual(seven);
  });

  it("a hero back in the garrison with a full army has its creatures paid in gold", () => {
    const seven = ["slinger", "archer", "bandit", "cultist", "militia", "boar", "sentinel"].map((creature) => ({ creature, count: 1 }));
    const world = atGates({ army: seven });
    sendAway(world.state, world.hero, world.town, "trackBeast");
    const guest = placeHero(world.state, { defId: CHAPLAIN, owner: 0, x: world.town.x, y: world.town.y });
    world.town.visitingHeroId = guest.id;
    const back = returnOf(comeBack(world.state, world.hero.id, "success"), world.hero.id)!;
    expect(world.town.garrisonHeroId).toBe(world.hero.id);
    expect(back.reward[1]).toEqual({ kind: "gold", amount: 1400 });
  });

  it("an artifact: a treasure, never the spell book, worn when its slot is free and in the backpack otherwise", () => {
    const names = variants("oldArchive", atGates, (gains) => without(gains, "experience").map((g) => (g.kind === "artifact" ? g.artifact : g.kind)).join("+"));
    expect(names).toHaveLength(12);
    expect(names).not.toContain("spellbook");
    for (const id of TREASURES) expect(names).toContain(id);
    const isCap = (e: HeroReturned) => e.reward.some((g) => g.kind === "artifact" && g.artifact === "scholarCap");
    const world = atGates();
    trip(world, "oldArchive", null, "success", isCap);
    expect(world.state.heroes[0].artifacts).toMatchObject({ equipped: { head: "scholarCap" }, backpack: [] });
    const taken = atGates();
    taken.hero.artifacts.equipped.head = "scholarCap";
    trip(taken, "oldArchive", null, "success", isCap);
    expect(taken.state.heroes[0].artifacts.backpack).toEqual(["scholarCap"]);
  });

  it("a point of spell power or knowledge", () => {
    const one = (gains: ErrandGain[]) => without(gains, "experience").map((g) => (g.kind === "primary" ? `${g.skill} ${g.amount}` : g.kind)).join("+");
    expect(variants("sunkenShrine", atGates, one)).toEqual(["knowledge 1", "power 1"]);
    const world = atGates();
    const [before, levels] = [{ ...world.hero.primary }, () => world.state.heroes[0].levelUps.map((l) => l.primary)];
    trip(world, "sunkenShrine", null, "success", (e) => e.reward.some((g) => g.kind === "primary" && g.skill === "power"));
    expect(world.state.heroes[0].primary.power).toBe(before.power + 1 + levels().filter((p) => p === "power").length);
  });

  it("a chain pays the gold and the experience of each step, the last step its result as well", () => {
    expect(trip(atGates(), "darkLighthouse", 0).reward).toEqual([experience(300), { kind: "gold", amount: 1000 }]);
    expect(trip(atGates(), "darkLighthouse", 1).reward).toEqual([experience(700), { kind: "gold", amount: 2000 }]);
    const world = atGates();
    const { knowledge } = world.hero.primary;
    const last = trip(world, "darkLighthouse", 2).reward;
    expect(last.slice(0, 2)).toEqual([experience(1500), { kind: "gold", amount: 3500 }]);
    expect(last.slice(2).map((g) => g.kind)).toEqual(["artifact", "primary"]);
    expect(last[3]).toEqual({ kind: "primary", skill: "knowledge", amount: 1 });
    expect(world.state.heroes[0].primary.knowledge).toBeGreaterThanOrEqual(knowledge + 1);

    const debtor = atGates();
    expect(trip(debtor, "crownDebtor", 2).reward).toEqual([
      experience(1500),
      { kind: "gold", amount: 3500 },
      { kind: "gold", amount: 5000 },
      ...RARE.map((resource) => ({ kind: "resource" as const, resource, amount: 6 })),
    ]);
    expect(debtor.state.players[0].resources).toMatchObject({ gold: 58_500, crystal: 56, gems: 56, sulfur: 56, mercury: 56 });
  });
});

describe("the new hero of an errand", () => {
  const gainedHero = (e: HeroReturned) => e.reward.find((g) => g.kind === "hero") as { kind: "hero"; heroDefId: string } | undefined;
  const mark = (free: boolean) => ({ day: 0, free, turnOver: false });

  it("takes place 1 of the tavern, one of the player's faction, and is hired for nothing", () => {
    const world = atGates();
    const { state, town } = world;
    state.players[0].tavern = [O3, null];
    state.players[0].tavernRefill = [true, false];
    const hero = gainedHero(trip(world, "wanderingSword"))!;
    expect(ORDER_HEROES).toContain(hero.heroDefId);
    expect(hero.heroDefId).not.toBe(MARSHAL);
    expect(state.players[0]).toMatchObject({ tavern: [hero.heroDefId, null], tavernMarks: [{ day: 5, free: true, turnOver: false }, null], tavernRefill: [false, false] });
    expect(state.players[0].resources.gold).toBe(50_000);
    expect(misplacedHeroes(state)).toEqual([]);

    // Not a coin in the treasury: the free hire goes through, an ordinary one does not.
    state.players[0].resources.gold = 0;
    town.visitingHeroId = null;
    state.heroes[0].x += 1;
    state.players[0].tavern[1] = SEER;
    expect(hireRefusal(state, town.id, 0)).toBeNull();
    expect(hireRefusal(state, town.id, 1)).toBe("resources");
    expect(hireHero(state, { townId: town.id, slot: 0 })).toMatchObject({ ok: true });
    expect(state.players[0].resources.gold).toBe(0);
    expect(state.heroes.at(-1)).toMatchObject({ defId: hero.heroDefId, owner: 0 });
    expect(state.players[0].tavernMarks[0]).toBeNull();
  });

  it("place 1 falls back to any faction when the player's has no hero left; place 2 draws among all", () => {
    const world = atGates();
    world.state.heroPool = world.state.heroPool.filter((e) => !ORDER_HEROES.includes(e.defId));
    ORDER_HEROES.slice(1).forEach((defId, i) => placeHero(world.state, { defId, owner: 2, x: 10 + i, y: 20 }));
    expect(FOREST_HEROES).toContain(gainedHero(trip(world, "wanderingSword"))!.heroDefId);

    const second = () => {
      const w = atGates();
      w.state.players[0].tavern = [O3, null];
      w.state.players[0].tavernMarks = [mark(true), null];
      return w;
    };
    const factions = new Set(variants("wanderingSword", second, (gains) => gains.flatMap((g) => (g.kind === "hero" ? [g.heroDefId.slice(0, 5)] : [g.kind])).join("+")));
    expect([...factions]).toEqual(["experience+fores", "experience+order"]);
  });

  it("place 1 protected: place 2; both protected: 2500 gold", () => {
    const world = atGates();
    const player = world.state.players[0];
    player.tavern = [O3, SEER];
    player.tavernMarks = [mark(true), null];
    const hero = gainedHero(trip(world, "wanderingSword"))!;
    expect(player.tavern).toEqual([O3, hero.heroDefId]);
    expect(player.tavernMarks).toEqual([mark(true), { day: 5, free: true, turnOver: false }]);

    const full = atGates();
    full.state.players[0].tavern = [O3, O4];
    full.state.players[0].tavernMarks = [mark(true), mark(true)];
    expect(trip(full, "wanderingSword").reward).toEqual([experience(1500), { kind: "gold", amount: 2500 }]);
    expect(full.state.players[0]).toMatchObject({ tavern: [O3, O4], tavernMarks: [mark(true), mark(true)] });
    expect(full.state.players[0].resources.gold).toBe(52_500);
  });

  it("an empty pool: 2500 gold", () => {
    const world = atGates();
    [...ORDER_HEROES, ...FOREST_HEROES].filter((id) => id !== MARSHAL).forEach((defId, i) => placeHero(world.state, { defId, owner: 2, x: 5 + i, y: 20 }));
    expect(tavernCandidates(world.state, 0)).toEqual([]);
    expect(trip(world, "wanderingSword").reward).toEqual([experience(1500), { kind: "gold", amount: 2500 }]);
    expect(world.state.players[0].tavern).toEqual([null, null]);
  });

  it("the free hire stays through week starts until it is hired, or until a hero that left a battle pushes it out for 2500 gold", () => {
    const world = atGates();
    const { state } = world;
    const player = state.players[0];
    const { heroDefId } = gainedHero(trip(world, "wanderingSword"))!;
    while (state.day < 22) startNewDay(state);
    expect(player.tavern[0]).toBe(heroDefId);
    expect(player.tavernMarks[0]).toEqual({ day: 5, free: true, turnOver: false });
    refreshTavern(state, 0);
    expect(player.tavern[0]).toBe(heroDefId);
    player.tavern[1] = O3;
    player.tavernMarks[1] = { day: 22, free: false, turnOver: false };
    const { gold } = player.resources;
    const left = state.heroes[0];
    state.heroes = [];
    returnToTavern(state, 0, left, "left");
    expect(player.tavern).toEqual([left.defId, O3]);
    expect(player.resources.gold).toBe(gold + 2500);
  });

  it("hireRefusal tells why a hire is refused and changes nothing; the command says the same", () => {
    const cases: [string, (w: ReturnType<typeof atGates>) => { townId?: number; slot?: 0 | 1 } | void][] = [
      ["invalid", () => ({ townId: 9999 })],
      ["invalid", () => ({ slot: 2 as 0 })],
      ["rule", ({ town }) => void (town.built = ["villageHall"])],
      ["rule", ({ town, hero }) => void (town.visitingHeroId = hero.id)],
      ["rule", () => ({ slot: 1 })],
      ["resources", ({ state }) => void (state.players[0].resources.gold = 2499)],
    ];
    for (const [reason, change] of cases) {
      const world = atGates();
      const { state, town, hero } = world;
      town.visitingHeroId = null;
      if (reason !== "rule" || !change.toString().includes("visitingHeroId")) hero.x += 1;
      state.players[0].tavern = [O3, null];
      const cmd = { townId: town.id, slot: 0 as 0 | 1, ...change(world) };
      const before = JSON.stringify(state);
      expect(hireRefusal(state, cmd.townId, cmd.slot), change.toString()).toBe(reason);
      expect(hireHero(state, cmd)).toEqual({ ok: false, reason });
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});

describe("the wound", () => {
  /** A hero back wounded on day 2. */
  function wounded(): ReturnType<typeof atGates> & { back: Hero } {
    const world = atGates();
    const e = trip(world, "clearRoad", null, "wound");
    expect(e.reward).toEqual([]);
    expect(world.state.day).toBe(2);
    return { ...world, back: world.state.heroes[0] };
  }

  it("takes 20 % of the movement points on the day of return and the two days after it, then ends", () => {
    const { state, back } = wounded();
    expect(back.exp).toBe(0);
    expect(back.effects).toEqual([{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 3 }, source: { kind: "errand", id: "wound" } }]);
    // Militia of speed 4 walk 1560 points a day; four fifths of it are 1248.
    const days: [number, number, boolean][] = [];
    for (let i = 0; i < 4; i++) {
      days.push([state.day, back.mp, isWounded(back)]);
      startNewDay(state);
    }
    expect(days).toEqual([
      [2, 1248, true],
      [3, 1248, true],
      [4, 1248, true],
      [5, 1560, false],
    ]);
    expect(back.effects).toEqual([]);
  });

  it("adds up with the hero's other percents of movement", () => {
    const { state, back } = wounded();
    back.skills = [{ id: "logistics", level: 1 }];
    // 1560 with +10 % and −20 %.
    expect(heroMovementPoints(state, back)).toBe(1404);
  });

  it("a wounded hero goes on no errand until the wound ends", () => {
    const { state, town, hero } = wounded();
    state.players[0].errands = [{ errand: "tendVillage", step: null }];
    const cmd = { type: "sendOnErrand" as const, heroId: hero.id, townId: town.id, slot: 0 };
    for (const refusal of ["wounded", "wounded", "wounded", null]) {
      expect(errandRefusal(state, 0, cmd)).toBe(refusal);
      startNewDay(state);
    }
  });

  it("goes on counting while the hero waits in the pool, other effects wait there as before", () => {
    const { state, back } = wounded();
    back.effects.push({ type: "luck", value: 1, mode: "add", duration: { kind: "untilNextBattle" }, source: { kind: "object", id: "idol" } });
    state.heroes = [];
    saveToPool(state, back);
    const kept = () => state.heroPool.find((e) => e.defId === MARSHAL)!.saved!.effects.map((e) => (e.duration.kind === "days" ? e.duration.days : e.duration.kind));
    expect(kept()).toEqual([3, "untilNextBattle"]);
    startNewDay(state);
    expect(kept()).toEqual([2, "untilNextBattle"]);
    startNewDay(state);
    startNewDay(state);
    expect(kept()).toEqual(["untilNextBattle"]);
  });

  it("goes on counting while the hero is away or held, for any effect in days", () => {
    const { state, town, hero } = atGates();
    hero.effects = [{ type: "luck", value: 1, mode: "add", duration: { kind: "days", days: 2 }, source: { kind: "object", id: "idol" } }];
    sendAway(state, hero, town, "borderTalks");
    startNewDay(state);
    expect(state.absences[0].hero.effects).toMatchObject([{ duration: { kind: "days", days: 1 } }]);
    startNewDay(state);
    expect(state.absences[0].hero.effects).toEqual([]);
  });

  it("a second wound starts the days anew instead of adding to the first", () => {
    const { state, town, hero } = atGates();
    sendAway(state, hero, town, "clearRoad");
    state.absences[0].hero.effects = [{ type: "movementLandPercent", value: -20, mode: "add", duration: { kind: "days", days: 9 }, source: { kind: "errand", id: "wound" } }];
    comeBack(state, hero.id, "wound");
    expect(state.heroes[0].effects).toMatchObject([{ value: -20, duration: { kind: "days", days: 3 } }]);
    expect(state.heroes[0].mp).toBe(1248);
  });
});
