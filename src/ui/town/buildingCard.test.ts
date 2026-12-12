// The building card as the player reads it: no line of «Что даёт» is printed twice, in any town.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TOWN_BUILDINGS, generateGame, type TownObject } from "../../game";
import { effectLines } from "../../app/describe";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));

const { BuildingCard } = await import("./BuildingCard");

const game = generateGame({
  seed: 7,
  size: "S",
  players: [
    { color: "blue", faction: "order", isHuman: true },
    { color: "red", faction: "forest", isHuman: false },
  ],
  difficulty: 1,
});

/** The items of the card's first list, «Что даёт». */
function cardLines(faction: string, building: string): string[] {
  const town = game.objects.find((o): o is TownObject => o.kind === "town" && o.faction === faction)!;
  const html = renderToStaticMarkup(createElement(BuildingCard, { game, town, building }));
  const list = html.match(/<ul class="ts-lines">(.*?)<\/ul>/)![1];
  return [...list.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1]);
}

describe("building card", () => {
  it.each(Object.entries(TOWN_BUILDINGS))("%s: every card prints each line once", (faction, defs) => {
    for (const building of Object.keys(defs)) {
      const lines = cardLines(faction, building);
      expect(lines, building).toEqual(effectLines(faction, building));
      expect(new Set(lines).size, building).toBe(lines.length);
    }
  });
});
