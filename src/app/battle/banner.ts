// The banner on the battle screen: which stacks may get it now and where its radius is outlined. The rule is the core's
// (isLegal, bannerHexes); docs/mechanics/battle-banner.md.
import { bannerHexes, isLegal, type BattleState, type BattleUnit, type GameState, type Hex, type Side } from "../../game";

/** The stacks the acting side may hand its banner to now; none once the time for it is over. */
export function bannerTargets(state: GameState, b: BattleState): BattleUnit[] {
  return b.winner === null ? b.units.filter((u) => isLegal(state, b, { type: "passBanner", unitId: u.id })) : [];
}

/** The outlined hexes of the player's banner: while a stack of theirs is to act, is picked or is aimed at. */
export function bannerOutline(b: BattleState, side: Side, selected: boolean, aimed: BattleUnit | undefined): Hex[] {
  return selected || aimed?.side === side ? bannerHexes(b, side) : [];
}
