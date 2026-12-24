// The banner on the battle screen: which stacks may get it now and where its radius is outlined. The rule is the core's
// (isLegal, bannerHexes); docs/mechanics/battle-banner.md.
import { BANNER_ATTACK, BANNER_DEFENSE, bannerHexes, isLegal, occupiedHexes, unitAt, type BattleState, type BattleUnit, type GameState, type Hex, type Side } from "../../game";
import { t } from "../../i18n";

/** The stacks the acting side may hand its banner to now; none once the time for it is over. */
export function bannerTargets(state: GameState, b: BattleState): BattleUnit[] {
  return b.winner === null ? b.units.filter((u) => isLegal(state, b, { type: "passBanner", unitId: u.id })) : [];
}

/** The outlined hexes of the player's banner: while a stack of theirs is to act, is picked or is aimed at. */
export function bannerOutline(b: BattleState, side: Side, selected: boolean, aimed: BattleUnit | undefined): Hex[] {
  return selected || aimed?.side === side ? bannerHexes(b, side) : [];
}

/**
 * The status line for the hex aimed at: what it says, and after it what the zone gives when the outline is shown and the
 * hex has an own stack inside it, or is an empty hex inside it. A war machine gets no bonus of the banner.
 */
export function withZone(status: string, b: BattleState, side: Side, outline: Hex[], hex: Hex): string {
  const inside = (h: Hex) => outline.some((o) => o.x === h.x && o.y === h.y);
  const unit = unitAt(b, hex.x, hex.y);
  const gets = unit ? unit.side === side && unit.machine === null && occupiedHexes(unit).some(inside) : inside(hex);
  if (!gets) return status;
  const zone = t.battle.banner.zone(BANNER_ATTACK, BANNER_DEFENSE);
  return status ? `${status} · ${zone}` : zone;
}
