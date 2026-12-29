// The banner on the battle screen: the outline of its radius, handing it over by the button and a touch, the line of the
// forecast window, the lines of the log and the calls that animate it. Oracle: docs/mechanics/battle-banner.md.
import { afterEach, describe, expect, it } from "vitest";
import { CREATURES, FACTIONS, bannerHexes, createWorld, dispatch, newGame, unitBonuses, type BattleAction, type BattleState, type CreatureDef, type GameEvent, type Hex, type World } from "../../game";
import { t } from "../../i18n";
import type { BattleScene } from "../../render/BattleScene";
import { audio } from "../audio";
import { useUI } from "../store";
import { bannerTargets } from "./banner";
import { useBattleUI } from "./battleUI";
import { forecastLines } from "./forecast";
import { BattleSession } from "./session";
import { unitCardModel, unitLabel } from "./unitInfo";

const table = CREATURES as Record<string, CreatureDef>;
const added: string[] = [];
afterEach(() => {
  for (const id of added.splice(0)) delete table[id];
  useUI.setState({ game: null });
  useBattleUI.setState({ card: null, confirm: null, sheet: false, tacticsUnit: null, forecast: null, passing: false });
});

interface Call {
  name: string;
  args: unknown[];
}

/** A scene that records every call; every animation ends at once. */
function recordingScene(calls: Call[]): BattleScene {
  return new Proxy({} as BattleScene, {
    get: (_t, name) => {
      if (typeof name !== "string" || name === "then") return undefined;
      if (name === "heroSide") return () => null;
      return (...args: unknown[]) => {
        calls.push({ name, args });
        return Promise.resolve();
      };
    },
    set: () => true,
  });
}

/** Attack and defense 10, damage 20, 100000 health; two test creatures with the pictures and names of a real one's place. */
function creature(id: string, stats: Partial<CreatureDef> = {}): string {
  table[id] = { ...CREATURES.militia, attack: 10, defense: 10, minDamage: 20, maxDamage: 20, hp: 100_000, speed: 5, shots: 0, size: 1, abilities: [], ...stats };
  added.push(id);
  return id;
}

type Place = [string, number, number];
/** The human's hero (side 0, the first stack acting, the first one the bearer) against another hero's stacks. */
function battle(own: Place[], foes: Place[]): { world: World; b: BattleState; events: GameEvent[] } {
  const [first, second] = Object.keys(FACTIONS);
  const world = createWorld(
    newGame({ size: "S", players: [{ color: "green", faction: first, isHuman: true }, { color: "purple", faction: second, isHuman: false }], difficulty: 1, seed: 5, cheats: true }),
  );
  const { state } = world;
  const heroes = [0, 1].map((owner) => state.heroes.find((h) => h.owner === state.players[owner].id)!);
  [own, foes].forEach((side, i) => {
    Object.assign(heroes[i], { army: side.map(([id]) => ({ creature: id, count: 10 })), skills: [], effects: [], primary: { attack: 0, defense: 0, power: 0, knowledge: 0 }, artifacts: { equipped: {}, locked: [], backpack: [] } });
  });
  Object.assign(heroes[0], { x: heroes[1].x - 1, y: heroes[1].y, mp: 5000 });
  const start = dispatch(world, { type: "startBattle", heroId: heroes[0].id, target: { kind: "hero", id: heroes[1].id } });
  if (!start.ok) throw new Error(String(start.reason));
  const b = state.battle!;
  Object.assign(b, { obstacles: [], relief: [], terrain: "grass", phase: "fight" });
  b.sides.forEach((s) => Object.assign(s, { bonuses: [], tacticsColumns: 0 }));
  ([0, 1] as const).forEach((side) => b.units.filter((u) => u.side === side).forEach((u, i) => Object.assign(u, { x: [own, foes][side][i][1], y: [own, foes][side][i][2], effects: [] })));
  const mine = b.units.filter((u) => u.side === 0);
  b.sides[0].banner = { unitId: mine[0].id, fallen: false, passable: true };
  b.sides[1].banner = { unitId: b.units.find((u) => u.side === 1)!.id, fallen: false, passable: true };
  b.activeId = mine[0].id;
  b.queue = b.units.filter((u) => u.id !== mine[0].id).map((u) => u.id);
  b.waitQueue = [];
  return { world, b, events: [] };
}

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 1000 && !done(); i++) await new Promise((r) => setTimeout(r, 1));
  expect(done()).toBe(true);
}

async function play({ world, b, events }: ReturnType<typeof battle>) {
  useUI.setState({ game: world.state });
  audio.muted = true;
  const calls: Call[] = [];
  const sent: BattleAction[] = [];
  const s = new BattleSession(b, recordingScene(calls), {
    act: (action) => {
      sent.push(action);
      const r = dispatch(world, { type: "battleAction", action });
      if (!r.ok) return null;
      events.push(...r.events);
      return r.events;
    },
    setCursor: () => {},
    changed: () => {},
    pace: () => 1000, tactic: () => "guard" as const,
  });
  void s.run([]);
  await until(() => s.playerTurn);
  return { s, calls, sent };
}

const hit = (hex: Hex, from: Hex = hex) => ({ hex, byPointer: [from] });
const last = (calls: Call[], name: string) => calls.filter((c) => c.name === name).at(-1)?.args;
const texts = (s: BattleSession) => s.log.map((l) => l.text);

describe("the outline of the radius", () => {
  it("shows on the player's turn and stays while a stack is aimed at", async () => {
    const c = creature("tA");
    const w = battle([[c, 3, 5], [c, 4, 5]], [[c, 9, 5]]);
    const { s, calls } = await play(w);
    expect(bannerHexes(w.b, 0).length).toBeGreaterThan(20);
    expect(last(calls, "showBanner")).toEqual([bannerHexes(w.b, 0)]);
    s.onHover(hit({ x: 4, y: 5 }));
    expect(last(calls, "showBanner")).toEqual([bannerHexes(w.b, 0)]);
    s.onHover(hit({ x: 9, y: 5 }));
    expect(last(calls, "showBanner")).toEqual([bannerHexes(w.b, 0)]);
  });

  it("in the tactics phase shows for a stack picked or aimed at only", async () => {
    const c = creature("tA");
    const w = battle([[c, 1, 5], [c, 1, 7]], [[c, 9, 5]]);
    w.b.phase = "tactics";
    w.b.sides[0].tacticsColumns = 3;
    const { s, calls } = await play(w);
    expect(last(calls, "showBanner")).toEqual([[]]);
    s.onHover(hit({ x: 1, y: 7 }));
    expect(last(calls, "showBanner")).toEqual([bannerHexes(w.b, 0)]);
    s.onHover(hit({ x: 2, y: 9 }));
    expect(last(calls, "showBanner")).toEqual([[]]);
    s.onTap(hit({ x: 1, y: 7 }));
    s.onHover(hit({ x: 2, y: 9 }));
    expect(last(calls, "showBanner")).toEqual([bannerHexes(w.b, 0)]);
  });
});

describe("handing the banner over", () => {
  it("the button, then one touch of a stack; the turn stays with the stack that acts", async () => {
    const c = creature("tA");
    const w = battle([[c, 3, 5], [c, 4, 5], [c, 5, 9]], [[c, 9, 5]]);
    const [one, two, three] = w.b.units;
    const { s, calls, sent } = await play(w);
    expect(bannerTargets(w.world.state, w.b).map((u) => u.id)).toEqual([two.id, three.id]);
    s.command("passBanner");
    expect(useBattleUI.getState().passing).toBe(true);
    expect(last(calls, "markTargets")).toEqual([[{ hex: { x: 4, y: 5 } }, { hex: { x: 5, y: 9 } }]]);
    s.onTap(hit({ x: 5, y: 9 }));
    await until(() => s.playerTurn && sent.length === 1);
    expect(sent).toEqual([{ type: "passBanner", unitId: three.id }]);
    expect(useBattleUI.getState().passing).toBe(false);
    expect(w.b.activeId).toBe(one.id);
    expect(last(calls, "animateBannerPass")).toEqual([0, three.id]);
    const name = w.world.state.heroes.find((h) => h.id === w.b.sides[0].heroId)!.name;
    expect(texts(s)).toContain(t.battle.log.bannerPassed(name, "tA"));
  });

  it("a click of the mouse does the same", async () => {
    const c = creature("tA");
    const w = battle([[c, 3, 5], [c, 4, 5]], [[c, 9, 5]]);
    const { s, sent } = await play(w);
    s.command("passBanner");
    s.onClick(hit({ x: 4, y: 5 }), 0);
    await until(() => sent.length === 1);
    expect(sent[0]).toEqual({ type: "passBanner", unitId: w.b.units[1].id });
  });

  it("a touch elsewhere does nothing and the choice goes on; the button again ends it", async () => {
    const c = creature("tA");
    const w = battle([[c, 3, 5], [c, 4, 5]], [[c, 9, 5]]);
    const { s, sent } = await play(w);
    s.command("passBanner");
    for (const hex of [{ x: 9, y: 5 }, { x: 3, y: 5 }, { x: 6, y: 8 }]) {
      s.onTap(hit(hex));
      s.onTap(hit(hex));
      s.onClick(hit(hex), 0);
    }
    expect(sent).toEqual([]);
    expect(useBattleUI.getState().passing).toBe(true);
    s.command("passBanner");
    expect(useBattleUI.getState().passing).toBe(false);
    s.command("defend");
    await until(() => sent.length === 1);
    expect(sent).toEqual([{ type: "defend" }]);
  });

  it("another command leaves the choice; after it nobody can be chosen", async () => {
    const c = creature("tA");
    const w = battle([[c, 3, 5], [c, 4, 5]], [[c, 9, 5]]);
    const { s, sent } = await play(w);
    s.command("passBanner");
    s.command("defend");
    await until(() => sent.length === 1 && s.playerTurn);
    expect(useBattleUI.getState().passing).toBe(false);
    expect(bannerTargets(w.world.state, w.b)).toEqual([]);
    s.command("passBanner");
    expect(useBattleUI.getState().passing).toBe(false);
  });

  it("works while the stacks are placed", async () => {
    const c = creature("tA");
    const w = battle([[c, 1, 5], [c, 1, 7]], [[c, 9, 5]]);
    w.b.phase = "tactics";
    w.b.sides[0].tacticsColumns = 3;
    const { s, sent } = await play(w);
    s.command("passBanner");
    s.onTap(hit({ x: 1, y: 7 }));
    await until(() => sent.length === 1);
    expect(sent).toEqual([{ type: "passBanner", unitId: w.b.units[1].id }]);
    expect(w.b.phase).toBe("tactics");
  });
});

describe("the forecast, the log and the card", () => {
  const lines = () => forecastLines(useBattleUI.getState().forecast!);

  it("a line names what the banners do to the strike; none when they do nothing", async () => {
    const c = creature("tA");
    const near = battle([[c, 8, 5], [c, 1, 1]], [[c, 1, 9], [c, 9, 5]]);
    let game = await play(near);
    game.s.onHover(hit({ x: 9, y: 5 }, { x: 8, y: 5 }));
    expect(lines()).toEqual(["Знамя +5%"]);
    const guarded = battle([[c, 8, 5], [c, 1, 1]], [[c, 10, 5], [c, 9, 5]]);
    guarded.b.sides[0].banner = null;
    game = await play(guarded);
    game.s.onHover(hit({ x: 9, y: 5 }, { x: 8, y: 5 }));
    expect(lines()).toEqual(["Знамя −3%"]);
    guarded.b.sides[1].banner = null;
    game = await play(guarded);
    game.s.onHover(hit({ x: 9, y: 5 }, { x: 8, y: 5 }));
    expect(lines()).toEqual([]);
  });

  it("the fall has its line after the death, its animation and its morale in numbers", async () => {
    const [c, frail] = [creature("tA"), creature("tFrail", { hp: 1 })];
    const w = battle([[c, 8, 5]], [[frail, 9, 5], [c, 14, 9]]);
    const { s, calls, sent } = await play(w);
    s.onClick(hit({ x: 9, y: 5 }, { x: 8, y: 5 }), 0);
    await until(() => sent.length >= 1 && s.playerTurn);
    const name = w.world.state.heroes.find((h) => h.id === w.b.sides[1].heroId)!.name;
    const fell = t.battle.log.bannerFallen(name, "tFrail", -1, 1);
    expect(fell).toMatch(/−1.*\+1/);
    expect(texts(s).indexOf(fell)).toBe(texts(s).indexOf(t.battle.died("tFrail")) + 1);
    expect(last(calls, "animateBannerFall")).toEqual([1, t.battle.banner.fallenBadge]);
  });

  it("the card of the bearer says so, another card does not", () => {
    const c = creature("tA");
    const { world, b } = battle([[c, 3, 5], [c, 4, 5]], [[c, 9, 5]]);
    const card = (i: number) => unitCardModel(world.state, b, b.units[i]).banner;
    expect(card(0)).toBe(t.battle.banner.carries(3, 1, 1));
    expect([card(1), card(2) !== null]).toEqual([null, true]);
    b.sides[0].banner!.fallen = true;
    expect(card(0)).toBeNull();
    expect(unitBonuses(world.state, b, b.units[0].id).filter((x) => x.source.kind === "banner").map((x) => x.type)).toEqual(["morale"]);
  });

  it("the card of a subjugated bearer says that nobody has the bonus now", () => {
    const c = creature("tA");
    const { world, b } = battle([[c, 3, 5], [c, 4, 5]], [[c, 5, 5]]);
    const [bearer, friend, foe] = b.units;
    const card = () => unitCardModel(world.state, b, bearer).banner;
    const withBonus = () => b.units.filter((u) => unitBonuses(world.state, b, u.id).some((x) => x.source.kind === "banner")).map((u) => u.id);
    b.sides[1].banner = null;
    expect([card(), withBonus()]).toEqual([t.battle.banner.carries(3, 1, 1), [bearer.id, friend.id]]);
    // As the spell leaves it: the stack fights for the other side until the effect ends.
    bearer.effects = [{ type: "control", subtype: "hypnotize", value: bearer.side, mode: "add", source: { kind: "spell", id: "hypnotize" }, duration: { kind: "rounds", rounds: 1 } }];
    bearer.side = 1;
    expect([card(), withBonus()]).toEqual([t.battle.banner.idle, []]);
    expect([friend, foe].map((u) => unitCardModel(world.state, b, u).banner)).toEqual([null, null]);
  });

  it("the words never call the bearer by the name of a creature", () => {
    const { bannerPassed, bannerFallen } = t.battle.log;
    const said = [bannerPassed("А", "Б"), bannerFallen("А", "Б", -1, 1), ...Object.values(t.battle.banner).map((x) => (typeof x === "function" ? (x as (...a: unknown[]) => string)("Б", 1, 1) : x)), t.battle.strikeTerm.banner(5)];
    for (const text of said) expect(text.toLowerCase()).not.toContain("знаменос");
    expect(t.creatures.standardBearer).toBeDefined();
  });
});

describe("the status line in the outlined zone", () => {
  const zone = t.battle.banner.zone(1, 1);
  const status = () => useUI.getState().status;
  /** The bearer at (3,5), a friend beside it, another far off, an enemy inside the zone and the enemy's bearer outside it. */
  const field = () => {
    const c = creature("tA");
    return battle([[c, 3, 5], [c, 4, 5], [c, 1, 10]], [[c, 9, 5], [c, 5, 5]]);
  };
  const inside = { x: 4, y: 5 };
  const empty = { x: 3, y: 6 };
  const outside = { x: 1, y: 10 };
  const enemy = { x: 5, y: 5 };

  it("names the zone after what it says of an own stack and of an empty hex inside it, by mouse", async () => {
    const { s } = await play(field());
    s.onHover(hit(inside));
    expect(status()).toBe(`${t.battle.unitHint(t.creatures.tA ?? "tA", 10)} · ${zone}`);
    s.onHover(hit(empty));
    expect(status()).toBe(`${t.battle.moveHere} · ${zone}`);
  });

  it("names it on the first touch too", async () => {
    const { s } = await play(field());
    s.onTap(hit(inside));
    expect(status()).toBe(`${t.battle.unitHintTouch(t.creatures.tA ?? "tA", 10)} · ${zone}`);
    s.onTap(hit(empty));
    expect(status()).toBe(`${t.battle.moveHere} · ${zone}`);
  });

  it("says nothing of it outside the zone, for an enemy inside it and in the zone of the enemy", async () => {
    const w = field();
    const { s } = await play(w);
    s.onHover(hit(inside));
    expect(status()).toContain(zone);
    for (const hex of [outside, enemy, { x: 9, y: 6 }]) {
      s.onHover(hit(hex));
      expect(status()).not.toContain(zone);
      s.onTap(hit(hex));
      expect(status()).not.toContain(zone);
    }
  });

  it("says nothing of it for an own war machine, which the banner gives nothing", async () => {
    const w = field();
    w.b.units.filter((u) => u.side === 0)[1].machine = "firstAidTent";
    const { s } = await play(w);
    s.onHover(hit(inside));
    expect(status()).not.toContain(zone);
  });

  it.each([
    ["fallen", (b: BattleState) => void (b.sides[0].banner!.fallen = true)],
    ["subjugated", (b: BattleState) => void (b.units[0].side = 1)],
    ["gone", (b: BattleState) => void (b.sides[0].banner = null)],
  ])("says nothing of it with the bearer %s", async (kind, spoil) => {
    const w = field();
    w.b.activeId = w.b.units.filter((u) => u.side === 0)[1].id;
    spoil(w.b);
    const { s } = await play(w);
    // One step for the stack held by the enemy beside it.
    const step = { x: 4, y: 6 };
    // The subjugated bearer holds a zone there itself.
    const line = kind === "subjugated" ? t.battle.zone.stops(unitLabel(w.b.units[0])) : t.battle.moveHere;
    s.onHover(hit(step));
    expect(status()).toBe(line);
    s.onTap(hit(step));
    expect(status()).toBe(line);
  });

  it("in the tactics phase names it for a stack aimed at or picked", async () => {
    const c = creature("tA");
    const w = battle([[c, 1, 5], [c, 1, 7]], [[c, 9, 5]]);
    w.b.phase = "tactics";
    w.b.sides[0].tacticsColumns = 3;
    const { s } = await play(w);
    s.onHover(hit({ x: 2, y: 5 }));
    expect(status()).not.toContain(zone);
    s.onHover(hit({ x: 1, y: 7 }));
    expect(status()).toContain(zone);
    s.onTap(hit({ x: 1, y: 7 }));
    expect(status()).toContain(zone);
    s.onTap(hit({ x: 2, y: 5 }));
    expect(status()).toContain(zone);
  });

  it("names it while the banner is handed over", async () => {
    const { s } = await play(field());
    s.command("passBanner");
    s.onHover(hit(inside));
    expect(status()).toContain(zone);
    expect(status().startsWith(t.battle.banner.give(t.creatures.tA ?? "tA").slice(0, 10))).toBe(true);
  });
});
