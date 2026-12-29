// The offer of an advanced pack to join says what the Authority of the hero would be after it, before the answer.
import { describe, expect, it, vi } from "vitest";
import { armyWeight, createWorld, generateGame, heroAuthority, stackWeight, CREATURES, type World } from "../../game";

const asked: { text: string }[] = [];
vi.mock("../feedback", () => ({
  ask: (d: { text: string }) => {
    asked.push(d);
    return Promise.resolve();
  },
  toast: () => {},
  showDialog: () => {},
  closeDialog: () => {},
  setStatus: () => {},
}));
vi.mock("../audio", () => ({ audio: { play: () => {}, startMusic: () => {} } }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { HANDLERS } from "./adventure";

async function offer(creature: string) {
  const world: World = createWorld(generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 }));
  const hero = world.state.heroes.find((h) => h.owner === 0)!;
  const monster = { id: world.state.nextId++, kind: "monster" as const, x: hero.x + 1, y: hero.y, creature, count: 3 };
  world.state.objects.push(monster as never);
  asked.length = 0;
  await HANDLERS.encounter({ type: "encounter", heroId: hero.id, target: { kind: "monster", id: monster.id }, reaction: { kind: "join" } } as never, { world } as never);
  return { hero, text: asked[0].text };
}

describe("the offer of a pack that joins", () => {
  it("names used and whole Authority and the weight after an advanced pack", async () => {
    const creature = Object.keys(CREATURES).find((id) => CREATURES[id].stage === 1 && CREATURES[id].tier === 1)!;
    const { hero, text } = await offer(creature);
    const used = armyWeight(hero.army);
    expect(text).toContain(`Власть ${used} из ${heroAuthority(hero.level)}, после присоединения ${used + stackWeight({ creature, count: 3 })}`);
  });

  it("says nothing of Authority for a base pack", async () => {
    const creature = Object.keys(CREATURES).find((id) => CREATURES[id].stage === 0 && CREATURES[id].tier === 1)!;
    expect((await offer(creature)).text).not.toContain("Власть");
  });
});
