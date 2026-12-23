// The artifact an errand brings is never a part of the challenge's combination, while that is the goal.
// docs/mechanics/challenges.md
import { describe, expect, it } from "vitest";
import type { GameState } from "../core";
import { CHALLENGES } from "../content";
import { startNewDay } from "../adventure";
import { ORDER_HEROES, captivityWorld, placeHero, returnOf, sendAway } from "../testing";

const PARTS = ["starRobe", "sageHood", "mossCloak"];

/** The minor artifacts the last step of a chain brings over many states of the stored RNG. */
function brought(challenge: string): Set<string> {
  const { state, towns } = captivityWorld();
  state.session.challenge.id = challenge;
  const hero = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: towns[0].x, y: towns[0].y });
  towns[0].visitingHeroId = hero.id;
  const { returnDay } = sendAway(state, hero, towns[0], "darkLighthouse", 2);
  while (state.day < returnDay - 1) startNewDay(state);
  const seen = new Set<string>();
  for (let rng = 1; rng <= 1000; rng++) {
    const probe = JSON.parse(JSON.stringify(state)) as GameState;
    probe.rngState = rng;
    for (const gain of returnOf(startNewDay(probe), hero.id)?.reward ?? []) if (gain.kind === "artifact") seen.add(gain.artifact);
  }
  return seen;
}

describe("an errand's artifact", () => {
  it("is never a part when the combination is the goal, and may be one in every other challenge", () => {
    for (const id of Object.keys(CHALLENGES)) {
      const seen = brought(id);
      expect(seen.size, id).toBeGreaterThan(5);
      expect(PARTS.filter((part) => seen.has(part)), id).toEqual(id === "collector" ? [] : PARTS);
    }
  });
});
