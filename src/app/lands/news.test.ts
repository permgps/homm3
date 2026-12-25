// What is told of attacks: each thing once, nothing the fog hides, and the battle that needs no screen.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, dispatch, newLandsGame, type Command, type GameEvent, type GameState, type TownObject, type World } from "../../game";
import { beforeCommand, collectNews, isSilent, resetNews, useCaptivityNews } from "../captivity/news";
import { bringBackUnread, takeUnread } from "../unread";
import { closeLandsNews, landsUnread, resetLandsNews, useLandsNews, watchBefore, watchLands } from "./news";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));

let world: World;
let state: GameState;
beforeEach(() => {
  resetLandsNews();
  resetNews();
  world = createWorld(newLandsGame({ players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, goal: "lastRuler", seed: 4, cheats: false }));
  state = world.state;
});

const town = (id: number) => state.objects.find((o) => o.id === id) as TownObject;
const heroOf = (owner: number) => state.heroes.find((h) => h.owner === owner)!;

/** The hero of `attacker` stands in a region beside `target`, which is `holder`'s, and the campaign is on. */
function stage(attacker: number, target: TownObject, holder: number | null): void {
  const hero = heroOf(attacker);
  const from = town(state.lands!.regions.find((r) => r.townId === target.id)!.neighbours.find((id) => town(id).owner !== holder || holder === null)!);
  for (const o of state.objects) if (o.kind === "town" && o.visitingHeroId === hero.id) o.visitingHeroId = null;
  Object.assign(from, { owner: attacker, visitingHeroId: hero.id });
  Object.assign(hero, { x: from.x, y: from.y });
  target.owner = holder;
  state.currentPlayer = attacker;
  state.lands!.phase = "campaign";
}

function play(cmd: Command, ai: boolean): GameEvent[] {
  const before = watchBefore(state, 0, cmd, ai);
  // The order of controller.exec.
  const captivity = beforeCommand(state, 0, cmd, ai);
  const r = dispatch(world, cmd);
  expect(r).toMatchObject({ ok: true });
  if (!r.ok) return [];
  collectNews(state, r.events, captivity);
  watchLands(state, r.events, before);
  return r.events;
}

const attack = (heroId: number, regionId: number): Command => ({ type: "attackRegion", heroId, regionId, quick: true });
/** The human's region without a hero. */
const empty = () => state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 0 && o.visitingHeroId === null)!;

describe("the computer's attack", () => {
  it("on an empty region of the human: who took which region, once", () => {
    const target = empty();
    target.garrison = [];
    stage(1, target, 0);
    const events = play(attack(heroOf(1).id, target.id), true);
    expect(useLandsNews.getState()).toEqual({ lines: [`${heroOf(1).name} нападает на вашу область «${target.name}» и захватывает её`], open: false });
    for (const e of events) if (e.type === "regionTaken" || e.type === "townCaptured") expect(isSilent(e)).toBe(true);
  });

  it("on the human's hero without an army, another defender left: it fell, the region stands", () => {
    const hero = heroOf(0);
    const target = state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === hero.id)!;
    hero.army = [];
    target.garrison = [];
    const second = { ...structuredClone(hero), id: 99, defId: "orderChaplainCrane", name: "Второй", army: [{ creature: "falconer", count: 500 }] };
    state.heroes.push(second);
    target.garrisonHeroId = second.id;
    stage(1, target, 0);
    play(attack(heroOf(1).id, target.id), true);
    const lines = useLandsNews.getState().lines;
    expect(lines[0]).toBe(`${heroOf(1).name} нападает на вашу область «${target.name}», но она держится`);
    // Its end is named once: by the captivity messages when it was taken prisoner, else by a line here.
    expect([...lines, ...useCaptivityNews.getState().lines].filter((line) => line.includes(hero.name))).toHaveLength(1);
  });

  it("on the human's last defender without an army: it fell and the region is lost", () => {
    const hero = heroOf(0);
    const target = state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === hero.id)!;
    hero.army = [];
    target.garrison = [];
    stage(1, target, 0);
    const name = hero.name;
    play(attack(heroOf(1).id, target.id), true);
    const lines = useLandsNews.getState().lines;
    expect(lines[0]).toBe(`${heroOf(1).name} нападает на вашу область «${target.name}» и захватывает её`);
    expect([...lines, ...useCaptivityNews.getState().lines].filter((line) => line.includes(name))).toHaveLength(1);
  });

  it("where the human sees nothing: not told", () => {
    const own = (id: number) => town(id).owner === 0;
    const hidden = state.lands!.regions.find((r) => !own(r.townId) && !r.neighbours.some(own) && town(r.townId).owner === null)!;
    const target = town(hidden.townId);
    target.garrison = [];
    stage(1, target, null);
    play(attack(heroOf(1).id, target.id), true);
    expect(useLandsNews.getState().lines).toEqual([]);
  });
});

describe("the human's attack that meets no army", () => {
  it.each([["the region is taken", false], ["a second defender is left", true]])("opens a window: %s", (_, held) => {
    const foe = heroOf(1);
    const target = state.objects.find((o): o is TownObject => o.kind === "town" && o.visitingHeroId === foe.id)!;
    foe.army = [];
    target.garrison = [];
    if (held) {
      state.heroes.push({ ...structuredClone(foe), id: 99, defId: "forestHunterThorn", name: "Второй", army: [{ creature: "falconer", count: 500 }] });
      target.garrisonHeroId = 99;
    }
    stage(0, target, 1);
    const events = play(attack(heroOf(0).id, target.id), false);
    const { lines, open } = useLandsNews.getState();
    expect(open).toBe(true);
    expect(lines[0]).toContain(`${foe.name} без войска сдаётся без боя и попадает в плен`);
    expect(lines.at(-1)).toBe(held ? `Область «${target.name}» ещё обороняется` : `Область «${target.name}» теперь ваша`);
    for (const e of events) if (e.type === "heroDefeated" || e.type === "townCaptured") expect(isSilent(e)).toBe(true);
  });
});

describe("unread news of the regions", () => {
  it("goes with a save and comes back; a record without it keeps the rest", () => {
    useLandsNews.setState({ lines: ["а"], open: false });
    const saved = structuredClone(takeUnread(state)) as Record<string, unknown>;
    bringBackUnread(saved);
    expect(useLandsNews.getState().lines).toEqual(["а"]);
    closeLandsNews();
    expect(landsUnread.check({ lines: [1], open: false })).toBe(false);
    delete saved.lands;
    saved.captivity = { lines: ["б"], open: false };
    bringBackUnread(saved);
    expect(useLandsNews.getState().lines).toEqual([]);
    expect((takeUnread(state) as { captivity: { lines: string[] } }).captivity.lines).toEqual(["б"]);
  });
});
