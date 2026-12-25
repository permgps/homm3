// The panel of the selected hero without a selected hero.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { captivityWorld, placeHero } from "../../app/testWorld";
import { InfoWindow } from "./HeroInfo";

describe("the hero panel without a selected hero", () => {
  const PICK = "Выберите героя, чтобы увидеть его отряд";
  const NONE = "На карте нет вашего героя";

  it("asks to pick a hero while one is on the map, and says so when there is none", () => {
    const { state } = captivityWorld();
    const me = state.players.find((p) => p.isHuman)!.id;
    placeHero(state, { defId: "orderMarshalHolt", owner: me, x: 0, y: 0 });
    const panel = () => renderToStaticMarkup(<InfoWindow hero={null} game={state} />);
    expect(panel()).toContain(PICK);
    expect(panel()).not.toContain(NONE);
    state.heroes = state.heroes.filter((h) => h.owner !== me);
    expect(panel()).toContain(NONE);
    expect(panel()).not.toContain(PICK);
  });

  it("does not count the hero of another player", () => {
    const { state } = captivityWorld();
    const [me, other] = [state.players.find((p) => p.isHuman)!.id, state.players.find((p) => !p.isHuman)!.id];
    state.heroes = [];
    placeHero(state, { defId: "forestHunterThorn", owner: other, x: 0, y: 0 });
    const panel = () => renderToStaticMarkup(<InfoWindow hero={null} game={state} />);
    expect(panel()).toContain(NONE);
    expect(panel()).not.toContain(PICK);
    placeHero(state, { defId: "orderMarshalHolt", owner: me, x: 1, y: 1 });
    expect(panel()).toContain(PICK);
  });
});
