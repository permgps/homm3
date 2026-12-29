// Every way a stack moves, merges, joins or stays behind, through the commands of the game: a hero's army never grows past
// its Authority, and no creature is lost without a word. Expected values: docs/mechanics/creature-growth-paths.md#formula
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import {
  CREATURES,
  FACTIONS,
  HEROES,
  SKILLS,
  armyWeight,
  createWorld,
  dispatch,
  fitsAuthority,
  generateGame,
  heroAuthority,
  predictNeutralReaction,
  townDefenders,
  type ArmyRef,
  type ArmySlot,
  type Command,
  type GameEvent,
  type GameState,
  type Hero,
  type Refusal,
  type TownObject,
} from "../game";
import { FOREST_HEROES, ORDER_HEROES, addMonster, addRegionHero, captivityWorld, comeBack, gameOptions, openLands, placeHero, regionTown, sendAway } from "./testing";

/** Creatures of stage I: of the first level, weight 1 each, and of the sixth, weight 17 each. Authority of level 1 is 107. */
const hurlers = (count: number, exp = 30): ArmySlot => ({ creature: "hurler", count, exp });
const paladins = (count: number, exp = 30): ArmySlot => ({ creature: "paladin", count, exp });
const militia = (count: number): ArmySlot => ({ creature: "militia", count });

const heads = (...armies: (readonly ArmySlot[])[]): number => armies.flat().reduce((sum, s) => sum + s.count, 0);
/** Every creature that belongs to somebody or waits in a town. */
const everybody = (s: GameState): number => heads(...s.heroes.map((h) => h.army), ...s.objects.map((o) => (o.kind === "town" ? o.garrison : [])), ...s.absences.map((a) => a.hero.army));

let state: GameState;
let town: TownObject;
let hero: Hero;
let other: Hero;
const ref = (h: Hero): ArmyRef => ({ kind: "hero", heroId: h.id });
const garrison = (): ArmyRef => ({ kind: "garrison", townId: town.id });

beforeEach(() => {
  const world = captivityWorld();
  state = world.state;
  [town] = world.towns;
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, army: [militia(5)] });
  other = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: town.x + 1, y: town.y, army: [militia(5)] });
  town.visitingHeroId = hero.id;
});

/** Sends the command; the number of creatures stays, and no hero is past its Authority that was not before. */
function play(cmd: Command): GameEvent[] {
  const [before, armies] = [everybody(state), new Map(state.heroes.map((h) => [h.id, structuredClone(h.army)]))];
  const r = dispatch(createWorld(state), cmd);
  expect(r, JSON.stringify(cmd)).toMatchObject({ ok: true });
  expect(everybody(state), cmd.type).toBe(before);
  for (const h of state.heroes) expect(fitsAuthority(armies.get(h.id) ?? [], h.army, h.level), h.defId).toBe(true);
  return r.ok ? r.events : [];
}
function refused(cmd: Command, refusal: Omit<Refusal, "ok">): void {
  const before = JSON.stringify(state);
  expect(dispatch(createWorld(state), cmd)).toEqual({ ok: false, ...refusal });
  expect(JSON.stringify(state)).toBe(before);
}

describe("a stack that is moved", () => {
  it("from the garrison: refused whole with the number that fits, which goes and leaves the rest", () => {
    town.garrison = [hurlers(150, 44)];
    const move = (count?: number): Command => ({ type: "moveStack", from: garrison(), fromSlot: 0, to: ref(hero), toSlot: 1, ...(count && { count }) });
    refused(move(), { reason: "authority", most: 107 });
    refused(move(108), { reason: "authority", most: 107 });
    play(move(107));
    expect([hero.army, town.garrison]).toEqual([[militia(5), hurlers(107, 44)], [hurlers(43, 44)]]);
    // Nothing more goes: no part is offered.
    refused(move(), { reason: "authority", most: 0 });
  });

  it("onto an equal stack: the part is averaged as a whole one is", () => {
    town.garrison = [hurlers(100, 80)];
    hero.army = [militia(5), hurlers(100, 30)];
    const move: Command = { type: "moveStack", from: garrison(), fromSlot: 0, to: ref(hero), toSlot: 1 };
    refused(move, { reason: "authority", most: 7 });
    play({ ...move, count: 7 });
    expect([hero.army[1], town.garrison]).toEqual([hurlers(107, 33), [hurlers(93, 80)]]);
  });

  it("from hero to hero, on the map and in the town, each by its own Authority", () => {
    hero.level = 4;
    hero.army = [militia(5), paladins(15)];
    const move: Command = { type: "moveStack", from: ref(hero), fromSlot: 1, to: ref(other), toSlot: 1 };
    refused(move, { reason: "authority", most: 6 });
    play({ ...move, count: 6 });
    expect([hero.army, other.army]).toEqual([[militia(5), paladins(9)], [militia(5), paladins(6)]]);
    play({ type: "moveStack", from: ref(other), fromSlot: 1, to: ref(hero), toSlot: 1 });
    Object.assign(other, { x: town.x, y: town.y });
    town.garrisonHeroId = other.id;
    refused(move, { reason: "authority", most: 6 });
  });

  it("a swap is asked of both heroes, and is whole or refused", () => {
    hero.level = 4;
    hero.army = [militia(5), paladins(15)];
    other.army = [militia(5), hurlers(100)];
    // Too heavy for the one it goes to, whichever of the two is named first.
    refused({ type: "moveStack", from: ref(hero), fromSlot: 1, to: ref(other), toSlot: 1 }, { reason: "authority" });
    refused({ type: "moveStack", from: ref(other), fromSlot: 1, to: ref(hero), toSlot: 1 }, { reason: "authority" });
    hero.army[1].count = 6;
    play({ type: "moveStack", from: ref(hero), fromSlot: 1, to: ref(other), toSlot: 1 });
    expect([hero.army[1], other.army[1]]).toEqual([hurlers(100), paladins(6)]);
    // With the garrison only the hero is asked.
    town.garrison = [paladins(500)];
    refused({ type: "moveStack", from: ref(other), fromSlot: 1, to: ref(hero), toSlot: 0, count: 3 }, { reason: "invalid" });
    hero.level = 1;
    refused({ type: "moveStack", from: ref(hero), fromSlot: 1, to: garrison(), toSlot: 0 }, { reason: "authority" });
  });

  it("within an army, into a garrison, and of what weighs nothing there is no limit", () => {
    // An army past its Authority, as an old save may hold: it is left as it is.
    hero.army = [hurlers(300), paladins(50), militia(5)];
    play({ type: "moveStack", from: ref(hero), fromSlot: 0, to: ref(hero), toSlot: 1 });
    play({ type: "splitArmyStack", ref: ref(hero), fromSlot: 0, toSlot: 3, count: 20 });
    play({ type: "moveStack", from: ref(hero), fromSlot: 0, to: garrison(), toSlot: 0 });
    town.garrison.push(militia(9000));
    play({ type: "moveStack", from: garrison(), fromSlot: 1, to: ref(hero), toSlot: 6 });
    expect(armyWeight(hero.army)).toBeGreaterThan(heroAuthority(1));
    refused({ type: "moveStack", from: garrison(), fromSlot: 0, to: ref(hero), toSlot: 6 }, { reason: "authority", most: 0 });
  });

  it("a stack of another path is another stack: no merge", () => {
    const [path, second] = [["a"], ["b"]];
    hero.army = [militia(5), { ...hurlers(3), path }];
    town.garrison = [{ ...hurlers(4), path: second }];
    play({ type: "moveStack", from: garrison(), fromSlot: 0, to: ref(hero), toSlot: 1 });
    expect([hero.army[1], town.garrison[0]]).toEqual([{ ...hurlers(4), path: second }, { ...hurlers(3), path }]);
  });
});

describe("a hero that enters a garrison", () => {
  const waiting = () => [paladins(8, 90), hurlers(30, 44), militia(40), paladins(3)];
  /** 107: six paladins of 17, five hurlers, everybody who weighs nothing; the last paladins find no Authority. */
  const taken = [militia(45), paladins(6, 90), hurlers(5, 44)];
  const stay = [paladins(2, 90), hurlers(25, 44), paladins(3)];

  it("by its own step: takes the stacks in their order as far as they fit, the rest stays and is told", () => {
    town.garrison = waiting();
    const [event] = play({ type: "swapTownHeroes", townId: town.id });
    expect(event).toMatchObject({ type: "townHeroesSwapped", garrisonHeroId: hero.id, stayed: 30 });
    expect([hero.army, town.garrison]).toEqual([taken, stay]);
    // It can be fetched as Authority allows, by either hero in the town; nothing is put in.
    Object.assign(other, { x: town.x, y: town.y });
    town.visitingHeroId = other.id;
    play({ type: "moveStack", from: garrison(), fromSlot: 1, to: ref(other), toSlot: 1 });
    refused({ type: "moveStack", from: garrison(), fromSlot: 0, to: ref(hero), toSlot: 1 }, { reason: "authority", most: 0 });
    refused({ type: "moveStack", from: ref(other), fromSlot: 1, to: garrison(), toSlot: 2 }, { reason: "garrisonRest" });
    // The heroes change places: the rest is nobody's still.
    const rest = structuredClone(town.garrison);
    play({ type: "swapTownHeroes", townId: town.id });
    expect([town.garrisonHeroId, town.garrison]).toEqual([other.id, rest]);
  });

  it("back from an errand at a day start", () => {
    sendAway(state, hero, town, "clearRoad");
    Object.assign(other, { x: town.x, y: town.y });
    town.visitingHeroId = other.id;
    town.garrison = waiting();
    const before = everybody(state);
    const back = comeBack(state, hero.id, "nothing").find((e) => e.type === "heroReturned");
    expect(back).toMatchObject({ stayed: 30 });
    expect(everybody(state)).toBe(before);
    expect([state.heroes.find((h) => h.id === hero.id)!.army, town.garrison]).toEqual([taken, stay]);
  });

  it("from another region", () => {
    state = openLands();
    const [from, to] = [regionTown(state, 0, 0), regionTown(state, 0, 1)];
    const mover = state.heroes.find((h) => h.id === from.visitingHeroId)!;
    mover.army = [militia(5)];
    addRegionHero(state, to, "visiting");
    to.garrison = waiting();
    expect(play({ type: "moveHeroToRegion", heroId: mover.id, regionId: to.id })[0]).toMatchObject({ type: "heroMovedToRegion", stayed: 30 });
    expect([mover.army, to.garrison, to.garrisonHeroId]).toEqual([taken, stay, mover.id]);
  });

  it("the rest defends beside it in the places its army leaves, and is lost whole with the town", () => {
    hero.army = [...["archer", "bandit", "cultist", "sentinel", "marauder"].map((creature) => ({ creature, count: 1 })), militia(1)];
    town.garrison = [{ creature: "swordsman", count: 2 }, { creature: "warden", count: 3 }];
    play({ type: "swapTownHeroes", townId: town.id });
    expect([hero.army.length, town.garrison]).toEqual([7, [{ creature: "warden", count: 3 }]]);
    // One place free in the battle, two stacks that stayed.
    town.garrison.push({ creature: "slinger", count: 4 });
    hero.army.pop();
    expect(townDefenders(state, town.id)).toEqual({ heroId: hero.id, army: [{ creature: "warden", count: 3 }] });
    const foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: town.x, y: town.y + 1, army: [{ creature: "stoneBear", count: 5000, exp: 150 }] });
    state.currentPlayer = 1;
    const r = dispatch(createWorld(state), { type: "quickBattle", heroId: foe.id, target: { kind: "town", id: town.id } });
    expect(r.ok && r.events.find((e) => e.type === "townCaptured")).toMatchObject({ unplaced: 4 });
    expect([town.owner, town.garrison]).toEqual([1, []]);
  });

  it("the rest survives a battle its hero wins, less the fallen of the stack that fought", () => {
    hero.army = [{ creature: "stoneBear", count: 5000, exp: 30 }];
    town.garrison = [{ creature: "warden", count: 30 }, { creature: "slinger", count: 4 }];
    Object.assign(town, { garrisonHeroId: hero.id, visitingHeroId: null });
    const foe = placeHero(state, { defId: FOREST_HEROES[0], owner: 1, x: town.x, y: town.y + 1, army: [militia(3)] });
    state.currentPlayer = 1;
    expect(dispatch(createWorld(state), { type: "quickBattle", heroId: foe.id, target: { kind: "town", id: town.id } })).toMatchObject({ ok: true });
    expect([town.owner, town.garrison.map((s) => s.creature), heads(town.garrison) > 30]).toEqual([0, ["warden", "slinger"], true]);
  });
});

describe("a pack that joins", () => {
  /** A pack of stage I beside the hero, ready to join. */
  function pack(count: number, reaction: "join" | "joinForGold" = "join", creature = "paladin") {
    const monster = addMonster(state, { x: hero.x, y: hero.y + 1, creature, count });
    monster.disposition = "compliant";
    monster.pendingReaction = { heroId: hero.id, day: state.day, reaction: reaction === "join" ? { kind: "join" } : { kind: "joinForGold", cost: 1 } };
    return monster;
  }

  it("joins with the least experience of its stage, as many as Authority allows; the rest leave and are counted", () => {
    const monster = pack(10);
    const r = dispatch(createWorld(state), { type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: false });
    expect(r).toMatchObject({ ok: true, events: [{ type: "neutralJoined", count: 6, left: 4, cost: 0 }, {}] });
    expect(hero.army).toEqual([militia(5), paladins(6)]);
    expect(state.objects.some((o) => o.id === monster.id)).toBe(false);
  });

  it("asks gold for those that join only", () => {
    const monster = pack(10, "joinForGold");
    const [whole] = [CREATURES.paladin.cost.gold! * 6];
    const [{ reaction }] = predictNeutralReaction(state, hero.id, monster.id);
    expect(reaction).toEqual({ kind: "joinForGold", cost: whole });
    const { gold } = state.players[0].resources;
    expect(dispatch(createWorld(state), { type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: true })).toMatchObject({ ok: true, events: [{ count: 6, left: 4, cost: whole }, {}] });
    expect(state.players[0].resources.gold).toBe(gold - whole);
  });

  it("makes no offer when not one may join, and fights; a base pack is asked nothing", () => {
    hero.army = [militia(5000), hurlers(95)];
    const monster = pack(10);
    expect(predictNeutralReaction(state, hero.id, monster.id)).toEqual([{ reaction: { kind: "fight" }, chance: 1 }]);
    refused({ type: "acceptJoin", heroId: hero.id, monsterId: monster.id, pay: false }, { reason: "invalid" });
    monster.pendingReaction = null;
    expect(predictNeutralReaction(state, hero.id, monster.id)).toEqual([{ reaction: { kind: "fight" }, chance: 1 }]);
    const base = pack(900, "join", "templar");
    expect(dispatch(createWorld(state), { type: "acceptJoin", heroId: hero.id, monsterId: base.id, pay: false })).toMatchObject({ ok: true, events: [{ count: 900 }, {}] });
    expect(hero.army[2]).toEqual({ creature: "templar", count: 900 });
  });
});

describe("a hero that comes with an army", () => {
  it("hired again after a surrender it has the army it left with, also one past its Authority", () => {
    const army = [hurlers(300, 77), militia(2)];
    state.heroes = state.heroes.filter((h) => h.id !== hero.id);
    town.visitingHeroId = null;
    state.heroPool.push({ defId: hero.defId, saved: { ...structuredClone(hero), army } } as never);
    state.players[0].tavern = [hero.defId, null];
    expect(dispatch(createWorld(state), { type: "hireHero", townId: town.id, slot: 0 })).toMatchObject({ ok: true });
    const hired = state.heroes.find((h) => h.defId === hero.defId)!;
    expect(hired.army).toEqual(army);
  });

  it("the armies of new heroes, of heroes without one, rewards, dwellings and raised creatures weigh nothing", () => {
    const base = (creature: string) => CREATURES[creature].stage === 0;
    for (const def of Object.values(HEROES)) for (const row of def.startingArmy) expect(base(row.creature), row.creature).toBe(true);
    // The first line of a faction is what a beaten, ransomed or freed hero comes with; the lines are what errands give.
    for (const { creatures } of Object.values(FACTIONS)) for (const line of Object.values(creatures)) expect(base(line.base)).toBe(true);
    for (const skill of Object.values(SKILLS)) if ("raises" in skill && skill.raises) expect(armyWeight([{ creature: skill.raises, count: 1000 }])).toBe(0);
  });

  it("the dwellings of generated maps hire base creatures or those of no faction", () => {
    for (const seed of [1, 2, 3]) {
      const dwellings = generateGame(gameOptions(seed)).objects.flatMap((o) => (o.kind === "dwelling" ? [o.creature] : []));
      expect(dwellings.length).toBeGreaterThan(0);
      for (const creature of dwellings) expect(armyWeight([{ creature, count: 1 }]), creature).toBe(0);
    }
  });
});
