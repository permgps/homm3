// Upgrades with several variants: one upgraded dwelling opens them all, hiring and upgrading name the variant, and a
// variant never becomes another. brief: docs/mechanics/upgrade-variants.md#tests
import { describe, expect, it } from "vitest";
import { specialtyBonuses, total, unitBonuses } from "../bonus";
import { CREATURES, FACTIONS, HEROES, stageForms } from "../content";
import type { ArmySlot, GameState, Hero, Resources, Tier, TownObject } from "../core";
import { battleOf, captivityWorld, placeHero } from "../testing";
import { hireableForms, recruit, upgradeCheck, upgradeStack } from ".";

/** Every tier whose upgrade has several variants: faction, tier, basic creature, variants. */
const BRANCHES = Object.entries(FACTIONS).flatMap(([faction, def]) =>
  ([1, 2, 3, 4, 5, 6, 7] as Tier[]).flatMap((tier) => {
    const { base } = def.creatures[tier];
    const upgraded = stageForms(def.creatures[tier], 1);
    return upgraded.length > 1 ? [{ faction, tier, base, upgraded }] : [];
  }),
);
type Branch = (typeof BRANCHES)[number];

/** The town of player 0, of the branch's faction, with the tier's dwelling and (by default) its upgrade, stock 20, and a hero at the gates. */
function atGates({ faction, tier }: Branch, army: ArmySlot[], upgradedDwelling = true): { state: GameState; town: TownObject; hero: Hero } {
  const { state, towns } = captivityWorld();
  const [town] = towns;
  town.faction = faction;
  town.built.push(`dwelling${tier}`, ...(upgradedDwelling ? [`dwelling${tier}Upgrade1`] : []));
  town.available = [0, 0, 0, 0, 0, 0, 0];
  town.available[tier - 1] = 20;
  const hero = placeHero(state, { defId: Object.keys(HEROES)[0], owner: 0, x: town.x, y: town.y, army });
  town.visitingHeroId = hero.id;
  return { state, town, hero };
}
const hire = (state: GameState, town: TownObject, creature: string, count: number) => recruit(state, { type: "recruit", townId: town.id, creature, count, to: "garrison" });
const upgrade = (state: GameState, town: TownObject, hero: Hero, count: number, to: string) =>
  upgradeStack(state, { type: "upgradeStack", townId: town.id, ref: { kind: "hero", heroId: hero.id }, slot: 0, count, to });

/** An act that must be refused by the rule and change nothing. */
function refused(state: GameState, act: () => unknown): void {
  const before = JSON.stringify(state);
  expect(act()).toEqual({ ok: false, reason: "rule" });
  expect(JSON.stringify(state)).toBe(before);
}

describe("upgrades with several variants", () => {
  it("four tiers have two variants", () => {
    expect(BRANCHES.map((b) => [b.faction, b.tier, b.base, ...b.upgraded])).toEqual([
      ["order", 4, "crossbowman", "siegeCrossbowman", "heavyCrossbowman"],
      ["order", 6, "templar", "paladin", "oathkeeper"],
      ["forest", 4, "brownBear", "rogueBear", "stoneBear"],
      ["forest", 5, "druid", "thornDruid", "archdruid"],
    ]);
  });

  describe.each(BRANCHES)("$faction, tier $tier", (branch) => {
    const { base, upgraded } = branch;

    it("each variant is hired from the one upgraded dwelling", () => {
      for (const id of upgraded) {
        const { state, town } = atGates(branch, []);
        const gold = state.players[0].resources.gold;
        expect(hireableForms(town, branch.tier)).toEqual([base, ...upgraded]);
        expect(hire(state, town, id, 3)).toMatchObject({ ok: true, events: [{ type: "creaturesRecruited", creature: id, count: 3 }] });
        expect(town.garrison).toEqual([{ creature: id, count: 3, exp: 30 }]);
        expect(gold - state.players[0].resources.gold).toBe(3 * CREATURES[id].cost.gold!);
      }
    });

    it("each variant is what a basic stack is upgraded into, for its own difference in price", () => {
      for (const id of upgraded) {
        const { state, town, hero } = atGates(branch, [{ creature: base, count: 4, exp: 80 }]);
        const gold = state.players[0].resources.gold;
        expect(upgrade(state, town, hero, 4, id)).toMatchObject({ ok: true, events: [{ type: "stackUpgraded", from: base, to: id, count: 4 }] });
        expect(hero.army).toEqual([{ creature: id, count: 4, exp: 30 }]);
        expect(gold - state.players[0].resources.gold).toBe(4 * (CREATURES[id].cost.gold! - CREATURES[base].cost.gold!));
      }
    });

    it("the offer lists every variant with its own price and its own refusal", () => {
      const { state, hero } = atGates(branch, [{ creature: base, count: 4 }]);
      const ref = { kind: "hero" as const, heroId: hero.id };
      const diff = (id: string, r: keyof Resources) => 4 * ((CREATURES[id].cost[r] ?? 0) - (CREATURES[base].cost[r] ?? 0));
      const offer = upgradeCheck(state, ref, 0);
      expect(offer.map((o) => [o.to, o.cost.gold, o.refusal])).toEqual(upgraded.map((id) => [id, diff(id, "gold"), null]));
      // Gold for the cheaper of the two alone.
      const prices = offer.map((o) => o.cost.gold);
      state.players[0].resources.gold = Math.min(...prices);
      expect(upgradeCheck(state, ref, 0).map((o) => o.refusal)).toEqual(prices.map((p) => (p === Math.min(...prices) ? null : "resources")));
    });

    it("a variant is refused as a target for another", () => {
      for (const from of upgraded) {
        const { state, town, hero } = atGates(branch, [{ creature: from, count: 4 }]);
        expect(upgradeCheck(state, { kind: "hero", heroId: hero.id }, 0)).toEqual([]);
        for (const to of [...upgraded, base]) refused(state, () => upgrade(state, town, hero, 4, to));
      }
    });

    it("the tier has one stock for its basic creature and every variant", () => {
      const { state, town } = atGates(branch, []);
      const all = [base, ...upgraded];
      for (const [i, id] of all.entries()) {
        expect(hire(state, town, id, 6).ok).toBe(true);
        expect(town.available[branch.tier - 1]).toBe(20 - 6 * (i + 1));
      }
      for (const id of all) refused(state, () => hire(state, town, id, 3));
      expect(town.garrison).toEqual(all.map((creature) => ({ creature, count: 6, ...(creature !== base && { exp: 30 }) })));
    });

    it("without the upgraded dwelling no variant is hired or upgraded into", () => {
      const { state, town, hero } = atGates(branch, [{ creature: base, count: 4 }], false);
      expect(hireableForms(town, branch.tier)).toEqual([base]);
      expect(upgradeCheck(state, { kind: "hero", heroId: hero.id }, 0).map((o) => [o.to, o.refusal])).toEqual(upgraded.map((id) => [id, "rule"]));
      for (const id of upgraded) {
        refused(state, () => hire(state, town, id, 1));
        refused(state, () => upgrade(state, town, hero, 4, id));
      }
    });

    it("a creature of another tier or faction is no target", () => {
      const { state, town, hero } = atGates(branch, [{ creature: base, count: 4 }]);
      const foreign = BRANCHES.find((b) => b !== branch)!.upgraded[1];
      refused(state, () => upgrade(state, town, hero, 4, foreign));
      const other = BRANCHES.find((b) => b.faction !== branch.faction)!;
      refused(state, () => hire(state, town, other.upgraded[1], 1));
    });
  });

  it("the specialist strengthens the basic creature and all its variants alike", () => {
    const specialists = Object.entries(HEROES).flatMap(([defId, def]) => {
      const branch = def.specialty.kind === "creature" ? BRANCHES.find((b) => b.base === (def.specialty as { creature: string }).creature) : undefined;
      return branch ? [{ defId, branch }] : [];
    });
    expect(specialists.map((s) => s.branch.base)).toEqual(["templar", "crossbowman"]);
    for (const { defId, branch } of specialists) {
      const { state } = captivityWorld();
      const hero = placeHero(state, { defId, owner: 0, x: 10, y: 10, level: 12 });
      const forms = [branch.base, ...branch.upgraded];
      const named = new Set(specialtyBonuses(state, hero).flatMap((b) => b.limiter?.creature ?? []));
      expect([...named].sort()).toEqual([...forms].sort());
      const b = battleOf(forms.map((creature, y) => ({ side: 0 as const, creature, count: 1, x: 1, y: 2 * y })));
      const speeds = () => b.units.map((u) => total(unitBonuses(state, b, u.id), "speed"));
      const attacks = () => b.units.map((u) => total(unitBonuses(state, b, u.id), "attack"));
      const plain = { speed: speeds(), attack: attacks() };
      b.sides[0].heroId = hero.id;
      expect(speeds().map((v, i) => v - plain.speed[i])).toEqual(forms.map(() => 1));
      const primary = hero.primary.attack;
      const steps = Math.floor(12 / branch.tier);
      expect(attacks().map((v, i) => v - plain.attack[i] - primary)).toEqual(forms.map((id) => Math.ceil((CREATURES[id].attack * 5 * steps) / 100)));
    }
  });
});
