// The density of the map chosen for one game is the one the next begins with: «Новая карта», the screen of a new game and
// a loaded game. Through the real session controller and save store.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FACTIONS, newGame, newLandsGame, serializeGame, type GameSetup, type GameState, type MapDensity } from "../../game";

vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { MemoryBackend, indexedDbSaves } = await import("../saves");
const { sessionController } = await import("./sessionController");

const [first, second] = Object.keys(FACTIONS);
const players = [
  { color: "blue", faction: first, isHuman: true },
  { color: "red", faction: second, isHuman: false },
];
const setup = (density?: MapDensity): GameSetup => ({ size: "S", players, difficulty: 1, seed: 3, cheats: false, density });

let controller: InstanceType<typeof GameController>;
let backend: InstanceType<typeof MemoryBackend>;

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  controller = new GameController();
  backend = new MemoryBackend();
  sessionController["store"] = indexedDbSaves(backend, null);
});

async function load(state: GameState): Promise<void> {
  await backend.set("slot1", { text: serializeGame(state), meta: { version: state.version, day: state.day, size: "S", faction: first, savedAt: 0 } });
  await sessionController.loadSlot("slot1");
}

describe("the density of the next game", () => {
  it("is the one of the game before it, also after the menu, and can be named", () => {
    sessionController.startNewGame(setup("veryOften"));
    expect(controller.state.session.density).toBe("veryOften");
    controller.newGame(4, "S");
    expect(controller.state.session.density).toBe("veryOften");
    sessionController.returnToMenu();
    expect(sessionController.density).toBe("veryOften");
    controller.newGame(4, "S", "rare");
    expect(controller.state.session.density).toBe("rare");
    expect(sessionController.density).toBe("rare");
  });

  it("is the one of a loaded game; a save without one gives the default, a game of regions changes nothing", async () => {
    await load(newGame(setup("often")));
    expect(sessionController.density).toBe("often");
    await load(newLandsGame({ seed: 1, difficulty: 1, cheats: false, goal: "crownLands", players: [players[0], players[1]] }));
    expect(controller.state.lands).not.toBeNull();
    expect(sessionController.density).toBe("often");
    await load(newGame(setup()));
    expect(sessionController.density).toBe("normal");
  });
});
