// A player leaves the game: the parts its heroes held anywhere lie on the map again. docs/mechanics/challenges.md
import { beforeEach, describe, expect, it } from "vitest";
import type { ArtifactObject, GameState, TownObject } from "../core";
import { FOREST_HEROES, captivityWorld, holdHero, placeHero, sendAway } from "../testing";
import { checkSession, eliminatePlayer } from ".";

const [ROBE, HOOD, CLOAK] = ["starRobe", "sageHood", "mossCloak"];
const RED = 1;

let state: GameState;
let towns: TownObject[];

/** The red player's heroes hold the parts: one is on the map, one on an errand, one saved in the pool and one held by the human. */
beforeEach(() => {
  const world = captivityWorld();
  ({ state } = world);
  towns = [...world.towns];
  state.session.challenge.id = "collector";
  const away = placeHero(state, { defId: FOREST_HEROES[0], owner: RED, x: towns[RED].x, y: towns[RED].y });
  away.skills = [{ id: "scouting", level: 1 }];
  away.artifacts = { equipped: { torso: ROBE }, backpack: [], locked: [] };
  towns[RED].visitingHeroId = away.id;
  sendAway(state, away, towns[RED], "borderTalks");
  const walker = placeHero(state, { defId: FOREST_HEROES[1], owner: RED, x: 15, y: 15 });
  walker.artifacts = { equipped: {}, backpack: [CLOAK, HOOD], locked: [] };
  holdHero(state, { defId: FOREST_HEROES[2], owner: RED, town: towns[0] });
});

const lying = () => state.objects.filter((o): o is ArtifactObject => o.kind === "artifact").map((o) => [o.artifact, o.x, o.y]);
const expected = () => [
  { type: "regaliaPartFell", artifact: ROBE, x: towns[RED].x - 1, y: towns[RED].y + 1 },
  { type: "regaliaPartFell", artifact: HOOD, x: 15, y: 15 },
  { type: "regaliaPartFell", artifact: CLOAK, x: 14, y: 14 },
];

describe("an eliminated player's parts", () => {
  it("return to the map from where its heroes were last, by hero id and in the order of the table", () => {
    const events = eliminatePlayer(state, RED);
    expect(events.ok && events.events.filter((e) => e.type === "regaliaPartFell")).toEqual(expected());
    expect(lying()).toEqual(expected().map((e) => [e.artifact, e.x, e.y]));
    // The defeat that follows finds nothing more.
    expect(checkSession(state)).toEqual([{ type: "playerDefeated", playerId: RED }]);
    expect(lying()).toHaveLength(3);
  });

  it("return too when its days without a town are over, and those of a hero saved in the pool", () => {
    const walker = state.heroes[0];
    state.heroes = [];
    state.heroPool.push({ defId: walker.defId, saved: walker });
    towns[RED].owner = 0;
    state.players[RED].daysWithoutTown = 7;
    const events = checkSession(state);
    expect(events.filter((e) => e.type === "regaliaPartFell")).toEqual(expected());
    expect(state.heroPool.some((e) => e.saved?.owner === RED)).toBe(false);
  });

  it("are lost with their heroes in every other challenge", () => {
    for (const id of ["lastRuler", "crownLands", "treasury", "huntRuler"]) {
      const world = structuredClone(state);
      state.session.challenge.id = id;
      eliminatePlayer(state, RED);
      expect(lying(), id).toEqual([]);
      state = world;
    }
  });
});
