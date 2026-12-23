import { describe, expect, it } from "vitest";
import { captivityWorld, ORDER_HEROES, placeHero } from "./testWorld";
import { townPeople } from "./kingdomModel";

describe("a town of the kingdom overview", () => {
  it("has no heroes and no garrison, then both heroes and the garrison's stacks", () => {
    const { state, towns } = captivityWorld();
    const [town] = towns;
    expect(townPeople(state, town)).toEqual({ garrison: [], garrisonHero: null, visitingHero: null });

    town.garrison = [{ creature: "militia", count: 4 }];
    const guest = placeHero(state, { defId: ORDER_HEROES[0], owner: 0, x: town.x, y: town.y });
    town.visitingHeroId = guest.id;
    expect(townPeople(state, town)).toMatchObject({ garrison: [{ creature: "militia", count: 4 }], garrisonHero: null, visitingHero: { id: guest.id } });

    const keeper = placeHero(state, { defId: ORDER_HEROES[1], owner: 0, x: town.x, y: town.y, army: [{ creature: "militia", count: 9 }] });
    town.garrison = [];
    town.garrisonHeroId = keeper.id;
    expect(townPeople(state, town)).toMatchObject({ garrison: [{ creature: "militia", count: 9 }], garrisonHero: { id: keeper.id } });
  });
});
