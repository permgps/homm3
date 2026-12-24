// Victory and defeat (docs/mechanics/victory-loss.md#what-we-adopt): checked after every accepted command.
import type { BeatenHero, GameState, Player, SessionOutcome } from "../core";
import { TOWNLESS_DAYS } from "../config";
import { dropGoalParts, type AdventureEvent } from "../adventure";
import { captivesOfLeavingPlayer, type TownEvent } from "../town";
import { checkMajority, goalReached, settleHunts } from "./challenge";
import type { SessionEvent } from "./events";

/**
 * Takes everything a player still holds out of the game: its heroes leave the map (and any town they stood in)
 * and go back to the hero pool as fresh heroes, so do its saved and absent ones, its captives are settled and its
 * tavern is emptied (captivesOfLeavingPlayer); its towns, mines and map dwellings become unowned. The parts of the
 * challenge's combination that its heroes carried anywhere return to the map (dropGoalParts). Changes nothing the
 * second time. docs/mechanics/victory-loss.md#what-we-adopt, docs/mechanics/captivity.md#edge-cases
 */
export function releaseHoldings(state: GameState, playerId: number): (TownEvent | AdventureEvent)[] {
  const everywhere = [...state.heroes, ...state.absences.map((a) => a.hero), ...state.captives.map((c) => c.hero), ...state.heroPool.flatMap((e) => (e.saved ? [e.saved] : []))];
  const own = everywhere.filter((h) => h.owner === playerId);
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
  return [...captivesOfLeavingPlayer(state, playerId), ...dropGoalParts(state, own)];
}

/** What a check reports: the session's own events, and what became of a defeated player's captives and parts. */
export type SessionCheckEvent = SessionEvent | TownEvent | AdventureEvent;

/** The player leaves the game: its holdings are released and it is marked eliminated. */
function defeat(state: GameState, player: Player): SessionCheckEvent[] {
  const events = releaseHoldings(state, player.id);
  player.eliminated = true;
  player.daysWithoutTown = null;
  return [{ type: "playerDefeated", playerId: player.id }, ...events];
}

/** The player that holds every region of the regions mode, or null. */
function rulerOfAll(state: GameState): number | null {
  if (!state.lands) return null;
  const owners = new Set(state.objects.flatMap((o) => (o.kind === "town" ? [o.owner] : [])));
  return owners.size === 1 ? [...owners][0] : null;
}

/**
 * How the game has ended, or null while it goes on; the first that holds: the human is out of the game (won by the
 * one player left, if it is one), one player is left, one player holds every region of the regions mode, the human reached the goal of its challenge,
 * its time is over. docs/mechanics/challenges.md#formula, docs/mechanics/war-of-lands.md#what-we-adopt
 */
function outcomeOf(state: GameState, reached: boolean): SessionOutcome | null {
  const { turnOrder, challenge } = state.session;
  const seated = state.players.filter((p) => turnOrder.includes(p.id));
  const alive = seated.filter((p) => !p.eliminated);
  const human = seated.find((p) => p.isHuman);
  const last = alive.length === 1 ? alive[0].id : null;
  if (human?.eliminated || alive.length === 0) return { reason: "defeat", winner: last };
  if (last !== null) return { reason: "conquest", winner: last };
  const ruler = rulerOfAll(state);
  if (ruler !== null) return { reason: "conquest", winner: ruler };
  if (!human) return null;
  if (reached) return { reason: "challenge", winner: human.id };
  return challenge.dayLimit !== null && state.day >= challenge.dayLimit ? { reason: "timeLimit", winner: null } : null;
}

/**
 * The session's rules after a command (called only by dispatch): defeats, the start and end of a player's
 * countdown without a town, the human's challenge, and the end of the game. `beaten`: the heroes that lost a battle in
 * this command. Does nothing once the game is over or with fewer than two players in the turn order. A hero away on a
 * task counts as its player's, a captive as nobody's. Idempotent: a second call on an unchanged state changes nothing.
 */
export function checkSession(state: GameState, beaten: readonly BeatenHero[] = []): SessionCheckEvent[] {
  const { session } = state;
  if (session.phase !== "playing" || session.turnOrder.length < 2) return [];
  const events: SessionCheckEvent[] = [];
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

  checkMajority(state);
  const outcome = outcomeOf(state, goalReached(state, beaten));
  if (outcome === null) return [...events, ...settleHunts(state, beaten)];
  session.phase = "over";
  session.winner = outcome.winner;
  session.outcome = outcome;
  events.push({ type: "gameOver", winner: outcome.winner });
  return events;
}
