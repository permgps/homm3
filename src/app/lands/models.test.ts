// The region map and the card of a region: owners, the fog, the two buttons, the actions and why one is refused.
import { describe, expect, it } from "vitest";
import { createWorld, dispatch, newLandsGame, type Command, type GameState, type World } from "../../game";
import { regionCardModel, regionMapModel } from "./models";

const game = (seed = 4): World =>
  createWorld(newLandsGame({ players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, goal: "lastRuler", seed, cheats: true }));
const must = (world: World, cmd: Command) => expect(dispatch(world, cmd)).toMatchObject({ ok: true });
const town = (state: GameState, id: number) => {
  const o = state.objects.find((x) => x.id === id);
  if (o?.kind !== "town") throw new Error("no town");
  return o;
};
/** The human's hero, the region it stands in, and a neutral region beside it. */
function front(state: GameState) {
  const hero = state.heroes.find((h) => h.owner === 0)!;
  const at = state.objects.find((o) => o.kind === "town" && o.visitingHeroId === hero.id)!;
  const beside = state.lands!.regions.find((r) => r.townId === at.id)!.neighbours.find((id) => town(state, id).owner === null)!;
  return { hero, at: town(state, at.id), beside: town(state, beside) };
}

describe("regionMapModel", () => {
  it("shows twelve regions with their owners; one out of sight is unknown", () => {
    const { state } = game();
    const model = regionMapModel(state, 0);
    expect(model.regions).toHaveLength(12);
    expect(model.turn).toBe(1);
    const own = model.regions.filter((r) => r.owner === "own");
    expect(own.map((r) => r.color)).toEqual(["blue", "blue"]);
    const unknown = model.regions.filter((r) => r.owner === "unknown");
    expect(unknown.length).toBeGreaterThan(0);
    for (const r of unknown) expect([r.color, r.terrain, r.heroes.length]).toEqual([null, null, 0]);
    expect(model.regions.every((r) => r.outline.length > 2 && r.name)).toBe(true);
    expect(model.regions.some((r) => r.closed.length > 0)).toBe(true);
  });

  it("offers «В поход» in the gathering only, and nothing on another player's turn", () => {
    const world = game();
    expect(regionMapModel(world.state, 0).buttons).toEqual({ campaign: true, endTurn: true });
    must(world, { type: "beginCampaign" });
    expect(regionMapModel(world.state, 0)).toMatchObject({ phase: "campaign", buttons: { campaign: false, endTurn: true } });
    must(world, { type: "endTurn" });
    expect(regionMapModel(world.state, 0).buttons).toEqual({ campaign: false, endTurn: false });
  });
});

describe("regionCardModel", () => {
  it("an own region offers its town and the heroes that can be moved there", () => {
    const { state } = game();
    const hero = state.heroes.find((h) => h.owner === 0)!;
    const other = state.objects.find((o) => o.kind === "town" && o.owner === 0 && o.visitingHeroId !== hero.id)!;
    const card = regionCardModel(state, 0, other.id);
    expect(card).toMatchObject({ known: true, owner: "own", openTown: true, attackers: [] });
    expect(card.movers).toMatchObject([{ heroId: hero.id, refusal: null }]);
    state.lands!.phase = "campaign";
    expect(regionCardModel(state, 0, other.id).movers[0].refusal).toBe("Переходить можно только во время сбора");
  });

  it("a neighbouring region offers both attacks in both phases; in the gathering they say why not", () => {
    const { state } = game();
    const { hero, beside } = front(state);
    expect(regionCardModel(state, 0, beside.id).attackers).toMatchObject([{ heroId: hero.id, refusal: "Нападать можно в походе" }]);
    state.lands!.phase = "campaign";
    expect(regionCardModel(state, 0, beside.id).attackers).toMatchObject([{ heroId: hero.id, refusal: null }]);
    state.lands!.attacked.push(hero.id);
    expect(regionCardModel(state, 0, beside.id)).toMatchObject({ attackers: [], note: "Рядом нет вашего героя, который ещё не нападал в этом ходу" });
  });

  it("tells the defenders' strength against the hero, at one and a half times", () => {
    const { state } = game();
    const { hero, beside } = front(state);
    state.heroes = state.heroes.filter((h) => h.owner === 0);
    hero.primary = { attack: 0, defense: 0, power: 0, knowledge: 0 };
    hero.skills = [];
    hero.artifacts.equipped = {};
    const strength = (mine: number, theirs: number) => {
      hero.army = [{ creature: "falconer", count: mine }];
      beside.garrison = [{ creature: "falconer", count: theirs }];
      return regionCardModel(state, 0, beside.id).attackers[0].strength;
    };
    expect([strength(30, 20), strength(29, 20), strength(20, 29), strength(20, 30)]).toEqual(["weaker", "equal", "equal", "stronger"]);
  });

  it("does not offer an attack to a hero without an army", () => {
    const { state } = game();
    const { hero, beside } = front(state);
    state.lands!.phase = "campaign";
    hero.army = [];
    expect(regionCardModel(state, 0, beside.id).attackers[0].refusal).toBe("У героя нет войска");
  });

  it("says nothing of a region out of sight but its name", () => {
    const { state } = game();
    const id = regionMapModel(state, 0).regions.find((r) => r.owner === "unknown")!.id;
    expect(regionCardModel(state, 0, id)).toMatchObject({ known: false, owner: "unknown", facts: [], garrison: [], heroes: [], captives: null, openTown: false, movers: [], attackers: [] });
  });
});
