// The cards of the advancement window and their refusals as the player reads them, on the lines of the order, whose
// numbers are read from the tables (at stage I a creature of level 1 weighs 1 and one of level 6 weighs 17).
// Oracle: docs/mechanics/town-buildings.md#the-advancement-window and creature-growth-paths.md#formula.
import { describe, expect, it, vi } from "vitest";
import { CREATURES, DIRECTIONS, FACTIONS, createWorld, stackAbilities, stageForms, stagePrice, stepsOfSpeed, type ArmySlot, type BuildingId, type GameState, type Hero, type Tier, type TownObject } from "../../game";
import { t } from "../../i18n";
import { captivityWorld, placeHero, ORDER_HEROES } from "../testWorld";
import { abilityNames, advanceModel, replenishedWeight } from "./advanceModel";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));
const { controller } = await import("../controller");
const { useTown } = await import("./townController");

let state: GameState;
let town: TownObject;
let hero: Hero;

/** The creature of a level of the order at a stage, of a direction. */
const creature = (tier: Tier, stage = 0, direction = 0): string => (stage === 0 ? FACTIONS.order.creatures[tier].base : stageForms(FACTIONS.order.creatures[tier], stage)[direction]);
const built = (...ids: string[]) => ids as BuildingId[];
/** Gold for one creature of the level to advance into stage I. */
const price = (tier: Tier) => stagePrice(creature(tier), 1);

/** A town with the dwelling of the tier and its first upgrade, and a hero of the level at its gates. */
function scene(army: ArmySlot[], opts: { tier?: Tier; level?: number; gold?: number; built?: BuildingId[] } = {}): void {
  const tier = opts.tier ?? 1;
  const world = captivityWorld();
  state = world.state;
  town = world.towns[0];
  town.built = opts.built ?? built("villageHall", "fort", `dwelling${tier}`, `dwelling${tier}Upgrade1`);
  state.players[0].resources.gold = opts.gold ?? 1_000_000;
  hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y, level: opts.level, army });
  town.visitingHeroId = hero.id;
}
const ref = () => ({ kind: "hero" as const, heroId: hero.id });
const cards = () => advanceModel(state, ref(), 0)!.cards;
const ready = (count: number, tier: Tier = 1): ArmySlot => ({ creature: creature(tier), count, exp: 30 });

describe("the card of advancement", () => {
  it("puts the stack now beside a card per direction: numbers, speed and steps, the new trait in a phrase, price and weight", () => {
    scene([ready(10)]);
    const model = advanceModel(state, ref(), 0)!;
    expect(model.cards.map((c) => c.to)).toEqual([creature(1, 1, 0), creature(1, 1, 1)]);
    expect(model.cards.map((c) => c.direction)).toEqual(DIRECTIONS.map((d) => t.directions[d]));
    expect(model.authority).toEqual({ weight: 0, limit: 107 });
    for (const c of model.cards) {
      const def = CREATURES[c.to];
      const value = (key: string) => c.stats.find((s) => s.key === key);
      expect([value("speed")?.value, value("steps")?.value]).toEqual([String(def.speed), String(stepsOfSpeed(def.speed))]);
      const change = def.attack > CREATURES[creature(1)].attack ? "up" : def.attack < CREATURES[creature(1)].attack ? "down" : null;
      expect(value("attack")?.change ?? null).toBe(change);
      expect(c.traits).toEqual(def.trait.map((id) => ({ name: expect.any(String), text: (t.abilities as Record<string, { description: string }>)[id].description })));
      expect([c.count, c.partial, c.cost, c.weight, c.authorityAfter, c.button, c.reason, c.note]).toEqual([10, false, 10 * price(1), { now: 0, after: 10 }, 10, t.town.advance.go, null, null]);
    }
  });

  it("shows the road beyond the next stage for each direction", () => {
    scene([ready(10)]);
    expect(advanceModel(state, ref(), 0)!.further.map((r) => [r.direction, r.steps.map((s) => s.id)])).toEqual(DIRECTIONS.map((d, i) => [d, [creature(1, 2, i), creature(1, 3, i)]]));
  });

  it("advances N of M when Authority allows a part, with the price, weight and refusal of N", () => {
    // 17 a creature, Authority 107: six of ten.
    scene([ready(10, 6)], { tier: 6 });
    expect(cards()[0]).toMatchObject({ count: 6, partial: true, cost: 6 * price(6), weight: { now: 0, after: 102 }, authorityAfter: 102, button: t.town.advance.goPart(6, 10), note: t.town.advance.partOnly(6, 10), reason: null });
    // Gold for six and not for ten: the part is offered all the same; gold short of six is said of six.
    state.players[0].resources.gold = 6 * price(6) + 1;
    expect(cards()[0]).toMatchObject({ count: 6, reason: null });
    state.players[0].resources.gold = 6 * price(6) - 1;
    expect(cards()[0]).toMatchObject({ count: 6, cost: 6 * price(6), reason: t.town.rejection.gold });
  });

  it("is muted with no free slot for the part", () => {
    scene([ready(10, 6), ...Array.from({ length: 6 }, () => ({ creature: creature(2), count: 1 }))], { tier: 6 });
    expect(cards()[0]).toMatchObject({ partial: true, reason: t.town.advance.partNoRoom(6, 10), note: null });
  });

  it("gives every refusal in words: Authority, the building, gold, the level", () => {
    scene([ready(1, 6), { creature: creature(1, 1), count: 100 }], { tier: 6 });
    expect(cards()[0]).toMatchObject({ partial: false, reason: t.town.rejection.authority });
    scene([ready(10)], { built: built("villageHall", "fort", "dwelling1") });
    expect(cards()[0].reason).toBe(t.town.rejection.building);
    scene([ready(10)], { gold: 10 * price(1) - 1 });
    expect(cards()[0].reason).toBe(t.town.rejection.gold);
    scene([{ creature: creature(1), count: 10, exp: 29 }]);
    expect(cards()[0].reason).toBe(t.town.rejection.level);
    // A part is not offered where the building is missing: the button keeps its plain word.
    scene([ready(10, 6)], { tier: 6, built: built("villageHall", "fort", "dwelling6") });
    expect(cards()[0]).toMatchObject({ partial: false, button: t.town.advance.go, reason: t.town.rejection.building });
  });

  it("names the abilities a stack has from its path", () => {
    const later = creature(1, 2, 0);
    const path = [creature(1, 1, 1)];
    expect(abilityNames(later, path)).toHaveLength(stackAbilities(later, path).length);
    expect(abilityNames("siegeCrossbowman")).toContain("Пробивной удар 20 %");
  });

  it("says what the army weighs after a replenishment", () => {
    scene([{ creature: creature(1, 1), count: 10, exp: 80 }]);
    expect(replenishedWeight(state, ref(), 0, 4)).toBe(14);
    expect(replenishedWeight(state, { kind: "garrison", townId: town.id }, 0, 4)).toBeNull();
  });
});

describe("«Развить N из M» is two commands", () => {
  const mount = () => {
    controller.setWorld(createWorld(state));
    useTown.setState({ townId: town.id, error: null });
  };

  it("splits the part off and advances it", async () => {
    scene([ready(10, 6)], { tier: 6 });
    mount();
    expect(await controller.town.advanceStack(ref(), 0, 6, creature(6, 1))).toBe(true);
    expect(hero.army.map((s) => [s.creature, s.count])).toEqual([
      [creature(6), 4],
      [creature(6, 1), 6],
    ]);
  });

  it("splits nothing when the advancement would be refused", async () => {
    for (const [opts, words] of [
      [{ tier: 6 as Tier, gold: 6 * price(6) - 1 }, t.town.rejection.gold],
      [{ tier: 6 as Tier, built: built("villageHall", "fort", "dwelling6") }, t.town.rejection.building],
    ] as const) {
      scene([ready(10, 6)], opts);
      mount();
      expect(await controller.town.advanceStack(ref(), 0, 6, creature(6, 1))).toBe(false);
      expect(hero.army.map((s) => s.count)).toEqual([10]);
      expect(useTown.getState().error).toBe(words);
    }
  });
});
