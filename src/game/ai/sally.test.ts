// A hero that guards an own town and leaves it for a victory of the same day, on planted states with player 0 to move.
// brief: docs/mechanics/adventure-ai.md#leaving-a-town-for-a-victory
import { describe, expect, it } from "vitest";
import { PLAYER_COLOR_IDS, type Command, type GameState, type Hero, type TownObject } from "../core";
import { FACTIONS } from "../content";
import { createWorld } from "../world";
import { planRoute, stepHero } from "../adventure";
import { addHero, addMonster, addTown, flatWorld } from "../testing";
import { nextAiCommand } from ".";

const FACTION = Object.keys(FACTIONS)[0];
const militia = (count: number) => [{ creature: "militia", count }];

/** A 30 × 20 grass map that `players` computer players see whole; nobody has gold, so towns give no commands. */
function field(players = 2): GameState {
  const state = flatWorld(30, 20);
  const me = state.players[0];
  me.isHuman = false;
  me.explored.fill(1);
  for (const r of Object.keys(me.resources) as (keyof typeof me.resources)[]) me.resources[r] = 0;
  for (let id = 1; id < players; id++) state.players.push({ ...structuredClone(me), id, color: PLAYER_COLOR_IDS[id] });
  state.session.turnOrder = state.players.map((p) => p.id);
  state.session.difficulty = 1;
  state.currentPlayer = 0;
  state.day = 1;
  return state;
}

function town(state: GameState, x: number, y: number, owner: number | null, hall = "villageHall"): TownObject {
  const t = addTown(state, FACTION, [hall], { x, y, owner });
  t.builtToday = true;
  t.available = t.available.map(() => 0);
  return t;
}

/** A hero with ten straight steps a day (100 points each). */
const walker = (state: GameState, x: number, y: number, owner: number, count: number, mp = 1000): Hero => addHero(state, { x, y, owner, army: militia(count), mp, maxMp: 1000 });

/** The hero of player 0 (100 militia) in its town at (10, 10), a day's walk from a rival's hero of 20 militia at (10, 18). */
function guarded(players = 2, rival = 1) {
  const state = field(players);
  const home = town(state, 10, 10, 0);
  const hero = walker(state, 10, 10, 0, 100);
  home.visitingHeroId = hero.id;
  // The rival has no points left today; what it threatens counts with its full ones.
  walker(state, 10, 18, rival, 20);
  return { state, home, hero };
}

const decide = (state: GameState): Command | null => nextAiCommand(createWorld(state), 0);
const to = (hero: Hero, p: { x: number; y: number }): Command => ({ type: "planRoute", heroId: hero.id, target: { x: p.x, y: p.y } });

/** Plays the commands of player 0 until it has none or a town or hero of a rival fell; the targets of its routes in order. */
function play(state: GameState, done: () => boolean): string[] {
  const world = createWorld(state);
  const targets: string[] = [];
  for (let n = 0; n < 60 && !done(); n++) {
    const cmd = nextAiCommand(world, 0);
    if (!cmd) break;
    if (cmd.type === "planRoute") {
      targets.push(`${cmd.target.x},${cmd.target.y}`);
      expect(planRoute(world, cmd.heroId, cmd.target)).toBe(true);
    } else expect(cmd.type === "moveStep" && stepHero(world, cmd.heroId).ok, JSON.stringify(cmd)).toBe(true);
    state.commandCount++;
  }
  return targets;
}

describe("leaving a threatened town for a victory of the same day", () => {
  it("goes for the rival's open town and does not turn back on the way", () => {
    const { state, hero } = guarded();
    const open = town(state, 17, 10, 1);
    expect(play(state, () => open.owner === 0)).toEqual(["17,10"]);
    expect(open.owner).toBe(0);
    expect({ x: hero.x, y: hero.y }).toEqual({ x: 17, y: 10 });
  });

  it("goes for the rival's hero that threatens the town", () => {
    const { state, hero } = guarded();
    expect(decide(state)).toEqual(to(hero, { x: 10, y: 18 }));
  });

  it("stays when the town is a day too far or its defenders are too strong", () => {
    const { state, hero } = guarded();
    // The rival's hero is too far for today: only the town is in question. Out of the gate and in, the way there costs 782 points.
    state.heroes[1].x = 1;
    state.heroes[1].y = 10;
    hero.mp = 800;
    const open = town(state, 17, 10, 1);
    expect(decide(state)).toEqual(to(hero, open));
    hero.mp = 700;
    expect(decide(state)).toBeNull();
    hero.mp = 800;
    // 100 militia with their hero are not one and a half times as strong as 100 more.
    open.garrison = militia(100) as TownObject["garrison"];
    expect(decide(state)).toBeNull();
  });

  it("judges the day by the route it would walk, around the zone of a stack", () => {
    const { state, hero } = guarded();
    state.heroes[1].x = 1;
    state.heroes[1].y = 10;
    const open = town(state, 17, 10, 1);
    // The hero could beat the stack, but its route goes around: more than the 800 points of the straight way.
    addMonster(state, { x: 14, y: 10, creature: "militia", count: 2 });
    hero.mp = 800;
    expect(decide(state)).toBeNull();
    hero.mp = 1000;
    expect(play(state, () => open.owner === 0)).toEqual(["17,10"]);
    expect(open.owner).toBe(0);
  });

  it("sees the threat to its town also while it stands in the only pass to it", () => {
    const { state, home, hero } = guarded();
    for (let y = 0; y < 20; y++) if (y !== 10) state.map.tiles[y * 30 + 15].terrain = "water";
    home.visitingHeroId = null;
    hero.x = 15;
    // A rival of the hero's own strength behind the pass, and a pile of wood nearer than the town.
    Object.assign(state.heroes[1], { x: 19, y: 10, army: militia(100) });
    state.objects.push({ id: state.nextId++, kind: "pile", x: 13, y: 10, resource: "wood", amount: 5 });
    expect(decide(state)).toEqual(to(hero, home));
    hero.x = 14;
    expect(decide(state)).toEqual(to(hero, home));
  });

  it("keeps to the victory it began, between two threatened own towns and two open ones", () => {
    const { state, hero } = guarded();
    town(state, 13, 4, 0);
    // Alike in worth and distance from the first town; every step toward one changes which is nearer.
    const open = [town(state, 17, 8, 1), town(state, 17, 12, 1)];
    for (let count = 0; count < 8; count++) {
      const copy = structuredClone(state);
      copy.commandCount = count;
      const towns = () => copy.objects.filter((o): o is TownObject => o.kind === "town" && open.some((t) => t.id === o.id));
      expect(play(copy, () => towns().some((t) => t.owner === 0)), `command ${count}`).toHaveLength(1);
      expect(towns().filter((t) => t.owner === 0), `command ${count}`).toHaveLength(1);
    }
    // A better victory that comes into reach on the way does not turn it, either.
    hero.path = [];
    hero.x = 12;
    hero.y = 9;
    state.objects.find((o): o is TownObject => o.kind === "town" && o.id === open[0].id)!.y = 9;
    const world = createWorld(state);
    expect(planRoute(world, hero.id, { x: 17, y: 12 })).toBe(true);
    expect(nextAiCommand(world, 0)).toEqual({ type: "moveStep", heroId: hero.id });
  });

  it("leaves the town open to a third player only for a town that gives more", () => {
    // Player 2 threatens the town, the open town is player 1's.
    const { state, hero } = guarded(3, 2);
    state.heroes[1].x = 1;
    state.heroes[1].y = 10;
    hero.mp = 800;
    const open = town(state, 17, 10, 1);
    expect(decide(state)).toBeNull();
    open.built = ["townHall"];
    expect(decide(state)).toEqual(to(hero, open));
    // The same for a town nobody owns; the threatening player's own town is worth the walk whatever it gives.
    open.owner = null;
    expect(decide(state)).toEqual(to(hero, open));
    open.built = ["villageHall"];
    expect(decide(state)).toBeNull();
    open.owner = 2;
    expect(decide(state)).toEqual(to(hero, open));
  });
});
