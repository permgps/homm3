// Victory and defeat (docs/mechanics/victory-loss.md#what-we-adopt): checked after every accepted command.
import type { GameState, Player } from "../core";
import { TOWNLESS_DAYS } from "../config";
import { captivesOfLeavingPlayer, type TownEvent } from "../town";
import type { SessionEvent } from "./events";

/**
 * Takes everything a player still holds out of the game: its heroes leave the map (and any town they stood in)
 * and go back to the hero pool as fresh heroes, so do its saved and absent ones, its captives are settled and its
 * tavern is emptied (captivesOfLeavingPlayer); its towns, mines and map dwellings become unowned. Changes nothing
 * the second time. docs/mechanics/victory-loss.md#what-we-adopt, docs/mechanics/captivity.md#edge-cases
 */
export function releaseHoldings(state: GameState, playerId: number): TownEvent[] {
  const leaving = state.heroes.filter((h) => h.owner === playerId);
  const ids = new Set(leaving.map((h) => h.id));
  state.heroes = state.heroes.filter((h) => !ids.has(h.id));
  const back = leaving.map((h) => h.defId).filter((defId) => !state.heroPool.some((e) => e.defId === defId));
  state.heroPool = [...state.heroPool, ...back.map((defId) => ({ defId }))];
  for (const obj of state.objects) {
    if (obj.kind === "town") {
      if (obj.visitingHeroId !== null && ids.has(obj.visitingHeroId)) obj.visitingHeroId = null;
      if (obj.garrisonHeroId !== null && ids.has(obj.garrisonHeroId)) obj.garrisonHeroId = null;
    }
    if ((obj.kind === "town" || obj.kind === "mine" || obj.kind === "dwelling") && obj.owner === playerId) obj.owner = null;
  }
  return captivesOfLeavingPlayer(state, playerId);
}

/** The player leaves the game: its holdings are released and it is marked eliminated. */
function defeat(state: GameState, player: Player): (SessionEvent | TownEvent)[] {
  const events = releaseHoldings(state, player.id);
  player.eliminated = true;
  player.daysWithoutTown = null;
  return [{ type: "playerDefeated", playerId: player.id }, ...events];
}

/**
 * The session's rules after a command (called only by dispatch): defeats, the start and end of a player's
 * countdown without a town, and the end of the game. Does nothing once the game is over or with fewer than
 * two players in the turn order. A hero away on a task counts as its player's, a captive as nobody's. Idempotent: a
 * second call on an unchanged state changes nothing.
 */
export function checkSession(state: GameState): (SessionEvent | TownEvent)[] {
  const { session } = state;
  if (session.phase !== "playing" || session.turnOrder.length < 2) return [];
  const events: (SessionEvent | TownEvent)[] = [];
  for (const player of state.players) {
    if (player.eliminated) continue;
    const heroes = state.heroes.some((h) => h.owner === player.id) || state.absences.some((a) => a.owner === player.id);
    const towns = state.objects.some((o) => o.kind === "town" && o.owner === player.id);
    if (!heroes && !towns) events.push(...defeat(state, player));
    else if (towns) {
      if (player.daysWithoutTown !== null) player.daysWithoutTown = null;
    } else if (player.daysWithoutTown === null) {
      player.daysWithoutTown = 0;
      events.push({ type: "townlessWarning", playerId: player.id, daysLeft: TOWNLESS_DAYS });
    } else if (player.daysWithoutTown >= TOWNLESS_DAYS) events.push(...defeat(state, player));
  }

  const seated = session.turnOrder.map((id) => state.players.find((p) => p.id === id)).filter((p): p is Player => p !== undefined);
  const alive = seated.filter((p) => !p.eliminated);
  const humans = seated.filter((p) => p.isHuman);
  let over = false;
  let winner: number | null = null;
  if (alive.length <= 1) {
    over = true;
    winner = alive[0]?.id ?? null;
  } else if (humans.length > 0 && humans.every((p) => p.eliminated)) over = true;
  if (over) {
    session.phase = "over";
    session.winner = winner;
    events.push({ type: "gameOver", winner });
  }
  return events;
}
