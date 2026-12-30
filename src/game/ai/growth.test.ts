// The growth of the computer player's stacks on the open map, a test for every line of the rule, on planted states with
// player 0 to move. The regions mode is in src/game/lands.growth.test.ts.
// brief: docs/mechanics/adventure-ai.md#growth-of-stacks
import { describe, expect, it } from "vitest";
import { PLAYER_COLOR_IDS, stackLevel, type ArmySlot, type Command, type GameState, type Hero, type Resources, type TownObject } from "../core";
import { createWorld, type World } from "../world";
import { planRoute, recruitAtDwelling, startNewDay, stepHero } from "../adventure";
import { moveStack, splitArmyStack } from "../hero";
import { advanceStack, build, recruit, replenishStack } from "../town";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { nextAiCommand } from ".";

const NOTHING: Resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
const PLENTY: Resources = { gold: 60_000, wood: 99, ore: 99, crystal: 99, gems: 99, sulfur: 99, mercury: 99 };
const BASE = ["villageHall", "fort", "dwelling1"];
const UPGRADED = [...BASE, "dwelling1Upgrade1"];
/** The stage-0 limit is 30: ready at it, close from 20 on. */
const slingers = (count: number, exp = 30): ArmySlot => ({ creature: "slinger", count, exp });
/** Seven kinds of neutral or advanced stacks: an army without a free place and without anything to advance or to replenish here. */
const FILLED: ArmySlot[] = ["militia", "tusker", "poisonSwarm", "rogueBear", "bristleback", "royalSwarm"].map((creature) => ({ creature, count: 1 }));

/** Six other kinds, nothing of which a hero with FILLED can take. */
const OTHERS: ArmySlot[] = ["shieldbearer", "crossbowman", "wolfhound", "hornetSwarm", "boar", "falconer"].map((creature) => ({ creature, count: 1 }));

/** A 40 × 24 grass map that two computer players see whole; day 1 is no building day, day 2 is. */
function field(gold: Partial<Resources> = {}): GameState {
  const state = flatWorld(40, 24);
  const me = state.players[0];
  me.isHuman = false;
  me.explored.fill(1);
  me.resources = { ...NOTHING, ...gold };
  state.players.push({ ...structuredClone(me), id: 1, color: PLAYER_COLOR_IDS[1], resources: { ...NOTHING } });
  state.session.turnOrder = [0, 1];
  state.session.difficulty = 1;
  state.currentPlayer = 0;
  state.day = 1;
  return state;
}

/** A town of the Order with nobody for hire. */
function town(state: GameState, x: number, y: number, built: string[], owner = 0): TownObject {
  const t = addTown(state, "order", built, { x, y, owner });
  t.available = t.available.map(() => 0);
  return t;
}

/** A hero with ten straight steps a day. */
const walker = (state: GameState, x: number, y: number, army: ArmySlot[], owner = 0): Hero => addHero(state, { x, y, owner, army, mp: 1000, maxMp: 1000 });
function visitor(state: GameState, t: TownObject, army: ArmySlot[]): Hero {
  const hero = walker(state, t.x, t.y, army);
  t.visitingHeroId = hero.id;
  return hero;
}
function leader(state: GameState, t: TownObject, army: ArmySlot[]): Hero {
  const hero = walker(state, t.x, t.y, army);
  t.garrisonHeroId = hero.id;
  return hero;
}
function chest(state: GameState, x: number, y: number): void {
  state.objects.push({ id: state.nextId++, kind: "chest", x, y } as GameState["objects"][number]);
}

const decide = (state: GameState): Command | null => nextAiCommand(createWorld(state), 0);
const to = (hero: Hero, p: { x: number; y: number }): Command => ({ type: "planRoute", heroId: hero.id, target: { x: p.x, y: p.y } });
const heroRef = (hero: Hero) => ({ kind: "hero", heroId: hero.id }) as const;

/** Does what the command says, by the rules' own functions. */
function apply(world: World, cmd: Command): void {
  const { state } = world;
  const ok = (() => {
    switch (cmd.type) {
      case "planRoute":
        return planRoute(world, cmd.heroId, cmd.target);
      case "moveStep":
        return stepHero(world, cmd.heroId).ok;
      case "moveStack":
        return moveStack(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot, cmd.count).ok;
      case "recruit":
        return recruit(state, cmd).ok;
      case "recruitAtDwelling":
        return recruitAtDwelling(state, cmd.heroId, cmd.objectId, cmd.count, cmd.toSlot).ok;
      case "build":
        return build(state, cmd.townId, cmd.building).ok;
      case "advanceStack":
        return advanceStack(state, cmd).ok;
      case "replenishStack":
        return replenishStack(state, cmd).ok;
      default:
        return false;
    }
  })();
  expect(ok, JSON.stringify(cmd)).toBe(true);
  state.commandCount++;
}

/** Plays days of player 0 until `done`; the targets of the routes it planned, in order. */
function play(state: GameState, days: number, done: () => boolean): string[] {
  const world = createWorld(state);
  const targets: string[] = [];
  for (let day = 0; day < days && !done(); day++) {
    for (let n = 0; n < 200 && !done(); n++) {
      const cmd = nextAiCommand(world, 0);
      if (!cmd) break;
      if (cmd.type === "planRoute") targets.push(`${cmd.target.x},${cmd.target.y}`);
      apply(world, cmd);
    }
    if (!done()) startNewDay(state);
  }
  return targets;
}

describe("experience gathers in separate stacks", () => {
  it("recruits go into no stack within 10 experience of its limit: they get a place of their own", () => {
    for (const [exp, at] of [[30, "garrison"], [20, "garrison"], [10, "visiting"]] as const) {
      const state = field({ gold: 5000 });
      const home = town(state, 5, 5, BASE);
      home.available[0] = 10;
      const hero = visitor(state, home, [slingers(5, exp)]);
      expect(decide(state), `experience ${exp}`).toEqual({ type: "recruit", townId: home.id, creature: "slinger", count: 10, to: at });
      if (at === "visiting") continue;
      play(state, 1, () => hero.army.length > 1);
      expect(hero.army).toEqual([slingers(5, exp), { creature: "slinger", count: 10 }]);
    }
  });

  it("the next recruits join the other stack of their kind", () => {
    const state = field({ gold: 5000 });
    const home = town(state, 5, 5, BASE);
    home.available[0] = 10;
    const hero = visitor(state, home, [slingers(5), { creature: "slinger", count: 10 }]);
    play(state, 1, () => hero.army[1].count > 10);
    expect(hero.army).toEqual([slingers(5), { creature: "slinger", count: 20 }]);
  });

  it("beside a close first stack of the garrison they take a free place or join another stack of their kind", () => {
    /** The visiting hero's army is full and has nobody to take them, or there is no hero. */
    const hired = (garrison: ArmySlot[], withHero: boolean) => {
      const state = field({ gold: 5000 });
      const home = town(state, 5, 5, BASE);
      home.available[0] = 10;
      home.garrison = garrison;
      if (withHero) visitor(state, home, [slingers(5), ...FILLED]);
      play(state, 1, () => home.available[0] === 0);
      return { left: home.available[0], garrison: home.garrison };
    };
    for (const withHero of [true, false]) {
      expect(hired([slingers(3, 20)], withHero), `a free place, hero ${withHero}`).toEqual({ left: 0, garrison: [slingers(3, 20), { creature: "slinger", count: 10 }] });
      const others = OTHERS.slice(0, 5);
      const full = [slingers(3, 20), ...others, { creature: "slinger", count: 4 }];
      expect(hired(full, withHero), `another stack, hero ${withHero}`).toEqual({ left: 0, garrison: [slingers(3, 20), ...others, { creature: "slinger", count: 14 }] });
    }
  });

  it("a full garrison sends them to the free place of the hero beside its close stack", () => {
    const state = field({ gold: 5000 });
    const home = town(state, 5, 5, BASE);
    home.available[0] = 10;
    home.garrison = [slingers(3, 20), ...OTHERS];
    const hero = visitor(state, home, [slingers(5)]);
    play(state, 1, () => home.available[0] === 0);
    expect(hero.army).toEqual([slingers(5), { creature: "slinger", count: 10 }]);
  });

  it("without a free place and another stack they stay in the town, not hired", () => {
    const state = field({ gold: 5000 });
    const home = town(state, 5, 5, BASE);
    home.available[0] = 10;
    home.garrison = [slingers(3, 20), ...OTHERS];
    visitor(state, home, [slingers(5), ...FILLED]);
    expect(decide(state)).toBeNull();
    expect(home.available[0]).toBe(10);
  });
});

describe("recruits of a map dwelling", () => {
  /** A hero at its player's dwelling with ten slingers for hire, after it hired what it wanted. */
  const hired = (army: ArmySlot[]) => {
    const state = field({ gold: 5000 });
    const hero = walker(state, 5, 10, army);
    const dwelling = { id: state.nextId++, kind: "dwelling" as const, x: 5, y: 10, creature: "slinger", owner: 0, available: 10 };
    state.objects.push(dwelling);
    play(state, 1, () => dwelling.available === 0);
    return { left: dwelling.available, army: hero.army };
  };

  it("join the first stack of their kind when it is not close", () => {
    expect(hired([slingers(5, 10)])).toEqual({ left: 0, army: [{ creature: "slinger", count: 15, exp: 3 }] });
  });

  it("beside a close first stack they become a stack of their own in a free place", () => {
    for (const exp of [20, 30]) expect(hired([slingers(5, exp)]), `experience ${exp}`).toEqual({ left: 0, army: [slingers(5, exp), { creature: "slinger", count: 10 }] });
  });

  it("beside a close first stack they join another stack of their kind", () => {
    expect(hired([slingers(5), ...OTHERS.slice(0, 5), { creature: "slinger", count: 4 }])).toEqual({ left: 0, army: [slingers(5), ...OTHERS.slice(0, 5), { creature: "slinger", count: 14 }] });
  });

  it("without a free place and another stack they are not hired", () => {
    expect(hired([slingers(5), ...OTHERS])).toEqual({ left: 10, army: [slingers(5), ...OTHERS] });
  });
});

describe("a hero leads a ready stack to a town", () => {
  it("where the upgrade stands, past what lies nearer, and does not turn on the way", () => {
    const state = field({ gold: 3000 });
    const home = town(state, 25, 10, UPGRADED);
    const hero = walker(state, 5, 10, [slingers(10)]);
    chest(state, 5, 14);
    chest(state, 14, 14);
    chest(state, 22, 13);
    expect(decide(state)).toEqual(to(hero, home));
    expect(play(state, 4, () => hero.army.some((s) => s.creature === "hurler"))).toEqual([`${home.x},${home.y}`]);
    expect(hero.army).toEqual([slingers(10)].map((s) => ({ ...s, creature: "hurler" })));
  });

  it("where it can be built by the day of arrival, with the price of both in hand", () => {
    // The upgrade costs 1000, a hurler of ten 33; 1000 are the reserve. Day 1 is no building day, the hero arrives on day 2.
    for (const [gold, goes] of [[2100, true], [2010, false]] as const) {
      const state = field({ gold, wood: 5 });
      const home = town(state, 20, 10, BASE);
      const hero = walker(state, 5, 10, [slingers(10)]);
      chest(state, 5, 14);
      expect(decide(state), `${gold} gold`).toEqual(goes ? to(hero, home) : to(hero, { x: 5, y: 14 }));
      if (!goes) continue;
      expect(play(state, 4, () => hero.army.some((s) => s.creature === "hurler"))).toEqual([`${home.x},${home.y}`]);
    }
  });

  it("where it can be built although another own town has it, when that one is out of reach", () => {
    const state = field({ gold: 3000, wood: 20 });
    const near = town(state, 10, 10, BASE);
    // More than three days away.
    town(state, 39, 23, UPGRADED);
    const hero = walker(state, 2, 2, [slingers(10)]);
    chest(state, 2, 6);
    expect(decide(state)).toEqual(to(hero, near));
    expect(play(state, 4, () => hero.army.some((s) => s.creature === "hurler"))).toEqual([`${near.x},${near.y}`]);
    expect(near.built).toContain("dwelling1Upgrade1");
    expect(hero.army).toEqual([{ creature: "hurler", count: 10, exp: 30 }]);
  });

  it("to the one that has the upgrade when it is within reach: no second one is built", () => {
    const state = field({ gold: 3000, wood: 20 });
    const near = town(state, 10, 10, BASE);
    const far = town(state, 25, 10, UPGRADED);
    // Nobody to hire for the gold that comes in on the way.
    state.players[0].tavern = [null, null];
    const hero = walker(state, 2, 2, [slingers(10)]);
    expect(decide(state)).toEqual(to(hero, far));
    expect(play(state, 4, () => hero.army.some((s) => s.creature === "hurler"))).toEqual([`${far.x},${far.y}`]);
    expect(near.built).not.toContain("dwelling1Upgrade1");
  });

  it("not where a new dwelling goes before the upgrade", () => {
    // 1100 to spend and 3 × 500 of income pay the second dwelling when there is ore for it.
    for (const ore of [0, 5]) {
      const state = field({ gold: 2100, wood: 5, ore });
      const home = town(state, 20, 10, BASE);
      const hero = walker(state, 5, 10, [slingers(10)]);
      chest(state, 5, 14);
      expect(decide(state), `${ore} ore`).toEqual(to(hero, ore ? { x: 5, y: 14 } : home));
    }
  });

  it("not without Authority for one creature", () => {
    // 107 at level 1: two giant lions weigh 100, three spearmen 6, a hurler 1.
    for (const [spearmen, goes] of [[3, true], [4, false]] as const) {
      const state = field({ gold: 3000 });
      const home = town(state, 20, 10, UPGRADED);
      const hero = walker(state, 5, 10, [slingers(10), { creature: "giantLion", count: 2 }, { creature: "spearman", count: spearmen }]);
      chest(state, 5, 14);
      expect(decide(state), `${spearmen} spearmen`).toEqual(to(hero, goes ? home : { x: 5, y: 14 }));
    }
  });

  it("not out of a town that would be left without defence", () => {
    /** The hero stands in a town of its own; a stronger or weaker rival is a day and a half away. */
    const start = (garrison: number, rival: number) => {
      const state = field({ gold: 3000 });
      const here = town(state, 5, 10, ["villageHall"]);
      here.builtToday = true;
      if (garrison > 0) here.garrison = [{ creature: "crossbowman", count: garrison }];
      const home = town(state, 5, 20, UPGRADED);
      const hero = visitor(state, here, [slingers(10), ...FILLED]);
      if (rival > 0) walker(state, 20, 8, [{ creature: "crossbowman", count: rival }], 1);
      return JSON.stringify(decide(state)) === JSON.stringify(to(hero, home));
    };
    expect(start(20, 0)).toBe(true);
    expect(start(0, 0)).toBe(false);
    expect(start(20, 5)).toBe(true);
    expect(start(20, 60)).toBe(false);
  });

  it("after a capture: a town this turn or the next, a mine this turn", () => {
    const start = (add: (state: GameState) => { x: number; y: number }) => {
      const state = field({ gold: 3000 });
      const home = town(state, 5, 20, UPGRADED);
      const hero = walker(state, 5, 10, [slingers(200)]);
      const lure = add(state);
      const cmd = decide(state);
      return cmd?.type === "planRoute" && cmd.heroId === hero.id ? (cmd.target.x === lure.x ? "capture" : cmd.target.x === home.x ? "town" : "else") : "none";
    };
    const enemy = (x: number) => (state: GameState) => town(state, x, 10, ["villageHall"], 1);
    const mine = (x: number) => (state: GameState) => {
      const at = { x, y: 10 };
      state.objects.push({ id: state.nextId++, kind: "mine", ...at, resource: "gold", owner: null } as GameState["objects"][number]);
      return at;
    };
    expect(start(enemy(11))).toBe("capture");
    expect(start(enemy(20))).toBe("capture");
    expect(start(enemy(30))).toBe("town");
    expect(start(mine(11))).toBe("capture");
    expect(start(mine(20))).toBe("town");
  });
});

describe("the direction by the army", () => {
  it("shooters to onslaught; beside a shooter a melee stack of four steps or fewer to fortitude, every other one to onslaught", () => {
    const built = [...UPGRADED, "dwelling2", "dwelling2Upgrade1", "dwelling3", "dwelling3Upgrade1"];
    const cases: [ArmySlot[], string[]][] = [
      [[slingers(5)], ["hurler"]],
      [[{ creature: "shieldbearer", count: 5, exp: 30 }], ["spearman"]],
      [[{ creature: "shieldbearer", count: 5, exp: 30 }, slingers(5, 0)], ["ironclad"]],
      [[{ creature: "wolfhound", count: 5, exp: 30 }, slingers(5, 0)], ["warhound"]],
    ];
    for (const [army, forms] of cases) {
      const state = field({ gold: 9000 });
      const home = town(state, 5, 5, built);
      visitor(state, home, army);
      expect(decide(state)).toEqual({ type: "advanceStack", townId: home.id, ref: heroRef(state.heroes[0]), slot: 0, to: forms[0] });
    }
  });
});

describe("advancing in a town", () => {
  it("takes the whole stack, or splits off the part the gold allows and advances it", () => {
    // 1000 are the reserve: the 100 beside it pay the stage for a few of the ten.
    const state = field({ gold: 1100 });
    const home = town(state, 5, 5, UPGRADED);
    const hero = visitor(state, home, [slingers(10)]);
    const world = createWorld(state);
    const split = nextAiCommand(world, 0)!;
    expect(split).toMatchObject({ type: "splitArmyStack", ref: heroRef(hero), fromSlot: 0, toSlot: 1 });
    const part = split.type === "splitArmyStack" ? split.count : 0;
    expect(part).toBeGreaterThan(0);
    expect(splitArmyStack(state, heroRef(hero), 0, 1, part).ok).toBe(true);
    expect(nextAiCommand(world, 0)).toEqual({ type: "advanceStack", townId: home.id, ref: heroRef(hero), slot: 1, to: "hurler" });
    state.players[0].resources.gold = 5000;
    hero.army = [slingers(10)];
    expect(nextAiCommand(world, 0)).toEqual({ type: "advanceStack", townId: home.id, ref: heroRef(hero), slot: 0, to: "hurler" });
  });
});

describe("the upgrades of the dwellings", () => {
  /** What the town orders, building day after building day, with a hero that has the stack; rich but for `without`. */
  const orders = (built: string[], exp: number, count: number, have: Partial<Resources> = PLENTY): string[] => {
    const state = field(have);
    const home = town(state, 5, 5, built);
    const hero = walker(state, 30, 20, [slingers(5, exp)]);
    hero.mp = 0;
    const out: string[] = [];
    for (let n = 0; n < count; n++) {
      state.day = 2;
      const cmd = decide(state);
      if (cmd?.type !== "build") break;
      out.push(cmd.building);
      home.built.push(cmd.building);
      home.available = home.available.map(() => 0);
    }
    return out;
  };

  it("are built for a stack within 10 experience of its limit, for no other", () => {
    expect(orders(BASE, 20, 40)).toContain("dwelling1Upgrade1");
    expect(orders(BASE, 10, 40).filter((id) => id.includes("Upgrade"))).toEqual([]);
  });

  it("go after the dwellings and the buildings of income, before everything else", () => {
    // The town hall needs the tavern, the later dwellings the blacksmith.
    expect(orders([...BASE, "tavern"], 30, 3)).toEqual(["townHall", "dwelling2", "dwelling1Upgrade1"]);
    expect(orders([...BASE, "tavern", "townHall", "dwelling2"], 10, 1)).toEqual(["mageGuild1"]);
  });

  it("are built for a stack that cannot go to the town that has them: of the garrison, or of a hero that would leave its town open", () => {
    for (const who of ["garrison", "hero"] as const) {
      const state = field({ gold: 3000, wood: 5 });
      state.day = 2;
      const here = town(state, 10, 10, BASE);
      town(state, 25, 10, UPGRADED);
      // A player without a hero on the map would keep the gold for one.
      walker(state, 35, 20, [{ creature: "militia", count: 1 }]);
      if (who === "garrison") here.garrison = [slingers(10)];
      else visitor(state, here, [slingers(10)]);
      expect(decide(state), who).toEqual({ type: "build", townId: here.id, building: "dwelling1Upgrade1" });
    }
  });

  it("are not built a second time for a hero that is no more than close and can get to the town that has them", () => {
    const state = field({ gold: 3000, wood: 5 });
    state.day = 2;
    const here = town(state, 10, 10, BASE);
    town(state, 25, 10, UPGRADED);
    visitor(state, here, [slingers(10, 20)]);
    expect(decide(state)).not.toMatchObject({ building: "dwelling1Upgrade1" });
  });

  it("wait for a new dwelling that three days of income pay", () => {
    // Spendable 1000 and 3 × 500: the fourth dwelling costs 2000, wood and ore.
    const built = [...BASE, "dwelling2", "blacksmith"];
    expect(orders(built, 30, 1, { gold: 2000, wood: 5, ore: 5 })).toEqual([]);
    expect(orders(built, 30, 1, { gold: 2000, wood: 5, ore: 0 })).toEqual(["dwelling1Upgrade1"]);
  });
});

describe("advanced stacks among the heroes of a town", () => {
  const giants = (count: number): ArmySlot => ({ creature: "giantLion", count });

  it("the strongest hero is filled first, the dearest stack first, the rest goes to the next one", () => {
    const state = field();
    const home = town(state, 5, 5, ["villageHall"]);
    const weak = visitor(state, home, [{ creature: "militia", count: 5 }]);
    const strong = leader(state, home, [{ creature: "militia", count: 50 }]);
    // Of 107 the lions take 100, seven hurlers the rest; three are left for the other hero.
    home.garrison = [{ creature: "hurler", count: 10 }, giants(2)];
    const got = (hero: Hero) => hero.army.slice(1).map((s) => `${s.creature} ${s.count}`);
    play(state, 1, () => home.garrison.length === 0);
    expect(got(strong)).toEqual(["giantLion 2", "hurler 7"]);
    expect(got(weak)).toEqual(["hurler 3"]);
  });

  it("a stack that fits only in part goes whole to the next hero when there is no free place", () => {
    const state = field();
    const home = town(state, 5, 5, ["villageHall"]);
    const weak = visitor(state, home, [{ creature: "militia", count: 5 }]);
    leader(state, home, [giants(2), { creature: "hurler", count: 1 }, ...["militia", "slinger", "shieldbearer", "boar", "falconer"].map((creature) => ({ creature, count: 40 }))]);
    home.garrison = [{ creature: "hurler", count: 10 }];
    expect(decide(state)).toEqual({ type: "moveStack", from: { kind: "garrison", townId: home.id }, fromSlot: 0, to: heroRef(weak), toSlot: 1 });
  });

  it("the weaker hero gives its advanced stack to the stronger", () => {
    const state = field();
    const home = town(state, 5, 5, ["villageHall"]);
    const weak = visitor(state, home, [{ creature: "militia", count: 5 }, { creature: "hurler", count: 4 }]);
    const strong = leader(state, home, [{ creature: "militia", count: 50 }]);
    expect(decide(state)).toEqual({ type: "moveStack", from: heroRef(weak), fromSlot: 1, to: heroRef(strong), toSlot: 1 });
  });
});

describe("replenishing", () => {
  /** 20 hurlers of the given experience in a town with 100 recruits; what they are after the turn. */
  const after = (exp: number, turns = 1) => {
    const state = field({ gold: 50_000 });
    const home = town(state, 5, 5, UPGRADED);
    home.builtToday = true;
    home.available[0] = 100;
    const hero = visitor(state, home, [{ creature: "hurler", count: 20, exp }, ...FILLED]);
    const world = createWorld(state);
    for (let turn = 0; turn < turns; turn++) {
      if (turn > 0) startNewDay(state);
      home.builtToday = true;
      for (let n = 0; n < 50; n++) {
        const cmd = nextAiCommand(world, 0);
        if (cmd?.type !== "replenishStack") break;
        apply(world, cmd);
      }
    }
    return hero.army[0];
  };

  it("takes as many as cost two levels in a turn, not more by several commands", () => {
    const stack = after(60);
    expect(stack.count).toBeGreaterThan(20);
    expect(stackLevel(stack.exp)).toBe(stackLevel(60) - 2);
    expect(stackLevel(after(60, 2).exp)).toBe(stackLevel(60) - 4);
    // Within 10 experience of its limit of 80 a stack is left alone.
    expect(after(70)).toEqual({ creature: "hurler", count: 20, exp: 70 });
  });
});

describe("replenishing several stacks of one kind", () => {
  const hurlers = (exp = 60): ArmySlot => ({ creature: "hurler", count: 20, exp });

  it("every one in the turn, by two levels each", () => {
    const state = field({ gold: 50_000 });
    const heroes = [5, 25].map((x) => {
      const home = town(state, x, 5, UPGRADED);
      home.builtToday = true;
      home.available[0] = 100;
      return visitor(state, home, [hurlers(), ...FILLED]);
    });
    play(state, 1, () => false);
    for (const hero of heroes) expect(hero.army[0].count, `hero ${hero.id}`).toBeGreaterThan(20);
  });

  it("not again one that went from the garrison to a hero", () => {
    const state = field({ gold: 50_000 });
    const home = town(state, 5, 5, UPGRADED);
    home.builtToday = true;
    home.available[0] = 100;
    home.garrison = [hurlers()];
    const hero = visitor(state, home, [{ creature: "militia", count: 50 }]);
    const world = createWorld(state);
    for (let n = 0; n < 50; n++) {
      const cmd = nextAiCommand(world, 0);
      if (!cmd || !["replenishStack", "recruit", "moveStack"].includes(cmd.type)) break;
      apply(world, cmd);
    }
    const stack = hero.army.find((s) => s.creature === "hurler")!;
    expect(stackLevel(stack.exp)).toBe(stackLevel(60) - 2);
  });
});

describe("the gold kept for growth", () => {
  it("is kept for a stack that can get to the upgrade, not for one whose town is out of reach", () => {
    // 900 to spend, a slinger costs 45, the stage of twenty 460.
    for (const [x, y, count] of [[28, 18, 9], [2, 2, 20]] as const) {
      const state = field({ gold: 1900 });
      const home = town(state, 36, 20, UPGRADED);
      home.available[0] = 100;
      home.builtToday = true;
      walker(state, x, y, [slingers(20)]);
      expect(decide(state), `from ${x},${y}`).toMatchObject({ type: "recruit", townId: home.id, count });
    }
  });
});

describe("a wandering stack that offers to join", () => {
  it("is not taken into a close stack", () => {
    for (const [exp, joins] of [[0, true], [20, false]] as const) {
      const state = field({ gold: 3000 });
      walker(state, 5, 10, [slingers(200, exp)]);
      const pack = addMonster(state, { x: 6, y: 10, creature: "slinger", count: 10 });
      pack.pendingReaction = { heroId: state.heroes[0].id, day: state.day, reaction: { kind: "join" } };
      expect(decide(state)?.type, `experience ${exp}`).toBe(joins ? "acceptJoin" : "startBattle");
    }
  });
});
