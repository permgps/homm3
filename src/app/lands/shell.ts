// What the shell does differently in the regions mode outside the screen of the regions: the order of an attack, the
// income of a turn and the words for what the phase of the turn refuses.
import {
  RESOURCE_IDS,
  kingdomIncome,
  landsRefusal,
  regionMines,
  regionView,
  townIncome,
  turnDays,
  weeklyIncome,
  type BattleTactic,
  type BattleTarget,
  type Command,
  type GameState,
  type KingdomIncome,
  type Resources,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";

/** The command of an attack: in the regions mode the target is the region's town. A battle fought at once carries the player's tactic. */
export function battleOrder(state: GameState, heroId: number, target: BattleTarget, quick: boolean, tactic?: BattleTactic): Command {
  const played = quick && tactic ? { tactic } : {};
  if (state.lands) return { type: "attackRegion", heroId, regionId: target.id, quick, ...played };
  return quick ? { type: "quickBattle", heroId, target, ...played } : { type: "startBattle", heroId, target };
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

/** What a town gives as its screen tells it: of a day; in the regions mode of a turn, the very figure of the region's card. */
export function shownTownIncome(state: GameState, town: TownObject): Resources {
  const region = state.lands && town.owner !== null ? regionView(state, town.owner, town.id).known : null;
  return region?.income ?? townIncome(state, town.id);
}

/**
 * Why the phase of the turn refuses this kind of command, in words, or null when it does not (in an ordinary game never).
 * Shown beside a disabled button, before a press. Whether it refuses is the core's answer.
 */
export function phaseReason(state: GameState, type: Command["type"]): string | null {
  return landsRefusal(state, type) === "wrongPhase" ? t.lands.reasons.gatheringOnly : null;
}
