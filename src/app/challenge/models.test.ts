// What the shell says about the human's challenge: the goal panel, the warnings before the limit and the summary of
// every end of a game, with the best result kept on the device.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HERO_DEF_NAMES, deserializeGame, serializeGame, type GameState, type SessionOutcome } from "../../game";
import { readRecord } from "../records";
import { FOREST_HEROES, captivityWorld } from "../testWorld";
import { deadlineWarning, goalModel, settleResult, summaryModel } from "./models";

let state: GameState;
let held: Map<string, string>;

beforeEach(() => {
  ({ state } = captivityWorld());
  held = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => void held.set(k, v) });
});

function play(id: string, dayLimit: number | null = null): void {
  const hunts = id === "huntRuler" ? [{ playerId: 1, heroDefId: FOREST_HEROES[0], daysOff: 0 }] : [];
  state.session.challenge = { id, dayLimit, daysHeld: 0, hunts };
}

function end(reason: SessionOutcome["reason"], winner: number | null): void {
  Object.assign(state.session, { phase: "over", winner, outcome: { reason, winner } });
  if (reason === "conquest" && winner === 0) for (const p of state.players) if (!p.isHuman) p.eliminated = true;
}

describe("the goal panel", () => {
  it("names the goal, its rule, the progress and that there is no limit", () => {
    play("lastRuler");
    expect(goalModel(state)).toMatchObject({ name: "Последний правитель", lines: ["Соперников выбыло: 0 из 2"], days: "Срок не ограничен" });
    expect(goalModel(state)!.rule).toContain("Победите всех соперников");
  });

  it("tells the days left, and the last of them", () => {
    play("treasury", 56);
    state.players[0].resources.gold = 1200;
    expect(goalModel(state)).toMatchObject({ lines: ["Золото: 1\u00a0200 из 50\u00a0000"], days: "До конца срока: 56 дней" });
    state.day = 55;
    expect(goalModel(state)!.days).toBe("Последний день срока");
  });

  it("holding: the days in a row and the towns", () => {
    play("crownLands");
    expect(goalModel(state)!.lines).toEqual(["Дней подряд с большинством: 0 из 7", "Ваших городов: 1, нужно 3"]);
  });

  it("the parts of the combination", () => {
    play("collector");
    expect(goalModel(state)!.lines).toEqual(["Частей на одном герое: 0 из 3"]);
  });

  it("the hunt names each hunted hero with its player, and says when there is none", () => {
    play("huntRuler");
    expect(goalModel(state)!.lines).toEqual([`Охота на: ${HERO_DEF_NAMES[FOREST_HEROES[0]]} (красные)`]);
    // The panels draw this one with the portrait of the hero; no place anywhere.
    expect(goalModel(state)!.hunted).toEqual([{ defId: FOREST_HEROES[0], text: `${HERO_DEF_NAMES[FOREST_HEROES[0]]} (красные)` }]);
    state.session.challenge.hunts = [];
    expect(goalModel(state)!.lines).toEqual(["Пока охотиться не на кого"]);
    expect(goalModel(state)!.hunted).toEqual([]);
  });
});

describe("the warnings before the limit", () => {
  it("come with 14, 7 and 1 day left and no other", () => {
    play("treasury", 56);
    const warned: number[] = [];
    for (state.day = 0; state.day < 56; state.day++) if (deadlineWarning(state)) warned.push(56 - state.day);
    expect(warned).toEqual([14, 7, 1]);
    state.day = 49;
    expect(deadlineWarning(state)).toMatchObject({ title: "Срок на исходе" });
    expect(deadlineWarning(state)!.text).toContain("До конца срока: 7 дней");
    expect(deadlineWarning(state)!.text).toContain("Казна");
  });

  it("do not come without a limit or after the end", () => {
    play("treasury");
    state.day = 49;
    expect(deadlineWarning(state)).toBeNull();
    play("treasury", 56);
    end("defeat", 1);
    expect(deadlineWarning(state)).toBeNull();
  });
});

describe("the summary", () => {
  it("has a text of its own for every end", () => {
    play("treasury", 56);
    const told = (reason: SessionOutcome["reason"], winner: number | null) => {
      end(reason, winner);
      return summaryModel(state).text;
    };
    expect(told("challenge", 0)).toBe("Цель достигнута: «Казна».");
    expect(told("timeLimit", null)).toBe("Срок вышел, а цель «Казна» так и не достигнута.");
    expect(told("defeat", 1)).toContain("Ваше королевство пало");
    expect(told("conquest", 0)).toContain("Соперников больше не осталось");
  });

  it("of a win: goal, score, medal, no previous best, and the result is kept", () => {
    play("lastRuler", 84);
    state.day = 29;
    end("conquest", 0);
    settleResult(state);
    // (200 - 40 / 6 + 25) on normal = 218
    expect(summaryModel(state)).toMatchObject({
      won: true,
      title: "Победа",
      goal: "Последний правитель · срок 84 дня",
      score: "218",
      medal: "silver",
      medalText: "Серебряная",
      best: "ещё не было",
      newRecord: true,
    });
    expect(readRecord("ordinary", "lastRuler", "S")).toEqual({ score: 218, medal: "silver", days: 30, difficulty: 1 });
  });

  it("shows the previous best and keeps it when the new score is lower", () => {
    play("lastRuler");
    end("conquest", 0);
    state.day = 29;
    settleResult(state);
    state.day = 119;
    settleResult(state);
    expect(summaryModel(state)).toMatchObject({ best: "218 · Серебряная · 30 дней · нормальная сложность", newRecord: false });
    expect(readRecord("ordinary", "lastRuler", "S")!.score).toBe(218);
  });

  it("of a defeat: no score, no medal, nothing kept", () => {
    play("treasury", 56);
    end("timeLimit", null);
    settleResult(state);
    expect(summaryModel(state)).toMatchObject({ won: false, title: "Поражение", goal: "Казна · срок 56 дней", score: "нет: партия проиграна", medal: null, medalText: null, best: "ещё не было", newRecord: false });
    expect(held.size).toBe(0);
  });

  it("tells the days played: the limit for a defeat by time, the day in play for every other end", () => {
    play("treasury", 56);
    state.day = 56;
    end("timeLimit", null);
    expect(summaryModel(state).length).toBe("Партия длилась 56 дней");
    // A finished game that is loaded says the same.
    expect(summaryModel(deserializeGame(serializeGame(state))).length).toBe("Партия длилась 56 дней");
    state.day = 35;
    end("challenge", 0);
    expect(summaryModel(state).length).toBe("Партия длилась 36 дней");
    end("defeat", 1);
    expect(summaryModel(state).length).toBe("Партия длилась 36 дней");
  });
});
