// What the card of a stack in a town offers besides the comparison: where recruits may come from and what the hero's
// Authority holds. The rules are the core's (advanceCheck, replenishCheck).
import { CREATURES, garrisonHero, costTimes, armyWeight, heroAuthority, replenishCheck, visitingHero, type ArmyRef, type ArmySlot, type GameState, type RecruitSource, type Resources, type TownObject } from "../../game";
import { t } from "../../i18n";

export interface RecruitChoice {
  key: string;
  label: string;
  source: RecruitSource;
  /** The whole price of so many recruits. */
  costOf: (count: number) => Partial<Resources>;
}

/** The town's stock and every base stack of the line in the town: of the garrison and of both heroes. */
export function recruitSources(state: GameState, town: TownObject | undefined, ref: ArmyRef, slot: number): RecruitChoice[] {
  const x = t.town.replenish;
  const army = stacksOf(state, ref);
  const def = CREATURES[army[slot]?.creature];
  const choice = (key: string, label: string, source: RecruitSource): RecruitChoice => {
    const check = replenishCheck(state, town?.id ?? -1, ref, slot, source);
    // The town's recruits cost their hiring price besides, in whatever resources it has.
    const hiring = (count: number) => (source === "stock" && def ? costTimes(CREATURES[def.line].cost, count) : {});
    return { key, label, source, costOf: (count) => ({ ...hiring(count), gold: check.cost(count) }) };
  };
  const choices = [choice("stock", x.stock(town && def ? (town.available[def.tier - 1] ?? 0) : 0), "stock")];
  if (!town || !def) return choices;
  const own = (army: readonly ArmySlot[], from: ArmyRef, name: string) =>
    army.forEach((s, i) => {
      if (s.creature === def.line) choices.push(choice(from.kind === "garrison" ? `garrison:${i}` : `${from.heroId}:${i}`, x.stack(name, s.count), { ref: from, slot: i }));
    });
  own(town.garrison, { kind: "garrison", townId: town.id }, t.town.rows.garrison);
  for (const hero of [visitingHero(state, town), garrisonHero(state, town)]) if (hero) own(hero.army, { kind: "hero", heroId: hero.id }, hero.name);
  return choices;
}

/** The town of a garrison, or the one a hero stands in as its visiting or garrison hero. */
export function townOfRef(state: GameState, ref: ArmyRef): TownObject | undefined {
  return state.objects.find((o): o is TownObject => o.kind === "town" && (ref.kind === "garrison" ? o.id === ref.townId : o.visitingHeroId === ref.heroId || o.garrisonHeroId === ref.heroId));
}

/** The stacks of an army reference; the garrison of a town is the rest of it while a hero leads it. */
export function stacksOf(state: GameState, ref: ArmyRef): ArmySlot[] {
  if (ref.kind === "hero") return state.heroes.find((h) => h.id === ref.heroId)?.army ?? [];
  const town = state.objects.find((o) => o.id === ref.townId);
  return town?.kind === "town" ? town.garrison : [];
}

/** How much of its Authority the army of the hero takes; null for a garrison, which has no limit. */
export function authorityOf(state: GameState, ref: ArmyRef): { weight: number; limit: number } | null {
  const hero = ref.kind === "hero" ? state.heroes.find((h) => h.id === ref.heroId) : undefined;
  return hero ? { weight: armyWeight(hero.army), limit: heroAuthority(hero.level) } : null;
}
