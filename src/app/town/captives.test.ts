// The info card of a town names the heroes held in it with their levels, to every player alike, so that what the
// computer player counts when it chooses a town to capture is open to the human too (docs/mechanics/captivity.md).
import { describe, expect, it } from "vitest";
import { createWorld, generateGame, tileIndex, type Captive, type GameState, type Hero, type TownObject } from "../../game";
import { describeTile } from "../describe";

/** A generated game of a human (0) and two computer players on a map the human has explored. */
function game(): GameState {
  const state = generateGame({
    seed: 7,
    size: "S",
    players: [
      { color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" },
      { color: "red", faction: "forest", isHuman: false },
      { color: "green", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
  });
  state.players[0].explored.fill(1);
  return state;
}

function hold(state: GameState, hero: Hero, level: number, town: TownObject): void {
  state.heroes = state.heroes.filter((h) => h.id !== hero.id);
  const captive: Captive = { hero: { ...hero, level, army: [] }, holder: town.owner!, townId: town.id, capturedDay: 0, serviceDay: 14, escapeDay: 28, ransomAllowed: true, capturedBy: null };
  state.captives.push(captive);
}

describe("town card: captives", () => {
  it("names the heroes held in a town with their levels, the highest first, whoever's they are", () => {
    const state = game();
    const [human, second] = [0, 2].map((owner) => state.heroes.find((h) => h.owner === owner)!);
    const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 1)!;
    hold(state, second, 2, town);
    hold(state, human, 5, town);
    // Nobody stands at the gates: the card is the town's.
    state.heroes = [];
    const world = createWorld(state);
    expect(world.occ.objectAt[tileIndex(state.map, town.x, town.y)]).toBe(town.id);
    const card = describeTile(world, town.x, town.y, undefined, null).split("\n");
    expect(card[0]).toContain(town.name);
    expect(card.slice(1)).toEqual([`В плену: ${human.name} (уровень 5), ${second.name} (уровень 2)`]);
    // The status line under the pointer stays one line.
    expect(describeTile(world, town.x, town.y, null)).not.toContain("В плену");
  });

  it("says nothing of captives when a town holds nobody", () => {
    const state = game();
    const town = state.objects.find((o): o is TownObject => o.kind === "town" && o.owner === 1)!;
    state.heroes = [];
    expect(describeTile(createWorld(state), town.x, town.y, undefined, null)).not.toContain("В плену");
  });
});
