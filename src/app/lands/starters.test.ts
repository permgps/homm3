// The heroes of the next game of regions: a chosen one stays, a drawn one is drawn anew, and no record of a save, however
// odd, gives a hero to two seats or stops the game. The draw is the core's own (newLandsGame), over many seeds.
import { describe, expect, it, vi } from "vitest";
import { HEROES, createWorld, type LandsSetup } from "../../game";
import { captivityWorld } from "../testWorld";
import { RANDOM, chosenHeroes, resolvePlayers, type Row } from "../session/newGameRows";
import { starterSeats } from "./starters";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { useUI } = await import("../store");
const { sessionController } = await import("../session/sessionController");

const HOLT = "orderMarshalHolt";
const CRANE = "orderChaplainCrane";
const THORN = "forestHunterThorn";
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

/** The start of «Начать»: both seats have a hero already drawn or chosen; `chosen` says which. */
const setup = (first: string, second: string, factions: [string, string] = ["order", "forest"]): LandsSetup => ({
  players: [{ color: "blue", faction: factions[0], isHuman: true, heroDefId: first }, { color: "red", faction: factions[1], isHuman: false, heroDefId: second }],
  difficulty: 1,
  goal: "lastRuler",
  seed: 3,
  cheats: true,
});

function begin(): InstanceType<typeof GameController> {
  const controller = new GameController();
  controller.setWorld(createWorld(captivityWorld().state));
  (sessionController as unknown as { store: unknown }).store = indexedDbSaves(new MemoryBackend(), null);
  return controller;
}

/** The heroes of both seats over the next games with each seed. */
function next(controller: InstanceType<typeof GameController>): [Set<string>, Set<string>] {
  const drawn: [Set<string>, Set<string>] = [new Set(), new Set()];
  for (const seed of SEEDS) {
    sessionController.rematch(seed);
    const heroes = controller.state.heroes;
    expect(new Set(heroes.map((h) => h.defId)).size).toBe(2);
    for (const h of heroes) {
      expect(HEROES[h.defId].faction).toBe(controller.state.players[h.owner].faction);
      drawn[h.owner as 0 | 1].add(h.defId);
    }
  }
  return drawn;
}

describe("the heroes of the next game", () => {
  it("«случайный герой» is drawn anew for every game and a chosen one is kept", () => {
    const controller = begin();
    sessionController.startLandsGame(setup(HOLT, THORN), [HOLT, null]);
    const [mine, foes] = next(controller);
    expect([...mine]).toEqual([HOLT]);
    expect(foes.size).toBeGreaterThan(1);
  });

  it("the new-game screen gives every seat a hero and tells a chosen one from a drawn one", () => {
    const rows: Row[] = [{ color: "blue", faction: "order", hero: HOLT }, { color: "red", faction: "forest", hero: RANDOM }];
    const players = resolvePlayers(rows);
    expect(players[0].heroDefId).toBe(HOLT);
    expect(HEROES[players[1].heroDefId!].faction).toBe("forest");
    expect(chosenHeroes(rows)).toEqual([HOLT, null]);
  });

  it("it stays so after a save and a load", async () => {
    const controller = begin();
    sessionController.startLandsGame(setup(HOLT, THORN), [null, THORN]);
    useUI.setState({ screen: "game", aiTurn: null, battle: null });
    await sessionController.saveSlot("slot1");
    sessionController.startLandsGame(setup(CRANE, "forestSeerMoss"));
    await sessionController.loadSlot("slot1");
    const [mine, foes] = next(controller);
    expect(mine.size).toBeGreaterThan(1);
    expect([...foes]).toEqual([THORN]);
  });

  it("a record with one hero in both seats keeps it in the first and draws the second", () => {
    const controller = begin();
    sessionController.startLandsGame(setup(HOLT, CRANE, ["order", "order"]), [HOLT, HOLT]);
    const [mine, foes] = next(controller);
    expect([...mine]).toEqual([HOLT]);
    expect(foes.has(HOLT)).toBe(false);
    expect(foes.size).toBeGreaterThan(1);
  });

  it("any other odd record falls back to a drawn hero and never throws", () => {
    const odd: unknown[] = [null, undefined, "orderMarshalHolt", 7, {}, [], [HOLT.toUpperCase(), 5], [{ id: HOLT }, [THORN]], ["constructor", "__proto__"], [THORN, HOLT], [null, null, HOLT]];
    for (const record of odd) {
      expect(starterSeats(record, ["order", "forest"]), JSON.stringify(record)).toEqual([null, null]);
      const controller = begin();
      sessionController.startLandsGame(setup(HOLT, THORN), record as never);
      expect(() => sessionController.rematch(5), JSON.stringify(record)).not.toThrow();
      expect(controller.state.heroes).toHaveLength(2);
    }
  });
});
