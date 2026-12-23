// What a computer player does with captives, its own heroes among them, and with the towns that hold them.
// Expected conditions and numbers come from the brief. brief: docs/mechanics/captivity.md#what-we-adopt
import { describe, expect, it } from "vitest";
import type { Command, GameState, TownObject } from "../core";
import { createWorld } from "../world";
import { FOREST_HEROES, ORDER_HEROES, captivityWorld, holdHero, placeHero } from "../testing";
import { captiveCommand } from "../town";
import { aiContext, aiHeroGoals, nextAiCommand } from ".";

const ME = 1;

/** The captivity world on player 1's turn (a computer, at most 3 heroes): nothing to build today, `gold` gold. */
function aiWorld(gold: number, day = 14): { state: GameState; towns: [TownObject, TownObject, TownObject] } {
  const world = captivityWorld();
  world.state.session.difficulty = 1;
  world.state.currentPlayer = ME;
  world.state.day = day;
  world.state.players[ME].resources.gold = gold;
  for (const town of world.towns) town.builtToday = true;
  return world;
}

/** The computer's next command, checking that the call changed nothing. */
function decide(state: GameState): Command | null {
  const before = JSON.stringify(state);
  const cmd = nextAiCommand(createWorld(state), ME);
  expect(JSON.stringify(state)).toBe(before);
  return cmd;
}

const captivityCommand = (cmd: Command | null) => (cmd && ["ransomHero", "recruitCaptive", "releaseCaptive", "setRansomAllowed"].includes(cmd.type) ? cmd : null);

describe("captivity: the computer player", () => {
  it("as a holder it takes a captive into service when the rule allows and 1000 gold stays after the payment", () => {
    const { state, towns } = aiWorld(3500);
    const { hero } = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1], day: 0 });
    expect(decide(state)).toEqual({ type: "recruitCaptive", heroId: hero.id });
    state.players[ME].resources.gold = 3499;
    expect(captivityCommand(decide(state))).toBeNull();
    state.players[ME].resources.gold = 3500;
    state.day = 13;
    expect(captivityCommand(decide(state))).toBeNull();
    state.day = 14;
    const guest = placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: 24, y: 4 });
    towns[1].visitingHeroId = guest.id;
    expect(captivityCommand(decide(state))).toBeNull();
  });

  it("as a holder it takes nobody into service at its difficulty's limit of heroes", () => {
    const { state, towns } = aiWorld(50_000);
    const { hero } = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1], day: 0 });
    placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: 20, y: 10 });
    placeHero(state, { defId: FOREST_HEROES[1], owner: ME, x: 21, y: 10 });
    expect(decide(state)).toEqual({ type: "recruitCaptive", heroId: hero.id });
    placeHero(state, { defId: FOREST_HEROES[2], owner: ME, x: 22, y: 10 });
    expect(captivityCommand(decide(state))).toBeNull();
  });

  it("as a holder it takes the highest level first, a tie going to the smaller id", () => {
    const { state, towns } = aiWorld(50_000);
    const low = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1], day: 0, level: 2 }).hero;
    const first = holdHero(state, { defId: ORDER_HEROES[2], owner: 0, town: towns[1], day: 0, level: 6 }).hero;
    const second = holdHero(state, { defId: ORDER_HEROES[3], owner: 0, town: towns[1], day: 0, level: 6 }).hero;
    state.captives.reverse();
    expect(low.id).toBeLessThan(first.id);
    expect(first.id).toBeLessThan(second.id);
    expect(decide(state)).toEqual({ type: "recruitCaptive", heroId: first.id });
  });

  it("as a holder it never forbids a ransom and never releases a captive", () => {
    for (const gold of [0, 3499, 50_000])
      for (const day of [0, 13, 14, 27]) {
        const { state, towns } = aiWorld(gold, day);
        holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1], day: 0, level: 9 });
        const cmd = decide(state);
        expect(["releaseCaptive", "setRansomAllowed"]).not.toContain(cmd?.type);
        expect(cmd?.type === "recruitCaptive").toBe(gold === 50_000 && day >= 14);
      }
  });

  it("as a former owner it ransoms its hero of level 4 or higher when 1000 gold stays after the payment", () => {
    const { state, towns } = aiWorld(3600);
    const { hero } = holdHero(state, { defId: FOREST_HEROES[1], owner: ME, town: towns[0], level: 4 });
    // It has no hero on the map: the reserve is still the plain 1000.
    expect(decide(state)).toEqual({ type: "ransomHero", heroId: hero.id, townId: towns[1].id });
    state.players[ME].resources.gold = 3599;
    expect(captivityCommand(decide(state))).toBeNull();
    state.players[ME].resources.gold = 50_000;
    hero.level = 3;
    expect(captivityCommand(decide(state))).toBeNull();
  });

  it("as a former owner it ransoms the highest level first, a tie going to the smaller id, below its limit of heroes", () => {
    const { state, towns } = aiWorld(50_000);
    holdHero(state, { defId: FOREST_HEROES[1], owner: ME, town: towns[0], level: 4 });
    const first = holdHero(state, { defId: FOREST_HEROES[2], owner: ME, town: towns[2], level: 7 }).hero;
    holdHero(state, { defId: FOREST_HEROES[3], owner: ME, town: towns[0], level: 7 });
    state.captives.reverse();
    expect(decide(state)).toEqual({ type: "ransomHero", heroId: first.id, townId: towns[1].id });
    for (const [i, x] of [20, 21, 22].entries()) placeHero(state, { defId: FOREST_HEROES[4 + i], owner: ME, x, y: 10 });
    expect(captivityCommand(decide(state))).toBeNull();
  });

  it("as a former owner it brings the hero into its town with the smallest id that meets the conditions", () => {
    const { state, towns } = aiWorld(50_000);
    towns[2].owner = ME;
    const { hero } = holdHero(state, { defId: FOREST_HEROES[1], owner: ME, town: towns[0], level: 5 });
    expect(decide(state)).toEqual({ type: "ransomHero", heroId: hero.id, townId: towns[1].id });
    towns[1].built = ["villageHall"];
    expect(decide(state)).toEqual({ type: "ransomHero", heroId: hero.id, townId: towns[2].id });
    towns[1].built = ["villageHall", "tavern"];
    const guest = placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: 24, y: 4 });
    towns[1].visitingHeroId = guest.id;
    expect(decide(state)).toEqual({ type: "ransomHero", heroId: hero.id, townId: towns[2].id });
  });

  it("it ransoms before it takes captives into service, and looks at the conditions anew for each step", () => {
    const { state, towns } = aiWorld(50_000);
    towns[2].owner = ME;
    const mine = holdHero(state, { defId: FOREST_HEROES[1], owner: ME, town: towns[0], level: 4 }).hero;
    const theirs = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[2], day: 0, level: 9 }).hero;
    const ransom = { type: "ransomHero", heroId: mine.id, townId: towns[1].id } as const;
    expect(decide(state)).toEqual(ransom);
    expect(captiveCommand(state, ME, ransom).ok).toBe(true);
    expect(decide(state)).toEqual({ type: "recruitCaptive", heroId: theirs.id });

    const poor = aiWorld(6000);
    poor.towns[2].owner = ME;
    const back = holdHero(poor.state, { defId: FOREST_HEROES[1], owner: ME, town: poor.towns[0], level: 4 }).hero;
    holdHero(poor.state, { defId: ORDER_HEROES[1], owner: 0, town: poor.towns[2], day: 0, level: 9 });
    // 6000 − 2600 leaves 3400: not enough for 2500 and the reserve.
    const only = { type: "ransomHero", heroId: back.id, townId: poor.towns[1].id } as const;
    expect(decide(poor.state)).toEqual(only);
    expect(captiveCommand(poor.state, ME, only).ok).toBe(true);
    expect(poor.state.players[ME].resources.gold).toBe(3400);
    expect(decide(poor.state)?.type).not.toBe("recruitCaptive");
  });

  it("when a ransom is forbidden or not worth it, it hires a hero as before", () => {
    const { state, towns } = aiWorld(50_000);
    state.players[ME].tavern = [FOREST_HEROES[5], FOREST_HEROES[6]];
    const captive = holdHero(state, { defId: FOREST_HEROES[1], owner: ME, town: towns[0], level: 8 });
    captive.ransomAllowed = false;
    expect(decide(state)?.type).toBe("hireHero");
    captive.ransomAllowed = true;
    expect(decide(state)?.type).toBe("ransomHero");
    captive.hero.level = 3;
    expect(decide(state)?.type).toBe("hireHero");
  });

  it("a town that holds a captive of level 4 or higher is worth 100 more to capture, the same for everyone", () => {
    const score = (viewer: number, owner: number | null, level = 4, count = 1): number => {
      const { state, towns } = captivityWorld();
      state.currentPlayer = viewer;
      const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: viewer, x: 24, y: 8 });
      state.players[viewer].explored.fill(1);
      towns[1].owner = viewer === 1 ? 2 : 1;
      if (owner !== null) for (let i = 0; i < count; i++) holdHero(state, { defId: ORDER_HEROES[1 + i], owner, town: towns[1], level });
      const ctx = aiContext(createWorld(state), viewer);
      const goal = aiHeroGoals(ctx, hero).find((g) => g.kind === "captureTown" && g.tile.x === 24 && g.tile.y === 4);
      expect(goal?.days).toBe(0);
      return goal!.score;
    };
    expect(score(0, null)).toBe(800);
    // An own captive, another player's captive, and another viewer.
    expect([score(0, 0), score(0, 2), score(1, 0), score(1, 1), score(2, 0)]).toEqual([900, 900, 900, 900, 900]);
    expect(score(0, 0, 11)).toBe(900);
    expect(score(0, 0, 5, 3)).toBe(900);
    expect(score(0, 0, 3)).toBe(800);
  });

  it("the 100 goes to the town that holds the captive and to no other town", () => {
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: 14, y: 14 });
    state.players[0].explored.fill(1);
    hero.mp = hero.maxMp = 5000;
    // Two towns of rivals in reach; one of them holds a captive worth a ransom, then the other one.
    const scores = () =>
      aiHeroGoals(aiContext(createWorld(state), 0), hero)
        .filter((g) => g.kind === "captureTown")
        .map((g) => [`${g.tile.x},${g.tile.y}`, g.days, g.score]);
    expect(scores()).toEqual([["24,4", 0, 800], ["4,24", 0, 800]]);
    const held = holdHero(state, { defId: ORDER_HEROES[1], owner: 0, town: towns[1], level: 6 });
    expect(scores()).toEqual([["24,4", 0, 900], ["4,24", 0, 800]]);
    Object.assign(held, { holder: 2, townId: towns[2].id });
    expect(scores()).toEqual([["24,4", 0, 800], ["4,24", 0, 900]]);
  });

  it("a captive that is not its own, in a town it does not see, changes none of its decisions", () => {
    let compared = 0;
    for (const gold of [0, 3500, 50_000]) {
      for (let count = 0; count < 4; count++) {
        const decideWith = (held: boolean): Command | null => {
          const { state, towns } = aiWorld(gold);
          state.commandCount = count;
          state.players[ME].explored.fill(0);
          state.players[ME].tavern = [FOREST_HEROES[5], FOREST_HEROES[6]];
          placeHero(state, { defId: FOREST_HEROES[0], owner: ME, x: 20, y: 10 });
          const captive = holdHero(state, { defId: ORDER_HEROES[1], owner: 2, town: towns[0], level: 12, day: 0 });
          expect(state.captives).toEqual([captive]);
          if (!held) state.captives = [];
          return decide(state);
        };
        expect(decideWith(true)).toEqual(decideWith(false));
        compared++;
      }
    }
    expect(compared).toBe(12);
  });
});
