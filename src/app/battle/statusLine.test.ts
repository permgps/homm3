// The status line while a spell is aimed, during a machine's turn and the turn of the enemy: the outline of the own
// banner stays on the field, so the line names its zone there too, by mouse and by touch. Through the real controller,
// battle session and magic controller; only the pictures and the sounds are left out.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bannerHexes, battleSetup, createBattle, createWorld, type BattleState, type GameState, type Hero, type Hex } from "../../game";
import { t } from "../../i18n";
import type { BattleHit, MapRenderer } from "../../render/MapRenderer";
import { captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useMagicUI } = await import("../magic/magicController");

interface Input {
  onHover(hit: BattleHit | null): void;
  onClick(hit: BattleHit, button: number): void;
  onTap(hit: BattleHit): void;
}

const ZONE = ` · ${t.battle.banner.zone(1, 1)}`;
const SPELLS = ["bless", "fireWall", "fireball", "teleport", "landMine"];
const target = t.magic.target;

/** The bearer, a friend beside it, another far off; an enemy inside the zone and the enemy's bearer outside it. */
const BEARER = { x: 3, y: 5 };
const FRIEND = { x: 4, y: 5 };
const FAR = { x: 1, y: 10 };
const FOE = { x: 5, y: 5 };
const EMPTY = { x: 3, y: 6 };
const EMPTY_OUTSIDE = { x: 9, y: 9 };

let state: GameState;
let b: BattleState;
let hero: Hero;
let controller: InstanceType<typeof GameController>;
let input: Input;
/** What the field was told to draw of an aimed spell, the latest first. */
let previews: unknown[];

function blankRenderer(): MapRenderer {
  const blank = (own: Record<string, unknown> = {}): object =>
    new Proxy(own, { get: (_target, name) => (name === "then" ? undefined : (own[name as string] ?? (() => Promise.resolve()))), set: () => true });
  const enterBattle = (_battle: BattleState, given: Input) => {
    input = given;
    return blank({ heroSide: (hex: Hex) => (hex.x < 0 ? 0 : null), setSpellPreview: (preview: unknown) => void previews.unshift(preview) });
  };
  return blank({ enterBattle }) as MapRenderer;
}

beforeEach(() => {
  const world = captivityWorld();
  state = world.state;
  const [own, foe] = [world.towns[0], world.towns[1]];
  hero = placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: own.x, y: own.y + 1, army: [{ creature: "swordsman", count: 20 }, { creature: "archdruid", count: 10 }, { creature: "militia", count: 10 }] });
  const enemy = placeHero(state, { defId: "forestHunterThorn", owner: 1, x: foe.x, y: foe.y + 1, army: [{ creature: "boar", count: 10 }, { creature: "falconer", count: 10 }] });
  hero.artifacts.equipped.spellbook = "spellbook";
  Object.assign(hero, { spells: SPELLS, mana: 200, skills: [] });
  b = createBattle(state, battleSetup(state, hero.id, { kind: "hero", id: enemy.id }));
  Object.assign(b, { obstacles: [], relief: [], terrain: "grass", phase: "fight" });
  const [mine, theirs] = [0, 1].map((side) => b.units.filter((u) => u.side === side));
  [BEARER, FRIEND, FAR].forEach((at, i) => Object.assign(mine[i], at));
  [FOE, { x: 12, y: 5 }].forEach((at, i) => Object.assign(theirs[i], at));
  b.sides[0].banner = { unitId: mine[0].id, fallen: false, passable: true };
  b.sides[1].banner = { unitId: theirs[1].id, fallen: false, passable: true };
  act(mine[1].id);
  state.battle = b;
  previews = [];
  useMagicUI.setState({ book: null, targeting: null, townList: null, info: null });
  useUI.setState((s) => ({ screen: "game", game: null, battle: null, dialog: null, status: "", settings: { ...s.settings, battlePace: "fast" } }));
});

/** The stack whose turn it is. */
function act(id: number): void {
  Object.assign(b, { activeId: id, queue: b.units.filter((u) => u.id !== id).map((u) => u.id), waitQueue: [] });
}

async function play(): Promise<void> {
  controller = new GameController();
  controller.setWorld(createWorld(state));
  controller.attach(blankRenderer());
  void controller.playBattle();
  await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(true), { timeout: 10_000 });
}

/** Opens the hero's book and picks a spell in it, or the acting creature's own spell. */
async function aim(spell: string, creature = false): Promise<void> {
  if (creature) controller.magic.openCreatureBook(b.activeId);
  else controller.battleOpenBook();
  controller.magic.selectSpell(spell);
  await controller.magic.castSelected();
  expect(useMagicUI.getState().targeting?.spell).toBe(spell);
}

const hit = (hex: Hex): BattleHit => ({ hex, byPointer: [hex] });
const status = () => useUI.getState().status;
const point = (hex: Hex | null) => (input.onHover(hex && hit(hex)), status());
const BY = {
  touch: (hex: Hex) => (input.onTap(hit(hex)), status()),
  mouse: (hex: Hex) => (input.onClick(hit(hex), 0), status()),
};
const name = (creature: string) => t.creatures[creature as keyof typeof t.creatures] as unknown as string;
const blessed = (creature: string) => target.preview(t.spells.bless.name, target.effect(name(creature)));

describe("the zone of the banner while a spell is aimed", () => {
  it("the places of this file: inside and outside", () => {
    const zone = bannerHexes(b, 0);
    const inside = (h: Hex) => zone.some((z) => z.x === h.x && z.y === h.y);
    expect([BEARER, FRIEND, FOE, EMPTY].map(inside)).toEqual([true, true, true, true]);
    expect([FAR, EMPTY_OUTSIDE].map(inside)).toEqual([false, false]);
  });

  it("the pointer adds the zone of the hex under it and changes nothing else", async () => {
    await play();
    await aim("bless");
    expect(status()).toBe(target.battlePick);
    const [before, drawn] = [useMagicUI.getState().targeting, previews.length];
    expect([FRIEND, EMPTY].map(point)).toEqual([target.battlePick + ZONE, target.battlePick + ZONE]);
    expect([FAR, FOE, EMPTY_OUTSIDE, { x: -1, y: 0 }, null].map(point)).toEqual(Array(5).fill(target.battlePick));
    expect(useMagicUI.getState().targeting).toBe(before);
    expect(previews.length).toBe(drawn);
  });

  it.each(["touch", "mouse"] as const)("a spell at a stack, by %s: the first tap adds the zone, the second casts", async (how) => {
    await play();
    await aim("bless");
    expect(BY[how](FAR)).toBe(blessed("militia"));
    expect(BY[how](FOE)).toBe(target.battleNoOne);
    expect(BY[how](EMPTY)).toBe(target.battleNoOne + ZONE);
    expect(BY[how](FRIEND)).toBe(blessed("archdruid") + ZONE);
    BY[how](FRIEND);
    expect(useMagicUI.getState().targeting).toBeNull();
    await vi.waitFor(() => expect(b.sides[0].castThisRound).toBe(true));
    expect(b.units[1].effects.length).toBeGreaterThan(0);
  });

  it("after the first tap the pointer moves the zone, not the target", async () => {
    await play();
    await aim("bless");
    BY.mouse(FRIEND);
    const [aimed, drawn] = [useMagicUI.getState().targeting, previews.length];
    expect([FOE, FAR].map(point)).toEqual([blessed("archdruid"), blessed("archdruid")]);
    expect([BEARER, null].map(point)).toEqual([blessed("archdruid") + ZONE, blessed("archdruid") + ZONE]);
    expect([useMagicUI.getState().targeting, previews.length]).toEqual([aimed, drawn]);
  });

  it("a spell at a hex and one at an area", async () => {
    await play();
    await aim("fireWall");
    expect(BY.touch(EMPTY)).toBe(target.preview(t.spells.fireWall.name, "") + ZONE);
    expect(BY.touch(EMPTY_OUTSIDE)).toBe(target.preview(t.spells.fireWall.name, ""));
    expect(BY.touch(FRIEND)).toBe(target.battleNoOne + ZONE);
    controller.magic.cancel();
    await aim("fireball");
    expect(BY.touch(EMPTY)).toMatch(/Коснитесь ещё раз, чтобы колдовать · Зона знамени: \+1 к атаке и защите$/);
    expect(BY.touch(FOE)).not.toContain(ZONE);
    expect(BY.touch({ x: 12, y: 5 })).not.toContain(ZONE);
  });

  it("a spell at two places in turn: the stack, then where it goes", async () => {
    await play();
    await aim("teleport");
    expect(BY.touch(FRIEND)).toContain(ZONE);
    expect(BY.touch(FRIEND)).toBe(target.battlePickTo + ZONE);
    expect(BY.touch(EMPTY)).toBe(target.battlePickTo + ZONE);
    expect(BY.touch(EMPTY_OUTSIDE)).toBe(target.battlePickTo);
    BY.touch(EMPTY_OUTSIDE);
    await vi.waitFor(() => expect(b.units[1]).toMatchObject(EMPTY_OUTSIDE));
  });

  it("a spell without a target names the zone under the pointer; one tap casts it", async () => {
    await play();
    await aim("landMine");
    const said = target.preview(t.spells.landMine.name, target.battleConfirmAll);
    expect(status()).toBe(said);
    expect([FRIEND, FOE].map(point)).toEqual([said + ZONE, said]);
    BY.touch(FRIEND);
    await vi.waitFor(() => expect(b.sides[0].castThisRound).toBe(true));
  });

  it("a spell chosen while the pointer rests on a hex names its zone without a move", async () => {
    await play();
    point(FRIEND);
    await aim("bless");
    expect(status()).toBe(target.battlePick + ZONE);
  });

  it("another spell chosen names the zone of the hex the pointer came to while the first was aimed", async () => {
    await play();
    await aim("bless");
    point(FRIEND);
    controller.magic.cancel();
    await aim("fireWall");
    expect(status()).toBe(target.battlePick + ZONE);
  });

  it("the outline of a new turn names the zone under a resting pointer", async () => {
    await play();
    point(FRIEND);
    controller.battleCommand("defend");
    await vi.waitFor(() => expect([b.activeId, controller.battlePlayerTurn]).toEqual([b.units[0].id, true]), { timeout: 10_000 });
    expect(status()).toBe(t.battle.unitHint(name("archdruid"), 10) + ZONE);
  });

  it("a spell aimed at an empty hex reads without a dash that nothing follows", () => {
    expect(target.preview(t.spells.fireWall.name, "")).not.toContain("—");
    expect(target.preview(t.spells.fireWall.name, "стены")).toContain("— стены");
  });

  it("a spell of a creature", async () => {
    await play();
    await aim("bless", true);
    expect(point(BEARER)).toBe(target.battlePick + ZONE);
    expect(BY.touch(BEARER)).toBe(blessed("swordsman") + ZONE);
  });

  it("cancelled, the line is empty and then as ever", async () => {
    await play();
    const ever = [FRIEND, EMPTY, FOE, FAR].map(point);
    await aim("bless");
    BY.touch(FRIEND);
    controller.magic.cancel();
    expect(status()).toBe("");
    expect([FRIEND, EMPTY, FOE, FAR].map(point)).toEqual(ever);
    expect(ever[0]).toBe(t.battle.unitHint(name("archdruid"), 10) + ZONE);
  });

  it("with a fallen banner nothing is added", async () => {
    b.sides[0].banner!.fallen = true;
    await play();
    await aim("bless");
    expect(point(FRIEND)).toBe(target.battlePick);
    expect(BY.touch(FRIEND)).toBe(blessed("archdruid"));
  });
});

describe("the zone of the banner in the other turns of a battle", () => {
  it.each([
    ["the first aid tent", "firstAidTent", FRIEND, () => t.battle.tentHealthy(name("archdruid"))],
    ["the catapult", "catapult", EMPTY, () => t.battle.catapultNoTarget],
  ] as const)("the turn of %s", async (_, machine, at, said) => {
    const unit = b.units.filter((u) => u.side === 0)[2];
    unit.machine = machine;
    act(unit.id);
    await play();
    expect(point(at)).toBe(said() + ZONE);
    expect(BY.touch(at)).toBe(said() + ZONE);
  });

  it("the turn of the enemy: the outline comes with an own stack aimed at, and the zone with it", async () => {
    const foe = b.units.find((u) => u.side === 1)!;
    b.queue.sort((x, y) => Number(y === foe.id) - Number(x === foe.id));
    await play();
    controller.battleCommand("defend");
    await vi.waitFor(() => expect([b.activeId, controller.battlePlayerTurn]).toEqual([foe.id, false]), { interval: 1 });
    expect(point(FRIEND)).toBe(t.battle.unitHint(name("archdruid"), 10) + ZONE);
    expect(point(EMPTY)).toBe("");
  });

  it("auto-battle: the same", async () => {
    await play();
    controller.battleCommand("auto");
    await vi.waitFor(() => expect(controller.battlePlayerTurn).toBe(false), { interval: 1 });
    expect(point(FRIEND)).toBe(t.battle.unitHint(name("archdruid"), 10) + ZONE);
    expect(point(FOE)).not.toContain(ZONE);
    controller.battleCommand("auto");
  });
});
