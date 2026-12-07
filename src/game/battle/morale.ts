// Morale and luck of a battle unit: the totals the battle rules roll against
// (docs/mechanics/morale-luck.md). Pure: reads the state, changes nothing.
import type { ArmySlot, BattleState, BattleUnit, GameState, Side } from "../core";
import { CREATURES, hasAbility } from "../content";
import { total, unitBonuses } from "../bonus";
import { LUCK_MAX, LUCK_MIN, MORALE_FACTION_MIX, MORALE_MAX, MORALE_MIN, MORALE_UNDEAD_IN_ARMY } from "../config";

/** One morale source of an army's make-up (not persisted). */
export interface ArmyMoraleSource {
  kind: "factionMix" | "undeadInArmy";
  value: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The hero leading a battle side, or null (stage 2: only side 0 has one, a neutral stack has none). */
function heroOfSide(b: BattleState, side: Side): number | null {
  return side === 0 && b.heroId >= 0 ? b.heroId : null;
}

/**
 * The morale sources of a hero's army make-up, with non-zero values: the
 * number of different factions (every neutral creature counts as one faction
 * of its own) and an undead creature among living ones. The reference applies
 * them to a hero's army only, so an army without a hero has none.
 * docs/mechanics/morale-luck.md#formula
 */
export function armyMorale(state: GameState, army: ArmySlot[], heroId: number | null): ArmyMoraleSource[] {
  if (heroId === null || !state.heroes.some((h) => h.id === heroId)) return [];
  const defs = army.filter((s) => s.count > 0 && CREATURES[s.creature]).map((s) => CREATURES[s.creature]);
  if (defs.length === 0) return [];
  const out: ArmyMoraleSource[] = [];
  const factions = new Set(defs.map((d) => d.faction)).size;
  const maxKey = Math.max(...Object.keys(MORALE_FACTION_MIX).map(Number));
  const mix = MORALE_FACTION_MIX[Math.min(factions, maxKey)] ?? 0;
  if (mix !== 0) out.push({ kind: "factionMix", value: mix });
  if (defs.some((d) => hasAbility(d, "undead"))) out.push({ kind: "undeadInArmy", value: MORALE_UNDEAD_IN_ARMY });
  return out;
}

/** The army of a battle side: its creature stacks with their starting counts. */
function sideArmy(b: BattleState, side: Side): ArmySlot[] {
  return b.units.filter((u) => u.side === side && u.machine === null).map((u) => ({ creature: u.creature, count: u.initialCount }));
}

/**
 * A unit's morale: its morale bonuses plus its army's make-up, clamped to
 * MORALE_MIN…MORALE_MAX, then raised to a morale floor if it has one. Undead,
 * fearless creatures and war machines have none (0). A non-living unit ignores
 * the undead-in-army penalty. Pure. docs/mechanics/morale-luck.md#formula
 */
export function moraleOf(state: GameState, b: BattleState, unit: BattleUnit): number {
  const def = CREATURES[unit.creature];
  if (unit.machine !== null || !def || hasAbility(def, "undead") || hasAbility(def, "fearless")) return 0;
  const bonuses = unitBonuses(state, b, unit.id);
  const living = !hasAbility(def, "nonLiving");
  const army = armyMorale(state, sideArmy(b, unit.side), heroOfSide(b, unit.side))
    .filter((s) => living || s.kind !== "undeadInArmy")
    .reduce((sum, s) => sum + s.value, 0);
  const morale = clamp(total(bonuses, "morale") + army, MORALE_MIN, MORALE_MAX);
  return bonuses.some((x) => x.type === "moraleMinimum") ? Math.max(morale, total(bonuses, "moraleMinimum")) : morale;
}

/**
 * A unit's luck: its luck bonuses clamped to LUCK_MIN…LUCK_MAX. Creatures
 * fighting without a hero have none (0), as in the reference edition. Pure.
 * docs/mechanics/morale-luck.md#formula
 */
export function luckOf(state: GameState, b: BattleState, unit: BattleUnit): number {
  if (heroOfSide(b, unit.side) === null) return 0;
  return clamp(total(unitBonuses(state, b, unit.id), "luck"), LUCK_MIN, LUCK_MAX);
}
