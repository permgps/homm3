// What the shell does differently in the regions mode outside the screen of the regions: the order of an attack and the
// income of a turn.
import {
  RESOURCE_IDS,
  kingdomIncome,
  regionMines,
  turnDays,
  weeklyIncome,
  type BattleTarget,
  type Command,
  type GameState,
  type KingdomIncome,
  type Resources,
} from "../../game";

/** The command of an attack: in the regions mode the target is the region's town. */
export function battleOrder(state: GameState, heroId: number, target: BattleTarget, quick: boolean): Command {
  if (state.lands) return { type: "attackRegion", heroId, regionId: target.id, quick };
  return { type: quick ? "quickBattle" : "startBattle", heroId, target };
}

/**
 * The income by its sources as the player is paid it: of a day in an ordinary game; in the regions mode of a turn, as
 * startNewDay pays a turn's days (the daily sources for each, the creatures' weekly share and the regions' mines once).
 */
export function turnKingdomIncome(state: GameState, playerId: number): KingdomIncome {
  const daily = kingdomIncome(state, playerId);
  if (!state.lands) return daily;
  const days = turnDays(state);
  const weekly = weeklyIncome(state, playerId);
  const mines = regionMines(state, playerId);
  const out = structuredClone(daily);
  for (const r of RESOURCE_IDS) {
    out.towns[r] = daily.towns[r] * days;
    out.silos[r] = daily.silos[r] * days;
    out.specialties[r] = daily.specialties[r] * days + weekly[r];
    out.mines[r] = mines[r];
    out.total[r] = out.towns[r] + out.silos[r] + out.specialties[r] + out.mines[r];
  }
  return out;
}

export const turnIncome = (state: GameState, playerId: number): Resources => turnKingdomIncome(state, playerId).total;
