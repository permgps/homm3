// Turn order, victory, defeat and the days without a town, on the session's module functions.
// docs/mechanics/victory-loss.md
import { describe, expect, it } from "vitest";
import type { GameState, Player, TownObject } from "../core";
import { FACTIONS } from "../content";
import { addHero, addTown, flatWorld } from "../testing";
import { checkSession, eliminatePlayer, endTurn, SESSION_EVENT_TYPES, type SessionEvent } from ".";

const FACTION = Object.keys(FACTIONS)[0];

/**
 * A 24×24 world of `count` players in turn order 0…count−1: player 0 human, the rest computers; each player
 * holds one town and one hero.
 */
function seats(count: number): { state: GameState; towns: TownObject[] } {
  const state = flatWorld(24, 24);
  const first = state.players[0];
  first.isHuman = true;
  const colors = ["blue", "red", "green", "tan"] as const;
  state.players = Array.from({ length: count }, (_, id): Player => ({ ...structuredClone(first), id, color: colors[id], isHuman: id === 0 }));
  state.session.turnOrder = state.players.map((p) => p.id);
  const towns: TownObject[] = [];
  for (const p of state.players) {
    towns.push(addTown(state, FACTION, [...FACTIONS[FACTION].startingBuildings], { x: 2 + p.id * 5, y: 2, owner: p.id }));
    addHero(state, { x: 2 + p.id * 5, y: 10, owner: p.id });
  }
  return { state, towns };
}

/** Ends turns until the turn order wraps once (a new day starts); returns every event. */
function nextDay(state: GameState): SessionEvent[] {
  const day = state.day;
  const events: SessionEvent[] = [];
  for (let i = 0; i < 10 && state.day === day; i++) {
    const r = endTurn(state);
    expect(r.ok).toBe(true);
    if (r.ok) for (const e of r.events) if (e.type in SESSION_EVENT_TYPES) events.push(e as SessionEvent);
    for (const e of checkSession(state)) if (e.type in SESSION_EVENT_TYPES) events.push(e as SessionEvent);
  }
  expect(state.day).toBe(day + 1);
  return events;
}

const warnings = (events: SessionEvent[], playerId: number) =>
  events.flatMap((e) => (e.type === "townlessWarning" && e.playerId === playerId ? [e.daysLeft] : []));

describe("victory and defeat", () => {
  it("destroying the last rival's hero and town ends the game with the human as winner", () => {
    const { state, towns } = seats(2);
    state.heroes = state.heroes.filter((h) => h.owner !== 1);
    towns[1].owner = 0;
    const events = checkSession(state);
    expect(events).toEqual([
      { type: "playerDefeated", playerId: 1 },
      { type: "gameOver", winner: 0 },
    ]);
    expect(state.session.phase).toBe("over");
    expect(state.session.winner).toBe(0);
    expect(state.players[1].eliminated).toBe(true);
  });

  it("losing all heroes and towns ends the game with defeat while two computers remain", () => {
    const { state, towns } = seats(3);
    state.heroes = state.heroes.filter((h) => h.owner !== 0);
    towns[0].owner = 1;
    const events = checkSession(state);
    expect(events).toEqual([
      { type: "playerDefeated", playerId: 0 },
      { type: "gameOver", winner: null },
    ]);
    expect(state.session).toMatchObject({ phase: "over", winner: null });
  });

  it("a defeated player's heroes go back to the pool and its mines and dwellings become unowned", () => {
    const { state, towns } = seats(3);
    const mine = { id: state.nextId++, kind: "mine" as const, x: 20, y: 20, resource: "ore" as const, owner: 2 };
    state.objects.push(mine);
    towns[2].owner = 1;
    const hero = state.heroes.find((h) => h.owner === 2)!;
    state.players[2].daysWithoutTown = 7;
    expect(checkSession(state)).toEqual([{ type: "playerDefeated", playerId: 2 }]);
    expect(state.heroes.some((h) => h.owner === 2)).toBe(false);
    expect(state.heroPool.some((e) => e.defId === hero.defId && e.saved === undefined)).toBe(true);
    expect(mine.owner).toBeNull();
    expect(state.session.phase).toBe("playing");
  });

  it("the townless countdown warns with 7 days at the loss, 6…1 at the next six day starts, and defeats at the seventh", () => {
    const { state, towns } = seats(2);
    towns[0].owner = 1;
    const lossDay = state.day;
    expect(checkSession(state)).toEqual([{ type: "townlessWarning", playerId: 0, daysLeft: 7 }]);
    expect(state.players[0].daysWithoutTown).toBe(0);
    const seen: number[] = [];
    for (let d = 1; d <= 6; d++) {
      const events = nextDay(state);
      seen.push(...warnings(events, 0));
      expect(state.players[0].daysWithoutTown).toBe(d);
      expect(events.some((e) => e.type === "playerDefeated")).toBe(false);
    }
    expect(seen).toEqual([6, 5, 4, 3, 2, 1]);
    const last = nextDay(state);
    expect(warnings(last, 0)).toEqual([]);
    expect(last).toContainEqual({ type: "playerDefeated", playerId: 0 });
    expect(last).toContainEqual({ type: "gameOver", winner: 1 });
    expect(state.day).toBe(lossDay + 7);
    expect(state.players[0].eliminated).toBe(true);
  });

  it("recapturing a town resets the countdown to null without an event", () => {
    const { state, towns } = seats(2);
    towns[0].owner = 1;
    checkSession(state);
    nextDay(state);
    nextDay(state);
    expect(state.players[0].daysWithoutTown).toBe(2);
    towns[0].owner = 0;
    expect(checkSession(state)).toEqual([]);
    expect(state.players[0].daysWithoutTown).toBeNull();
    expect(warnings(nextDay(state), 0)).toEqual([]);
  });

  it("a player that starts with heroes and no town is counted too", () => {
    const { state, towns } = seats(2);
    towns[1].owner = null;
    expect(checkSession(state)).toEqual([{ type: "townlessWarning", playerId: 1, daysLeft: 7 }]);
  });

  it("endTurn passes the turn in order, skips eliminated players and starts the day once per wrap", () => {
    const { state } = seats(3);
    state.players[1].eliminated = true;
    const day = state.day;
    const first = endTurn(state);
    expect(first).toEqual({ ok: true, events: [{ type: "playerTurnStarted", playerId: 2, day }] });
    expect(state.currentPlayer).toBe(2);
    const second = endTurn(state);
    expect(state.currentPlayer).toBe(0);
    expect(state.day).toBe(day + 1);
    expect(second.ok && second.events.filter((e) => e.type === "newDay")).toEqual([{ type: "newDay", day: day + 1 }]);
    expect(second.ok && second.events[second.events.length - 1]).toEqual({ type: "playerTurnStarted", playerId: 0, day: day + 1 });
  });

  it("checkSession sets the phase and the winner and emits gameOver exactly once", () => {
    const { state, towns } = seats(2);
    state.heroes = state.heroes.filter((h) => h.owner !== 1);
    towns[1].owner = null;
    expect(checkSession(state).filter((e) => e.type === "gameOver")).toEqual([{ type: "gameOver", winner: 0 }]);
    const after = JSON.stringify(state);
    expect(checkSession(state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(after);
  });

  it("an unchanged state gives no event on a second check", () => {
    const { state, towns } = seats(3);
    towns[2].owner = 0;
    expect(checkSession(state)).toEqual([{ type: "townlessWarning", playerId: 2, daysLeft: 7 }]);
    const after = JSON.stringify(state);
    expect(checkSession(state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(after);
  });

  it("a one-player state is never ended", () => {
    const state = flatWorld(8, 8);
    const before = JSON.stringify(state);
    expect(checkSession(state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
    expect(state.session.phase).toBe("playing");
  });

  it("eliminatePlayer refuses an unknown or an eliminated player with the state unchanged", () => {
    const { state } = seats(3);
    state.players[2].eliminated = true;
    const before = JSON.stringify(state);
    expect(eliminatePlayer(state, 99)).toEqual({ ok: false, reason: "invalid" });
    expect(eliminatePlayer(state, 2)).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("eliminatePlayer takes the player's heroes and towns; the next check defeats it", () => {
    const { state, towns } = seats(3);
    expect(eliminatePlayer(state, 1)).toEqual({ ok: true, events: [] });
    expect(state.heroes.some((h) => h.owner === 1)).toBe(false);
    expect(towns[1].owner).toBeNull();
    expect(checkSession(state)).toEqual([{ type: "playerDefeated", playerId: 1 }]);
    expect(state.players[1].eliminated).toBe(true);
  });
});
